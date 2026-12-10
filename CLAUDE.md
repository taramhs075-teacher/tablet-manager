# CLAUDE.md — 월간 태블릿 점검 (학급 태블릿 점검·조치 웹앱)

이 파일은 Claude가 이 프로젝트에서 작업할 때 매번 읽는 규칙이다.

## 프로젝트 한 줄 요약
담임교사가 한 달에 한 번 학급 태블릿 점검 결과를 폰으로 빠르게 제출하고, 담당 교사가 문제 기기를 조치하고 결과를 기록하는 학교용 웹앱.

## 왜 만드나
- 지금은 담임교사가 구글 스프레드시트에 직접 입력한다. 칸을 찾기 어렵고, 내용 없이 체크만 하는 등 입력이 들쭉날쭉하다.
- 담당 교사는 시트를 보며 미제출 학급, 분실·파손 건수를 손으로 세고 처리결과를 따로 적는다.
- 목표: 담임은 **1분 안에** 제출하고, 담당 교사는 **자동으로 정리된 현황판**에서 조치하고 기록한다.
- **2026년 12월부터 여러 해 동안** 계속 쓴다. 지난 회차 기록은 지우지 않고 남긴다.

## 사용자
| 사용자 | 하는 일 | 로그인 |
|---|---|---|
| 담임교사 (30명) | 매달 학급 점검 제출 (이상 없음 / 문제 기기 등록) | 없음. 학급 선택 + 학급 코드(4자리) |
| 담당 교사 (관리자 1명) | 현황판 확인, 문제 기기 조치·처리결과 기록, 학급·회차 관리 | Supabase Auth 이메일+비밀번호 (회원가입 화면 없음, 계정은 Supabase 대시보드에서 만든다) |

## 학교 규모와 학번 규칙
- 1~3학년, 학년마다 10반, 모두 **30학급** (담임교사 30명).
- 학급은 1-1 ~ 3-10 **30자리를 고정**으로 쓴다. 학급을 추가·삭제하지 않고, 매년 **담임 이름과 학급 코드만** 설정 화면에서 바꾼다.
- 학번(= 태블릿 관리 이름) = **학년 1자리 + 반 2자리 + 번호 2자리**.
  예: 1학년 1반 1번 `10101`, 2학년 3반 5번 `20305`, 3학년 10반 15번 `31015`.
- 한 반은 보통 10~18명이고, 번호는 최대 20번까지다 (01~20).
- 학생 이름은 저장하지 않는다.
- 담임 제출 화면에서는 번호 버튼(1~20)만 고르면 학번이 자동으로 만들어진다.

## 입력 → 처리 → 판단 → 출력
| 단계 | 내용 |
|---|---|
| 입력 | 담임: 학급, 학급 코드, "이상 없음" 또는 문제 기기 여러 건(학번, 기기, 상태, 내용) / 관리자: 처리결과, 처리 상태 |
| 처리 | 열려 있는 이번 달 회차에 학급 제출을 저장하고, 문제 기기는 issues에 추가한다 |
| 판단 | 학급 코드 불일치 거부, 학번은 숫자 5자리이고 선택한 학급의 학년·반과 맞으며 번호가 01~20, 내용은 1~200자 필수, 열린 회차가 없으면 제출 불가, 같은 회차에 같은 학급이 다시 제출하면 기존 제출을 새 내용으로 바꾼다 |
| 출력 | 현황판(제출 학급 수/전체, 미제출 학급, 분실·부족 합계, 파손·고장 합계), 학년별 학급 카드(초록=이상 없음, 빨강=문제 있음, 회색=미제출), 문제 기기 목록, 기기별 요약 |

## MVP 기능 (이것만 만든다, 이 순서로)
1. 담임 제출 화면 `/submit` (모바일 우선, 버튼 중심)
2. 관리자 로그인 `/login`
3. 관리자 현황판 `/admin` (요약 카드 + 학년별 학급 카드, **회차 선택 상자로 지난 회차도 보기**. 기본은 열린 회차, 없으면 가장 최근 회차)
4. 문제 기기 목록 `/admin/issues` (처리결과·처리 상태 수정, 잘못 들어온 건 삭제, 기기·상태별 필터)
5. 학급·회차 관리 `/admin/settings` (30학급의 **담임 이름·학급 코드 수정**, **[다음 달 점검 열기] 버튼**, 열린 회차 닫기)
   - [다음 달 점검 열기]는 누르기 전에 "2027년 1월 점검을 열고 2026년 12월 점검을 닫을까요?"처럼 확인을 받는다.

## 하지 않는 것 (v2 이후)
담임 개별 로그인, 학생 이름 입력, 사진 첨부, 충전보관함 비밀번호 관리, 알림(문자·메일), 엑셀 내보내기, 월별 비교 그래프, 인쇄용 보고서.
**요구하지 않은 기능은 추가하지 않는다.**

## 기술 스택 (바꾸지 말 것)
- Next.js (App Router) + TypeScript + Tailwind CSS
- Supabase (Postgres + Auth + RLS), `@supabase/supabase-js`, `@supabase/ssr`
- GitHub 저장소 + Vercel 배포 (main에 push하면 자동 배포)

## 데이터 모델
- `classes`: id, grade(1~3), class_no(1~15), homeroom_name(1~20자, 가짜 이름만), access_code(숫자 4자리), created_at. (grade, class_no) 고유
  - 30자리 고정. 관리자(authenticated)는 **homeroom_name, access_code만 수정**할 수 있다 (추가·삭제·학년/반 변경은 DB 권한으로 막는다).
- `inspections`: id, year(2020~2100), month(1~12), title(**자동 생성**, 예: "2026년 12월"), is_open(boolean, 동시에 하나만 true), created_at. **(year, month) 고유** — 같은 달은 하나만
  - 관리자는 회차를 삭제할 수 없다 (지난 기록 보호).
  - `open_next_inspection()` (authenticated만 실행): 가장 최근 회차의 다음 달을 만들고(그 달이 이미 지났으면 이번 달, 한국 시각), 열린 회차를 닫고 새 회차를 연다. 이미 "이번 달 + 1달"까지 있으면 거부한다.
- `reports`: id, inspection_id(→inspections), class_id(→classes, **삭제 제한(restrict)**: 기록 있는 학급은 지울 수 없음), no_issue(boolean), submitted_at. (inspection_id, class_id) 고유
- `issues`: id, report_id(→reports, 삭제 시 함께 삭제), student_no(숫자 5자리 문자열), device(`tablet`|`pen`|`keyboard`|`case`), kind(`broken`|`lost`|`check`), description(1~200자), action_note(0~200자, 처리결과), action_status(`received`|`in_progress`|`done`, 기본 received), created_at, updated_at
- 화면 표기: tablet=태블릿, pen=S펜, keyboard=키보드, case=케이스 / broken=파손·고장, lost=분실·부족, check=확인 요망 / received=접수, in_progress=처리 중, done=완료
- 테이블·RLS·함수는 `supabase/schema.sql`에 모두 남긴다 (사용자가 Supabase SQL Editor에서 실행). 테스트용 가짜 데이터는 `supabase/seed.sql`에 따로 둔다.
- **DB 변경 규칙**: 이미 실행한 DB는 `supabase/migrations/00N_설명.sql`에 번호 순서로 만든다. 데이터를 지우지 않고, `begin … commit`으로 묶고, 다시 실행해도 안전하게 쓴다. `schema.sql`은 항상 **새로 설치할 때 쓰는 최신 전체 구조**로 함께 고친다 (migration 적용 결과와 같은 구조).
  - migration 목록: `001_yearly_inspections.sql` (회차 연도·월, 학급 고정, 다음 달 열기 함수), `002_current_inspection.sql` (익명용 열린 회차 제목 함수), `003_security_hardening.sql` (학급 코드 확인을 마지막에·10분에 10번 틀리면 10분 잠금, issues·inspections 수정 칸 제한)
- seed의 학급 코드는 **테스트용**(학년 두 자리 + 반 두 자리, 예: 1학년 1반 `0101`, 3학년 10반 `0310`)이다. 실제로 쓰기 전에 `/admin/settings`에서 모두 바꾼다.

## 보안 규칙 (반드시)
1. 모든 테이블에 RLS를 켠다. **로그인한 관리자(authenticated)만** 테이블을 읽고 쓸 수 있다. 익명(anon)은 테이블에 직접 접근할 수 없다.
2. 담임 제출 화면은 테이블에 직접 접근하지 않고, **익명용 Postgres 함수 세 개**로만 한다 (`security definer`, anon에게 실행 권한만 부여). 이 밖의 함수를 anon에게 열지 않는다.
   - `current_inspection()`: 제출 화면 맨 위에 보일 열린 회차의 year, month, title만 돌려준다 (없으면 빈 결과). 회차 제목은 비밀 정보가 아니다.
   - `list_classes()`: 제출 화면의 학급 목록용. id, grade, class_no만 돌려준다 (학급 코드·담임 이름은 돌려주지 않는다).
   - `submit_report(class_id, access_code, no_issue, issues jsonb)`: 학급 코드를 함수 안에서 확인하고, 열린 회차에 저장한다. 입력 검증도 함수 안에서 다시 한다.
3. 키는 `.env.local`에만 둔다: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`(공개 키), `CRON_SECRET`(keepalive Cron 전용 비밀값, 16자 이상 무작위. 서버 전용이라 `NEXT_PUBLIC_`을 붙이지 않는다).
   **service_role / secret 키는 사용하지 않는다.** 코드에 키를 직접 쓰지 않는다. Vercel에는 같은 이름으로 환경변수를 넣는다.
4. `.env*`는 `.gitignore`에 넣는다. 커밋 전에 키가 들어가지 않았는지 확인한다.
5. 개인정보를 저장하지 않는다. 학생은 학번만, 이름·연락처 없음. 담임 이름과 학번은 테스트할 때 **가짜**만 쓴다. 실제 학교 데이터를 코드나 seed에 넣지 않는다.
6. 보안을 끄는 해결책(RLS 해제, 정책을 모두 허용, service_role 사용 등)은 쓰지 않는다. 막히면 원인을 설명하고 묻는다.

## 백엔드 규칙
- 화면 코드에서 Supabase 테이블을 직접 바꾸지 않는다. **Route Handler(`app/api/...`)** 를 거친다.
  - 담임: `GET /api/classes`(학급 목록 + 열린 회차 제목: `{ classes, inspection: { title } | null }`), `POST /api/submit`
  - 로그인: `POST /api/auth/login`(이메일+비밀번호, 세션 쿠키 저장), `POST /api/auth/logout`. 관리자 화면·API 보호는 `proxy.ts` + 각 API의 `requireAdmin()`(`lib/auth.ts`)
  - 관리자: `GET /api/admin/summary?inspection_id=`(없으면 열린 회차, 없으면 최근 회차), `GET /api/admin/issues`, `PATCH/DELETE /api/admin/issues/[id]`, `GET /api/admin/classes`, `PATCH /api/admin/classes/[id]`(담임 이름·학급 코드만), `GET /api/admin/inspections`(회차 목록, 최근 순), `POST /api/admin/inspections`(다음 달 점검 열기 = `open_next_inspection()`), `PATCH /api/admin/inspections/[id]`(열기/닫기)
  - Cron: `GET /api/keepalive` — Vercel Cron 전용. `Authorization: Bearer <CRON_SECRET>`이 맞을 때만 Supabase에 가벼운 조회(`list_classes` 1줄)를 하고, 아니면 401.
- 관리자 API는 서버에서 로그인 여부를 확인하고, 아니면 401을 돌려준다.
- 입력 검증은 서버에서 한다 (화면 검증은 보조). 오류는 한국어 문구로 돌려준다.

## 화면·문구 규칙
- 모든 문구는 한국어, 쉬운 말.
- **담임 제출 화면은 폰(가로 375px) 기준**으로 만든다. 버튼은 최소 44px, 기기·상태는 버튼으로 고르게 한다(오타 방지).
- "이상 없음"은 버튼 한 번으로 제출할 수 있어야 한다.
- 제출이 끝나면 "2학년 3반 2026년 12월 점검 제출 완료" 처럼 확인 문구를 보여 준다.
- 색: 이상 없음(초록), 문제 있음(빨강), 미제출(회색), 처리 완료(파랑). 색만으로 구분하지 않고 글자도 함께 표시.
- 날짜는 `12월 8일 (화)` 형식.

## 작업 방식
- 기능 하나 시작 전에 **Plan 모드로 계획을 먼저 보여 주고**, 승인 후 구현한다.
- 한 번에 기능 하나씩. 위 MVP 순서대로.
- 사용자가 직접 해야 하는 일(키 입력, SQL 실행, 관리자 계정 만들기, Vercel 설정)은 단계별로 쉬운 말로 안내한다.
- 구현 후 `npm run build`가 통과해야 완료다.
- 에러가 나면 원인 → 수정 → 재실행을 스스로 반복하고, 3번 실패하면 멈추고 상황을 설명한다.
- 기능이 끝날 때마다 의미 있는 커밋 메시지로 커밋한다 (예: `feat: 담임 점검 제출 화면과 submit API`). "update"만 쓰지 않는다.

## 운영 메모 (2026-12 공식 문서 확인)
- **Supabase 무료 플랜**: 7일 동안 활동이 적으면 프로젝트가 일시 정지된다 (약 1주 전 경고 메일). 데이터는 남고 대시보드의 Resume project로 복구하며, **정지 후 1년 안에만** 복구할 수 있다. 무료 활성 프로젝트는 2개까지.
- **Vercel Hobby Cron**: 작업마다 **하루 1번까지**(더 자주 쓰면 배포 실패), 실행 시각은 최대 59분 늦을 수 있음, 시간은 UTC, **프로덕션 배포에서만** 실행, 실패해도 재시도 없음.
- 그래서 `vercel.json`에서 keepalive를 **매일 1번** `0 18 * * *`(한국 시각 새벽 3시대)에 부른다.
- 학교 망에서는 Node가 Supabase HTTPS 인증서 오류(`SELF_SIGNED_CERT_IN_CHAIN`)를 낼 수 있다. 로컬에서는 `npm.cmd run dev:school` 또는 `node --use-system-ca`(Windows 인증서 사용)로 해결한다. **인증서 검사를 끄지 않는다.**

## 자주 쓰는 명령 (Windows PowerShell에서는 npm 대신 npm.cmd)
- `npm.cmd run dev` — 개발 서버 (http://localhost:3000)
- `npm.cmd run dev:school` — 학교 망에서 쓰는 개발 서버 (Windows 인증서 사용, `--use-system-ca`)
- `npm.cmd run build` — 배포 전 검사
- `npm.cmd run lint` — 코드 검사

## 완료 기준
- 배포 URL에서 담임이 폰으로 "이상 없음" 또는 문제 기기를 제출할 수 있다.
- 학급 코드가 틀리면 제출되지 않는다.
- 관리자가 로그인하면 현황판 숫자(제출 수, 미제출 학급, 분실·파손 합계)가 정확하다.
- 관리자가 처리결과를 입력·수정하고, 잘못 들어온 건을 삭제할 수 있다.
- 로그인하지 않으면 관리자 화면과 데이터가 보이지 않는다.
- 폰 화면(375px)에서 깨지지 않는다.
- 관리자가 [다음 달 점검 열기]로 새 회차를 열고, 현황판에서 지난 회차를 골라 볼 수 있다.
- 배포 후 Vercel Cron이 `/api/keepalive`를 매일 부르고, CRON_SECRET 없이 부르면 401이다.