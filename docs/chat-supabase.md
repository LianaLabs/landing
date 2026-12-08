# Chat widget — Supabase 연동 설계와 진행 상태

랜딩 페이지 우하단 채팅 위젯(`chat.js`)의 서버 연동 문서다.

## 동작 방식

1. 방문자가 패널에서 이메일을 입력한다 (유효성 검사, `localStorage`에 이메일별 대화 보존).
2. 메시지를 보내면 Edge Function `chat-inbox`가 메시지를 저장하고, 사업자 메일(`lianalabs.admin@gmail.com`)로 알림 메일을 보낸다 (Resend 키가 있을 때).
3. 사업자가 답장하면, 그 답장이 `messages`에 `role = 'agent'` 행으로 쌓인다. (1차: 대시보드 SQL로 수동 입력, 2차: 인바운드 메일 웹훅 자동 수집)
4. 위젯은 30초 간격 폴링으로 자기 이메일의 새 답장을 받아 채팅창에 표시한다 (패널이 닫혀 있으면 읽지 않은 수 배지 표시).

## 진행 상태

- [x] 클라이언트 어댑터 (`chat.js`): 키가 없으면 "아직 연결 안 됨"을 정직하게 표시
- [x] Edge Function 본구현 (`supabase/functions/chat-inbox/index.ts`): PostgREST 직접 호출, 의존성 없음. 중복 전송은 `clientId`로 차단
- [x] Supabase 계정·프로젝트 생성 (lianalabs org, 프로젝트 `pdoqzwpmvpbvstesuinq`, 리전 ap-south-1 Mumbai)
- [x] 스키마 적용 (`conversations`, `messages`, RLS on, anon 직접 접근 정책 없음) — SQL Editor에서 실행·확인 완료
- [x] `chat.js`의 `SUPABASE_URL` / `SUPABASE_ANON_KEY` 입력
- [ ] Edge Function 배포 — CI 배포 워크플로(`.github/workflows/deploy-chat.yml`) 준비 완료. GitHub Secrets에 `SUPABASE_ACCESS_TOKEN` 설정 후 main 푸시 시 자동 배포
- [ ] (2차) Resend 연동: `RESEND_API_KEY`, `RESEND_FROM`, `CHAT_INBOX_TO` 시크릿 설정, 인바운드 답장 웹훅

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

## 배포와 답변 입력

- 함수 배포: main CI(`deploy-chat.yml`)가 Supabase CLI로 배포한다. 사전 준비는 GitHub 레포 Secrets에 `SUPABASE_ACCESS_TOKEN`(Supabase 대시보드 Account Settings > Access Tokens에서 발급)을 등록하는 것뿐이다. 시크릿이 없으면 워크플로는 경고를 남기고 건너뛴다. 대시보드 에디터에 직접 붙여넣어 배포해도 된다.
- 수동 답장 (1차): 대시보드 SQL Editor에서 실행.

```sql
insert into messages (conversation_id, role, body)
select id, 'agent', '답장 내용'
from conversations
where email = 'visitor@example.com';
```

- 메일 알림 (2차): Resend API 키를 Edge Function 시크릿에 설정하면, 사용자 메시지가 사업자 메일로도 발송된다. 답장 메일의 인바운드 웹훅 수집은 추후 단계다.
