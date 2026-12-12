import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../supabase-client.js';

const PRIVACY_NOTICE_VERSION = '2026-12-12';

const form = /** @type {HTMLFormElement} */ (document.querySelector('.inquiry-form'));
const statusEl = /** @type {HTMLElement} */ (form.querySelector('.inquiry-status'));
const submitButton = /** @type {HTMLButtonElement} */ (form.querySelector('button[type="submit"]'));
const replyInput = /** @type {HTMLInputElement} */ (form.querySelector('#reply'));
const topic = /** @type {HTMLSelectElement} */ (form.querySelector('#topic'));
const messageInput = /** @type {HTMLTextAreaElement} */ (form.querySelector('#message'));
const privacyConsent = /** @type {HTMLInputElement} */ (form.querySelector('#inquiry-consent'));
const transferConsent = /** @type {HTMLInputElement} */ (form.querySelector('#inquiry-transfer'));

const project = new URLSearchParams(location.search).get('project');
const initialTopic = [...topic.options].find(option => option.dataset.project === project);
if (initialTopic && !topic.value) topic.value = initialTopic.value;

const defaultExample = messageInput.placeholder;
function updateExample() {
  const selected = topic.selectedOptions[0]?.dataset.project;
  if (selected === 'app') {
    messageInput.placeholder =
      'For example, our team needs to record photos and notes at each site visit.';
  } else if (selected === 'automation') {
    messageInput.placeholder =
      'For example, we copy prices from a spreadsheet into every quote. Could we automate that?';
  } else {
    messageInput.placeholder =
      selected === 'website'
        ? defaultExample
        : 'Tell us what you do today and what you’d like to change.';
  }
}
topic.addEventListener('change', updateExample);
updateExample();

replyInput.addEventListener('blur', () => {
  replyInput.value = replyInput.value.trim();
});

let pendingSubmissionId = '';
function submissionId() {
  if (!pendingSubmissionId) pendingSubmissionId = crypto.randomUUID();
  return pendingSubmissionId;
}

form.addEventListener('input', () => {
  pendingSubmissionId = '';
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitButton.disabled || !form.reportValidity()) return;
  if (!privacyConsent.checked) {
    statusEl.textContent = 'Please read the Privacy Notice and consent before sending.';
    privacyConsent.focus();
    return;
  }
  if (!transferConsent.checked) {
    statusEl.textContent = 'Please consent to the stated overseas data processing before sending.';
    transferConsent.focus();
    return;
  }
  const values = new FormData(form);
  const text = (/** @type {string} */ name) => String(values.get(name) ?? '').trim();
  const controls = form.querySelectorAll(
    'input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
  );
  for (const control of controls) {
    control.setAttribute('disabled', '');
  }
  submitButton.disabled = true;
  statusEl.textContent = 'Sending…';
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/chat-inbox`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify({
        action: 'contact_submit',
        clientSubmissionId: submissionId(),
        topic: text('topic'),
        name: text('sender'),
        replyEmail: text('reply'),
        schedule: text('schedule') || null,
        message: text('message'),
        website: text('website'),
        privacyConsent: true,
        internationalTransferConsent: true,
        privacyNoticeVersion: PRIVACY_NOTICE_VERSION,
        privacyConsentAt: new Date().toISOString(),
        internationalTransferConsentAt: new Date().toISOString(),
      }),
    });
    if (!response.ok || !(await response.json()).emailed)
      throw new Error(`send_failed_${response.status}`);
    pendingSubmissionId = '';
    form.reset();
    updateExample();
    statusEl.textContent = 'Thank you — your inquiry was received. We will reply by email.';
  } catch {
    statusEl.textContent =
      'Sending failed. Your message is kept on this page — check your connection and try again.';
  } finally {
    for (const control of controls) control.removeAttribute('disabled');
    submitButton.disabled = false;
  }
});
