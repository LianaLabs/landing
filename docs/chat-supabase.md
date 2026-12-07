# Chat widget — Supabase 연동 설계 (준비 단계)

랜딩 페이지 우하단 채팅 위젯(`chat.js`)의 서버 연동 설계다. 지금은 클라이언트 어댑터와 Edge Function 스켈레톤만 준비된 상태이며, 실제 Supabase 프로젝트를 만들면 아래 순서대로 켠다.

## 동작 방식

1. 방문자가 패널에서 이메일을 입력한다 (유효성 검사, `localStorage`에 이메일별 대화 보존).
2. 메시지를 보내면 Edge Function `chat-inbox`가 메시지를 저장하고, 사업자 메일(`lianalabs.admin@gmail.com`)로 알림 메일을 보낸다.
3. 사업자가 그 메일에 답장하면, 인바운드 웹훅이 답장을 `messages`에 저장한다.
4. 위젯은 30초 간격 폴링으로 자기 이메일의 새 답장을 받아 채팅창에 표시한다 (패널이 닫혀 있으면 읽지 않은 수 배지 표시).

## 클라이언트 계약 (chat.js)

`chat.js` 상단의 두 상수를 채우면 바로 동작한다.

```js
const SUPABASE_URL = ''; // 예: https://<project-ref>.supabase.co
const SUPABASE_ANON_KEY = ''; // 공개 anon key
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

`clientId`는 위젯이 만든 메시지 id로, 중복 전송 방지에 쓴다.

## DB 스키마 제안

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

## 서버에서 할 일 (TODO)

- [ ] Supabase 프로젝트 생성, 위 스키마 적용 (anon 직접 접근 정책 없음 유지)
- [ ] `supabase/functions/chat-inbox/index.ts` 스켈레톤에 구현 채우기: 저장 + 알림 메일 발송 + 조회
- [ ] 시크릿 설정: `RESEND_API_KEY`, `RESEND_FROM`, `CHAT_INBOX_TO` (메일 발송 서비스는 Resend 기준, 교체 가능)
- [ ] 인바운드 메일 웹훅(답장 → `messages.role = 'agent'` 저장) 연결
- [ ] `supabase functions deploy chat-inbox` 배포 후, `chat.js`의 `SUPABASE_URL` / `SUPABASE_ANON_KEY` 입력

스켈레톤은 시크릿이 없으면 `503 not_configured`를 반환하므로, 배포 전까지 위젯은 "아직 연결 안 됨" 상태를 정직하게 표시한다.
