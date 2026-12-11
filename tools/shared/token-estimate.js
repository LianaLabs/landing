const TOKEN_PARTS = /[\p{L}\p{M}]+|[\p{N}]+|[^\s]/gu;
const EAST_ASIAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const LETTERS = /^[\p{L}\p{M}]+$/u;
const NUMBERS = /^\p{N}+$/u;

/**
 * This is a visible heuristic, not a model tokenizer.
 * @param {string} text
 */
export function estimateTokens(text) {
  const parts = text.match(TOKEN_PARTS) ?? [];
  let estimatedTokens = 0;

  for (const part of parts) {
    if (EAST_ASIAN.test(part)) {
      estimatedTokens += [...part].length;
    } else if (NUMBERS.test(part)) {
      estimatedTokens += Math.max(1, Math.ceil([...part].length / 3));
    } else if (LETTERS.test(part)) {
      estimatedTokens += Math.max(1, Math.ceil([...part].length / 4));
    } else {
      estimatedTokens += 1;
    }
  }

  return {
    estimatedTokens,
    characters: [...text].length,
    words: text.trim() ? (text.trim().match(/\S+/gu) ?? []).length : 0,
  };
}
