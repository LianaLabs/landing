/**
 * Liana Labs guided consultation widget.
 *
 * Flow (localized KO/EN): reply email (required to start, but never a
 * credential) + consents -> language -> service -> budget preference ->
 * timeline preference -> summary -> operator email submission. Free-tool
 * branches link straight to /tools/ and /tools/requests/. There is no AI
 * action in this build; the service-data contract is ready for it later.
 *
 * The server issues a secret access key at session start; only its hash is
 * stored server-side. Restoring previous consultations goes through a
 * Resend OTP: the same restore guidance is shown to everyone, and only
 * OTP-verified sessions of the verified email are merged. Local state
 * mirrors the server retention (7 days open / 1 year submitted) and is
 * cleared on expiry.
 */
import { BUDGET_OPTIONS, SERVICES, TIMELINE_OPTIONS, serviceById } from './service-data.js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase-client.js';

const STORAGE_KEY = 'liana.consultation.v1';
const PRIVACY_NOTICE_VERSION = '2026-12-12';

/** @typedef {'en' | 'ko'} Locale */
/** @typedef {'start' | 'language' | 'service' | 'budget' | 'timeline' | 'summary' | 'branch' | 'submitted'} Step */
/** @typedef {{ id: string, role: 'user' | 'agent' | 'system', kind: string, text: string, ts: number, synced?: boolean }} FlowMessage */
/** @typedef {{ email: string, locale: Locale, step: Step, serviceId: string, budgetId: string, timelineId: string, note: string, messages: FlowMessage[], sessionId: string, accessKey: string, expiresAt: number, submittedAt: number, consent: { privacy: number, transfer: number }, pendingSubmissionId: string }} ConsultState */

const STRINGS = {
  en: {
    greeting: 'Hi — a few quick questions so we can reply with the right next step.',
    emailLabel: 'Email address (for our reply)',
    emailHint: 'Your email is only for our reply. It does not unlock anything by itself.',
    privacyConsent:
      'I consent to using my email and messages to provide this consultation. Read the',
    transferConsent:
      'I consent to processing by Supabase in Mumbai, India and, for email delivery, Resend in the United States.',
    start: 'Start consultation',
    restoreToggle: 'Load a previous consultation',
    restoreHint:
      'We will email you a 6-digit code. After verifying, your previous consultation is merged into this one.',
    sendCode: 'Email me a code',
    codeLabel: '6-digit code',
    verify: 'Verify and load',
    invalidEmail: 'Enter a valid email address, like you@example.com.',
    needPrivacy: 'Please read the Privacy Notice and consent to consultation data use.',
    needTransfer: 'Please consent to the stated overseas data processing to continue.',
    langQuestion: 'Which language do you prefer?',
    serviceQuestion: 'What would you like to make?',
    budgetQuestion: 'Is there a budget range in mind? “Not sure yet” is fine.',
    timelineQuestion: 'Is there a target timing? This is a preference, not a promise.',
    summaryQuestion: 'Here is your summary. Add anything helpful, then send it to us.',
    back: 'Back',
    changed: 'Selection updated. Earlier answers are shown above.',
    received: 'Your inquiry has been sent.',
    submit: 'Send to Liana Labs',
    sending: 'Sending…',
    submitted: 'Received — thank you. We will reply by email. You can keep adding details below.',
    sendMore: 'Send more details',
    newConsultation: 'New consultation',
    branchNote: 'This path continues on the linked page:',
    otherService: 'Choose a different service instead',
    failedSubmit:
      'Sending failed. Your answers are kept here — check your connection and try again.',
    failedCode: 'We could not send the code right now. Your current consultation is unchanged.',
    invalidCode: 'That code did not work or has expired. Request a new code and try again.',
    restored: 'Previous consultation loaded and merged above.',
    offline: 'You can answer on this device; sending needs a connection.',
    summaryService: 'Service',
    summaryBudget: 'Budget preference',
    summaryTimeline: 'Timing preference',
    summaryEmail: 'Reply email',
    noteLabel: 'Anything else? (optional)',
    notePlaceholder: 'For example, who will use it and what takes too long today…',
    reset: 'New consultation',
    continueSession: 'Guided consultation',
  },
  ko: {
    greeting: '안녕하세요 — 알맞은 다음 단계를 안내해 드리기 위해 몇 가지 질문만 드릴게요.',
    emailLabel: '이메일 주소 (답장용)',
    emailHint: '이메일은 답장을 위해서만 쓰이며, 그 자체로 조회 열쇠가 되지는 않습니다.',
    privacyConsent: '상담 제공을 위해 제 이메일과 메시지 사용에 동의합니다. 확인:',
    transferConsent: '인도 뭄바이 Supabase 및 미국 Resend(이메일 발송) 처리에 동의합니다.',
    start: '상담 시작하기',
    restoreToggle: '이전 상담 불러오기',
    restoreHint: '6자리 코드를 이메일로 보내드립니다. 인증하면 이전 상담이 이 상담과 합쳐집니다.',
    sendCode: '코드로 받기',
    codeLabel: '6자리 코드',
    verify: '인증하고 불러오기',
    invalidEmail: '유효한 이메일을 입력해 주세요. 예: you@example.com',
    needPrivacy: '개인정보 처리방침을 읽고 상담 데이터 사용에 동의해 주세요.',
    needTransfer: '안내된 국외 처리에 동의해 주세요.',
    langQuestion: '어떤 언어로 상담할까요?',
    serviceQuestion: '무엇을 만들고 싶으신가요?',
    budgetQuestion: '예산 범위를 생각해 두신 게 있나요? “아직 모르겠어요”도 괜찮아요.',
    timelineQuestion: '희망 시기가 있나요? 확정 약속이 아닌 참고용이에요.',
    summaryQuestion: '요약을 확인해 주세요. 도움이 될 내용을 더한 뒤 보내 주세요.',
    back: '뒤로',
    changed: '선택을 변경했어요. 위 기록은 변경 전 답변입니다.',
    received: '문의가 접수됐어요.',
    submit: 'Liana Labs로 보내기',
    sending: '보내는 중…',
    submitted: '접수됐어요. 감사합니다. 이메일로 답장드릴게요. 아래에서 내용을 더 보낼 수 있어요.',
    sendMore: '내용 더 보내기',
    newConsultation: '새 상담 시작',
    branchNote: '이 경로는 연결된 페이지에서 이어집니다:',
    otherService: '다른 서비스로 다시 선택',
    failedSubmit: '보내지 못했어요. 답변은 여기에 남아 있으니 연결을 확인하고 다시 시도해 주세요.',
    failedCode: '지금은 코드를 보낼 수 없어요. 현재 상담은 변경되지 않았어요.',
    invalidCode: '코드가 맞지 않거나 만료됐어요. 새 코드를 요청해 다시 시도해 주세요.',
    restored: '이전 상담을 불러와 위에 합쳤어요.',
    offline: '이 기기에서는 계속 답변할 수 있고, 보내기는 연결이 필요해요.',
    summaryService: '서비스',
    summaryBudget: '예산 선호',
    summaryTimeline: '시기 선호',
    summaryEmail: '답장 이메일',
    noteLabel: '더 알려주실 게 있나요? (선택)',
    notePlaceholder: '예: 누가 쓰는지, 지금 무엇이 오래 걸리는지…',
    reset: '새 상담',
    continueSession: '단계형 상담',
  },
};

/** @returns {ConsultState} */
function emptyState() {
  return {
    email: '',
    locale: 'en',
    step: 'start',
    serviceId: '',
    budgetId: '',
    timelineId: '',
    note: '',
    messages: [],
    sessionId: '',
    accessKey: '',
    expiresAt: 0,
    submittedAt: 0,
    consent: { privacy: 0, transfer: 0 },
    pendingSubmissionId: '',
  };
}

/** @returns {ConsultState} */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return emptyState();
    const state = { ...emptyState(), ...parsed };
    if (
      typeof state.expiresAt === 'number' &&
      state.expiresAt > 0 &&
      state.expiresAt < Date.now()
    ) {
      localStorage.removeItem(STORAGE_KEY);
      return emptyState();
    }
    return state;
  } catch {
    return emptyState();
  }
}

let state = loadState();
let isOpen = false;
let restoreMode = false;
/** @type {Promise<boolean> | null} */
let syncing = null;

// A replacement consultation must never inherit an old key, transcript or request.
function replaceConsultation() {
  state = emptyState();
  syncing = null;
}

const fab = /** @type {HTMLButtonElement} */ (document.getElementById('chatFab'));
const panel = /** @type {HTMLElement} */ (document.getElementById('chatPanel'));
const metaRow = /** @type {HTMLElement} */ (document.getElementById('chatMeta'));
const resetButton = /** @type {HTMLButtonElement} */ (document.getElementById('chatReset'));
const messagesEl = /** @type {HTMLElement} */ (document.getElementById('chatMessages'));
const flowEl = /** @type {HTMLElement} */ (document.getElementById('chatFlow'));
const helperEl = /** @type {HTMLElement} */ (document.getElementById('chatHelper'));

/** @param {keyof typeof STRINGS.en} key */
function t(key) {
  return STRINGS[state.locale][key] ?? STRINGS.en[key];
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private mode: consultation still works in memory.
  }
}

function createId() {
  return crypto.randomUUID();
}

function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * @param {Record<string, unknown>} body
 * @param {string} [accessKey]
 */
async function callChat(body, accessKey) {
  const headers = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...(accessKey ? { 'x-session-key': accessKey } : {}),
  };
  const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-inbox`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      data && typeof data.error === 'string' ? data.error : `request_failed_${response.status}`;
    throw new Error(message);
  }
  return data;
}

/** @param {unknown} value */
function updateExpiry(value) {
  const expiry = typeof value === 'string' ? Date.parse(value) : NaN;
  if (Number.isFinite(expiry)) state.expiresAt = expiry;
}

// Starting the session and replaying its history share one in-flight operation.
// The state object is also the identity boundary for all asynchronous responses.
function synchronize() {
  if (!syncing) {
    const owner = state;
    // Group the answer and its next question into the same request.
    syncing = Promise.resolve()
      .then(() => owner === state && flushHistory(owner))
      .finally(() => {
        if (owner === state) syncing = null;
      });
  }
  return syncing;
}

/** @param {ConsultState} owner */
async function flushHistory(owner) {
  if (!owner.email || !owner.consent.privacy || !owner.consent.transfer || !isConfigured())
    return false;
  try {
    if (!owner.accessKey || !owner.sessionId) {
      const data = await callChat({
        action: 'session_start',
        email: owner.email,
        locale: owner.locale,
        privacyConsent: true,
        internationalTransferConsent: true,
        privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
        privacyConsentAt: new Date(owner.consent.privacy).toISOString(),
        internationalTransferConsentAt: new Date(owner.consent.transfer).toISOString(),
      });
      if (owner !== state || !data?.sessionId || !data.accessKey) return false;
      owner.sessionId = data.sessionId;
      owner.accessKey = data.accessKey;
      updateExpiry(data.expiresAt);
      saveState();
    }
    while (owner === state) {
      // Bound each replay below the function's 32 KiB request limit, including
      // JSON escaping. Include new answers entered while the last batch saved.
      const batch = [];
      let length = 0;
      for (const message of owner.messages) {
        if (message.synced || message.kind.startsWith('once:') || message.kind === 'local')
          continue;
        length += message.text.length;
        if (length > 4400 || batch.length === 16) break;
        batch.push(message);
      }
      if (!batch.length) return true;
      const data = await callChat(
        {
          action: 'flow_save',
          locale: owner.locale,
          events: batch.map(({ id, role, kind, text }) => ({ clientId: id, role, kind, text })),
        },
        owner.accessKey,
      );
      if (owner !== state || !Number.isInteger(data?.saved)) return false;
      for (const message of batch) message.synced = true;
      updateExpiry(data?.expiresAt);
      saveState();
    }
  } catch {
    // Leave all unacknowledged events pending, including across a reload.
  }
  return false;
}

/**
 * @param {'user' | 'agent' | 'system'} role
 * @param {string} kind
 * @param {string} text
 */
function appendMessage(role, kind, text) {
  state.messages.push({ id: createId(), role, kind, text, ts: Date.now() });
  if (!state.accessKey) state.expiresAt = Date.now() + 7 * 24 * 3600_000;
  saveState();
  void synchronize();
}

function renderMessages() {
  messagesEl.replaceChildren();
  const history = state.messages.length
    ? state.messages
    : [{ role: 'agent', text: t('greeting'), ts: Date.now() }];
  for (const message of history) {
    const row = document.createElement('div');
    row.className = `chat-row chat-row--${message.role}`;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = message.text;
    const time = document.createElement('span');
    time.className = 'chat-time';
    time.textContent = new Date(message.ts).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    row.append(bubble, time);
    messagesEl.append(row);
  }
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

/** @param {string} value */
function isValidEmail(value) {
  return (
    value.length <= 254 &&
    !value.includes('..') &&
    /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$/iu.test(
      value,
    )
  );
}

/**
 * @template {keyof HTMLElementTagNameMap} T
 * @param {T} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElementTagNameMap[T]}
 */
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * @param {string} label
 * @param {string} hint
 * @param {() => void} onClick
 * @param {boolean} [pressed]
 */
function optionButton(label, hint, onClick, pressed = false) {
  const button = el('button', 'flow-option');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(pressed));
  button.append(document.createTextNode(label));
  if (hint) button.append(el('small', '', hint));
  button.addEventListener('click', onClick);
  return button;
}

/** @param {Step} targetStep */
function backButton(targetStep) {
  const button = el('button', 'flow-back', `← ${t('back')}`);
  button.type = 'button';
  button.addEventListener('click', () => {
    state.step = targetStep;
    appendMessage('system', 'system', t('back'));
    renderAll(true);
  });
  return button;
}

/** @param {string} text */
function errorLine(text) {
  const line = el('p', 'chat-error', text);
  line.setAttribute('role', 'alert');
  return line;
}

function renderStart() {
  const form = el('form', 'flow-form');
  form.setAttribute('novalidate', '');

  if (restoreMode) {
    renderRestoreForm(form);
    flowEl.replaceChildren(form);
    return;
  }

  const emailId = 'chatFlowEmail';
  const emailLabel = el('label', '', t('emailLabel'));
  emailLabel.htmlFor = emailId;
  const emailInput = document.createElement('input');
  emailInput.id = emailId;
  emailInput.type = 'email';
  emailInput.autocomplete = 'email';
  emailInput.inputMode = 'email';
  emailInput.maxLength = 254;
  emailInput.placeholder = 'you@example.com';
  emailInput.required = true;
  emailInput.value = state.email;
  form.append(emailLabel, emailInput, el('p', 'chat-helper', t('emailHint')));

  const privacy = consentRow('privacy', t('privacyConsent'), true);
  const transfer = consentRow('transfer', t('transferConsent'), true);
  form.append(privacy.row, transfer.row);

  const err = errorLine('');
  err.hidden = true;
  form.append(err);

  const startButton = el('button', 'action', t('start'));
  startButton.type = 'submit';
  form.append(startButton);

  const restoreWrap = el('div', 'flow-restore');
  const restoreToggle = el('button', 'flow-restore-toggle', t('restoreToggle'));
  restoreToggle.type = 'button';
  restoreToggle.addEventListener('click', () => {
    restoreMode = true;
    renderAll(true);
  });
  restoreWrap.append(restoreToggle);
  form.append(restoreWrap);

  form.addEventListener('submit', event => {
    event.preventDefault();
    emailInput.value = emailInput.value.trim();
    const email = emailInput.value.toLowerCase();
    if (!isValidEmail(email)) {
      err.textContent = t('invalidEmail');
      err.hidden = false;
      emailInput.focus();
      return;
    }
    if (!privacy.input.checked) {
      err.textContent = t('needPrivacy');
      err.hidden = false;
      privacy.input.focus();
      return;
    }
    if (!transfer.input.checked) {
      err.textContent = t('needTransfer');
      err.hidden = false;
      transfer.input.focus();
      return;
    }
    err.hidden = true;
    if (state.email && state.email !== email) replaceConsultation();
    state.email = email;
    state.consent = { privacy: Date.now(), transfer: Date.now() };
    state.step = 'language';
    saveState();
    appendMessage('user', 'answer', email);
    appendMessage('agent', 'step', t('langQuestion'));
    renderAll(true);
  });

  flowEl.replaceChildren(form);
}

/**
 * @param {'privacy' | 'transfer'} _kind
 * @param {string} text
 * @param {boolean} showLink
 */
function consentRow(_kind, text, showLink) {
  const row = el('label', 'flow-consent');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.required = true;
  const span = el('span', '', text);
  if (showLink && _kind === 'privacy') {
    const link = document.createElement('a');
    link.href = `/legal/?lang=${state.locale}#privacy`;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = state.locale === 'ko' ? '개인정보 처리방침' : 'Privacy Notice';
    span.append(document.createTextNode(' '), link, document.createTextNode('.'));
  }
  row.append(input, span);
  return { row, input };
}

/** @param {HTMLElement} form */
function renderRestoreForm(form) {
  form.append(el('p', 'chat-greeting', t('restoreHint')));
  const emailId = 'chatRestoreEmail';
  const emailLabel = el('label', '', t('emailLabel'));
  emailLabel.htmlFor = emailId;
  const emailInput = document.createElement('input');
  emailInput.id = emailId;
  emailInput.type = 'email';
  emailInput.autocomplete = 'email';
  emailInput.inputMode = 'email';
  emailInput.maxLength = 254;
  emailInput.placeholder = 'you@example.com';
  emailInput.value = state.email;
  // Restore into the current consultation only for its original email.
  emailInput.readOnly = Boolean(state.email);
  form.append(emailLabel, emailInput);

  const consent = consentRow('privacy', t('privacyConsent'), true);
  const transfer = consentRow('transfer', t('transferConsent'), true);
  form.append(consent.row, transfer.row);

  const err = errorLine('');
  err.hidden = true;
  form.append(err);

  const codeWrap = el('div', '');
  codeWrap.hidden = true;
  const codeId = 'chatRestoreCode';
  const codeLabel = el('label', '', t('codeLabel'));
  codeLabel.htmlFor = codeId;
  const codeInput = document.createElement('input');
  codeInput.id = codeId;
  codeInput.inputMode = 'numeric';
  codeInput.autocomplete = 'one-time-code';
  codeInput.maxLength = 6;
  const sendButton = el('button', 'action', t('sendCode'));
  sendButton.type = 'button';
  const verifyButton = el('button', 'flow-back', t('verify'));
  verifyButton.type = 'button';
  verifyButton.hidden = true;
  codeWrap.append(codeLabel, codeInput, verifyButton);
  form.append(sendButton, codeWrap);
  form.addEventListener('submit', event => {
    event.preventDefault();
    (codeWrap.hidden ? sendButton : verifyButton).click();
  });

  const backWrap = el('div', 'flow-restore');
  const backToggle = el('button', 'flow-restore-toggle', t('back'));
  backToggle.type = 'button';
  backToggle.addEventListener('click', () => {
    restoreMode = false;
    renderAll(true);
  });
  backWrap.append(backToggle);
  form.append(backWrap);

  sendButton.addEventListener('click', async () => {
    const email = emailInput.value.trim().toLowerCase();
    if (!isValidEmail(email)) {
      err.textContent = t('invalidEmail');
      err.hidden = false;
      return;
    }
    if (!consent.input.checked) {
      err.textContent = t('needPrivacy');
      err.hidden = false;
      return;
    }
    if (!transfer.input.checked) {
      err.textContent = t('needTransfer');
      err.hidden = false;
      return;
    }
    err.hidden = true;
    if (state.email && state.email !== email) return;
    const owner = state;
    owner.email = email;
    owner.consent = { privacy: Date.now(), transfer: Date.now() };
    if (!owner.expiresAt) owner.expiresAt = Date.now() + 7 * 24 * 3600_000;
    saveState();
    emailInput.readOnly = true;
    sendButton.disabled = verifyButton.disabled = true;
    try {
      if (!(await synchronize()) || owner !== state || !form.isConnected)
        throw new Error('offline');
      await callChat({ action: 'otp_request', email }, owner.accessKey);
      if (owner !== state || !form.isConnected) return;
      codeWrap.hidden = false;
      verifyButton.hidden = false;
      codeInput.focus();
    } catch {
      err.textContent = t('failedCode');
      err.hidden = false;
    } finally {
      sendButton.disabled = verifyButton.disabled = false;
    }
  });

  verifyButton.addEventListener('click', async () => {
    const email = emailInput.value.trim().toLowerCase();
    const code = codeInput.value.trim();
    if (email !== state.email || !consent.input.checked || !transfer.input.checked) {
      err.textContent = !consent.input.checked ? t('needPrivacy') : t('needTransfer');
      err.hidden = false;
      return;
    }
    const owner = state;
    verifyButton.disabled = sendButton.disabled = backToggle.disabled = true;
    try {
      const data = await callChat({ action: 'otp_verify', email, code }, owner.accessKey);
      if (owner !== state) return;
      if (data?.sessionId !== owner.sessionId || !data.accessKey)
        throw new Error('invalid_session');
      state.accessKey = data.accessKey;
      updateExpiry(data.expiresAt);
      const serverMessages = Array.isArray(data?.messages) ? data.messages : [];
      const known = new Set(state.messages.map(message => message.id));
      for (const raw of serverMessages) {
        if (!raw || typeof raw !== 'object') continue;
        const clientId = typeof raw.clientId === 'string' ? raw.clientId : '';
        if (!clientId || known.has(clientId)) continue;
        state.messages.push({
          id: clientId,
          synced: true,
          role: raw.role === 'user' || raw.role === 'agent' ? raw.role : 'system',
          kind: typeof raw.kind === 'string' ? raw.kind : 'note',
          text: typeof raw.text === 'string' ? raw.text : '',
          ts: typeof raw.ts === 'number' ? raw.ts : Date.now(),
        });
        known.add(clientId);
      }
      state.messages.sort((a, b) => a.ts - b.ts);
      saveState();
      restoreMode = false;
      if (state.step === 'start') state.step = 'language';
      appendMessage('system', 'system', t('restored'));
      appendMessage('agent', 'step', t('langQuestion'));
      renderAll(true);
    } catch {
      err.textContent = t('invalidCode');
      err.hidden = false;
    } finally {
      verifyButton.disabled = sendButton.disabled = backToggle.disabled = false;
    }
  });
}

/**
 * @param {string} question
 * @param {HTMLElement[]} buttons
 * @param {Step | null} backStep
 */
function optionsView(question, buttons, backStep) {
  const wrap = el('div', 'flow-options');
  const heading = el('p', 'chat-greeting', question);
  if (state.step === 'budget') wrap.append(el('p', 'flow-summary', serviceScope()));
  const list = el('div', 'flow-form');
  list.style.borderTop = '0';
  list.style.padding = '0';
  for (const button of buttons) list.append(button);
  wrap.append(heading, list);
  if (backStep) {
    const actions = el('div', 'flow-actions');
    actions.append(backButton(backStep));
    wrap.append(actions);
  }
  flowEl.replaceChildren(wrap);
}

function renderLanguage() {
  const buttons = [
    optionButton(
      '한국어로 상담하기',
      'Korean consultation',
      () => chooseLocale('ko'),
      state.locale === 'ko',
    ),
    optionButton(
      'Consult in English',
      '영어 상담',
      () => chooseLocale('en'),
      state.locale === 'en',
    ),
  ];
  optionsView(t('langQuestion'), buttons, state.email ? 'start' : null);
}

/** @param {Locale} locale */
function chooseLocale(locale) {
  const changed = state.locale !== locale;
  state.locale = locale;
  if (changed) {
    if (state.serviceId) appendMessage('system', 'system', t('changed'));
    state.pendingSubmissionId = '';
  }
  appendMessage('user', 'answer', locale === 'ko' ? '한국어' : 'English');
  state.step = 'service';
  saveState();
  appendMessage('agent', 'step', t('serviceQuestion'));
  renderAll(true);
}

function renderService() {
  const buttons = SERVICES.map(service => {
    const def = serviceById(service.id);
    return optionButton(
      def?.name[state.locale] ?? service.id,
      def?.summary[state.locale] ?? '',
      () => chooseService(service.id),
      state.serviceId === service.id,
    );
  });
  optionsView(t('serviceQuestion'), buttons, 'language');
}

function serviceScope() {
  const def = serviceById(/** @type {import('./service-data.js').ServiceId} */ (state.serviceId));
  return def ? [...def.includes[state.locale], def.priceNote[state.locale]].join('\n') : '';
}

/** @param {string} serviceId */
function chooseService(serviceId) {
  const def = serviceById(/** @type {import('./service-data.js').ServiceId} */ (serviceId));
  if (state.serviceId && state.serviceId !== serviceId) {
    appendMessage('system', 'system', t('changed'));
    state.budgetId = '';
    state.timelineId = '';
    state.note = '';
    state.pendingSubmissionId = '';
  }
  state.serviceId = serviceId;
  saveState();
  appendMessage('user', 'answer', def?.name[state.locale] ?? serviceId);
  appendMessage('agent', 'step', serviceScope());
  if (def?.kind === 'branch') {
    state.step = 'branch';
    saveState();
    appendMessage('agent', 'step', `${t('branchNote')} ${def.href ?? ''}`);
  } else {
    state.step = 'budget';
    saveState();
    appendMessage('agent', 'step', t('budgetQuestion'));
  }
  renderAll(true);
}

function renderBranch() {
  const def = serviceById(/** @type {import('./service-data.js').ServiceId} */ (state.serviceId));
  const wrap = el('div', 'flow-options');
  wrap.append(el('p', 'flow-summary', serviceScope()), el('p', 'chat-greeting', t('branchNote')));
  if (def?.href) {
    const link = el('a', 'flow-option', def.name[state.locale]);
    link.href = def.href;
    wrap.append(link);
  }
  const actions = el('div', 'flow-actions');
  const other = el('button', 'flow-option', t('otherService'));
  other.type = 'button';
  other.addEventListener('click', () => {
    state.step = 'service';
    appendMessage('system', 'system', t('otherService'));
    renderAll(true);
  });
  actions.append(other);
  wrap.append(actions);
  flowEl.replaceChildren(wrap);
}

function renderBudget() {
  const buttons = BUDGET_OPTIONS.map(option =>
    optionButton(
      option.label[state.locale],
      '',
      () => {
        if (state.budgetId && state.budgetId !== option.id) {
          appendMessage('system', 'system', t('changed'));
          state.timelineId = '';
          state.pendingSubmissionId = '';
        }
        state.budgetId = option.id;
        saveState();
        appendMessage('user', 'answer', option.label[state.locale]);
        state.step = 'timeline';
        saveState();
        appendMessage('agent', 'step', t('timelineQuestion'));
        renderAll(true);
      },
      state.budgetId === option.id,
    ),
  );
  optionsView(t('budgetQuestion'), buttons, 'service');
}

function renderTimeline() {
  const buttons = TIMELINE_OPTIONS.map(option =>
    optionButton(
      option.label[state.locale],
      '',
      () => {
        if (state.timelineId && state.timelineId !== option.id) {
          appendMessage('system', 'system', t('changed'));
          state.pendingSubmissionId = '';
        }
        state.timelineId = option.id;
        saveState();
        appendMessage('user', 'answer', option.label[state.locale]);
        state.step = 'summary';
        saveState();
        appendMessage('agent', 'step', t('summaryQuestion'));
        renderAll(true);
      },
      state.timelineId === option.id,
    ),
  );
  optionsView(t('timelineQuestion'), buttons, 'budget');
}

function summaryText() {
  const def = serviceById(/** @type {import('./service-data.js').ServiceId} */ (state.serviceId));
  const budget = BUDGET_OPTIONS.find(option => option.id === state.budgetId);
  const timeline = TIMELINE_OPTIONS.find(option => option.id === state.timelineId);
  return [
    `${t('summaryService')}: ${def?.name[state.locale] ?? '-'}`,
    `${t('summaryBudget')}: ${budget?.label[state.locale] ?? '-'}`,
    `${t('summaryTimeline')}: ${timeline?.label[state.locale] ?? '-'}`,
    `${t('summaryEmail')}: ${state.email}`,
  ].join('\n');
}

function renderSummary(submittedView = false) {
  const form = el('form', 'flow-form');
  form.setAttribute('novalidate', '');
  form.append(el('p', 'chat-greeting', submittedView ? t('submitted') : t('summaryQuestion')));
  const summary = el('p', 'flow-summary', summaryText());
  form.append(summary);

  const noteId = 'chatFlowNote';
  const noteLabel = el('label', '', t('noteLabel'));
  noteLabel.htmlFor = noteId;
  const note = document.createElement('textarea');
  note.id = noteId;
  note.maxLength = 3000;
  note.placeholder = t('notePlaceholder');
  note.value = state.note;
  note.addEventListener('input', () => {
    state.note = note.value;
    state.pendingSubmissionId = '';
    saveState();
  });
  form.append(noteLabel, note);

  const err = errorLine('');
  err.hidden = true;
  form.append(err);

  const actions = el('div', 'flow-actions');
  const submitButton = el('button', 'action', submittedView ? t('sendMore') : t('submit'));
  submitButton.type = 'submit';
  actions.append(submitButton);
  if (!submittedView) actions.append(backButton('timeline'));
  if (submittedView) {
    const fresh = el('button', 'flow-back', t('newConsultation'));
    fresh.type = 'button';
    fresh.addEventListener('click', resetConsultation);
    actions.append(fresh);
  }
  form.append(actions);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submitButton.disabled) return;
    const owner = state;
    for (const button of actions.querySelectorAll('button')) button.disabled = true;
    note.readOnly = true;
    const original = submitButton.textContent;
    submitButton.textContent = t('sending');
    err.hidden = true;
    try {
      if (!(await synchronize()) || owner !== state) throw new Error('offline');
      if (!state.pendingSubmissionId) state.pendingSubmissionId = createId();
      saveState();
      const def = serviceById(
        /** @type {import('./service-data.js').ServiceId} */ (state.serviceId),
      );
      const data = await callChat(
        {
          action: 'submit_consultation',
          clientSubmissionId: state.pendingSubmissionId,
          summary: {
            service: def?.name.en ?? state.serviceId,
            serviceId: state.serviceId,
            scope: serviceScope(),
            budget: state.budgetId,
            timeline: state.timelineId,
            note: state.note.trim(),
            locale: state.locale,
            email: state.email,
          },
        },
        owner.accessKey,
      );
      if (owner !== state) return;
      if (!data?.emailed) throw new Error('mail_failed');
      if (state.note.trim()) appendMessage('user', 'note', state.note.trim());
      state.note = '';
      state.submittedAt = Date.now();
      updateExpiry(data.expiresAt);
      state.pendingSubmissionId = '';
      state.step = 'submitted';
      saveState();
      appendMessage('system', 'system', t('submitted'));
      renderAll(true);
      helperEl.textContent = t('received');
      setTimeout(() => {
        if (owner === state) helperEl.textContent = '';
      }, 3500);
    } catch {
      err.textContent = t('failedSubmit');
      err.hidden = false;
      for (const button of actions.querySelectorAll('button')) button.disabled = false;
      note.readOnly = false;
      submitButton.textContent = original;
    }
  });

  flowEl.replaceChildren(form);
}

function renderControls() {
  switch (state.step) {
    case 'start':
      renderStart();
      break;
    case 'language':
      renderLanguage();
      break;
    case 'service':
      renderService();
      break;
    case 'budget':
      renderBudget();
      break;
    case 'timeline':
      renderTimeline();
      break;
    case 'branch':
      renderBranch();
      break;
    case 'summary':
      renderSummary(false);
      break;
    case 'submitted':
      renderSummary(true);
      break;
    default:
      state.step = 'start';
      renderStart();
  }
}

function renderAll(focusFirst = false) {
  metaRow.hidden = !state.email;
  resetButton.textContent = t('reset');
  const label = document.getElementById('chatEmailLabel');
  if (label) label.textContent = state.email ? `${state.email} · ${t('continueSession')}` : '';
  helperEl.setAttribute('role', 'status');
  helperEl.textContent = isConfigured() ? '' : t('offline');
  renderControls();
  flowEl.scrollTop = 0;
  renderMessages();
  if (focusFirst && isOpen) focusFlow();
}

function focusFlow() {
  const target = flowEl.querySelector(
    'input, textarea, button, a.flow-option, .chat-greeting, .flow-summary',
  );
  if (target instanceof HTMLElement) {
    if (target.tagName === 'P') target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
}

function resetConsultation() {
  replaceConsultation();
  restoreMode = false;
  saveState();
  renderAll(true);
}

/** @param {boolean} open */
function setOpen(open) {
  isOpen = open;
  panel.hidden = !open;
  fab.setAttribute('aria-expanded', String(open));
  fab.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
  if (open) {
    dismissTeaser();
    if (state.expiresAt && state.expiresAt <= Date.now()) resetConsultation();
    if (state.messages.some(message => !message.synced)) void synchronize();
    messagesEl.scrollTop = messagesEl.scrollHeight;
    flowEl.scrollTop = 0;
    focusFlow();
  } else {
    fab.focus();
  }
}

fab.addEventListener('click', () => setOpen(!isOpen));
const closeButton = /** @type {HTMLButtonElement} */ (document.getElementById('chatClose'));
closeButton.addEventListener('click', () => setOpen(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && isOpen) setOpen(false);
});
for (const opener of document.querySelectorAll('[data-chat-open]')) {
  opener.addEventListener('click', () => setOpen(true));
}
resetButton.addEventListener('click', resetConsultation);

renderAll();

// Chat teaser: a one-time nudge above the chat button.
const teaser = /** @type {HTMLElement} */ (document.getElementById('chatTeaser'));
const teaserClose = /** @type {HTMLButtonElement} */ (document.getElementById('chatTeaserClose'));
let teaserTimer = 0;
/** @param {boolean} show */
function setTeaserVisible(show) {
  teaser.hidden = !show;
}
function dismissTeaser() {
  clearTimeout(teaserTimer);
  setTeaserVisible(false);
  try {
    sessionStorage.setItem('liana.teaser.dismissed', '1');
  } catch {
    // Session storage may be unavailable; the teaser simply hides now.
  }
}
try {
  if (!sessionStorage.getItem('liana.teaser.dismissed')) {
    teaserTimer = setTimeout(() => setTeaserVisible(!isOpen), 1200);
  }
} catch {
  teaserTimer = setTimeout(() => setTeaserVisible(!isOpen), 1200);
}
teaserClose.addEventListener('click', dismissTeaser);
addEventListener(
  'scroll',
  () => {
    if (window.scrollY > 400) dismissTeaser();
  },
  { passive: true },
);
