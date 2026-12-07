# AGENTS.md — 이 레포에서 작업하는 AI 에이전트 규칙

이 문서는 이 레포에 적용되는 규칙의 기준이다. 여기에 쓰인 규칙(pre-commit, lint, format, typecheck, build, 브랜치/PR/리뷰 규칙)을 어기지 말고, 규칙을 바꿀 때는 이 문서와 관련 설정 파일, README를 함께 갱신한다.

## 프로젝트 개요

- Liana Labs 랜딩 페이지. 프레임워크 없는 정적 HTML/CSS/JS 사이트.
- 페이지: `index.html`(메인), `contact/index.html`(문의). 스타일: `studio.css` 한 파일. 스크립트: `studio.js`, `contact/contact.js`.
- 문의 폼은 서버 없이 `mailto:` 초안을 여는 방식이다. 백엔드를 임의로 추가하지 않는다.
- 정적 에셋(웹 이미지/영상/샘플 PDF)은 레포 루트에 둔다.
- 빌드 산출물은 `dist/` — 자동 생성 파일이므로 직접 편집하거나 커밋하지 않는다. 빌드 로직은 `scripts/build.mjs`.

## 검증 명령어 (PR 전 필수, 로컬에서 먼저 통과)

PR을 만들거나 원격에 푸시하기 전에 아래를 전부 실행해 통과시킨다. CI가 대신 검증해 줄 것을 기대하고 PR부터 올리지 않는다.

```bash
npm install          # 최초 1회, Husky pre-commit 활성화 포함
npm run format       # 포맷이 어긋나면 먼저 적용
npm run format:check
npm run lint
npm run typecheck
npm run build
```

- 하나라도 실패하면 원인을 고친 뒤 처음부터 다시 실행한다.
- pre-commit(Husky + lint-staged)이 커밋 시 변경 파일의 format/lint와 typecheck를 검사한다. 훅 검사를 우회(`--no-verify`)하지 않는다.
- CI(`.github/workflows/ci.yml`)는 PR 생성 시 `format:check`, `lint`, `typecheck`, `build`를 실행한다. 전부 녹색이어야 머지 가능하다.

## 코드 규칙

- 포맷/린트 기준은 설정 파일이 정한다 — 임의로 규칙을 끄거나 파일을 ignore 목록에 넣지 않는다: `.prettierrc.json`, `eslint.config.js`, `tsconfig.json`(JS + JSDoc, `strict`), `.editorconfig`.
- JS는 클래스나 번들러 없이 브라우저 전역 스크립트로 유지한다. 요소 조회 결과에 타입이 필요하면 JSDoc `@type` 캐스트로 표시한다.
- 새 정적 에셋이나 페이지를 추가하면 `scripts/build.mjs`의 복사 대상에 포함되는지 확인하고, 빌드의 참조 검사가 통과하는지 확인한다.
- 접근성 기준을 유지한다: 이미지 `alt`, 인터랙티브 요소의 `aria-*` 상태, 키보드 포커스 표시, `prefers-reduced-motion` 존중.
- 비밀 정보(`.env`, 키 파일 등)는 절대 커밋하지 않는다. `node_modules/`, `dist/`도 커밋하지 않는다 (`.gitignore` 확인).

## 브랜치 규칙

목적별 접두사는 필수다.

- `feat/<topic>` — 새 기능
- `fix/<topic>` — 버그 수정
- `refactor/<topic>` — 리팩터
- `ui/<topic>` — UI/스타일
- `docs/<topic>` — 문서만
- `chore/<topic>` — 의존성/설정/인프라

```bash
git checkout main && git pull --ff-only
git checkout -b feat/<topic>
```

## 커밋 규칙

- 메시지는 **한글 간결 요약**(명사형 종결), 50자 이내 권장. 본문은 필요 시 한글로 "무엇을/왜"를 설명한다.
- 단위 작업별 커밋으로 리뷰 가능한 크기를 유지한다. `wip`, `Changes` 같은 모호한 메시지는 금지.
- 자동 생성 파일(`dist/`)은 커밋에 넣지 않는다.
- 관련 변경만 스테이징한다(`git add -p`로 헝크 단위).

## PR 규칙

- 제목: 한글, 50자 이내, 브랜치 접두사 없이.
- 본문 필수 항목: **변경 내용**(what) / **배경**(why) / **검증** 체크리스트 / **영향도**.
- 검증 체크리스트에 위 로컬 검증 명령어와 결과를 빠짐없이 기록한다. UI 변경 시 스크린샷을 포함한다.
- PR 템플릿(`.github/pull_request_template.md`)을 사용한다.

## 머지 규칙

- `main`에 직접 커밋하지 않는다. 항상 브랜치 + PR.
- CI 전부 녹색 + 검증 체크리스트 완료 후에만 머지한다.
- Squash merge는 하지 않고 일반 머지(merge commit)를 권장한다.
- `main`에 force-push/rebase하지 않는다 (published 히스토리 보호). 되돌릴 때는 새 커밋(`git revert`)으로 한다.

## PR 리뷰 처리 규칙

- 모든 리뷰 스레드를 현재 브랜치 기준으로 먼저 검증한다.
- 코드/문서 변경이 필요한 지적이면 수정하고 검증한 뒤, **같은 스레드에 한글로 답글**을 남기고 resolve한다.
- 현재 코드가 이미 지적을 해결하고 있으면 추가 변경 없이, 증거와 함께 **한글 답글**을 남기고 resolve한다.
- 선택 사항이거나 변경이 불필요한 제안이면 구현하지 말고, 이유를 **한글로 댓글**로 남긴 채 스레드는 unresolved로 둔다.
- 리뷰를 만족시키기 위한 선택적 정리성 변경은 만들지 않는다. 한글 답글 없이, 또는 필수 수정이 남은 채 resolve하지 않는다.

## 금지

- `main`에 직접 커밋 / `main`에 force-push
- 검증 없이 PR 생성 또는 푸시
- 시크릿·`node_modules/`·`dist/` 커밋
- 미완성/작동하지 않는 코드 머지 (빌드가 통과해도 기능이 안 되면 안 됨)
- 설정 파일의 lint/format/typecheck 규칙을 무력화하는 변경 (필요하면 이 문서와 함께 근거를 남김)
