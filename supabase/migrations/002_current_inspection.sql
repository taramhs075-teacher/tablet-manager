-- =====================================================================
-- 002: 제출 화면 맨 위에 열린 회차 제목을 보여 주기 위한 익명용 함수
-- - current_inspection(): 열린 회차의 year, month, title만 돌려준다 (없으면 빈 결과)
-- - 함수를 추가만 하므로 데이터는 바뀌지 않습니다. 다시 실행해도 안전합니다.
--
-- SQL Editor에 전체를 붙여 넣고 Run 하세요.
-- =====================================================================

begin;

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

revoke execute on function public.current_inspection() from public, anon, authenticated;
grant execute on function public.current_inspection() to anon, authenticated;

commit;
