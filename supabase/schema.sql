-- =====================================================================
-- 월간 태블릿 점검 — 데이터베이스 구조 (테이블 4개, RLS, 함수)
-- Supabase 대시보드 > SQL Editor 에 전체를 붙여 넣고 Run 하세요.
-- 다시 실행해도 오류가 나지 않게 만들었습니다 (데이터는 지워지지 않음).
--
-- ⚠️ 이 파일은 "새로 설치할 때" 쓰는 최신 전체 구조입니다.
--    이미 설치한 DB는 이 파일을 다시 실행하지 말고,
--    supabase/migrations/ 의 파일을 번호 순서대로 (아직 안 한 것만) 실행하세요.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 테이블
-- ---------------------------------------------------------------------

-- 학급: 1-1 ~ 3-10, 30자리 고정. 매년 담임 이름·학급 코드만 바꾼다.
create table if not exists public.classes (
  id            uuid primary key default gen_random_uuid(),
  grade         smallint not null check (grade between 1 and 3),
  class_no      smallint not null check (class_no between 1 and 15),
  homeroom_name text not null check (char_length(homeroom_name) between 1 and 20),
  access_code   text not null check (access_code ~ '^[0-9]{4}$'),
  created_at    timestamptz not null default now(),
  unique (grade, class_no)
);

-- 점검 회차: 연도·월로 관리, 같은 달은 하나만. 제목은 자동 (예: "2026년 12월")
create table if not exists public.inspections (
  id         uuid primary key default gen_random_uuid(),
  year       smallint not null,
  month      smallint not null,
  title      text generated always as (year::text || '년 ' || month::text || '월') stored,
  is_open    boolean not null default false,
  created_at timestamptz not null default now(),
  constraint inspections_year_check check (year between 2020 and 2100),
  constraint inspections_month_check check (month between 1 and 12),
  constraint inspections_year_month_key unique (year, month)
);

-- 열린 회차는 동시에 하나만
create unique index if not exists inspections_only_one_open
  on public.inspections ((true)) where is_open;

-- 학급 제출 (회차마다 학급당 하나). 제출 기록이 있는 학급은 지울 수 없다.
create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.inspections (id) on delete cascade,
  class_id      uuid not null,
  constraint reports_class_id_fkey
    foreign key (class_id) references public.classes (id) on delete restrict,
  no_issue      boolean not null,
  submitted_at  timestamptz not null default now(),
  unique (inspection_id, class_id)
);

create index if not exists reports_class_id_idx on public.reports (class_id);

-- 문제 기기
-- 학번: 학년 1자리(1~3) + 반 2자리(01~15) + 번호 2자리(01~20)
create table if not exists public.issues (
  id            uuid primary key default gen_random_uuid(),
  report_id     uuid not null references public.reports (id) on delete cascade,
  student_no    text not null
                check (student_no ~ '^[1-3](0[1-9]|1[0-5])(0[1-9]|1[0-9]|20)$'),
  device        text not null check (device in ('tablet', 'pen', 'keyboard', 'case')),
  kind          text not null check (kind in ('broken', 'lost', 'check')),
  description   text not null check (char_length(description) between 1 and 200),
  action_note   text not null default '' check (char_length(action_note) <= 200),
  action_status text not null default 'received'
                check (action_status in ('received', 'in_progress', 'done')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists issues_report_id_idx on public.issues (report_id);

-- 문제 기기를 고칠 때마다 updated_at 자동 갱신
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists issues_set_updated_at on public.issues;
create trigger issues_set_updated_at
  before update on public.issues
  for each row execute function public.set_updated_at();

revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- 학급 코드 실패 기록 (submit_report만 쓴다). 10분 안에 10번 틀리면 10분 잠금.
create table if not exists public.class_code_failures (
  class_id     uuid primary key references public.classes (id) on delete cascade,
  fail_count   int not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz
);

-- ---------------------------------------------------------------------
-- 2. 보안: RLS — 로그인한 관리자(authenticated)만 테이블을 읽고 쓴다.
--    익명(anon)은 테이블에 직접 접근할 수 없다 (권한 + 정책 두 겹).
-- ---------------------------------------------------------------------

alter table public.classes     enable row level security;
alter table public.inspections enable row level security;
alter table public.reports     enable row level security;
alter table public.issues      enable row level security;
alter table public.class_code_failures enable row level security;

revoke all on table public.classes, public.inspections, public.reports, public.issues
  from anon;

-- 실패 기록은 함수만 쓴다: 관리자·익명 모두 직접 접근 불가 (정책도 만들지 않음)
revoke all on table public.class_code_failures from public, anon, authenticated;

-- 관리자 권한
--   classes: 읽기 + 담임 이름·학급 코드 수정만 (추가·삭제·학년/반 변경 불가)
--   inspections: 읽기·추가 + 열림/닫힘(is_open)만 수정 (삭제·연월 변경 불가 — 지난 기록 보호)
--   reports: 읽기·추가·수정·삭제
--   issues: 읽기·삭제 + 처리결과·처리 상태만 수정 (담임이 쓴 내용은 못 바꿈, 추가는 submit_report만)
revoke all on table public.classes, public.inspections, public.reports, public.issues
  from authenticated;

grant select on table public.classes to authenticated;
grant update (homeroom_name, access_code) on table public.classes to authenticated;
grant select, insert on table public.inspections to authenticated;
grant update (is_open) on table public.inspections to authenticated;
grant select, insert, update, delete on table public.reports to authenticated;
grant select, delete on table public.issues to authenticated;
grant update (action_note, action_status) on table public.issues to authenticated;

drop policy if exists "관리자만 접근" on public.classes;
create policy "관리자만 접근" on public.classes
  for all to authenticated using (true) with check (true);

drop policy if exists "관리자만 접근" on public.inspections;
create policy "관리자만 접근" on public.inspections
  for all to authenticated using (true) with check (true);

drop policy if exists "관리자만 접근" on public.reports;
create policy "관리자만 접근" on public.reports
  for all to authenticated using (true) with check (true);

drop policy if exists "관리자만 접근" on public.issues;
create policy "관리자만 접근" on public.issues
  for all to authenticated using (true) with check (true);

-- ---------------------------------------------------------------------
-- 3. 담임 제출용 함수 (anon은 이 세 함수만 실행할 수 있다)
-- ---------------------------------------------------------------------

-- 제출 화면 맨 위에 보일 열린 회차: year, month, title만 (없으면 빈 결과)
create or replace function public.current_inspection()
returns table (year smallint, month smallint, title text)
language sql
stable
security definer
set search_path = public
as $$
  select i.year, i.month, i.title
  from public.inspections i
  where i.is_open
  limit 1;
$$;

-- 제출 화면의 학급 목록: id, 학년, 반만 (학급 코드·담임 이름은 돌려주지 않음)
create or replace function public.list_classes()
returns table (id uuid, grade smallint, class_no smallint)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.grade, c.class_no
  from public.classes c
  order by c.grade, c.class_no;
$$;

-- 학급 점검 제출
-- p_issues 예: [{"student_no":"20305","device":"tablet","kind":"broken","description":"화면 깨짐"}]
-- 성공하면 {"grade":2,"class_no":3,"inspection_title":"2026년 12월","submitted_at":"...","issue_count":1}
-- 검사 순서: 학급 → 잠금 → 입력 → 열린 회차 → 학급 코드 (코드가 맞았는지를 오류 문구로 알 수 없게)
-- 코드가 틀리거나 잠겼으면 예외 대신 {"error": "..."}를 돌려준다 (실패 기록이 남도록)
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

-- 실행 권한: 모두에게서 뺀 뒤 anon·authenticated에게만 다시 준다
revoke execute on function public.current_inspection() from public, anon, authenticated;
revoke execute on function public.list_classes() from public, anon, authenticated;
revoke execute on function public.submit_report(uuid, text, boolean, jsonb) from public, anon, authenticated;

grant execute on function public.current_inspection() to anon, authenticated;
grant execute on function public.list_classes() to anon, authenticated;
grant execute on function public.submit_report(uuid, text, boolean, jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------
-- 4. [다음 달 점검 열기] 함수 (로그인한 관리자만)
--    - 가장 최근 회차의 다음 달을 만든다. 그 달이 이미 지났으면 이번 달(한국 시각).
--    - 회차가 하나도 없으면 이번 달.
--    - 열린 회차는 모두 닫고, 새 회차를 연다.
--    - 이미 "이번 달 + 1달" 회차까지 있으면 거부한다.
-- ---------------------------------------------------------------------
create or replace function public.open_next_inspection()
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_this_month date := date_trunc('month', (now() at time zone 'Asia/Seoul'))::date;
  v_latest     date;
  v_next       date;
  v_row        public.inspections%rowtype;
begin
  select make_date(i.year, i.month, 1) into v_latest
  from public.inspections i
  order by i.year desc, i.month desc
  limit 1;

  if v_latest is null then
    v_next := v_this_month;
  else
    v_next := greatest((v_latest + interval '1 month')::date, v_this_month);
  end if;

  if v_next > (v_this_month + interval '1 month')::date then
    raise exception '이미 다음 달 점검까지 만들어져 있습니다.';
  end if;

  update public.inspections set is_open = false where is_open;

  insert into public.inspections (year, month, is_open)
  values (extract(year from v_next)::smallint, extract(month from v_next)::smallint, true)
  returning * into v_row;

  return jsonb_build_object(
    'id',    v_row.id,
    'year',  v_row.year,
    'month', v_row.month,
    'title', v_row.title
  );
end;
$$;

revoke execute on function public.open_next_inspection() from public, anon, authenticated;
grant execute on function public.open_next_inspection() to authenticated;
