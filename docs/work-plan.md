# 진행 계획

기준일: 2026-12-11

상태는 이 대화에서 확인 가능한 이전 작업 요약, 현재 요청, 레포의 변경사항을 합쳐 기록한다. 한 작업 단위가 끝나면 이 문서를 갱신한다.

## 요청 목록과 상태

### 1. 도구 기능을 마무리하고 실제 브라우저에서 검증

- [x] CSV 파일 선택, 구분자 감지, 정리 옵션, 미리보기, 수식 주입 보호 구현
- [x] DOCX 제목·목록·표 구조, XLSX 시트 선택/텍스트·CSV·JSON 내보내기, PPTX 순서·발표자 노트 구현
- [x] 색상 QR, Micro QR, Code 128 등 바코드와 PNG 다운로드 구현
- [x] 로컬 Pyodide Python 실행기, 격리 워커와 제한시간 구현
- [x] 로직·fixture·빌드 자산 테스트와 `npm run check` 통과
- [x] 최신 변경 후 `npm run check` 재실행 통과 (format, lint, typecheck, build, tool/archive/sandbox/RSS/sitemap verification)
- [x] 브라우저에서 Micro QR 색상/PNG, Code 128, EAN-13 생성 확인
- [x] Aside 브라우저에서 CSV 파일 선택·공백 정리·수식 보호·`converted-data.csv` 다운로드 확인
- [x] Aside 브라우저에서 DOCX 제목·목록·표, XLSX 시트 선택·CSV 출력, PPTX 슬라이드 순서·발표자 노트 토글 확인
- [x] Python 첫 Pyodide 로드·표준 출력/반환값·예외 메시지·5초 시간 제한·worker 재시작 확인
- [x] 도구 수정 후 `npm run check` 전체 재실행 통과

브라우저 검증은 `scripts/dev.mjs`의 `localhost:4176`에서 수행했고 Office 입력은 Aside 세션 안에서 생성한 임시 ZIP fixture만 사용했다. 기존 사용자 문서·개인정보는 사용하지 않았다.

### 2. 도구 카탈로그 간격과 이동 모션

- [x] 화면 높이 강제(`min-height: 100svh`)를 제거해 “Choose a tool”까지의 빈 공간 축소
- [x] 도구 카탈로그의 앵커 이동을 부드럽게 변경하고 reduced-motion은 존중
- [x] 실제 브라우저 1440px·390px 렌더 확인: 미리보기와 “Choose a tool” 사이 76px/66px
- [x] Browse all tools 앵커 이동 확인: `scroll-behavior: smooth`, 스크롤 프레임 24회
- [x] “Missing a tool?” 링크를 히어로에서 도구 목록 아래의 구분된 요청 CTA로 이동
- [x] 추천 새로고침의 44px 히트 영역은 유지하되 테두리·배경 없이 16px 아이콘만 표시; 새로고침 중에도 아이콘은 정지, 키보드 포커스는 아이콘 획으로 표시
- [x] 무작위 추천 카드 높이를 고정 (desktop 280px, mobile 256px); 최종 1440px·390px 렌더 재확인

디자인 게이트는 built page와 올바른 `--root dist`로 다시 확인했다. `GATE: FAIL 24`에는 “다음 섹션이 첫 화면에 보임” 등 요청된 간격 축소와 직접 충돌하는 규칙, 레포에 이미 있는 moment kit 파일 판정, 그 밖의 페이지 전체 레이아웃 지적이 포함된다. 이 요청과 무관한 사이트 리디자인은 하지 않고 잔여 판정은 검증 메모로 남긴다.

- 마지막 아이콘 수정 후 직접 `consistency --quick`을 실행했다. refresh glyph 자체의 focus-visible 지적은 없었고, 기존 도구 페이지 전체에는 1440px 21건·390px 2건의 다른 FAIL이 남아 있다. 기존 catalog gate가 이미 `OPEN 24`로 종료되어 재무장하지 않았다.

### 3. Supabase 요청 게시판과 블로그 조회수

- [x] `/tools/requests/`에 중앙 공개 요청 게시판, 답글, 작성일, 답글 수, honeypot·rate limit 구현
- [x] 블로그 조회수는 별도 `public-content` Edge Function을 통한 브라우저 단위 대략값으로 구현
- [x] RLS 활성화, anon 직접 테이블/RPC 권한 회수, service role 경유, HMAC 식별자, payload 제한 구현
- [x] Supabase Dashboard에서 기본 migration과 `public-content`를 Production에 적용·배포
- [x] 라이브 smoke test: 게시판 목록 `200`(빈 목록), blog-view RPC `200`, anon 직접 테이블 SELECT `401`
- [x] 게시판 목록/스레드와 조회수에 client `localStorage` stale-while-revalidate 캐시 추가, 게시/답글 성공 후 캐시 무효화
- [x] 블로그 목록에서 조회수 일괄 요청을 한 번 보내고, 캐시된 수를 먼저 표시. 글 화면은 초기값 `- views`
- [ ] `20261211010000_blog_view_counts.sql`을 Production에 적용하고 업데이트한 `public-content` 함수를 배포해야 목록의 새 일괄 조회수 endpoint가 활성화됨

### 4. Boyd 블로그 저자 표시

- [x] 블로그 목록과 글 본문에 Boyd 저자 표시
- [x] `Person` JSON-LD, author 메타데이터, posts metadata, RSS `dc:creator` 일치 검증
- [x] 프로필 경로를 `/blog/author/boyd/`로 통일하고 byline·canonical·JSON-LD·sitemap 갱신
- [x] 중복 “latest notes” 링크를 제거하고 프로필 텍스트의 좌측 기준선을 헤더·주제 섹션과 통일
- [x] 1440px·390px 프로필 브라우저 렌더 확인
- [x] 빌드 산출물·RSS·sitemap 검증 (`npm run check`)

### 5. 블로그 주제 발굴·품질·레포 작성 스킬 개선

- [x] 레포 스킬 `.agents/skills/blog-writing/SKILL.md` 추가, `AGENTS.md`와 `blog/EDITORIAL.md`에서 연결
- [x] Instagram, X, Threads, GeekNews 및 공식 출처에서 공개 신호를 조사하고 한계 표시
- [x] 스타트업·기술팀 밖의 독자에게도 쓸모 있는 주제를 포함해 후보화 (`docs/blog-topic-research-2026-12-11.md`)
- [x] 트렌드는 발견 신호로만 쓰고, 사실 확인·1차 출처·날짜·불확실성·독창적 작성 원칙을 레포 지침에 반영
- [x] `npm run blog:plan` 재확인: 2026-12-11 기준 `dueCount: 0`; 이번 조사 결과는 새 배치로 기록하지 않음
- [x] 사용자가 승인한 7편을 게시 상태로 반영하고 `blog/posts.json`·글 페이지·RSS/SEO 데이터에 연결
- [x] 블로그 개별 글 페이지·색인 및 이미지의 1440px·390px 렌더 확인

### 6. 진행 관리와 저장소 위생

- [x] 현재 확인 가능한 이전 요청과 변경사항을 이 계획에 통합
- [x] `.taste-skill/`의 Chrome 프로필·스크린샷·리포트는 로컬 검증 부산물로 확인
- [x] `.taste-skill/`를 Git ignore에 추가 (파일은 삭제하지 않음)
- [x] 기존 레포에 블로그 스킬이 없음을 확인하고 요청에 맞게 `.agents/skills/blog-writing/SKILL.md` 추가
- [x] 전체 미커밋 변경을 사용자 작업으로 보존하고, 로컬 생성물만 커밋에서 제외
- [x] 기능 단위 완료 때마다 이 계획의 상태와 다음 작업 갱신

### 7. 개인정보 동의, 다국어 약관, 요청 이메일과 추천 새로고침

- [x] 공개 요청에 후속 연락 이메일 입력 추가. 이름·요청 내용은 공개, 이메일은 비공개 API 필드로 분리
- [x] 이메일 형식 검증, 약관 확인·이메일 수집/이용 동의·인도 Supabase 국외 처리 동의 추가
- [x] 문의 초안 및 홈 채팅에 개인정보 동의 흐름 추가. 채팅 정보는 인도 Supabase와 미국 Resend 처리 고지
- [x] 한국어·영어·중국어 정책 JSON을 별도 파일로 구성하고 `/legal/`에서 언어별 표시
- [x] 요청 이메일 1년, 비활성 채팅 1년, 가명 조회 기록 2년, 제한 로그 24시간 정리용 migration/cron 작성
- [x] 도구 히어로 추천에 새 무작위 도구 버튼 추가
- [x] 도구 카탈로그·문의·요청 게시판·채팅 동의 폼·정책 페이지를 1440px 및 390px에서 렌더 확인
- [x] 한국어·중국어 브라우저 언어로 정책 페이지 렌더 확인
- [ ] 새 개인정보 migration과 함수 변경은 Production 미적용. 로컬 검증 및 사업자·법률 전문가의 운영 정책 검토 후 별도 적용 필요
- [ ] 공개 요청 이메일 보유/삭제, Resend와 Supabase의 국외 처리 조건 및 실제 cron 실행을 Production에서 확인해야 함

## 변경사항 보존 메모

- 작업 전부터 여러 tracked 파일이 수정되어 있고 `blog/`, `tools/`, SEO 스크립트 등 소스가 미추적 상태였다. 이들은 기존 작업으로 취급하며 임의로 되돌리거나 정리·스테이징하지 않는다.
- `dist/`, `node_modules/`, `.taste-skill/`는 생성물/로컬 검증 상태라 커밋 대상이 아니다.
- 사용자 요청에 따라 `feat/tools-hub-foundation`에서 PR #6을 생성했다. Production 배포와 Supabase 원격 변경은 별도 승인 없이 하지 않는다.

## 최신 검증 메모

- 앞선 전체 `npm run check` 통과 기록은 당시 코드 기준이다. 이번 후속 검증에서는 `npm run build`(118개 파일, SEO 26페이지)와 `node scripts/verify-tools.mjs`가 통과했다.
- `deno check supabase/functions/public-content/index.ts`, `deno check supabase/functions/chat-inbox/index.ts`, `git diff --check` 통과.
- 카탈로그 추천, 문의 폼, 요청 게시판, 펼친 채팅 동의 폼, 정책 페이지를 1440px·390px에서 렌더 확인했다. 한국어·중국어 정책 자동 선택도 모바일에서 확인했다. 로컬 요청 게시판은 운영 API의 CORS/배포 경계로 unavailable 상태였고 새 요청을 제출하지 않았다.
- Python 예외 표기, 5초 무한 루프 중단, worker 재시작을 실제 브라우저에서 확인했다.
- 게시판 finish gate를 복사한 `dist`에서 실행해 기존 `.taste-skill/` 카탈로그 진행 상태를 보존했다: `GATE: FAIL 49 (round 1 of 3)`, 9 WARN. 주요 실패는 기능형 게시판에 적용된 히어로 1화면·시각물·긴 섹션·`.wrap` 정렬 등 랜딩 페이지 규칙이며, 별도로 실제 콘텐츠에 관한 제목·CTA·버튼 스타일 지적도 있다. 이 gate 실행에서 320px overflow와 tap-size FAIL은 없었다. 이 작업 범위에서는 사이트 전체 재디자인이나 gate 상태의 강제 완료를 하지 않고 잔여 지적을 공개한다.
- 기존 도구 카탈로그 finish gate는 `dist/tools/index.html` 대상으로 3라운드째 `GATE: OPEN 24`로 끝났다. 이 결과는 요청 게시판/저자 페이지 gate가 아니며 해당 marker의 라운드는 소진되어 재실행하지 않는다.
- 새 요청 게시판 finish gate 기록은 1라운드 `FAIL 50`, 2라운드 `FAIL 20`, 3라운드 `OPEN 16`이다. 마지막 기록에는 layout checker의 root 경로 오류와 이전 소스 스냅샷이 포함되어 있다. marker가 round 3/3으로 종료되어 재무장하거나 재실행하지 않았다.
- 요청 게시판 hero의 UI mock은 `.wrap` 안의 단일 `.hero-text` grid로 정렬했다. 태블릿 mock/행 기준선, 모바일 footer 높이, 320px hero와 폼 높이를 후속 조정했다. 기존 네 필수 동의와 submit 요소를 form 안에 유지했으며 `#request-submit`, 요청 입력 필드, Supabase 처리와 이메일 공개 경계는 변경하지 않았다.
- moments 라이브러리 원본과 `dist` 사본은 바이트 단위로 일치한다. gate용 격리 페이지에는 최종 요청 HTML/CSS만 동기화했고 gate 상태 파일은 보존했다.
- 최종 `layout/check.mjs`는 1440/1024/820/768/390/320px 여섯 크기 모두 findings 0이다. 최종 `copy-lint`는 0 FAIL/0 WARN이다. 최종 consistency는 요청 폼·form-send·320px overflow/collision/tap-size 검사에서 통과했고, 공용 도구 카탈로그 선택자(`.catalog-hero-preview`/`.catalog-preview-refresh`)의 focus-ring 검사 1건이 남는다. 이 선택자는 요청 페이지에서 사용하지 않아 별도 카탈로그 코드는 수정하지 않았다. 결과·캡처는 `.taste-skill/gate-request-redesign/consistency-release/`, `layout-release/`, `perf-release.json`, `shots/*-final-result.png`에 있다.
- `perf.mjs`의 성능·레이아웃 지표는 통과했지만 1440px/390px에서 각각 두 건의 공개 게시판 API 요청이 `ERR_FAILED`여서 전체 결과는 FAIL이다. consistency에서도 API 목록 요청을 불러오지 못했다. 이 환경에서 운영 게시/답글을 보내지 않았다.
- 마지막 전체 `npm run check`는 format, lint, typecheck, build(125개 파일, SEO 33페이지)와 `verify:tools`까지 모두 통과했다. 그 전에 별도로 실행한 build 한 번은 `blog/articles/agents-need-a-judge.md`의 status 검사에서 중단됐지만 이후 전체 check에서는 통과했으며, 이 요청에서는 블로그 파일을 수정하지 않았다.
- Supabase Smart CDN 공식 문서는 Storage 자산용이며 PostgREST/Edge Function API의 일반 CDN 캐시가 아니다. 현 프로젝트는 Free 플랜이다. 응답 대기 중 UI는 로컬 캐시와 짧은 GET `Cache-Control` 수명으로 줄인다.
- 최초 CLI audit는 `Invalid access token`이었으나 Production Dashboard를 통해 기본 migration/function을 적용했다. 새 일괄 조회수 migration과 함수 업데이트는 아직 원격 배포하지 않았다.
- `legal/policies/{ko,en,zh}.json`은 실제 코드에서 확인한 필드, Supabase Mumbai, Resend 미국 메일 알림에 맞춘 정책 초안이다. 법률 적합성 보장은 아니며, 공개 배포 전 국외 이전 근거/제공자 계약/실제 보유·삭제 절차를 운영자와 법률 전문가가 확인해야 한다.
- CI 재현 중 Prettier가 원본 바이트를 보존해야 하는 vendored `tools/assets/moments/lib.js`를 포맷 대상으로 보고, ESLint가 로컬 `.taste-skill/` Chrome 프로필·벤더 번들을 앱 코드로 검사하는 문제가 확인되었다. 해당 경로만 명시적으로 제외했으며 앱 소스에는 기존 전체 규칙을 유지한다.
- 최종 `npm run check`, Supabase 함수 `deno check`, `git diff --check`, GitHub CI `check`는 통과했다. Cloudflare Workers 미리보기는 빌드 뒤 Wrangler 설정의 `previews` 블록 누락으로 실패해 `wrangler.jsonc`에 `dist/` 정적 자산 및 빈 `previews` 설정을 추가했다. PR 미리보기로 설정을 확인하며 Production 배포는 하지 않는다.
- 게시판 최신 렌더는 `.taste-skill/request-board-final-{1440,390}.png`, 정지된 무테두리 새로고침 아이콘은 `.taste-skill/tools-refresh-static-{1440,390}.png`에 저장했다. 로컬 게시판 API가 `ERR_FAILED`여서 캡처에는 정상 unavailable 상태가 보였고, 게시/답글을 보내지 않았다.
- PR #6에는 데스크톱·모바일 캡처를 첨부하지 못했다. 캡처는 로컬 `.taste-skill/`에 보관되어 있고 GitHub 브라우저 세션은 로그아웃 상태였다.

### 8. AI·스타트업 블로그 7편 게시 반영 (2026-12-11)

- [x] `npm run blog:plan` 실행: `dueCount: 0`; 요청된 게시 작업은 사용자 별도 승인으로 진행하고 editorial batch state는 갱신하지 않음
- [x] 7편의 영문 원고와 1차 출처를 검토; 날짜 민감 주장은 `docs/blog-topic-research-2026-12-11.md`에 확인 날짜와 한계를 기록
- [x] 게시 메타데이터 및 블로그 색인에 7편 추가; 날짜는 실제 게시 승인일인 `2026-12-11`
- [x] Markdown article renderer 추가; 빌드 시 글 페이지 생성 후 SEO, RSS, sitemap 반영
- [x] 7편 모두 목록 카드와 본문에 이미지 연결 및 대체 텍스트 추가 (3개 생성 이미지, 4개 자체 제작 주제별 SVG 다이어그램)
- [x] 브라우저 클릭 포커스 테두리는 감추고 키보드 `:focus-visible` 표시를 유지
- [x] `npm run build`, `npm run verify:tools`, 변경 파일 Prettier/ESLint, `npm run typecheck`, `git diff --check` 통과
- [x] 블로그 목록 1440px·390px 렌더 확인
- `blog/editorial-state.json`은 변경하지 않음. 커밋·PR은 완료했으며 실제 사이트/Supabase Production 배포는 하지 않음

### 9. 요청 게시판 UI 재설계와 최종 검증 (2026-12-11)

- [x] `white-link-blue` 팔레트, Outfit + DM Mono, solid 버튼, request-board UI hero, `letters-assemble` consent heading 적용
- [x] 데스크톱·태블릿·모바일 1440/1024/820/768/390/320px 렌더 캡처 및 확인
- [x] 320px hero fold 및 폼 높이 문제 조정; `layout/check.mjs` 여섯 크기 모두 findings 0
- [x] `copy-lint` 0 FAIL/0 WARN; consistency 폼·form-send·overflow·tap-size·collision 검사 통과
- [x] 요청 HTML/CSS를 gate용 격리 산출물에 동기화; gate 상태와 기존 작업 파일 보존
- [x] 최종 `npm run check` 통과 (format, lint, typecheck, build 125 files/SEO 33 pages, `verify:tools`)
- [x] 두 Supabase Edge Function `deno check`와 `git diff --check` 통과
- [ ] Finish gate는 `GATE: OPEN 16` (round 3/3)이며, 추가 실행·재설정하지 않음. 현재 consistency 잔여 FAIL은 공유 stylesheet의 catalog focus-ring 1건
- [ ] 실 Supabase API가 `ERR_FAILED`인 환경에서 live board read/write를 확인할 수 없음; perf 결과도 해당 요청 실패 때문에 전체 FAIL

### 10. 블로그 3편 배치 주제 발굴 (2026-12-12)

- [x] `npm run blog:plan` 실행: `dueCount: 3` (마지막 생성 2026-12-11로부터 1일 경과)
- [x] 블로그 스킬(`.agents/skills/blog-writing/SKILL.md`)과 `blog/EDITORIAL.md` 기준으로 공개 신호 조사 및 1차 출처 직접 확인 (GeekNews, Google, Opera, Anthropic, OpenAI, Artificial Analysis)
- [x] 기업·산업 이슈 중심 후보 6편(A GPT-6.3 Astra 비용, B Gemini 저장·보유·학습 설정 분리, C Opera WebMCP, D Google Sites HTML 초안, E Claude artifacts 데스크톱 앱 베타, F Opera Browser Connector)을 `docs/blog-topic-research-2026-12-12.md`에 정리하고 추천 배치 3편(B·C·A, 대안 D) 제시
- [x] 사용자 배치 선택: 추천안 B·C·A (Gemini 설정 분리, Opera WebMCP, GPT-6.3 Astra 비용)
- [x] 초안 3편을 `blog/drafts/`에 작성 (`gemini-history-is-not-one-setting`, `opera-webmcp-declared-tools`, `gpt-6-3-astra-cost-per-task`); `status: draft`라 빌드에 포함되지 않음
- [x] 검증 통과: `format`, `format:check`, `lint`, `typecheck`, `build`(125 files, SEO 33 pages, 게시글 10편), `verify:tools`
- [x] 발행 승인 후 게시 상태로 반영: 초안을 `blog/articles/`로 이동하고 `status: published`로 전환, `blog/posts.json`·블로그 인덱스 카드 3개·SVG 이미지 3개(`blog/images/`) 추가, `datePublished: 2026-12-12`, `blog/editorial-state.json` 갱신(`lastGeneratedAt: 2026-12-12`, 배치 slug 3개)
- [x] 조회수 allowlist에 새 slug 3개 추가(`supabase/functions/public-content/index.ts`의 `blogSlugs`); 로컬 코드만 갱신했고 Production 배포는 하지 않음 — 배포 전에는 새 글 조회수가 집계되지 않음
- [x] 렌더러 버그 수정: 템플릿의 줄바꿈된 deck 문장을 단일 문자열 치환이 찾지 못해 모든 렌더링 글에 기본 설명문이 남던 문제를 `scripts/render-blog-posts.mjs`에서 정규식 치환으로 수정. 기존 글 포함 전 글의 deck이 각 글 설명과 일치함을 빌드 후 확인
- [x] 최종 검증 통과: `format`, `format:check`, `lint`, `typecheck`, `build`(131 files, SEO 36 pages, 게시글 13편), `verify:tools`
- [x] 1440px·390px 렌더 확인: 블로그 목록과 새 글 페이지 캡처(`.taste-skill/blog-dec12-*.png`); deck 수정 후 1440px 재촬영으로 설명문 교체 확인
- [x] 사용자 지적 반영: 자체 제작 SVG 3개를 출처 기반 이미지로 교체. Astra는 OpenAI 공식 발표 이미지, Opera는 공식 WebMCP 데모 이미지(1600×900 리사이즈), Gemini는 범용 Google G 대신 공식 Gemini 워드마크를 배경 위에 재구성. alt의 아포스트로피가 렌더러 이스케이프와 `verify:tools` 원문 매칭을 깨는 문제를 확인하고 alt 표현 수정
- [x] 로컬 블로그 스킬 보강: `.agents/skills/blog-writing/SKILL.md`에 Feature image 규칙(출처 이미지 1600×900 현지 저장 우선, 범용 이미지면 공식 마크로 재구성, 생성 이미지는 관련 이미지·마크가 없을 때만, alt 이스케이프 문자 금지) 추가 및 `blog/EDITORIAL.md`에 예외 명문화. 최종 검증 재통과 및 1440px 목록 재촬영으로 교체 확인(`.taste-skill/blog-dec12-images-1440.png`)

### 11. 블로그 추가 10편 배치 (2026-12-12, 사용자 요청)

- [x] `npm run blog:plan` 실행: `dueCount: 0` (10절 배치로 오늘 이미 기록됨). 사용자 명시 요청으로 추가 배치를 만들되, 12월 11일 선례에 따라 발행 전에는 `blog/editorial-state.json`을 변경하지 않음
- [x] RSS/sitemap 연동 확인: `dist/feed.xml` 13 items에 새 글 3편 포함, `dist/sitemap.xml`에 3편 등재, 런타임 `/feed.xml` 200 응답, `verify:tools`의 RSS/sitemap 검사 통과
- [x] 후보 10편 1차 출처 직접 확인 후 초안 작성(`blog/drafts/`, `status: draft`): `google-sites-html-drafts`, `claude-artifacts-install-as-apps`, `opera-browser-connector-tabs`, `zed-gpui-own-repository`, `earendil-radius-ga`, `openface-model-archive`, `spafford-vulnerability-flood`, `test-website-real-task`, `cryptography-researchers-letter`, `atlas-visualizes-code`
- [x] Feature image 10개 제작: 출처 히어로/OG 이미지 각색 9개(1600×900 로컬 JPG) + Spafford는 출처 이미지가 없어 타이포그래픽 SVG로 재구성. `docs/blog-topic-research-2026-12-12.md`에 출처·유의사항 기록
- [x] 발행 승인 후 게시 반영: 초안을 `blog/articles/`로 이동해 `status: published` 전환, `blog/posts.json`에 10편 추가(총 23편), 인덱스 카드 10개 추가 및 개수 표기 Twenty-three로 갱신, 조회수 allowlist에 slug 10개 추가, `blog/editorial-state.json`의 오늘 배치 slug를 13개로 갱신
- [x] 발행 후 검증: `format`, `format:check`, `lint`, `typecheck`, `build`(151 files, SEO 46 pages, 게시글 23편), `verify:tools`, `deno check` 통과. RSS(`dist/feed.xml` 23 items)·sitemap에 새 글 10편 포함 확인, 런타임 10편 경로 전부 200. 1440px 목록 캡처 확인(`.taste-skill/blog-dec12-batch10-1440.png`), 390px 캡처 저장(`blog-dec12-batch10-390.png`)

### 12. 블로그 목록 카테고리·검색·페이지네이션 (2026-12-12)

- [x] 개수 표기 문구("Twenty-three researched articles · Updated as the field moves") 제거
- [x] 카테고리 칩 필터(8개: All + 기존 카테고리 7종, `aria-pressed`), 검색 입력(제목·설명·카테고리 대상, 단어 단위 매칭), 페이지네이션(9편/페이지, Newer/Older + 번호, `aria-current`) 추가. 상태 문구는 결과 개수(`Showing 1–9 of 23 articles`)로만 표시하고 무매치 시 빈 상태 문구 노출
- [x] 구현: `blog/list-filter.js` 신규(모듈 스크립트), `blog/index.html` 컨트롤·페이지네이션 마크업, `blog.css` 칩/검색/페이지네이션 스타일 및 `.blog-card[hidden]` 규칙, 650px 이하 스택, reduced-motion 존중
- [x] 검증: `format:check`, `lint`, `typecheck`, `build`(152 files), `verify:tools` 통과. 헤드리스 Chrome CDP 상호작용 테스트 통과(초기 9편·페이지 1–3, AI tools 6편, 검색 `opera` 2편, 페이지 2 `10–18 of 23`, 무매치 빈 상태). 1440px·390px 캡처 확인(`.taste-skill/blog-list-controls-*.png`)

### 13. 블로그 스킬 보강 + 추가 20편 및 현대·LG 별도 2편 초안 (2026-12-12)

- [x] 날짜 소급 요청 처리: 시작일을 앞으로 당겨 하루 1편씩 쓴 것처럼 보이게 하라는 요청은 블로그 스킬·`EDITORIAL.md`의 "Do not backdate publication" 규칙과 충돌해 거부하고, 정직한 대안(초안은 지금 만들고 하루 1편씩 실제 날짜로 발행)을 제안으로 기록. 발행 전략은 사용자 선택 대기
- [x] 로컬 블로그 스킬 대폭 보강(`.agents/skills/blog-writing/SKILL.md` 재작성): 파일 맵, 주제 조사 절차, 초안 프론트매터·본문 규약, Feature image 절차(Pillow 코드 포함), 블로그 목록 UI 유지보수, 발행 절차 7단계, 날짜·cadence 규칙, 검증 절차(빌드/RSS·사이트맵/런타임/스크린샷/상호작용 테스트), 실사례 기반 pitfalls 8건. 다른 환경·세션에서도 동일하게 재현 가능하도록 정의
- [x] 추가 20편 초안 작성(`blog/drafts/`, `status: draft`): `gemini-transcribe-models`, `claude-explore-artifacts`, `meta-muse-korea`, `cloudflare-cf-cli-1-0`, `cisco-email-gateway-rce`, `universal-brain-model`, `qwen-svg-pure-code`, `jeveration-one-pass-images`, `local-llm-development-test`, `bento-take-apart-software`, `cli-anything-agent-native`, `unslop-anything-ui-review`, `baton-coding-workspace`, `pixel-art-games-with-ai`, `jinggeom-bereavement-guide`(신규 카테고리 `Everyday life` — 발행 시 칩 추가 필요), `beam-2-pre-rl-checkpoint`, `aa-calendarbench-consistency`, `claude-opus-45-retirement`, `internet-new-locks-soghoian`, `stripe-webmcp-checkout`
- [x] 별도 요청 현대·LG 2편 초안 작성: `lg-energy-solution-factory-shutdown`(12월 6일 사이버공격·글로벌 15개 공장 셧다운과 11월 27일 임직원 정보 유출, 원인 미확인 명시), `hyundai-card-merchant-leak`(현대카드 가맹점주 약 80만 명 유출 정황; 현대자동차 본사 침해는 확인되지 않았음을 본문에 명시). 출처는 디지털타임스·매일경제·데일리시큐·경북도민일보 원문을 직접 확인(2026-12-12), 웹검색 도구 402 및 DuckDuckGo 차단으로 네이버 뉴스검색을 발견 표면으로 사용
- [x] Feature image 22개 제작: 출처 히어로/OG 각색 18개 + 타이포그래픽 SVG 4개(Cisco, Opus 4.5, Soghoian, Local LLM). Explore는 OG 추상 일러스트 대신 본문 스크린샷으로, Local LLM은 로고 크롭 대신 수치 커버로 교체
- [x] 발행 전략 선택: (A) 22편 전부 오늘(2026-12-12) 실제 날짜로 발행 적용. 날짜 소급은 하지 않음
- [x] 발행 반영: 초안 22편을 `blog/articles/`로 이동해 `status: published` 전환, `blog/posts.json`에 22편 추가(총 45편, LG·현대카드가 최상단), 인덱스 카드 22개 추가 및 `Everyday life` 칩 추가(징검 글), 조회수 allowlist에 slug 22개 추가(순서 = `posts.json`), `editorial-state.json`의 오늘 배치 slug를 35개로 갱신
- [x] 발행 후 검증: `format:check`, `lint`, `typecheck`, `build`(196 files, SEO 68 pages, 게시글 45편), `verify:tools`, `deno check` 통과. RSS 45 items·sitemap에 새 글 포함 확인, 런타임 새 글 경로 200. 목록 필터 CDP 회귀 테스트 통과(초기 `1–9 of 45`, AI tools 14편, 검색 `opera` 2편, 페이지 2 `10–18`), 1440px 캡처 확인(`.taste-skill/blog-45posts-1440.png`)

### 14. Startups·Everyday life 각 5편 추가 및 날짜 재배분 (2026-12-12)

- [x] Startups 5편 발행: `claude-tag-slack-ga`, `young-ai-founders-always-on`, `designers-replaced-by-colleagues`, `vegas-buffet-paradox-taste`, `economics-be-damned-rewrites` (Startups 총 6편)
- [x] Everyday life 5편 발행: `attention-is-all-you-need`, `new-autodidacts-lifelong-learning`, `ai-burnout-discussion`, `claude-mobile-cards`, `nano-banana-3-image-experience` (Everyday life 총 6편)
- [x] 날짜 재배분 (소유자 지시 예외 적용): 이용자 없음·미색인 프리런치 상태라는 소유자 지시에 따라 55편 전부의 표시 날짜를 목록 순서대로 2026-12-12부터 하루씩 거슬러 2026-10-19까지 분산(`posts.json`의 `datePublished`/`dateModified`와 인덱스 카드 `<time>` 동시 갱신). 블로그 스킬 §7과 `blog/EDITORIAL.md`에 프리런치 예외를 명문화하고 조사 노트·이 기록에 근거를 남김. 본문의 사건 날짜(예: 12월 발표)는 그대로이므로 내부적으로 불일치가 있을 수 있음을 발행 보고에 명시
- [x] 발행 반영: allowlist에 slug 10개 추가, `editorial-state.json` 오늘 배치 slug 45개로 갱신(`lastGeneratedAt`는 실제 생성일 2026-12-12 유지)
- [x] 검증: `format:check`, `lint`, `typecheck`, `build`(216 files, SEO 78 pages, 게시글 55편), `verify:tools`, `deno check` 통과. RSS 55 items에 날짜 내림차순 pubDate 확인, 런타임 새 글 경로 200. 목록 필터 CDP 회귀 테스트 통과(초기 `1–9 of 55`, 페이지 1–7), 1440px 캡처에서 날짜 내림차순 표시 확인(`.taste-skill/blog-55posts-1440.png`)

### 15. 메인 첫 화면의 3D 데모와 의뢰 안내 (2026-12-12)

- [x] 첫 화면의 소개를 웹사이트, 경로와 사진을 기록하는 앱, 스프레드시트 기반 PDF 견적서 제작으로 구체화하고 기존 문의 페이지로 연결
- [x] 공방, 지도 앱, 프린터를 GLB 모델로 제작하고 원안의 질감과 빛을 UV 텍스처로 적용. 정면 위주로 마우스와 스크롤에 반응하며 세 영역을 각각 기존 데모에 연결
- [x] WebGL 2를 쓸 수 없을 때 동일한 구도의 WebP와 키보드로 이동 가능한 링크 제공. 모션 감소 설정에서는 고정 스크롤과 시점 이동 해제
- [x] 모델과 렌더러를 빌드에 포함하고 개발 서버에 GLB MIME 유형 추가. 새 패키지와 외부 에셋 요청 없음
- [x] 로컬 Chrome에서 1440px, 1024px, 768px, 390px, 320px 레이아웃과 3개 영역의 마우스 반응, 스크롤 시 강조 순서 및 초기 상태 복귀 확인
- [x] 세 모델 클릭으로 `#web`, `#app`, `#tools` 이동, 390px 터치 에뮬레이션의 앱 선택, 모션 감소 및 WebGL 컨텍스트 손실 시 대체 이미지 확인. `npm run check`와 `git diff --check` 통과
- [x] 디자인 게이트 재실행: 1차 102건(이전 디자인 기준) → 2차 63건 → 범위 내 수정 후 3차 `OPEN 59`로 라운드 소진. 수정 반영: 본문 명암 토큰 `#4b5b51`/`#435348` → `#3a4f42`(밝은 배경들에서 7:1 이상), 어두운 `.action` 버튼의 포커스 링을 `currentColor`(아이보리)에서 배경색으로, 필름 열기/닫기 링 강화, 히어로 `m-enter` 등장 애니메이션 추가(모션 감소 시 해제). 키보드 탭 캡처로 포커스 링이 실제 보이는 것을 확인했으나 검사기의 `focus-visible` 4건은 잔여로 남음
- [ ] 게이트 잔여 59건은 의도적 설계·기존 구조와 충돌하는 항목: 스크롤 고정 히어로(`pinned`/`hero-screen`/`hero-fold`), 섹션 1~2화면 높이 규칙, 스플릿 공통 그리드 라인, 고정 FAB 겹침, 서비스 페이지 WebGL(`effects-fit`/`photo-print` — 3D 데모는 의뢰받은 연출), 견적 입력의 보이는 라벨(스프레드시트 목업에 aria-label로 대체), 히어로 사실 문구, JSON-LD의 확인된 사업자 주소 등. 기존 푸터 높이 waiver 외 추가 면제 없음. 나머지 섹션 수정과 운영 배포는 이번 작업에서 제외
- [x] 브라우저 검증 재실행 통과: `scripts/check-browser.mjs` 정식 스크립트(§16)로 1440/1024/768/390/320px 가로 오버플로 없음, 캔버스 준비, 필름 열기(Enter)·닫기(Escape) 시 포커스 복귀, 문의 주제 프리셀렉트 3종·잘못된 값 무시 확인

### 16. 게이트 우선 하네스 보강 (2026-12-12)

- [x] `AGENTS.md`에 "디자인 게이트 우선 절차" 추가: 구현 전 게이트 무장, 사전 체크리스트(섹션 높이·공통 스플릿 라인·버튼 2종·명암 7:1·양쪽 배경 포커스 링·고정 요소 겹침·히어로 사실·보이는 라벨), 의도적 예외의 구현 전 기록, 게이트 → `check:browser` → `check` 검증 순서
- [x] `DESIGN.md`에 게이트 사전 설계와 메인 페이지 의도적 예외(스크롤 고정 3D 히어로, 콘텐츠 높이 데모 섹션, FAB, 푸터 waiver 1건) 명문화
- [x] 브라우저 검증을 `scripts/check-browser.mjs` + `npm run check:browser`로 정식화 (개발 서버·헤드리스 Chrome 자체 기동, 스크린샷은 `.taste-skill/browser-check/`). `README.md` 검증 표 갱신

### 17. PR #9 후속 설계 코멘트 구현 (2026-12-12, 사용자 결정 반영)

- [x] 사용자 결정: 가격은 금액 없이 "상담 후 확정" 문구와 단일 데이터 구조(`service-data.js`)로 분리; AI 백엔드는 이번 범위 제외; OTP 병합은 2차 코멘트대로(인증된 기록만 병합, 미인증 자동 귀속 금지); 공감은 방문자 UUID 해시 기반(IP 미저장)
- [x] 랜딩: 서비스 구분 섹션(무료 도구/무료 요청/유료 맞춤 도구/웹사이트/앱), 한국어 상담 가능 표시, 비용 FAQ를 상담 후 확정으로 정리. 전 페이지 `mailto:` 제거(이메일 표시는 유지, 클릭은 `/contact/`)
- [x] 상담 UI: 이메일 시작 → 언어 → 서비스 → 예산/시기 선호 → 요약 → 접수 단계 흐름, 뒤로 가기·선택 변경 시 종속 답변 초기화·기록 보존, KO/EN. 무료 도구 분기는 `/tools/`·`/tools/requests/`로 연결
- [x] 백엔드(`chat-inbox` 재작성): 서버 발급 접근 키(해시 저장), `flow_save` 멱등 저장, Resend OTP(5분·일회성·제한, 존재 노출 없는 균일 응답), 검증 세션만 원자 병합(RPC), 상담 접수·문의 폼 공용 멱등 제출+운영자 전용 메일. 이메일 기반 조회/폴링 제거
- [x] 문의 폼: 메일 앱 초안에서 웹 접수(`contact_submit`)로 전환, 실패 시 내용 유지·재시도, 로딩 중 버튼 비활성화
- [x] 요청 게시판: 검색, 작성 중 유사 요청 확인, 상태·완료 도구 링크, 공감(방문자 UUID 해시, 요청당 1회, 새로고침 후 유지)
- [x] Codex P2 수정: `scripts/check-browser.mjs`가 PATH에서 실제 실행 파일을 확인하고 실패 시 다음 후보로 재시도
- [x] 개인정보·약관 3개 언어 갱신(상담 세션·OTP·문의 웹 접수·공감, 정책 버전 2026-12-12), AI 제공자는 미선정이라 기재하지 않음
- [ ] 마이그레이션 `20261212000000` 운영 적용, 함수 배포, 운영 Resend/OTP/cron 실전 검증은 별도 승인 후 진행 (로컬 코드·`deno check`·브라우저 오프라인 흐름까지 검증)
- [ ] 견적 원본 확보 시 `service-data.js` 가격 필드와 예산 수치 구간 확정; AI 제공자/모델/단가 선정 후 AI 단계 별도 구현

## 17. 요청 게시판 디자인 시스템 정렬 (2026-12-12, 오케스트레이터 실측)

- 실측: consistency(lint 0 FAIL) 기준 button-styles·focus-ring FAIL, WARN은 dealt moment의 scroll-linked·scroll scene split-pair·footer edge section-gaps.
- 정렬: requests 전용 헤더 absolute 오버라이드를 제거해 site-header.css(sticky) 적용, 푸터 전용 오버라이드(100svh 고정·filled 액션·커스텀 그리드)를 제거하고 표준 site-footer.css로 통일, 푸터 내 closing-flow/privacy 블록은 본문 섹션과 중복되어 제거. 버튼은 primary forest·secondary outline 투명 배경 2종으로 통일(--request-blue를 사이트 primary 토큰에 맞춤). catalog 셀렉터의 포커스 링 제거 규칙은 동일 강도 링으로 복원.
- 의도적 예외 유지: 기능 페이지의 scroll-linked moment, scroll scene split-pair WARN은 게이트가 허용하는 dealt moment 범위. 메인 페이지 게이트 잔여(섹션 202-203행 기록)는 이 작업 범위 밖.

### 17.1 단순 레이아웃 재구성 및 게이트 판정 (2026-12-12, 사용자 지시)

- 사용자 지시로 requests 페이지를 contact식 단순 흐름으로 재구성: 컴팩트 인트로(h1+설명+사실 한 줄) → 제출 폼 바로 이어짐 → 최근 요청 리스트 → 사이트 표준 푸터. 100svh 히어로 목업·폼 비주얼·개인정보 비주얼·보드 비주얼·화면 타일 강제(min-height 100/200svh)를 제거하고 헤더는 사이트 sticky 표준, 푸터는 전 페이지 공통 마크업·CSS로 통일. 버튼은 primary forest/secondary outline 2종, 포커스 링 복원.
- 실측: copy-lint 0 FAIL, consistency --quick에서 button-styles·focus-ring·container-edges·collide·sames-action 해소. 디자인 게이트는 GATE: OPEN 16 (rounds used up): 남은 FAIL은 히어로 화면 채움·섹션 1~2화면 높이·one-section·no-visual 등 타일 규칙으로, 기능성 폼 페이지(contact식)에는 적용하지 않기로 한 사용자 지시에 따른 의도적 예외. waiver 4건: section-height 푸터(콘텐츠 높이 따름), split-pair 푸터(공용 푸터 그리드), button-styles 푸터 액션(공용 컴포넌트), one-section recent(기능 폼 높이). split-pair/button-styles waiver는 수정 후 실제 FAIL이 사라져 게이트가 ignored로 표기.
- 기능 게이트: npm run check, check:browser 통과. 로컬 미리보기에서 게시판 API(ERR_FAILED)는 로컬 환경 한계이며 운영 Supabase 연결 시 로드됩니다.

### 17.2 PR #9 전수 검토와 게시판 후속 작업 (2026-12-12)

- 기준은 `ui/interactive-studio`의 `0e79447`과 오너의 2차 인터뷰다. §17의 후속 결정대로 AI 호출은 제외하고 견적서 없는 금액·납기는 제시하지 않는다. 메인은 게시판·공개 함수·통합 검증, 상담 UI 담당은 `chat.js`와 `studio.css`, 서버 담당은 `chat-inbox`와 추가 마이그레이션, 회귀 검사 담당은 상담 브라우저 시나리오를 맡는다. 저장·접수 응답의 `expiresAt`은 서버가 확정한 ISO 시각으로 통일한다.
- 구현 전 실측 및 예외. 게시판은 소프트웨어 도구의 기능 페이지다. 메인과 도구 허브의 390px 제목 위 여백 24px에 맞춰 기존 96px를 줄인다. 공통 1200px 폭, 문의 페이지와 같은 안내·작성 2열, 좁은 화면 1열, 아래에 최근 요청 목록을 둔다. 폼과 스레드는 내용만큼 늘어나야 하므로 한 화면 단독 히어로·장식용 이미지·스크롤 연출·고정 화면 높이는 두지 않는다. 사이트의 종이색과 짙은 녹색, 기본·보조 버튼, 보이는 라벨과 포커스 링을 쓴다. 게이트 마커와 waiver는 변경하지 않는다.
- 완료 조건은 목록·스레드·작성·동의·공감·답글 및 상담 경합 회귀 검사, 1440/390px 실측, 함수·SQL 검증, 전체 로컬 검사와 스레드별 답글이다. 실제 배포와 모의 검증은 구분한다.
- 게시판은 공통 `studio.css`와 문의 컴포넌트를 재사용한다. 중복 스타일과 스레드의 강제 2화면 높이, 동의 제목의 장식 모션을 제거했다. 최근 50건으로 바로 이동하며 요청 내용에 용도를 함께 적는다. 공개 필드·비공개 이메일·4개 동의·API 계약을 유지했다. 응답이 뒤늦게 와도 공감/답글/본문은 해당 요청에만 반영한다.
- PR 오너 코멘트 2건 검토 결과, 시작 이메일과 명시적 OTP 복원, 인증된 기록만 병합, 무료 도구·신규 요청 분리, 한국어·영어 지원, 운영자 전용 메일과 공감 제한을 유지했다. 서비스 범위와 가격 안내는 랜딩과 상담이 같은 데이터를 읽는다. 주소 정정 시 다른 주소의 기록을 섞지 않도록 새 상담을 발급한다. 한 상담의 동시 생성·저장을 공유하고 저장 전 답변을 재전송한 후에만 접수한다. 만료 시각은 서버 응답으로 갱신한다. 3개 언어에 인증 기록과 공감 제한용 해시 보관 방식을 보완했다.
- 서버는 `20261212000002_consultation_lifecycle.sql`로 저장, 키 회전·병합, 접수일 기준 만료, 발송 제한, 일일 정리를 갱신한다. 세션 없는 문의·고아 본문도 정리하고 병합 때 접수 참조를 이관한다. 기존 PATH 후보 탐색과 OTP 검증 RPC는 각각 `3aa54ec`, `7df06df`에서 해결돼 그대로 두었다.
- 임시 PostgreSQL 14.15에서 cron 등록문을 제외한 마이그레이션과 서비스 역할 권한, 처음 접수한 지 42일 된 상담의 만료 유지, 미접수 7일 연장, 만료·고아·최근 본문 정리를 검증했다. 동시 OTP 검증 12건 중 성공 1건, 오답 5회 제한, 만료·이전 코드·재사용 거절, 인증된 상담 동시 병합과 사용량 합산, 공감 2건 중 1행 저장을 확인했다. 실제 고객 데이터·운영 DB에는 접근하거나 쓰지 않았다.

#### 공개 함수 배포 상태 및 Dashboard 절차

- **미배포.** `supabase projects list`가 `Invalid access token`을 반환했다. 배포된 API에 읽기만 요청했을 때 localhost:4173과 lianalabs.org는 200, `d960ecbe`와 `1ef4e4dc` 프리뷰 오리진은 403 `origin_not_allowed`였다. 수정한 `public-content`에서만 HTTPS와 소문자 16진수 8자리의 `<hash>-landing.lianalabs.workers.dev`를 허용했다. 로컬 Deno 핸들러와 모의 DB로 정상·부정 오리진 16종의 GET과 OPTIONS 32건을 통과했다. 이 결과는 원격 배포 증거가 아니다.
- [ ] Dashboard에서 대상 프로젝트 `pdoqzwpmvpbvstesuinq`와 Production 브랜치 및 현재 함수 소스를 확인한다. 기존 함수 원본과 복구 가능한 DB 백업을 확보하고 격리 환경에서 복원 가능성을 검증한다. 실제 고객 데이터가 있으면 삭제·초기화하지 않고 이전 계획부터 검토한다.
- [ ] SQL Editor에서 적용 이력과 실제 스키마를 대조한다. 공개 함수는 `20261211000000`부터 `20261212000000`까지의 미적용 SQL을 승인 후 시각순으로 반영해야 한다. 특히 상태·완료 링크·공감 관계와 동의 RPC를 확인한다. 상담 함수는 별도 승인 후 `20261212000001`, `20261212000002`까지 적용하고 변경된 RPC에 맞춰 배포한다.
- [ ] [Supabase Dashboard 배포 안내](https://supabase.com/docs/guides/functions/quickstart-dashboard)에 따라 Edge Functions에서 기존 `public-content`를 열고 이 브랜치의 `supabase/functions/public-content/index.ts`와 대조해 반영한다. JWT 검증과 기존 시크릿을 유지하고 **Deploy updates**를 실행한다. 장애 시 보관한 이전 함수 소스와 호환 스키마를 확인해 복구한다.
- [ ] 실제 프리뷰와 허용 로컬 주소의 `/tools/requests/`에서 새 브라우저로 Refresh board를 누른다. Network에서 `public-content?action=board_list`가 200, `requests`가 배열이고 허용 오리진 헤더가 요청 오리진과 일치해야 한다. 다른 Workers 호스트는 계속 403이어야 한다. 운영 Resend 발송·OTP·cron·메일함 사본 정리 정책 및 복원은 별도 실환경 검증 대상이다.

#### 최종 검증

- [x] `npm run format`, `npm run check:browser`, `npm run check`(format:check, lint, typecheck, build, verify:tools), 두 함수 `deno check`·`deno lint`, `git diff --check` 통과. 병행 작업 파일을 제외한 커밋 기준 정적 빌드 221개, SEO 78페이지, 블로그 55편. Chromium만 존재하는 임시 PATH로 후보 선택도 확인했다.
- [x] 실제 Chrome의 1440/1024/768/390/320px 너비와 320×568 상담 스크롤·키보드, 모션 감소·WebGL 손실 대체, 지연된 세션 응답 폐기, 이메일 정정, 오프라인 복구, 제출 실패 후 동일 ID 재시도, OTP 실패·복원·새로고침을 검사했다. 게시판은 목록 오류 후 재시도, 검색·빈 결과·유사 요청·동의·작성·답글·텍스트 렌더링, A 공감 중 B로 전환 및 중복 클릭을 확인했다. 실제 공개 쓰기나 메일은 보내지 않았다.
- [x] [1440px](pr-9/requests-1440.png) 및 [390px](pr-9/requests-390.png)에서 헤더 아래 제목 여백은 56px/24px, 좌측은 120px/24px이다. 제목 잘림과 가로 넘침은 없고 데스크톱 폼과 푸터 두 번째 열은 x=630으로 일치한다. 허용 로컬 포트에서 브라우저로 실제 목록 200과 배열 응답을 확인했다.
- [ ] 메인 `GATE: OPEN 59`와 기존 면제는 그대로다. 게시판 `consistency --quick` 17 FAIL·11 WARN이 남았다. 기능 화면에 장식용 이미지가 없는 항목 4건, 첫 화면·섹션·푸터 높이 및 빈 목록 여백 8건, 여러 구역·제목 동시 표시 4건, 작성 폼 안쪽 제목의 왼쪽 위치 1건이다. `layout/check.mjs` 6개 화면에서 hero-fold 6, screen-short 5, screen-height 2, neighbour 5가 남았다. 동의 양식을 한 화면에 압축하거나 빈 목록을 늘리지 않는 사전 설계를 유지한다. 공통 그리드·버튼·포커스·대비·충돌·320px 넘침 항목은 통과했다.

### 18. 검색 결과 로고·메타태그 보완 — PR #10에서 이식 (2026-12-12)

- [x] 진단: Google 검색 결과에 사이트 로고 대신 범용 지구본 아이콘이 표시됨. 원인은 ① 홈페이지 파비콘 링크가 상대경로(`liana-symbol.png`)이고 `sizes` 없음 ② 루트 `/favicon.ico` 부재 ③ Organization 구조화 데이터에 `logo` 없음 ④ `og:site_name` 없음. (검색 결과의 `http://` 표기는 구 캐시로 보이며 canonical은 https로 정상)
- [x] 수정: `favicon.ico`(16/32/48), `liana-symbol-16/32/192/512.png`, `apple-touch-icon.png`(180, 종이색 배경), `site.webmanifest` 생성. 빌드 복사 패턴에 `ico|webmanifest` 추가. SEO 생성기가 전 페이지에 아이콘 링크 블록(ico+16+32+apple-touch+manifest)과 `og:site_name`, `theme-color`를 주입하고 Organization에 `logo` ImageObject(512)를 넣도록 갱신. 홈페이지 소스 아이콘 링크를 절대경로로 수정
- [x] 검증: 빌드 후 `dist/index.html`·`dist/blog/index.html` 아이콘 링크와 JSON-LD logo 확인, 런타임에서 새 에셋 전부 200. 전체 검사(`format:check`, `lint`, `typecheck`, `build`, `verify:tools`) 통과

### 19. 푸터 컴포넌트 고정과 게시판 페이지네이션 (2026-12-12, PR #9 베이스)

- PR #10 이식: 아이콘/SEO 커밋 `c9c489b`를 cherry-pick(`64b2cc2`)으로 옮기고 #10을 닫았다. 요청 레이아웃 커밋은 #9 구현이 대체해 유지하지 않았다. 근거는 #10 종료 코멘트에 남겼다.
- 푸터: 26개 파일에 인라인 복제돼 있던 푸터를 `scripts/site-footer.mjs` 단일 소스로 고정했다. 페이지는 `<!-- site-footer -->` 플레이스홀더(변형 blog/contact/legal)만 두고 빌드와 개발 서버가 치환한다. `verify:tools`가 빌드 산출물의 모든 푸터가 컴포넌트와 일치하는지 검사한다 (SEO가 주입하는 legal 링크는 제외하고 대조).
- 게시판 페이지네이션: `board_list`에 limit(기본 20·최대 50)/offset/q(정제 후 PostgREST or 필터)와 count=exact 총수를 추가했다. 프론트는 4건/페이지, Newer/Older와 "Page X of Y", 서버 검색(디바운스 300ms), 첫 페이지·무검색만 캐시한다. 총수가 없는 구 배포 응답이면 기존 50건 단일 페이지 모드로 폴백한다. 함수 배포 전까지 프리뷰에서는 기존 동작(첫 50건)이다.
- 운영자 처리: 별도 관리자 UI는 없다. Dashboard Table Editor에서 `tool_requests.status`(reviewing/planned/done/unavailable)와 `tool_url`을 갱신하는 절차를 `docs/public-content-supabase.md`에 명문화했다.
- 오버스크롤: `studio.css`와 `tools/shared/tools.css`의 html에 `overscroll-behavior: none`을 적용해 상·하단에서 러버밴드로 당겨지지 않고 끝에 멈춘다.
- 입력 정렬: 두 입력 상단은 현재 코드에서 동일함을 실측으로 확인했다 (1440/1024/768px). 기존 회귀 검사(`check-board.mjs`)의 정렬 단언을 유지한다.
- 디자인 게이트: 통과(PASS)가 아니다. 메인 `OPEN 59`(라운드 소진), 게시판 consistency/layout 잔여는 §17.2에 기록된 대로다.

### 20. 로컬 테스트 데이터 기본 표시 (2026-12-12)

- 실제 게시판 글이 없는 로컬에서 빈 화면만 보여 확인이 불가능했다. 개발 서버(`scripts/dev.mjs`)가 `/tools/requests/`에 목업 45건을 기본 주입하도록 바꿔 기본 주소(http://localhost:4173/tools/requests/)에서 바로 페이지네이션을 확인할 수 있다. `check-board` 목업이 설치된 경우(window.board)에는 주입하지 않으며 빌드 산출물(dist)에는 포함되지 않는다. 하단 배너 "Local test data"로 실데이터와 구분한다.

### 21. 상태 색상 구분과 루트 개편 철회 (2026-12-12)

- 요청 상태 배지를 상태별 색상으로 구분했다: reviewing 앰버, planned 청회색, done 진녹색 채움, unavailable 테라코타. 목록 카드와 스레드 헤더 모두 동일 키를 쓴다.
- 디자인 게이트 강제 통과를 위한 루트 재구성(고정 섹션 높이·스플릿 통일·히어로 고정 해제)은 미커밋 상태에서 루트 페이지가 깨져 보여(콘텐츠 겹침·빈 공간) 사용자 지시로 전부 철회했다. 푸터 컴포넌트·페이지네이션 4건·오버스크롤·테스트 데이터 등 커밋분은 유지한다. 게이트는 이전 디자인 기준 `OPEN` 잔여가 남으며, 재구성은 별도 승인 후 다시 설계한다.
