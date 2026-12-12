# 단계형 상담 — Supabase 연동 설계와 진행 상태

랜딩 페이지 우하단 상담 위젯(`chat.js`)과 문의 폼(`/contact/`)의 서버 연동 문서다.

## 동작 방식

1. 방문자는 상담 시작 시 회신용 이메일을 입력하고 개인정보·국외 처리 동의에 체크한다.
   이메일은 자격 증명이 아니다. 서버가 고엔트로피 접근 키를 발급하고 해시만 저장한다.
2. 언어(KO/EN) → 서비스(무료 도구/무료 요청은 해당 페이지로 분기, 유료는 단계형 질문)
   → 예산 선호(“아직 모르겠어요” 포함) → 시기 선호 → 요약 → 이메일 접수 순서다.
   단계마다 뒤로 가기가 있고, 선택을 바꾸면 종속 답변이 초기화되지만 이전 문답 기록은 남는다.
3. 접수하면 운영자에게만 전체 문답·요약·상담 ID를 담은 이메일이 전송된다(Resend).
   고객 확인 메일은 없고, 성공 시 채팅에 접수 완료가 표시되며 추가 내용을 같은 상담으로 보낼 수 있다.
4. 이전 상담 불러오기는 모든 사용자에게 동일하게 안내한다(존재 여부 노출 없음).
   명시적으로 선택해 Resend 6자리 OTP(5분, 일회성, 시도·재전송 제한)를 인증하면
   새 접근 키가 발급되고, 해당 이메일로 OTP 인증된 상담기록만 시간순으로 병합된다.
   인증 실패 시 새 상담은 그대로 유지된다. 운영자 채팅 답변 폴링은 제거됐다.
5. 보유 기간: 미접수 상담은 마지막 이용 후 7일, 접수 상담은 접수 후 최대 1년,
   OTP 기록은 30일. 브라우저 로컬 상태도 같은 만료를 따른다.

가격은 이 코드에 없다. 서비스 범위·가격·기간의 단일 데이터(`service-data.js`)는
구조만 분리해 두었고 금액은 견적 원본 확보 시 채운다. AI 상담은 이번 범위에 없다.

## 클라이언트 계약 (`chat-inbox` Edge Function)

`POST {SUPABASE_URL}/functions/v1/chat-inbox`, 헤더 `apikey`/`Authorization`(anon) +
세션 인증 시 `x-session-key: <accessKey>`. 모든 응답은 JSON이다.

| action                | 인증    | 본문                                                             | 응답                                                                 |
| --------------------- | ------- | ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| `session_start`       | 없음    | email, locale, 동의 2종+시각, 버전                               | `{sessionId, accessKey, expiresAt}`                                  |
| `flow_save`           | 세션 키 | events[{clientId, role, kind, text}]                             | `{saved, expiresAt}` (멱등)                                          |
| `otp_request`         | 없음    | email                                                            | 항상 `{accepted:true}` 202 (존재 노출 없음)                          |
| `otp_verify`          | 세션 키 | email, code                                                      | `{sessionId, accessKey, expiresAt, merged, messages}`                |
| `submit_consultation` | 세션 키 | clientSubmissionId, summary                                      | `{submissionId, emailed, expiresAt}` (멱등, 메일 실패 시 502+재시도) |
| `contact_submit`      | 없음    | clientSubmissionId, topic/name/replyEmail/schedule/message, 동의 | `{submissionId, emailed}` (멱등)                                     |

이메일만으로 상담을 조회하는 기존 GET/폴링 계약은 보안상 제거됐다. 이메일 정정 시 새 상담을 시작한다.
서버가 반환하는 `expiresAt`은 ISO 시각이다. 클라이언트는 요청 전송 중 세션이 교체되면 이전 응답을 버리고
미저장 기록을 같은 이벤트 ID로 재전송한다. 저장을 확인한 뒤에만 접수한다.

## DB (마이그레이션 `20261212000000_consultation_and_board_updates.sql`)

- `consultation_sessions`: 접근 키 해시, 이메일, OTP 인증 시각, 상태(open/submitted),
  AI 사용량 합계(병합 시 합산, 초기화 금지), 만료.
- `consultation_messages`: 세션별 `client_id` 멱등 이벤트.
- `consultation_otps`: 코드 해시, 만료(5분), 시도 횟수, 일회성 소비.
  검증은 `verify_consultation_otp` RPC가 행 잠금으로 시도 횟수 확인·증가·소비를 원자 처리한다(마이그레이션 `...000001`).
- `consultation_submissions`: 상담 접수·문의 공용 멱등 기록(`client_id` unique).
- `merge_consultation_sessions` RPC: 검증된 세션만 원자적으로 병합.
- `purge_consultation_data` + pg_cron 일일 정리.
- 요청 게시판: `status`(reviewing/planned/done/unavailable), `tool_url`,
  `tool_request_empathy`(방문자 UUID 해시만 저장, IP 미저장).

모든 테이블 RLS 활성화, anon 직접 접근 차단, service role 경유만 허용한다.

## 배포 순서와 미검증

1. 대상 프로젝트와 백업·복원 가능 여부를 확인한 후 미적용 SQL을 시각순으로 적용한다.
   `20261212000000`은 초기 구조와 정책 버전, `20261212000001`은 OTP 검증, `20261212000002`는
   저장·인증·병합·발송·삭제 처리다. 마지막 SQL이 RPC 서명을 변경하므로 `chat-inbox` 배포와 조율한다.
   병합 시 최초 접수일을 보존하고 접수 기록의 세션 참조를 옮긴다. 기존 일일 작업이 만료 세션의 접수 본문도
   지우며, 세션이 없는 문의도 생성 후 1년을 상한으로 정리한다.
2. 승인된 배포 시 Dashboard에서 함수별로 대상과 선행 SQL을 확인하고 해당 소스를 배포한다.
3. Resend 시크릿(`RESEND_API_KEY`, `RESEND_FROM`, `CHAT_INBOX_TO`) 확인.

미검증: 운영 마이그레이션 적용, 운영 Resend 실제 발송, OTP 실전 흐름, cron 실행.
실제 고객 상담 데이터는 없다는 사용자 확인이 있으나 삭제·초기화는 하지 않는다.
