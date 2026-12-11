/**
 * Copy text and report the result in a live status element.
 * @param {string} text
 * @param {HTMLElement} status
 */
export async function copyText(text, status) {
  if (!text) {
    status.textContent = 'There is nothing to copy yet.';
    status.dataset.state = 'error';
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    status.textContent = 'Copied to clipboard.';
    status.dataset.state = 'success';
  } catch {
    status.textContent = 'Clipboard access is unavailable. Select the result and copy it.';
    status.dataset.state = 'error';
  }
}

/**
 * Show a short status message.
 * @param {HTMLElement} status
 * @param {string} message
 * @param {'error'|'success'|''} state
 */
export function setStatus(status, message, state = '') {
  status.textContent = message;
  if (state) status.dataset.state = state;
  else delete status.dataset.state;
}
