# Liana Labs Landing

[![CI](https://github.com/LianaLabs/landing/actions/workflows/ci.yml/badge.svg)](https://github.com/LianaLabs/landing/actions/workflows/ci.yml)

Liana Labs 랜딩 페이지다. 프레임워크 없는 정적 HTML/CSS/JS 사이트로, 메인 페이지와 문의 페이지(`contact/`)로 구성된다.

## 구조

```
index.html          메인 랜딩 페이지
contact/index.html  문의 페이지
studio.css          전체 스타일
studio.js           메인 페이지 인터랙션 (지도 캔버스, 영상, 견적 미리보기)
contact/contact.js  문의 폼 (메일 초안 생성 방식, 서버 없음)
scripts/build.mjs   dist/ 복사 + 깨진 참조 검사 빌드
.openai/hosting.json 정적 호스팅 설정 (배포 디렉터리: dist)
```

이미지/영상/샘플 PDF 등 정적 에셋은 레포 루트에 있다. 빌드는 루트의 `html/css/webp/png/mp4/pdf` 파일과 `studio.js`, `contact/`를 `dist/`로 복사한다 (개발용 설정 파일은 복사하지 않음).

## 시작하기

요구 사항: Node.js 22 이상 (`.nvmrc` 참고), npm.

```bash
npm install
```

의존성을 설치하면 Husky가 pre-commit 훅을 활성화한다(`.husky/pre-commit`: lint-staged로 변경 파일 포맷/린트 + typecheck).

로컬 실행 (절대 경로 링크 `/contact/` 때문에 파일 직접 열기가 아닌 서버 실행 권장):

```bash
npm run dev   # python3 http.server, http://localhost:4173
```

## 검증 명령어

PR을 올리기 전에 로컬에서 전부 통과시켜야 한다. CI도 PR 생성 시 이 검증을 그대로 실행한다.

| 명령어                 | 설명                                                           |
| ---------------------- | -------------------------------------------------------------- |
| `npm run format`       | Prettier로 전체 파일 포맷팅                                    |
| `npm run format:check` | 포맷 검사 (CI에서 실패 조건)                                   |
| `npm run lint`         | ESLint 검사                                                    |
| `npm run typecheck`    | `tsc --noEmit` (JS + JSDoc, `strict`)                          |
| `npm run build`        | `dist/` 생성 + HTML 참조(`src`/`href`) 존재 검사               |
| `npm run check`        | 위 4개 검증(format:check, lint, typecheck, build) 한 번에 실행 |

## Git / PR 규칙

상세 규칙은 [AGENTS.md](AGENTS.md)를 따른다. 요약:

- `main`에 직접 커밋하지 않고 브랜치 + PR로 작업한다.
- 브랜치: `feat/`, `fix/`, `refactor/`, `ui/`, `docs/`, `chore/` 접두사 + 주제.
- 커밋 메시지: 한글 간결 요약 (50자 이내, 명사형 종결).
- PR 전 위 검증 명령어를 로컬에서 모두 통과하고, PR 본문의 검증 체크리스트를 채운다.
- CI(`format:check`, `lint`, `typecheck`, `build`)가 전부 녹색이어야 머지할 수 있다.
- `main`에 force-push하지 않는다.

## 빌드와 배포

```bash
npm run build   # dist/ 생성 (gitignore 대상, 직접 커밋하지 않음)
```

산출물 `dist/`가 정적 호스팅 대상이다 (`.openai/hosting.json`의 `static.directory`).

## 문의

lianalabs.admin@gmail.com
