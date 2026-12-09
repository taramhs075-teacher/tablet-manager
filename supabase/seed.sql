-- =====================================================================
-- 월간 태블릿 점검 — 테스트용 가짜 데이터
-- schema.sql을 먼저 실행한 뒤, SQL Editor에서 Run 하세요.
-- 두 번 실행해도 데이터가 겹치지 않습니다.
--
-- ⚠️ 담임 이름과 학급 코드는 모두 테스트용입니다.
--    실제로 쓰기 전에 관리자 화면(/admin/settings)에서 학급 코드를 모두 바꾸세요.
-- =====================================================================

-- 30학급 (1~3학년 × 1~10반)
-- 담임 이름: "1-1 담임" 처럼 가짜
-- 학급 코드: 학년 두 자리 + 반 두 자리 (1학년 1반 0101, 2학년 5반 0205, 3학년 10반 0310)
insert into public.classes (grade, class_no, homeroom_name, access_code)
select g,
       c,
       g || '-' || c || ' 담임',
       lpad(g::text, 2, '0') || lpad(c::text, 2, '0')
from generate_series(1, 3) as g,
     generate_series(1, 10) as c
on conflict (grade, class_no) do nothing;

-- 열린 회차 1개 (이미 열린 회차가 있으면 만들지 않음)
insert into public.inspections (year, month, is_open)
select 2026, 12, true
where not exists (select 1 from public.inspections where is_open)
on conflict (year, month) do nothing;
