# Liana Labs Landing

[![CI](https://github.com/LianaLabs/landing/actions/workflows/ci.yml/badge.svg)](https://github.com/LianaLabs/landing/actions/workflows/ci.yml)

Liana Labs 랜딩 페이지와 브라우저 도구 모음. 프레임워크 없는 정적 HTML/CSS/JS로 만든 메인 페이지, 문의 페이지(`contact/`), 도구 허브(`tools/`)다.

## 구조

```
index.html            메인 랜딩 페이지
contact/index.html    문의 페이지 (안내 + 반응형 메일 폼)
tools/index.html      브라우저 도구 카탈로그
tools/*/index.html    브라우저 도구 페이지
tools/requests/       중앙 공개 도구 요청 게시판
studio.css            전체 스타일
studio.js             메인 페이지 인터랙션 (지도 캔버스, 영상, 견적 미리보기)
tools/shared/         도구 허브·도구 페이지 공통 UI와 카탈로그 미리보기
tools/features/       브라우저 내 도구 기능
contact/contact.js    문의 폼 (메일 초안 방식, 서버 없음)
chat.js               채팅 위젯 (이메일 수집 후 대화, Supabase 연동 준비)
supabase-client.js    공개 Supabase URL/anon key와 Edge Function 호출기
supabase/functions/   채팅 및 공개 콘텐츠 Edge Functions
supabase/migrations/  Supabase 데이터베이스 변경
business-info.ts      사업자 정보 변수 (푸터 표시)
scripts/build.mjs     dist/ 복사 + 깨진 참조 검사
scripts/dev.mjs       로컬 개발 서버 (npm run dev)
scripts/check-browser.mjs 로컬 브라우저 검증 (npm run check:browser)
.openai/hosting.json  정적 호스팅 설정 (배포 디렉터리: dist)
wrangler.jsonc        Cloudflare 정적 자산 및 PR 미리보기 설정
```

도구 허브는 JSON 포매터, 단어 수 세기, 토큰 수 추정, 텍스트 변환·비교, QR 코드 생성, JSON·CSV·YAML 변환, Markdown 미리보기, 격리형 JavaScript 실행기, URL/Base64 변환, UUID·타임스탬프, 정규식 테스트, 문서 텍스트 추출을 제공한다. 도구는 입력을 Liana Labs 서버로 전송하지 않는다. 문서 추출은 DOCX·PPTX·XLSX·ODT·HWPX를 지원하며, 바이너리 HWP는 한컴오피스에서 HWPX 또는 DOCX로 저장한 뒤 처리한다. 토큰 카운터는 모델별 토크나이저가 아닌 추정치다.

`blog/`는 기술·제품 관련 영어 글을 게시한다. 공개 SNS는 주제 신호로만 활용하고, 발행 전 1차 출처를 확인해 독창적인 설명으로 작성한다. 작성 절차는 [레포 블로그 스킬](.agents/skills/blog-writing/SKILL.md)과 [편집 지침](blog/EDITORIAL.md)을 따른다. 글은 수동 검수·배포하며, `/feed.xml` RSS와 sitemap/robots 파일은 빌드에서 생성한다. Boyd를 글 저자로 표시하고 대략적인 브라우저 단위 조회수를 기록한다.

`/tools/requests/`는 답글과 작성일이 있는 중앙 공개 도구 요청 게시판이다. Supabase migration 적용과 `public-content` 함수 배포 절차는 [문서](docs/public-content-supabase.md)를 따른다. 주간 블로그 계획은 `npm run blog:plan`으로 확인한다. 기본 발행 배치는 주 3편이며, 마지막 생성 이후 경과 일수에 따라 필요한 편수와 날짜를 분산해 제안한다. 실제 운영 도메인이 확정되면 `SITE_ORIGIN`으로 배포 canonical, sitemap, RSS 주소를 덮어쓴다.

정적 에셋(이미지/영상/샘플 PDF)은 레포 루트에 있다. 빌드는 사이트 파일과 `tools/`를 `dist/`로 복사한다.
Cloudflare Wrangler는 `dist/`를 정적 자산으로 제공하며, `previews` 설정으로 PR 미리보기를 지원한다.

## 시작하기

Node.js 22 이상과 npm이 필요하다 (`.nvmrc` 참고).

```bash
npm install   # Husky pre-commit 훅 활성화
npm run dev   # http://localhost:4173 (절대 경로 링크 때문에 서버 실행 권장)
```

## 검증

PR을 올리기 전에 로컬에서 전부 통과시킨다. CI도 PR에서 같은 검증을 실행한다.

| 명령어                  | 설명                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `npm run format`        | Prettier 포맷팅 적용                                                                         |
| `npm run format:check`  | 포맷 검사                                                                                    |
| `npm run lint`          | ESLint 검사                                                                                  |
| `npm run typecheck`     | `tsc --noEmit` (JS + JSDoc, strict)                                                          |
| `npm run build`         | `dist/` 생성 + 참조 존재 검사                                                                |
| `npm run verify:tools`  | 도구 로직·sandbox·RSS·sitemap 스모크 테스트                                                  |
| `npm run blog:plan`     | 다음 블로그 초안 수와 권장 날짜 확인                                                         |
| `npm run seo:generate`  | 현재 빌드의 sitemap/RSS/robots 생성                                                          |
| `npm run check`         | 위 검증 4종 한 번에 실행                                                                     |
| `npm run check:browser` | UI 변경 시 로컬 Chrome으로 너비별 렌더·핵심 인터랙션 확인 (스크립트가 개발 서버를 자체 기동) |

포맷·린트 검사는 앱 소스 전체에 적용한다. 로컬 브라우저 검증 산출물 `.taste-skill/`과 원본 바이트를 유지해야 하는 vendored `tools/assets/moments/lib.js`만 검사 대상에서 제외한다.

## 작업 규칙

상세 규칙은 [AGENTS.md](AGENTS.md)를 따른다.
화면 설계는 [DESIGN.md](DESIGN.md), 브라우저 도구 추가는 [tools/README.md](tools/README.md)를 따른다.
여러 단계로 이어지는 작업의 진행 상태는 [docs/work-plan.md](docs/work-plan.md)에 기록한다.

- `main` 직접 커밋 금지 — 브랜치 + PR로 작업한다.
- 커밋 메시지는 한글 간결 요약으로 쓴다.
- CI가 전부 녹색이어야 머지할 수 있다.

## 배포

`npm run build`의 산출물 `dist/`가 정적 호스팅 대상이다.

## 문의

[문의 페이지](https://lianalabs.org/contact/)에서 메시지를 보내세요. (이메일: boyd@lianalabs.org)
