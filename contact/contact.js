const form = /** @type {HTMLFormElement} */ (document.querySelector('.inquiry-form'));
const copy = /** @type {HTMLButtonElement} */ (form.querySelector('.inquiry-copy'));
const statusEl = /** @type {HTMLElement} */ (form.querySelector('.inquiry-status'));
const replyInput = /** @type {HTMLInputElement} */ (form.querySelector('#reply'));

const topic = /** @type {HTMLSelectElement} */ (form.querySelector('#topic'));
const messageInput = /** @type {HTMLTextAreaElement} */ (form.querySelector('#message'));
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

function draft() {
  const values = new FormData(form);
  /**
   * @param {string} name
   * @returns {string}
   */
  const text = name => String(values.get(name) ?? '').trim();
  const message = [
    `Project topic: ${text('topic')}`,
    `Name or team: ${text('sender')}`,
    `Reply email: ${text('reply')}`,
    `Privacy notice: 2026-12-11; collection and use consent given at ${new Date().toISOString()}`,
  ];
  if (text('schedule')) message.push(`Target timing: ${text('schedule')}`);
  message.push('', text('message'));
  return { title: `[Liana Labs inquiry] ${text('topic')}`, body: message.join('\r\n') };
}

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const { title, body } = draft();
  statusEl.textContent =
    'Review the draft in your email app. If it doesn’t open, copy the message and send it by email.';
  location.href = `mailto:boyd@lianalabs.org?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
});

if (navigator.clipboard?.writeText) {
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    if (!form.reportValidity()) return;
    const { title, body } = draft();
    try {
      await navigator.clipboard.writeText(`${title}\r\n\r\n${body}`);
      statusEl.textContent = 'Message copied. Use the email link above to send it.';
    } catch {
      statusEl.textContent =
        'Couldn’t copy the message. Select the text to copy it or use the email link above.';
    }
  });
}
