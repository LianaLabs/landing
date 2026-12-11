export function regexWorkerSource() {
  return `
self.onmessage = function(event) {
  try {
    const data = event.data || {};
    const source = String(data.pattern || "");
    const flags = String(data.flags || "").replace(/[^dgimsuv]/g, "");
    if (new Set(flags).size !== flags.length) {
      throw new Error("Each regular expression flag can be used only once.");
    }
    const globalFlags = flags.includes("g") ? flags : flags + "g";
    const expression = new RegExp(source, globalFlags);
    const matches = [];
    let truncated = false;
    for (const match of String(data.text || "").matchAll(expression)) {
      if (matches.length === 100) {
        truncated = true;
        break;
      }
      matches.push({
        text: match[0],
        index: match.index,
        groups: match.slice(1)
      });
    }
    self.postMessage({ matches: matches, truncated: truncated });
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : "Invalid pattern." });
  }
};`;
}
