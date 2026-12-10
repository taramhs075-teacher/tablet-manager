---
name: check
description: push 전 점검 — lint, build, .env 파일 커밋 여부, 비밀 키 문자열 검사, git status 요약. push하기 전이나 "점검해줘", "/check"라고 하면 사용한다.
---

# push 전 점검 (check)

push하기 전에 아래 5가지를 **순서대로** 실행하고, 마지막에 결과 표 하나로 보고한다.
이 스킬은 **보고만 한다.** 파일을 고치거나, 커밋·push 하지 않는다. 고칠 것이 있으면 무엇을 고쳐야 하는지만 알린다.

Windows PowerShell에서는 `npm` 대신 `npm.cmd`를 쓴다.

## 1. lint
```
npm.cmd run lint
```
- 오류(error) 0개면 통과. 경고(warning)는 개수와 파일만 적는다.

## 2. build
```
npm.cmd run build
```
- 성공하면 통과. 실패하면 마지막 오류 메시지 몇 줄만 보고한다.

## 3. .env 파일이 커밋되지 않았는지
아래 세 곳에 `.env`로 시작하는 파일이 있으면 **실패**다. 단 `.env.example`은 괜찮다(값이 비어 있어야 함).
```
git ls-files | grep -E '(^|/)\.env' | grep -v '\.env\.example$'
git diff --cached --name-only | grep -E '(^|/)\.env' | grep -v '\.env\.example$'
git diff --name-only origin/main HEAD | grep -E '(^|/)\.env' | grep -v '\.env\.example$'
```
- `.gitignore`에 `.env*` 줄이 있는지도 확인한다.
- `.env.example`의 `=` 뒤가 모두 비어 있는지 확인한다.

## 4. 비밀 키 문자열 검사
추적 중인 파일(`git grep`), 스테이징된 변경(`git diff --cached`), push 안 된 커밋(`git diff origin/main HEAD`)에서 찾는다.
`node_modules`, `.next`, `package-lock.json`은 제외한다.

| 찾는 것 | 패턴 (grep -E) |
|---|---|
| Supabase JWT 키 (anon/service_role) | `eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}` |
| Supabase 새 형식 키 | `sb_(secret\|publishable)_[A-Za-z0-9_-]{10,}` |
| service_role 키 대입 | `service_role[A-Za-z_]*\s*[:=]\s*["']?[A-Za-z0-9]` |
| 실제 프로젝트 URL | `https://[a-z0-9]{15,}\.supabase\.co` |
| CRON_SECRET 값 | `CRON_SECRET\s*=\s*\S+` |
| 개인 키 | `-----BEGIN [A-Z ]*PRIVATE KEY-----` |

예:
```
git grep -nE '<패턴>' -- . ':!package-lock.json'
git diff origin/main HEAD | grep -nE '<패턴>'
```
- **찾은 값은 화면에 그대로 출력하지 않는다.** `파일:줄`과 어떤 종류인지만 보고한다.
- 오탐을 구분한다: 문서·이 스킬 파일 안의 패턴 설명, `process.env.CRON_SECRET` 같은 변수 이름, `.env.example`의 빈 값은 문제가 아니다.

## 5. git status 요약
```
git status -sb
git log --oneline origin/main..HEAD
```
- 브랜치 이름, origin보다 앞선/뒤처진 커밋 수
- 수정된 파일 / 새 파일(추적 안 됨) 개수와 이름
- push 안 된 커밋 목록

## 보고 형식
| 항목 | 결과 | 내용 |
|---|---|---|
| lint | 통과 / 실패 | 오류 n, 경고 n |
| build | 통과 / 실패 | … |
| .env 커밋 | 통과 / 실패 | … |
| 비밀 키 | 통과 / 실패 | 파일:줄, 종류 |
| git status | — | 브랜치, 앞섬 n, 변경 n, 새 파일 n |

마지막 한 줄: **"push 해도 됩니다"** 또는 **"고칠 것 n개: …"**
