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
