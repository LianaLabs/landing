function appendInline(container, source) {
  const tokenPattern =
    /(`+)(.+?)\1|\*\*(.+?)\*\*|__(.+?)__|~~(.+?)~~|\*([^*]+)\*|_([^_]+)_|\[([^\]]+)\]\(([^)\s]+)\)/gu;
  let lastIndex = 0;
  for (const match of source.matchAll(tokenPattern)) {
    const index = match.index ?? 0;
    if (index > lastIndex)
      container.append(document.createTextNode(source.slice(lastIndex, index)));
    let node;
    if (match[2] !== undefined) {
      node = document.createElement('code');
      node.textContent = match[2];
    } else if (match[3] !== undefined || match[4] !== undefined) {
      node = document.createElement('strong');
      node.textContent = match[3] ?? match[4];
    } else if (match[5] !== undefined) {
      node = document.createElement('del');
      node.textContent = match[5];
    } else if (match[6] !== undefined || match[7] !== undefined) {
      node = document.createElement('em');
      node.textContent = match[6] ?? match[7];
    } else {
      const rawHref = match[9];
      let safeHref = '';
      try {
        const url = new URL(rawHref, window.location.href);
        if (['http:', 'https:', 'mailto:'].includes(url.protocol)) safeHref = url.href;
      } catch {
        safeHref = '';
      }
      if (safeHref) {
        node = document.createElement('a');
        node.href = safeHref;
        node.rel = 'noopener noreferrer';
        node.textContent = match[8];
      } else {
        node = document.createTextNode(match[8]);
      }
    }
    container.append(node);
    lastIndex = index + match[0].length;
  }
  if (lastIndex < source.length) container.append(document.createTextNode(source.slice(lastIndex)));
}

function appendParagraph(parent, lines) {
  const paragraph = document.createElement('p');
  appendInline(paragraph, lines.join(' '));
  parent.append(paragraph);
}

function renderMarkdown(source, preview) {
  const lines = source.replace(/\r\n?/gu, '\n').split('\n');
  const fragment = document.createDocumentFragment();
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) {
      index += 1;
      continue;
    }

    const fence = line.match(/^\s*```(?:[^\s`]*)?\s*$/u);
    if (fence) {
      index += 1;
      const codeLines = [];
      while (index < lines.length && !/^\s*```\s*$/u.test(lines[index])) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.append(code);
      fragment.append(pre);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/u);
    if (heading) {
      const element = document.createElement(`h${heading[1].length}`);
      appendInline(element, heading[2]);
      fragment.append(element);
      index += 1;
      continue;
    }

    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/u.test(line)) {
      fragment.append(document.createElement('hr'));
      index += 1;
      continue;
    }

    if (/^\s*>\s?/u.test(line)) {
      const quoteLines = [];
      while (index < lines.length && /^\s*>\s?/u.test(lines[index])) {
        quoteLines.push(lines[index].replace(/^\s*>\s?/u, ''));
        index += 1;
      }
      const quote = document.createElement('blockquote');
      appendParagraph(quote, quoteLines);
      fragment.append(quote);
      continue;
    }

    const listMatch = line.match(/^\s*(?:([-+*])|(\d+)\.)\s+(.+)$/u);
    if (listMatch) {
      const ordered = Boolean(listMatch[2]);
      const list = document.createElement(ordered ? 'ol' : 'ul');
      while (index < lines.length) {
        const itemMatch = lines[index].match(/^\s*(?:([-+*])|(\d+)\.)\s+(.+)$/u);
        if (!itemMatch || Boolean(itemMatch[2]) !== ordered) break;
        const item = document.createElement('li');
        appendInline(item, itemMatch[3]);
        list.append(item);
        index += 1;
      }
      fragment.append(list);
      continue;
    }

    const paragraphLines = [line.trim()];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^(?:#{1,3}\s|```|>\s?|(?:[-+*]|\d+\.)\s|(?:---+|\*\*\*+|___+)\s*$)/u.test(
        lines[index].trimStart(),
      )
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }
    appendParagraph(fragment, paragraphLines);
  }
  preview.replaceChildren(fragment);
}

const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('markdown-input'));
const preview = /** @type {HTMLElement} */ (document.getElementById('markdown-output'));
const status = /** @type {HTMLElement} */ (document.getElementById('markdown-status'));
const characterCount = /** @type {HTMLElement} */ (
  document.getElementById('markdown-character-count')
);

function updatePreview() {
  if (input.value.trim()) {
    renderMarkdown(input.value, preview);
  } else {
    const empty = document.createElement('p');
    empty.className = 'markdown-empty';
    empty.textContent = 'Your formatted preview will appear here.';
    preview.replaceChildren(empty);
  }
  characterCount.textContent = `${input.value.length} characters`;
  status.textContent = input.value.trim() ? 'Preview updated.' : 'Enter Markdown to preview it.';
}

input.addEventListener('input', updatePreview);
document.getElementById('load-markdown-example').addEventListener('click', () => {
  input.value = `# Project notes

Keep the next draft **short and clear**.

## Checklist

- Review the outline
- Send the updated *schedule*
- Save the changes

\`npm run build\` checks the local site.

> A useful note stays close to the work.
`;
  updatePreview();
  input.focus();
});
document.getElementById('clear-markdown').addEventListener('click', () => {
  input.value = '';
  updatePreview();
  input.focus();
});

updatePreview();
