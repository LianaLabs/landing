# Liana Labs Landing

[![CI](https://github.com/LianaLabs/landing/actions/workflows/ci.yml/badge.svg)](https://github.com/LianaLabs/landing/actions/workflows/ci.yml)

Liana Labs 랜딩 페이지. 프레임워크 없는 정적 HTML/CSS/JS로 만든 메인 페이지와 문의 페이지(`contact/`)다.

## 구조

```
index.html            메인 랜딩 페이지
contact/index.html    문의 페이지
studio.css            전체 스타일
studio.js             메인 페이지 인터랙션 (지도 캔버스, 영상, 견적 미리보기)
contact/contact.js    문의 폼 (메일 초안 방식, 서버 없음)
chat.js               채팅 위젯 (이메일 수집 후 대화, Supabase 연동 준비)
business-info.ts      사업자 정보 변수 (푸터 표시)
scripts/build.mjs     dist/ 복사 + 깨진 참조 검사
scripts/dev.mjs       로컬 개발 서버 (npm run dev)
.openai/hosting.json  정적 호스팅 설정 (배포 디렉터리: dist)
```

정적 에셋(이미지/영상/샘플 PDF)은 레포 루트에 있다. 빌드는 사이트 파일만 `dist/`로 복사한다.

## 시작하기

Node.js 22 이상과 npm이 필요하다 (`.nvmrc` 참고).

```bash
npm install   # Husky pre-commit 훅 활성화
npm run dev   # http://localhost:4173 (절대 경로 링크 때문에 서버 실행 권장)
```

## 검증

PR을 올리기 전에 로컬에서 전부 통과시킨다. CI도 PR에서 같은 검증을 실행한다.

| 명령어                 | 설명                                |
| ---------------------- | ----------------------------------- |
| `npm run format`       | Prettier 포맷팅 적용                |
| `npm run format:check` | 포맷 검사                           |
| `npm run lint`         | ESLint 검사                         |
| `npm run typecheck`    | `tsc --noEmit` (JS + JSDoc, strict) |
| `npm run build`        | `dist/` 생성 + 참조 존재 검사       |
| `npm run check`        | 위 검증 4종 한 번에 실행            |

## 작업 규칙

상세 규칙은 [AGENTS.md](AGENTS.md)를 따른다.

- `main` 직접 커밋 금지 — 브랜치 + PR로 작업한다.
- 커밋 메시지는 한글 간결 요약으로 쓴다.
- CI가 전부 녹색이어야 머지할 수 있다.

## 배포

`npm run build`의 산출물 `dist/`가 정적 호스팅 대상이다.

## 문의

[lianalabs.admin@gmail.com](mailto:lianalabs.admin@gmail.com)
