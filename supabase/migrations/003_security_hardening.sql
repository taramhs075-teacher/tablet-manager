-- =====================================================================
-- 003: 보안 검토(reviewer) 지적 반영 (데이터를 지우지 않습니다)
-- 1) 학급 코드 맞히기 막기
--    - submit_report: 입력 검사·제출 기간 확인을 학급 코드 확인보다 먼저 한다.
--      (코드가 맞았는지를 오류 문구 차이로 알아낼 수 없게)
--    - 학급마다 10분 안에 코드를 10번 틀리면 10분 동안 잠근다 (class_code_failures 표).
--      틀린 기록이 남도록, 코드 오류는 예외 대신 {"error": "..."}로 돌려준다.
-- 2) 관리자 DB 권한을 API와 같게 줄이기
--    - issues: 처리결과·처리 상태만 수정, 직접 추가 불가 (읽기·삭제는 그대로)
--    - inspections: 열림/닫힘(is_open)만 수정 (연·월 변경 불가)
--
-- 이미 001·002를 실행한 DB에서, SQL Editor에 전체를 붙여 넣고 Run 하세요.
-- 전체가 한 번에 처리되어, 중간에 실패하면 아무것도 바뀌지 않습니다. 다시 실행해도 안전합니다.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. 학급 코드 실패 기록 (함수만 쓴다. 관리자·익명 모두 직접 접근 불가)
-- ---------------------------------------------------------------------
create table if not exists public.class_code_failures (
  class_id     uuid primary key references public.classes (id) on delete cascade,
  fail_count   int not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz
);

alter table public.class_code_failures enable row level security;
revoke all on table public.class_code_failures from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. submit_report: 검사 순서 변경 + 잠금
-- ---------------------------------------------------------------------
create or replace function public.submit_report(
  p_class_id    uuid,
  p_access_code text,
  p_no_issue    boolean,
  p_issues      jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class        public.classes%rowtype;
  v_inspection   public.inspections%rowtype;
  v_issues       jsonb := coalesce(p_issues, '[]'::jsonb);
  v_count        int;
  v_prefix       text;
  v_item         jsonb;
  v_idx          int := 0;
  v_student_no   text;
  v_desc         text;
  v_report_id    uuid;
  v_submitted_at timestamptz;
  v_locked_until timestamptz;
  v_fail_count   int;
begin
  -- 1) 학급 확인 (없는 학급은 코드 틀림과 같은 문구)
  if p_class_id is not null then
    select * into v_class from public.classes where id = p_class_id;
  end if;
  if v_class.id is null then
    raise exception '학급 코드가 맞지 않습니다.';
  end if;

  -- 2) 잠금 확인
  select locked_until into v_locked_until
  from public.class_code_failures where class_id = v_class.id;
  if v_locked_until is not null and v_locked_until > now() then
    return jsonb_build_object(
      'error', '학급 코드를 여러 번 틀려서 잠시 잠겼습니다. 10분 뒤에 다시 시도해 주세요.');
  end if;

  -- 3) 입력 확인 (학급 코드와 상관없이 같은 결과)
  if p_no_issue is null then
    raise exception '"이상 없음" 또는 "문제 있음"을 골라 주세요.';
  end if;
  if jsonb_typeof(v_issues) <> 'array' then
    raise exception '문제 기기 목록 형식이 올바르지 않습니다.';
  end if;
  v_count := jsonb_array_length(v_issues);
  if p_no_issue and v_count > 0 then
    raise exception '"이상 없음"으로 제출할 때는 문제 기기를 넣을 수 없습니다.';
  end if;
  if not p_no_issue and v_count = 0 then
    raise exception '문제 기기를 1건 이상 입력해 주세요.';
  end if;
  if v_count > 50 then
    raise exception '문제 기기는 한 번에 50건까지 제출할 수 있습니다.';
  end if;

  -- 학년·반은 비밀이 아니다 (list_classes가 공개)
  v_prefix := v_class.grade::text || lpad(v_class.class_no::text, 2, '0');

  for v_item in select value from jsonb_array_elements(v_issues) loop
    v_idx := v_idx + 1;

    if jsonb_typeof(v_item) <> 'object' then
      raise exception '%번째 문제 기기 형식이 올바르지 않습니다.', v_idx;
    end if;

    v_student_no := coalesce(v_item ->> 'student_no', '');
    if v_student_no !~ '^[0-9]{5}$' then
      raise exception '%번째 문제 기기: 학번은 숫자 5자리로 입력해 주세요.', v_idx;
    end if;
    if left(v_student_no, 3) <> v_prefix
       or right(v_student_no, 2)::int not between 1 and 20 then
      raise exception '학번 %은(는) %학년 %반 학번이 아닙니다. (번호는 01~20)',
        v_student_no, v_class.grade, v_class.class_no;
    end if;

    if coalesce(v_item ->> 'device', '') not in ('tablet', 'pen', 'keyboard', 'case') then
      raise exception '%번째 문제 기기: 기기를 골라 주세요.', v_idx;
    end if;
    if coalesce(v_item ->> 'kind', '') not in ('broken', 'lost', 'check') then
      raise exception '%번째 문제 기기: 상태를 골라 주세요.', v_idx;
    end if;

    v_desc := btrim(coalesce(v_item ->> 'description', ''), E' \t\r\n');
    if char_length(v_desc) < 1 then
      raise exception '%번째 문제 기기: 내용을 입력해 주세요.', v_idx;
    end if;
    if char_length(v_desc) > 200 then
      raise exception '%번째 문제 기기: 내용은 200자 이내로 써 주세요.', v_idx;
    end if;
  end loop;

  -- 4) 열린 회차 확인 (학급 코드와 상관없이 같은 결과)
  select * into v_inspection from public.inspections where is_open limit 1;
  if v_inspection.id is null then
    raise exception '지금은 제출 기간이 아닙니다. 담당 선생님께 문의해 주세요.';
  end if;

  -- 5) 학급 코드 확인 — 틀리면 기록을 남기고(예외를 내면 기록도 취소되므로) 오류를 돌려준다
  if p_access_code is null or v_class.access_code <> p_access_code then
    insert into public.class_code_failures (class_id) values (v_class.id)
      on conflict (class_id) do nothing;

    update public.class_code_failures
    set fail_count   = case when window_start < now() - interval '10 minutes' then 1 else fail_count + 1 end,
        window_start = case when window_start < now() - interval '10 minutes' then now() else window_start end
    where class_id = v_class.id
    returning fail_count into v_fail_count;

    if v_fail_count >= 10 then
      update public.class_code_failures
      set locked_until = now() + interval '10 minutes', fail_count = 0, window_start = now()
      where class_id = v_class.id;
    end if;

    return jsonb_build_object('error', '학급 코드가 맞지 않습니다.');
  end if;

  delete from public.class_code_failures where class_id = v_class.id;

  -- 6) 저장 (같은 회차에 다시 제출하면 새 내용으로 바꾼다)
  insert into public.reports (inspection_id, class_id, no_issue, submitted_at)
  values (v_inspection.id, v_class.id, p_no_issue, now())
  on conflict (inspection_id, class_id)
    do update set no_issue = excluded.no_issue, submitted_at = excluded.submitted_at
  returning id, submitted_at into v_report_id, v_submitted_at;

  delete from public.issues where report_id = v_report_id;

  insert into public.issues (report_id, student_no, device, kind, description)
  select v_report_id,
         e ->> 'student_no',
         e ->> 'device',
         e ->> 'kind',
         btrim(e ->> 'description', E' \t\r\n')
  from jsonb_array_elements(v_issues) as e;

  -- 7) 확인 문구용 정보
  return jsonb_build_object(
    'grade',            v_class.grade,
    'class_no',         v_class.class_no,
    'inspection_title', v_inspection.title,
    'submitted_at',     v_submitted_at,
    'issue_count',      v_count
  );
end;
$$;

revoke execute on function public.submit_report(uuid, text, boolean, jsonb) from public, anon, authenticated;
grant execute on function public.submit_report(uuid, text, boolean, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 3. 관리자 권한을 API와 같게 (칸 단위)
-- ---------------------------------------------------------------------
revoke insert, update on table public.issues from authenticated;
grant update (action_note, action_status) on table public.issues to authenticated;

revoke update on table public.inspections from authenticated;
grant update (is_open) on table public.inspections to authenticated;

commit;
