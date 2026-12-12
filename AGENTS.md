# AGENTS.md — 이 레포에서 작업하는 AI 에이전트 규칙

이 문서는 이 레포에 적용되는 규칙의 기준이다. 여기에 쓰인 규칙(pre-commit, lint, format, typecheck, build, 브랜치/PR/리뷰 규칙)을 어기지 말고, 규칙을 바꿀 때는 이 문서와 관련 설정 파일, README를 함께 갱신한다.

## 프로젝트 개요

- Liana Labs 랜딩 페이지. 프레임워크 없는 정적 HTML/CSS/JS 사이트.
- 페이지: `index.html`(메인), `contact/index.html`(문의), `tools/`(브라우저 도구 카탈로그와 도구별 페이지), `blog/`(기술 글과 아티클). 스타일: 메인·문의는 `studio.css`, 도구는 `tools/shared/tools.css`, 블로그는 `blog.css`. 스크립트: `studio.js`, `contact/contact.js`, `tools/shared/`, `tools/features/`.
- 문의 폼은 서버 없이 `mailto:` 초안을 여는 방식이다. 백엔드를 임의로 추가하지 않는다. 중앙 도구 요청 게시판과 블로그 조회수는 별도 승인된 Supabase `public-content` 함수를 사용한다.
- 문의 페이지는 공통 헤더·푸터를 유지하면서 안내와 폼을 나란히 둔 전용 레이아웃을 사용하고, 좁은 화면에서는 한 열로 쌓는다.
- 정적 에셋(웹 이미지/영상/샘플 PDF)은 레포 루트에 둔다. 도구별 정적 페이지·스크립트·카탈로그 데이터는 `tools/`에 둔다. 요청 게시판은 `/tools/requests/`에 있다.
- 여러 요청이 이어지는 작업은 [`docs/work-plan.md`](docs/work-plan.md)에 요구사항, 상태, 검증, 다음 작업을 기록하고 주요 단위가 끝날 때 갱신한다.
- 블로그 글은 영어로 작성하고 출처가 있는 기술·제품 분석을 수동 검수 후 게시한다. 주 3편을 기본 배치로 하며 마지막 생성일과 경과 기간에 따라 `npm run blog:plan`이 필요한 초안 수와 분산 날짜를 제안한다. 자동 게시하지 않는다.
- `npm run build`는 공개 페이지의 SEO/GEO 메타와 JSON-LD를 보완하고 `dist/sitemap.xml`, `dist/robots.txt`, `dist/feed.xml`을 생성한다. 운영 도메인이 확정되면 `SITE_ORIGIN`을 설정한다. 주소·지역은 확인된 사업자 정보만 사용하고 좌표를 임의로 추가하지 않는다.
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
npm run verify:tools
npm run check:browser  # UI 변경 시 필수 (로컬 Chrome 필요, CI에서는 실행하지 않음)
```

- 하나라도 실패하면 원인을 고친 뒤 처음부터 다시 실행한다.
- pre-commit(Husky + lint-staged)이 커밋 시 변경 파일의 format/lint와 typecheck를 검사한다. 훅 검사를 우회(`--no-verify`)하지 않는다.
- CI(`.github/workflows/ci.yml`)는 PR 생성 시 `format:check`, `lint`, `typecheck`, `build`, `verify:tools`를 실행한다. 전부 녹색이어야 머지 가능하다.

## 코드 규칙

- 포맷/린트 기준은 설정 파일이 정한다 — 규칙을 끄거나 앱 소스를 임의로 ignore하지 않는다: `.prettierrc.json`, `eslint.config.js`, `tsconfig.json`(JS + JSDoc, `strict`), `.editorconfig`. 예외는 로컬 생성물 `.taste-skill/`과 원본 바이트를 보존하는 vendored helper `tools/assets/moments/lib.js`뿐이다.
- JS는 클래스나 번들러 없이 브라우저 전역 스크립트로 유지한다. 요소 조회 결과에 타입이 필요하면 JSDoc `@type` 캐스트로 표시한다.
- 새 정적 에셋이나 페이지를 추가하면 `scripts/build.mjs`의 복사 대상에 포함되는지 확인하고, 빌드의 참조 검사가 통과하는지 확인한다. `tools/`의 기능은 브라우저 안에서 처리하고 사용자 입력을 서버로 전송하지 않는다.
- 접근성 기준을 유지한다: 이미지 `alt`, 인터랙티브 요소의 `aria-*` 상태, 키보드 포커스 표시, `prefers-reduced-motion` 존중.
- 비밀 정보(`.env`, 키 파일 등)는 절대 커밋하지 않는다. `node_modules/`, `dist/`도 커밋하지 않는다 (`.gitignore` 확인).

## 필수 스킬 및 프로젝트 지침

- 페이지·컴포넌트·도구 UI를 새로 만들거나 시각적으로 수정할 때 `design-taste-frontend` 스킬을 먼저 읽고 따른다. 해당 스킬의 브라우저 렌더링·게이트 절차로 1440px과 390px을 확인한다.

## 디자인 게이트 우선 절차

디자인을 먼저 만들고 게이트로 검증하면 항목이 대량으로 나오고 라운드(3회)가 소진된다. UI 작업은 아래 순서로 게이트 기준을 구현 전에 적용한다.

1. **구현 전에 무장하고 기준을 읽는다.** 빌드 페이지면 `gate.mjs --start dist/index.html --root dist`로 게이트를 무장한 뒤, 스킬의 체크리스트(`design-taste-frontend`의 consistency/layout 항목)를 섹션 설계에 반영한다.
2. **사전 체크리스트로 섹션을 설계한다** (구현 전에 결정할 것):
   - 섹션 높이는 1~2화면으로 미리 정하고, 히어로는 첫 화면에 단독으로 들어간다. (의도적 예외는 아래 3번)
   - 스플릿 레이아웃의 두 번째 열은 전 섹션 공통 그리드 라인에서 시작한다.
   - 버튼은 기본 1종 + 보조 1종으로 제한하고 높이·라벨 크기를 맞춘다.
   - 본문 텍스트는 배경 대비 7:1 이상인 토큰을 쓰고, 포커스 링은 밝은 배경과 어두운 배경 양쪽에서 보이는 색으로 지정한다 (`currentColor` 단독은 어두운 버튼에서 바탕색과 같아 보이지 않는다).
   - 고정 요소(채팅·맨위로 버튼 등)가 스크롤 중 본문을 가리지 않도록 배치한다.
   - 히어로 첫 화면에는 검증 가능한 사실(장소·수치 등)을 1개 포함한다. 주소는 확인된 사업자 정보만 쓴다.
   - 폼 입력에는 보이는 `<label for>`를 연결한다.
3. **의도적 예외는 구현 전에 기록한다.** 고정 스크롤 히어로, 콘텐츠 높이의 데모 섹션 등 게이트 규칙과 의도적으로 충돌하는 설계는 `docs/work-plan.md`에 사유를 먼저 남긴다. 게이트 잔여는 이 기록과 함께 보고하며, 검사를 통과시키려고 디자인을 뒤틀거나 근거 없는 waiver를 늘리지 않는다.
4. **검증 순서:** 게이트 → `npm run check:browser` (1440/1024/768/390/320px, 핵심 인터랙션) → `npm run check`. 범위 내 FAIL은 수정하고, 범위 밖 FAIL은 사유와 함께 work-plan에 남긴다.

- 도구 추가·수정은 [`tools/README.md`](tools/README.md), 페이지 시작 위치·공통 UI는 [`DESIGN.md`](DESIGN.md), 블로그 운영은 `blog/EDITORIAL.md`를 기준으로 한다.
- 공개 요청 게시판·블로그 집계 기능은 [`docs/public-content-supabase.md`](docs/public-content-supabase.md)의 RLS, rate limit, 개인정보, migration/deploy 경계를 지킨다.
- 블로그 조사·작성에는 레포 스킬 [`.agents/skills/blog-writing/SKILL.md`](.agents/skills/blog-writing/SKILL.md)을 따른다. 공개 SNS는 주제 신호로만 쓰고, 사실은 발행 전에 1차 출처로 확인한다.
- 블로그 조사 글은 발행 시점의 1차 출처를 확인하고 링크를 남긴다. 근거 없는 최신 뉴스·통계·제품 지원 주장을 만들지 않는다. 블로그 초안은 사람의 검수와 수동 배포를 거친다.
- 작업 지침, 디자인 규칙, 도구 절차 또는 필요한 스킬이 바뀌면 이 문서와 관련 설정·테스트, `DESIGN.md`, `tools/README.md`, `README.md`를 함께 갱신한다. 외부 설치 스킬 자체를 임의로 수정하지 말고 레포 안에서 필요한 적용 규칙과 스킬 이름을 명시한다.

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
