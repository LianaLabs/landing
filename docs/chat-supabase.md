# Chat widget — Supabase 연동 설계와 진행 상태

랜딩 페이지 우하단 채팅 위젯(`chat.js`)의 서버 연동 문서다.

## 동작 방식

1. 방문자가 패널에서 이메일을 입력하고 개인정보 처리 및 국외 처리 동의에 각각 체크한다.
   이메일별 대화는 브라우저 `localStorage`에도 보존된다.
2. 메시지를 보내면 Edge Function `chat-inbox`가 메시지를 저장하고, 사업자 메일(`boyd@lianalabs.org`)로 알림 메일을 보낸다 (Resend 키가 있을 때).
3. 채팅 DB는 Supabase Mumbai 리전에 있으며, Resend 알림을 켠 경우 이메일과 메시지 본문이 미국 Resend로 전달된다. 사업자가 답장하면 `messages`에 `role = 'agent'` 행으로 쌓인다. (1차: 대시보드 SQL로 수동 입력, 2차: 인바운드 메일 웹훅 자동 수집)
4. 위젯은 30초 간격 폴링으로 자기 이메일의 새 답장을 받아 채팅창에 표시한다 (패널이 닫혀 있으면 읽지 않은 수 배지 표시).

## 진행 상태

- [x] 클라이언트 어댑터 (`chat.js`): 키가 없으면 "아직 연결 안 됨"을 정직하게 표시
- [x] Edge Function 본구현 (`supabase/functions/chat-inbox/index.ts`): PostgREST 직접 호출, 의존성 없음. 중복 전송은 `clientId`로 차단
- [x] Supabase 계정·프로젝트 생성 (lianalabs org, 프로젝트 `pdoqzwpmvpbvstesuinq`, 리전 ap-south-1 Mumbai)
- [x] 스키마 적용 (`conversations`, `messages`, RLS on, anon 직접 접근 정책 없음) — SQL Editor에서 실행·확인 완료
- [x] `chat.js`의 `SUPABASE_URL` / `SUPABASE_ANON_KEY` 입력
- [x] Edge Function 배포 — 대시보드에서 배포 완료. 이후 main 푸시는 CI 워크플로(`.github/workflows/deploy-chat.yml`)가 자동 배포
- [x] 메일 알림 (Resend): API 키 발급·Supabase 시크릿 등록 완료, 테스트 발송이 사업자 메일함에 도착하는 것까지 확인
- [ ] (2차) 인바운드 답장 웹훅: 사업자 메일 답장을 위젯 메시지로 수집
- [ ] 개인정보 동의 시각 컬럼·1년 비활성 대화 정리 cron을 포함한 `20261211020000_privacy_consent_and_retention.sql`은 아직 Production에 적용하지 않았다.

## 클라이언트 계약 (chat.js)

공개 프로젝트 URL과 anon key는 `supabase-client.js`에서 관리한다. 이 모듈은 사이트의 채팅과
공개 게시판/조회수 기능이 함께 사용한다.

```js
export const SUPABASE_URL = 'https://<project-ref>.supabase.co';
export const SUPABASE_ANON_KEY = '<public anon key>';
```

### 보내기

```
POST {SUPABASE_URL}/functions/v1/chat-inbox
Headers: apikey, Authorization: Bearer {ANON_KEY}, Content-Type: application/json
Body: { "action": "send", "email": "...", "text": "...", "clientId": "..." }
→ { "conversationId": "...", "message": { "id": "...", "role": "user", "text": "...", "ts": 0 } }
```

### 답장 조회 (폴링)

```
GET {SUPABASE_URL}/functions/v1/chat-inbox?email=...&conversationId=...
Headers: apikey, Authorization: Bearer {ANON_KEY}
→ { "messages": [{ "id": "...", "role": "agent", "text": "...", "ts": 0 }] }
```

`clientId`는 위젯이 만든 메시지 id로, 중복 전송 방지에 쓴다. `SUPABASE_URL`과 `SUPABASE_SERVICE_ROLE_KEY`는 Edge Function 런타임에 자동 주입되므로 별도 설정이 필요 없다.

## DB 스키마

```sql
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversations(id) on delete cascade,
  role text not null check (role in ('user', 'agent', 'system')),
  body text not null,
  client_id text unique,
  external_email_id text unique,
  created_at timestamptz not null default now()
);

alter table conversations enable row level security;
alter table messages enable row level security;
-- 클라이언트에는 anon 직접 접근을 열지 않는다. Edge Function(service role)만 접근.
```

개인정보 동의와 보유기간 마이그레이션은 `conversations.privacy_consent_at`,
`conversations.international_transfer_consent_at`, `conversations.privacy_notice_version` 컬럼을
추가한다. 새 채팅 메시지는 두 동의와 현재 고지 버전이 있어야 함수가 저장한다. 매일 실행되는
정리 함수는 마지막 메시지가 1년 넘게 지난 대화를 삭제한다. 이 마이그레이션은 로컬 코드에만
있으며 적용 전까지 운영 동작이 바뀌지 않는다.

## 배포와 답변 입력

- 함수 배포: main CI(`deploy-chat.yml`)가 Supabase CLI로 배포한다. 사전 준비는 GitHub 레포 Secrets에 `SUPABASE_ACCESS_TOKEN`(Supabase 대시보드 Account Settings > Access Tokens에서 발급)을 등록하는 것뿐이다. 시크릿이 없으면 워크플로는 경고를 남기고 건너뛴다. 대시보드 에디터에 직접 붙여넣어 배포해도 된다.
- 수동 답장 (1차): 대시보드 SQL Editor에서 실행.

```sql
insert into messages (conversation_id, role, body)
select id, 'agent', '답장 내용'
from conversations
where email = 'visitor@example.com';
```

- 개인정보 삭제 요청: 요청자 확인 후 다음 SQL로 채팅과 이메일을 함께 삭제한다. 마이그레이션의 일일 정리 작업은 1년 비활성 대화도 자동 삭제한다.

```sql
delete from conversations
where email = 'verified-visitor@example.com';
```

- 메일 알림 (2차): Resend API 키를 Edge Function 시크릿에 설정하면, 사용자 메시지가 사업자 메일로도 발송된다. 답장 메일의 인바운드 웹훅 수집은 추후 단계다.
