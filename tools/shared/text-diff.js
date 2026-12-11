const MAX_LINES = 1500;
const MAX_COMPARISONS = 1_000_000;

/**
 * @param {string} value
 */
function splitLines(value) {
  if (!value) return [];
  return value.replace(/\r\n?/gu, '\n').split('\n');
}

/**
 * @param {string} before
 * @param {string} after
 */
export function diffLines(before, after) {
  const left = splitLines(before);
  const right = splitLines(after);
  if (left.length > MAX_LINES || right.length > MAX_LINES) {
    throw new Error(`Compare up to ${MAX_LINES.toLocaleString()} lines on each side.`);
  }
  if (left.length * right.length > MAX_COMPARISONS) {
    throw new Error('This comparison is too large. Try shorter text or fewer lines.');
  }

  const width = right.length + 1;
  const table = new Uint32Array((left.length + 1) * width);
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      const index = i * width + j;
      table[index] =
        left[i] === right[j]
          ? table[(i + 1) * width + j + 1] + 1
          : Math.max(table[(i + 1) * width + j], table[index + 1]);
    }
  }

  const lines = [];
  let i = 0;
  let j = 0;
  let added = 0;
  let removed = 0;
  while (i < left.length || j < right.length) {
    if (i < left.length && j < right.length && left[i] === right[j]) {
      lines.push({ type: 'same', text: left[i] });
      i += 1;
      j += 1;
    } else if (
      i < left.length &&
      (j >= right.length || table[(i + 1) * width + j] >= table[i * width + j + 1])
    ) {
      lines.push({ type: 'removed', text: left[i] });
      removed += 1;
      i += 1;
    } else {
      lines.push({ type: 'added', text: right[j] });
      added += 1;
      j += 1;
    }
  }

  return { lines, added, removed };
}
