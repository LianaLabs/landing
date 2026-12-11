/**
 * Liana Labs chat widget (ChannelTalk-style, bottom-right).
 *
 * Flow: the visitor enters an email first (validated). Messages are kept in
 * localStorage per email. When Supabase is configured below, messages are
 * sent through the `chat-inbox` Edge Function (see docs/chat-supabase.md)
 * and agent replies are polled back into this panel. Until then the widget
 * is fully usable locally and says so instead of pretending to deliver.
 */
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './supabase-client.js';
const STORAGE_KEY = 'liana.chat.v1';
const POLL_MS = 30000;
const PRIVACY_NOTICE_VERSION = '2026-12-11';
const BUSINESS_EMAIL = 'boyd@lianalabs.org';

/** @typedef {'user' | 'agent' | 'system'} ChatRole */
/** @typedef {{ id: string, role: ChatRole, text: string, ts: number }} ChatMessage */
/** @typedef {{ activeEmail: string, byEmail: Record<string, ChatMessage[]>, conversationIdByEmail: Record<string, string>, lastReadTs: number, privacyConsentAt: number, internationalTransferConsentAt: number, privacyNoticeVersion: string }} ChatState */

const fab = /** @type {HTMLButtonElement} */ (document.getElementById('chatFab'));
const panel = /** @type {HTMLElement} */ (document.getElementById('chatPanel'));
const badge = /** @type {HTMLElement} */ (document.getElementById('chatBadge'));
const closeButton = /** @type {HTMLButtonElement} */ (document.getElementById('chatClose'));
const metaRow = /** @type {HTMLElement} */ (document.getElementById('chatMeta'));
const emailLabel = /** @type {HTMLElement} */ (document.getElementById('chatEmailLabel'));
const changeEmailButton = /** @type {HTMLButtonElement} */ (
  document.getElementById('chatChangeEmail')
);
const emailForm = /** @type {HTMLFormElement} */ (document.getElementById('chatEmailForm'));
const emailInput = /** @type {HTMLInputElement} */ (document.getElementById('chatEmail'));
const emailError = /** @type {HTMLElement} */ (document.getElementById('chatEmailError'));
const privacyConsent = /** @type {HTMLInputElement} */ (
  document.getElementById('chatPrivacyConsent')
);
const transferConsent = /** @type {HTMLInputElement} */ (
  document.getElementById('chatTransferConsent')
);
const mainView = /** @type {HTMLElement} */ (document.getElementById('chatMain'));
const messagesEl = /** @type {HTMLElement} */ (document.getElementById('chatMessages'));
const sendForm = /** @type {HTMLFormElement} */ (document.getElementById('chatSendForm'));
const textInput = /** @type {HTMLInputElement} */ (document.getElementById('chatText'));
const helperEl = /** @type {HTMLElement} */ (document.getElementById('chatHelper'));

function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function createId() {
  return crypto.randomUUID();
}

/** @returns {ChatState} */
function emptyState() {
  return {
    activeEmail: '',
    byEmail: {},
    conversationIdByEmail: {},
    lastReadTs: 0,
    privacyConsentAt: 0,
    internationalTransferConsentAt: 0,
    privacyNoticeVersion: '',
  };
}

/** @returns {ChatState} */
function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return emptyState();
    return {
      activeEmail: typeof parsed.activeEmail === 'string' ? parsed.activeEmail : '',
      byEmail: typeof parsed.byEmail === 'object' && parsed.byEmail !== null ? parsed.byEmail : {},
      conversationIdByEmail:
        typeof parsed.conversationIdByEmail === 'object' && parsed.conversationIdByEmail !== null
          ? parsed.conversationIdByEmail
          : {},
      lastReadTs: typeof parsed.lastReadTs === 'number' ? parsed.lastReadTs : 0,
      privacyConsentAt: typeof parsed.privacyConsentAt === 'number' ? parsed.privacyConsentAt : 0,
      internationalTransferConsentAt:
        typeof parsed.internationalTransferConsentAt === 'number'
          ? parsed.internationalTransferConsentAt
          : 0,
      privacyNoticeVersion:
        typeof parsed.privacyNoticeVersion === 'string' ? parsed.privacyNoticeVersion : '',
    };
  } catch {
    return emptyState();
  }
}

let state = loadState();
let isOpen = false;

function hasCurrentConsent() {
  return Boolean(
    state.privacyConsentAt &&
    state.internationalTransferConsentAt &&
    state.privacyNoticeVersion === PRIVACY_NOTICE_VERSION,
  );
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage can be unavailable (private mode); the chat still works in-memory.
  }
}

/** @returns {ChatMessage[]} */
function activeMessages() {
  if (!state.activeEmail) return [];
  const list = state.byEmail[state.activeEmail];
  if (!Array.isArray(list)) {
    state.byEmail[state.activeEmail] = [];
    return state.byEmail[state.activeEmail];
  }
  return /** @type {ChatMessage[]} */ (list);
}

/**
 * @param {ChatRole} role
 * @param {string} text
 * @param {string} [id]
 * @returns {ChatMessage}
 */
function appendMessage(role, text, id) {
  const message = { id: id ?? createId(), role, text, ts: Date.now() };
  activeMessages().push(message);
  saveState();
  renderMessages();
  return message;
}

function renderMessages() {
  messagesEl.textContent = '';
  for (const message of activeMessages()) {
    const row = document.createElement('div');
    row.className = `chat-row chat-row--${message.role}`;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    appendBusinessEmailLink(bubble, message.text);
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

/**
 * @param {HTMLElement} target
 * @param {string} text
 */
function appendBusinessEmailLink(target, text) {
  target.replaceChildren();
  const emailIndex = text.indexOf(BUSINESS_EMAIL);
  if (emailIndex < 0) {
    target.textContent = text;
    return;
  }
  target.append(document.createTextNode(text.slice(0, emailIndex)));
  const link = document.createElement('a');
  link.href = `mailto:${BUSINESS_EMAIL}`;
  link.textContent = BUSINESS_EMAIL;
  target.append(link, document.createTextNode(text.slice(emailIndex + BUSINESS_EMAIL.length)));
}

function updateBadge() {
  const unread = state.activeEmail
    ? activeMessages().filter(message => message.role === 'agent' && message.ts > state.lastReadTs)
        .length
    : 0;
  badge.hidden = unread === 0;
  badge.textContent = unread > 99 ? '99+' : String(unread);
}

function syncView() {
  const hasEmail = Boolean(state.activeEmail && hasCurrentConsent());
  emailForm.hidden = hasEmail;
  mainView.hidden = !hasEmail;
  metaRow.hidden = !hasEmail;
  emailLabel.textContent = state.activeEmail;
  const helperText = hasEmail
    ? isConfigured()
      ? 'Replies from us appear in this chat.'
      : `Chat is not connected yet — please email ${BUSINESS_EMAIL}.`
    : '';
  appendBusinessEmailLink(helperEl, helperText);
  renderMessages();
  updateBadge();
}

/** @param {boolean} open */
function setOpen(open) {
  isOpen = open;
  panel.hidden = !open;
  fab.setAttribute('aria-expanded', String(open));
  fab.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
  if (open) {
    dismissTeaser();
    state.lastReadTs = Date.now();
    saveState();
    syncView();
    if (state.activeEmail && hasCurrentConsent()) {
      textInput.focus();
      void pollReplies();
    } else {
      emailInput.focus();
    }
  } else {
    fab.focus();
  }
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
 * Send one message through the Supabase Edge Function (chat-inbox).
 * Throws on any failure so the caller can show a fallback notice.
 * @param {ChatMessage} message
 */
async function sendToEdgeFunction(message) {
  const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-inbox`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
    body: JSON.stringify({
      action: 'send',
      email: state.activeEmail,
      text: message.text,
      clientId: message.id,
      privacyConsent: true,
      internationalTransferConsent: true,
      privacyNoticeVersion: state.privacyNoticeVersion,
      privacyConsentAt: new Date(state.privacyConsentAt).toISOString(),
      internationalTransferConsentAt: new Date(state.internationalTransferConsentAt).toISOString(),
    }),
  });
  if (!response.ok) throw new Error(`send failed: ${response.status}`);
  const data = await response.json().catch(() => null);
  const conversationId = data && typeof data.conversationId === 'string' ? data.conversationId : '';
  if (conversationId) {
    state.conversationIdByEmail[state.activeEmail] = conversationId;
    saveState();
  }
}

/** Poll the Edge Function for agent replies addressed to the active email. */
async function pollReplies() {
  const conversationId = state.conversationIdByEmail[state.activeEmail];
  if (!isConfigured() || !state.activeEmail || !hasCurrentConsent() || !conversationId) {
    return;
  }
  try {
    const params = new URLSearchParams({
      email: state.activeEmail,
      conversationId,
    });
    const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-inbox?${params.toString()}`, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
    });
    if (!response.ok) return;
    const data = await response.json().catch(() => null);
    const incoming = data && Array.isArray(data.messages) ? data.messages : [];
    const list = activeMessages();
    const known = new Set(list.map(message => message.id));
    let changed = false;
    for (const raw of incoming) {
      if (!raw || typeof raw.id !== 'string' || typeof raw.text !== 'string') continue;
      if (known.has(raw.id)) continue;
      /** @type {ChatRole} */
      const role = raw.role === 'agent' || raw.role === 'system' ? raw.role : 'user';
      list.push({
        id: raw.id,
        role,
        text: raw.text,
        ts: typeof raw.ts === 'number' ? raw.ts : Date.now(),
      });
      changed = true;
    }
    if (changed) {
      list.sort((a, b) => a.ts - b.ts);
      saveState();
      renderMessages();
      if (!isOpen) updateBadge();
    }
  } catch {
    // Offline or transient failure: stay quiet and retry on the next poll.
  }
}

fab.addEventListener('click', () => setOpen(!isOpen));
closeButton.addEventListener('click', () => setOpen(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && isOpen) setOpen(false);
});
for (const opener of document.querySelectorAll('[data-chat-open]')) {
  opener.addEventListener('click', () => setOpen(true));
}

emailForm.addEventListener('submit', event => {
  event.preventDefault();
  emailInput.value = emailInput.value.trim();
  const email = emailInput.value.trim().toLowerCase();
  if (!emailInput.checkValidity() || !isValidEmail(email)) {
    emailError.textContent = 'Enter a valid email address, like you@example.com.';
    emailError.hidden = false;
    emailInput.setAttribute('aria-invalid', 'true');
    emailInput.focus();
    return;
  }
  if (!privacyConsent.checked) {
    emailError.textContent = 'Please read the Privacy Notice and consent to chat data use.';
    emailError.hidden = false;
    privacyConsent.focus();
    return;
  }
  if (!transferConsent.checked) {
    emailError.textContent =
      'Please consent to the stated overseas data processing to start a chat.';
    emailError.hidden = false;
    transferConsent.focus();
    return;
  }
  emailError.hidden = true;
  emailInput.removeAttribute('aria-invalid');
  state.activeEmail = email;
  state.privacyConsentAt = Date.now();
  state.internationalTransferConsentAt = Date.now();
  state.privacyNoticeVersion = PRIVACY_NOTICE_VERSION;
  const existing = state.byEmail[email];
  if (!Array.isArray(existing)) state.byEmail[email] = [];
  const messages = state.byEmail[email];
  if (messages.length === 0) {
    messages.push({
      id: createId(),
      role: 'agent',
      text: 'Hi — thanks for writing in. Tell us what you would like to make: a link, a file, or a few sentences is enough.',
      ts: Date.now(),
    });
  }
  state.lastReadTs = Date.now();
  saveState();
  syncView();
  textInput.focus();
  void pollReplies();
});

changeEmailButton.addEventListener('click', () => {
  emailInput.value = state.activeEmail;
  privacyConsent.checked = false;
  transferConsent.checked = false;
  state.activeEmail = '';
  saveState();
  syncView();
  emailInput.focus();
});

sendForm.addEventListener('submit', async event => {
  event.preventDefault();
  const text = textInput.value.trim();
  if (!text || !state.activeEmail) return;
  const message = appendMessage('user', text);
  textInput.value = '';
  if (!isConfigured()) {
    appendMessage(
      'system',
      `This chat is not connected yet — please email ${BUSINESS_EMAIL} with the same message.`,
    );
    return;
  }
  try {
    await sendToEdgeFunction(message);
  } catch {
    appendMessage('system', `That message did not go through. Please email ${BUSINESS_EMAIL}.`);
  }
});

syncView();
if (isConfigured()) {
  setInterval(() => {
    void pollReplies();
  }, POLL_MS);
}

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
