-- =====================================================================
-- 001: 여러 해 운영 준비 (데이터를 지우지 않습니다)
-- - 점검 회차를 연도·월로 관리 (같은 달 중복 금지, 제목 자동)
-- - [다음 달 점검 열기]용 함수 open_next_inspection()
-- - 학급 30자리 고정: 관리자는 담임 이름·학급 코드만 수정, 기록 있는 학급·회차는 삭제 불가
--
-- 이미 schema.sql을 실행한 DB에서, SQL Editor에 전체를 붙여 넣고 Run 하세요.
-- 전체가 한 번에 처리되어, 중간에 실패하면 아무것도 바뀌지 않습니다.
-- 다시 실행해도 안전합니다.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. 회차: 연도·월 칸 추가, 기존 제목에서 채우기
-- ---------------------------------------------------------------------
alter table public.inspections add column if not exists year smallint;
alter table public.inspections add column if not exists month smallint;

do $$
begin
  -- 제목이 아직 일반 칸일 때만 (처음 실행할 때) 제목에서 연도·월을 읽는다
  if exists (
    select 1 from pg_attribute
    where attrelid = 'public.inspections'::regclass
      and attname = 'title' and attgenerated = '' and not attisdropped
  ) then
    update public.inspections
       set year  = substring(title from '(\d{4})\s*년')::smallint,
           month = substring(title from '(\d{1,2})\s*월')::smallint
     where year is null or month is null;
  end if;

  if exists (
    select 1 from public.inspections
    where year is null or month is null or month not between 1 and 12
  ) then
    raise exception '연도·월을 읽지 못한 회차가 있습니다. 회차 제목을 "2026년 12월" 형식으로 고친 뒤 다시 실행하세요.';
  end if;
end $$;

alter table public.inspections
  alter column year  set not null,
  alter column month set not null;

do $$
begin
  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.inspections'::regclass and conname = 'inspections_year_check') then
    alter table public.inspections
      add constraint inspections_year_check check (year between 2020 and 2100);
  end if;
  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.inspections'::regclass and conname = 'inspections_month_check') then
    alter table public.inspections
      add constraint inspections_month_check check (month between 1 and 12);
  end if;
  if not exists (select 1 from pg_constraint
                 where conrelid = 'public.inspections'::regclass and conname = 'inspections_year_month_key') then
    alter table public.inspections
      add constraint inspections_year_month_key unique (year, month);
  end if;
end $$;

-- 제목을 연도·월로 자동으로 만드는 칸으로 바꾼다 (예: "2026년 12월")
do $$
begin
  if exists (
    select 1 from pg_attribute
    where attrelid = 'public.inspections'::regclass
      and attname = 'title' and attgenerated = '' and not attisdropped
  ) then
    alter table public.inspections drop column title;
  end if;
end $$;

alter table public.inspections
  add column if not exists title text
  generated always as (year::text || '년 ' || month::text || '월') stored;

-- ---------------------------------------------------------------------
-- 2. 기록 보호: 제출 기록이 있는 학급은 지울 수 없다
-- ---------------------------------------------------------------------
alter table public.reports drop constraint if exists reports_class_id_fkey;
alter table public.reports
  add constraint reports_class_id_fkey
  foreign key (class_id) references public.classes (id) on delete restrict;

-- ---------------------------------------------------------------------
-- 3. 관리자(authenticated) 권한 정리
--    - classes: 읽기 + 담임 이름·학급 코드 수정만 (추가·삭제·학년/반 변경 불가)
--    - inspections: 읽기·추가·수정 (삭제 불가)
--    - reports, issues: 읽기·추가·수정·삭제
--    (truncate 같은 그 밖의 권한은 모두 뺀다)
-- ---------------------------------------------------------------------
revoke all on table public.classes, public.inspections, public.reports, public.issues
  from authenticated;

grant select on table public.classes to authenticated;
grant update (homeroom_name, access_code) on table public.classes to authenticated;
grant select, insert, update on table public.inspections to authenticated;
grant select, insert, update, delete on table public.reports, public.issues to authenticated;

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

commit;
