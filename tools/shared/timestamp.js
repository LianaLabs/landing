const MAX_DATE_MS = 8.64e15;
const SECONDS_THRESHOLD = 1e11;

/**
 * @param {string} value
 */
export function timestampToDate(value) {
  const timestamp = Number(value.trim());
  if (!value.trim() || !Number.isFinite(timestamp)) {
    throw new Error('Enter a Unix timestamp in seconds or milliseconds.');
  }

  const milliseconds = Math.abs(timestamp) < SECONDS_THRESHOLD ? timestamp * 1000 : timestamp;
  if (Math.abs(milliseconds) > MAX_DATE_MS) {
    throw new Error('That timestamp is outside the supported date range.');
  }

  const date = new Date(milliseconds);
  if (Number.isNaN(date.getTime())) {
    throw new Error('That timestamp is not a valid date.');
  }

  return {
    iso: date.toISOString(),
    milliseconds: date.getTime(),
    seconds: Math.floor(date.getTime() / 1000),
  };
}

/**
 * @param {string} value
 */
export function dateToTimestamp(value) {
  const date = new Date(value.trim());
  if (!value.trim() || Number.isNaN(date.getTime())) {
    throw new Error('Enter a date that your browser can read, such as an ISO 8601 date.');
  }

  return {
    iso: date.toISOString(),
    milliseconds: date.getTime(),
    seconds: Math.floor(date.getTime() / 1000),
  };
}
