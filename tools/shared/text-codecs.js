const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u;

/**
 * @param {string} text
 */
export function encodeBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

/**
 * @param {string} base64
 */
export function decodeBase64(base64) {
  const compact = base64.replace(/\s/gu, '');
  if (!compact) return '';
  if (compact.length % 4 !== 0 || !BASE64_PATTERN.test(compact)) {
    throw new Error('Enter valid Base64 with complete padding.');
  }

  const binary = atob(compact);
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('The decoded bytes are not valid UTF-8 text.');
  }
}

/**
 * @param {string} text
 * @param {'encode'|'decode'} mode
 */
export function transformUrl(text, mode) {
  if (mode === 'encode') return encodeURIComponent(text);
  try {
    return decodeURIComponent(text);
  } catch {
    throw new Error('The input contains an invalid percent-encoded sequence.');
  }
}
