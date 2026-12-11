const grid = /** @type {HTMLElement} */ (document.getElementById('tool-grid'));
const count = /** @type {HTMLElement} */ (document.getElementById('tool-count'));
const searchStatus = /** @type {HTMLElement} */ (document.getElementById('search-status'));
const emptyState = /** @type {HTMLElement} */ (document.getElementById('empty-state'));
const mainSearch = /** @type {HTMLInputElement} */ (document.getElementById('catalog-search'));
const sortSelect = /** @type {HTMLSelectElement} */ (document.getElementById('sort-tools'));
const categoryFilters = /** @type {HTMLElement} */ (document.getElementById('category-filters'));
const pagination = /** @type {HTMLElement} */ (document.getElementById('pagination'));
const paginationPages = /** @type {HTMLElement} */ (document.getElementById('pagination-pages'));
const previousPage = /** @type {HTMLButtonElement} */ (document.getElementById('previous-page'));
const nextPage = /** @type {HTMLButtonElement} */ (document.getElementById('next-page'));
const pageStatus = /** @type {HTMLElement} */ (document.getElementById('page-status'));
const cards = [];
const pageSize = 16;

const spotlightSamples = [
  {
    id: 'json-formatter',
    input: 'JSON',
    output: 'Formatted',
    code: '{ "status": "ready",\n  "items": [1, 2, 3] }',
  },
  {
    id: 'word-counter',
    input: 'Text',
    output: 'Counts',
    code: 'Words · Characters · Lines\nReading time',
  },
  {
    id: 'text-case',
    input: 'UPPERCASE',
    output: 'Title case',
    code: 'MAKE IT CLEAR\nMake It Clear',
  },
  {
    id: 'qr-code-generator',
    input: 'Short text',
    output: 'QR / Barcode',
    code: 'Micro QR · Code 128\nReady to download',
  },
  {
    id: 'format-converter',
    input: 'JSON',
    output: 'YAML',
    code: 'ready: true\nitems: [1, 2, 3]',
  },
  {
    id: 'markdown-preview',
    input: 'Markdown',
    output: 'Preview',
    code: '# Notes\n**Clear text**',
  },
  {
    id: 'javascript-playground',
    input: 'JavaScript',
    output: 'Result',
    code: 'console.log("ready");\n› ready',
  },
  {
    id: 'python-playground',
    input: 'Python',
    output: 'Result',
    code: 'print("ready")\n› ready',
  },
  {
    id: 'url-encoder',
    input: 'URL text',
    output: 'Encoded',
    code: 'hello world\nhello%20world',
  },
  {
    id: 'base64-converter',
    input: 'Hello',
    output: 'Base64',
    code: 'SGVsbG8=\nUTF-8 text',
  },
  {
    id: 'uuid-generator',
    input: 'Generate',
    output: 'UUID v4',
    code: '8d2a… · v4',
  },
  {
    id: 'timestamp-converter',
    input: 'Unix time',
    output: 'ISO date',
    code: '1735689600\n2025-01-01T00:00:00Z',
  },
  {
    id: 'regex-tester',
    input: '/alpha/',
    output: 'Matches',
    code: 'alpha beta alpha\n▲      ·     ▲',
  },
  {
    id: 'text-diff',
    input: 'Before',
    output: 'After',
    code: '− old line\n+ new line',
  },
  {
    id: 'token-counter',
    input: 'Text',
    output: 'Estimate',
    code: 'Visible heuristic\nNot model-exact',
  },
  {
    id: 'document-text-extractor',
    input: '.docx',
    output: 'Text',
    code: 'Read locally\nExtract readable text',
  },
];

let tools = [];
let activeCategory = 'all';
let currentPage = 1;
let currentPageCount = 1;
let currentQuery = '';
let spotlightId = '';

function previewMarkup(tool) {
  if (tool.id === 'json-formatter') {
    return '<div class="card-preview" data-ui><code>{ &quot;status&quot;: &quot;ready&quot;,<br />&nbsp; &quot;items&quot;: [1, 2, 3] }</code></div>';
  }
  if (tool.id === 'word-counter') {
    return '<div class="card-preview card-preview--counter" data-ui><div class="counter-preview"><strong>128</strong><span>Words</span></div><div class="counter-preview"><strong>742</strong><span>Characters</span></div><div class="counter-preview"><strong>2 min</strong><span>Read time</span></div></div>';
  }
  if (tool.id === 'qr-code-generator') {
    return '<div class="card-preview card-preview--qr" data-ui aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span><span></span></div>';
  }
  if (tool.id === 'format-converter') {
    return '<div class="card-preview card-preview--formats" data-ui><code>JSON <b>→</b> CSV <b>→</b> YAML</code></div>';
  }
  if (tool.id === 'markdown-preview') {
    return '<div class="card-preview card-preview--markdown" data-ui><code><strong>#</strong> Notes<br /><strong>**</strong> clear text <strong>**</strong></code></div>';
  }
  if (tool.id === 'javascript-playground') {
    return '<div class="card-preview card-preview--javascript" data-ui><code>console.log(<em>"ready"</em>)<br /><span>› ready</span></code></div>';
  }
  if (tool.id === 'python-playground') {
    return '<div class="card-preview card-preview--javascript" data-ui><code>print(<em>"ready"</em>)<br /><span>› ready</span></code></div>';
  }
  if (tool.id === 'url-encoder') {
    return '<div class="card-preview card-preview--url" data-ui><code>hello world <b>→</b> hello%20world</code></div>';
  }
  if (tool.id === 'base64-converter') {
    return '<div class="card-preview card-preview--base64" data-ui><code>Hello <b>→</b> SGVsbG8=</code></div>';
  }
  if (tool.id === 'uuid-generator') {
    return '<div class="card-preview card-preview--uuid" data-ui><code>8d2a… · v4</code></div>';
  }
  if (tool.id === 'timestamp-converter') {
    return '<div class="card-preview card-preview--timestamp" data-ui><code>1735689600 <b>→</b> UTC</code></div>';
  }
  if (tool.id === 'regex-tester') {
    return '<div class="card-preview card-preview--regex" data-ui><code>/\\bword\\b/ <b>→</b> 3 matches</code></div>';
  }
  if (tool.id === 'text-diff') {
    return '<div class="card-preview card-preview--diff" data-ui><code><span>− old line</span><br /><b>+ new line</b></code></div>';
  }
  if (tool.id === 'token-counter') {
    return '<div class="card-preview card-preview--tokens" data-ui><code>Text <b>→</b> ~42 tokens</code></div>';
  }
  if (tool.id === 'document-text-extractor') {
    return '<div class="card-preview card-preview--document" data-ui><code>.docx <b>→</b> text</code></div>';
  }
  return '<div class="card-preview" data-ui><div class="case-preview"><span>MAKE IT CLEAR</span><span>make it clear</span><span>Make It Clear</span></div></div>';
}

function createCard(tool) {
  const article = document.createElement('article');
  const link = document.createElement('a');
  link.className = 'tool-card';
  link.href = tool.href;
  link.dataset.category = tool.category;
  link.dataset.search = [tool.name, tool.description, tool.category, ...tool.keywords]
    .join(' ')
    .toLowerCase();
  link.setAttribute('aria-label', `${tool.name}: ${tool.description}`);

  const top = document.createElement('div');
  top.className = 'card-top';
  const category = document.createElement('span');
  category.className = 'card-category';
  category.textContent = tool.category;
  const arrow = document.createElement('span');
  arrow.className = 'card-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '↗';
  top.append(category, arrow);

  const preview = document.createElement('div');
  preview.innerHTML = previewMarkup(tool);

  const copy = document.createElement('div');
  copy.className = 'card-copy';
  const heading = document.createElement('h3');
  heading.textContent = tool.name;
  const description = document.createElement('p');
  description.textContent = tool.description;
  copy.append(heading, description);

  link.append(top, preview.firstElementChild, copy);
  article.append(link);
  return { article, link, tool };
}

function syncQuery(value, updateUrl = true) {
  const query = value.trim();
  if (currentQuery !== query) currentPage = 1;
  currentQuery = query;
  mainSearch.value = value;
  if (updateUrl) {
    const url = new URL(window.location.href);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url);
  }
  render();
}

function render() {
  const query = mainSearch.value.trim().toLocaleLowerCase();
  const sort = sortSelect.value;
  const filtered = cards.filter(({ link }) => {
    const categoryMatch = activeCategory === 'all' || link.dataset.category === activeCategory;
    const searchMatch =
      !query || query.split(/\s+/u).every(term => link.dataset.search.includes(term));
    return categoryMatch && searchMatch;
  });

  filtered.sort((left, right) => {
    if (sort === 'az') return left.tool.name.localeCompare(right.tool.name);
    if (sort === 'newest') {
      return (
        right.tool.updated.localeCompare(left.tool.updated) ||
        left.tool.name.localeCompare(right.tool.name)
      );
    }
    return left.tool.recommended - right.tool.recommended;
  });

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  currentPageCount = pageCount;
  currentPage = Math.min(currentPage, pageCount);
  const pageStart = (currentPage - 1) * pageSize;
  const pageTools = filtered.slice(pageStart, pageStart + pageSize);

  grid.replaceChildren(...pageTools.map(({ article }) => article));
  grid.setAttribute('aria-busy', 'false');
  count.textContent = `${filtered.length} ${filtered.length === 1 ? 'tool' : 'tools'}`;
  searchStatus.textContent = `${filtered.length} ${filtered.length === 1 ? 'tool' : 'tools'} found`;
  emptyState.hidden = filtered.length !== 0;
  renderPagination(pageCount, filtered.length, pageStart, pageTools.length);
}

function renderPagination(pageCount, total, pageStart, visibleCount) {
  pagination.hidden = pageCount <= 1;
  if (pagination.hidden) return;

  previousPage.disabled = currentPage === 1;
  nextPage.disabled = currentPage === pageCount;

  const pageWindow = window.matchMedia('(max-width: 640px)').matches ? 0 : 1;
  const visiblePages = new Set([1, pageCount]);
  for (
    let page = Math.max(2, currentPage - pageWindow);
    page <= Math.min(pageCount - 1, currentPage + pageWindow);
    page += 1
  ) {
    visiblePages.add(page);
  }

  const pageItems = [];
  let previous = 0;
  for (const page of [...visiblePages].sort((left, right) => left - right)) {
    if (page - previous > 1) {
      const ellipsis = document.createElement('span');
      ellipsis.className = 'page-ellipsis';
      ellipsis.setAttribute('aria-hidden', 'true');
      ellipsis.textContent = '…';
      pageItems.push(ellipsis);
    }

    const button = document.createElement('button');
    button.className = 'page-number';
    button.type = 'button';
    button.textContent = String(page);
    button.dataset.page = String(page);
    button.setAttribute('aria-label', `Page ${page}`);
    if (page === currentPage) button.setAttribute('aria-current', 'page');
    pageItems.push(button);
    previous = page;
  }

  paginationPages.replaceChildren(...pageItems);
  const firstVisible = total === 0 ? 0 : pageStart + 1;
  const lastVisible = pageStart + visibleCount;
  pageStatus.textContent = `Showing ${firstVisible}–${lastVisible} of ${total} tools. Page ${currentPage} of ${pageCount}.`;
}

function setCategory(category) {
  if (activeCategory !== category) currentPage = 1;
  activeCategory = category;
  for (const button of categoryFilters.querySelectorAll('.filter-chip')) {
    const selected = button.dataset.category === category;
    button.classList.toggle('is-active', selected);
    button.setAttribute('aria-pressed', String(selected));
  }
  render();
}

function createCategoryButton(category, label) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'filter-chip';
  button.dataset.category = category;
  button.textContent = label;
  button.setAttribute('aria-pressed', String(category === activeCategory));
  if (category === activeCategory) button.classList.add('is-active');
  button.addEventListener('click', () => setCategory(category));
  return button;
}

function renderCategories() {
  const categories = [...new Set(tools.map(tool => tool.category).filter(Boolean))].sort(
    (left, right) => left.localeCompare(right),
  );
  categoryFilters.replaceChildren(
    createCategoryButton('all', 'All tools'),
    ...categories.map(category => createCategoryButton(category, category)),
  );
}

function renderSpotlight(avoidCurrent = false) {
  const available = spotlightSamples
    .map(sample => ({ sample, tool: tools.find(tool => tool.id === sample.id) }))
    .filter(item => item.tool);
  if (available.length === 0) return;

  const choices =
    avoidCurrent && available.length > 1
      ? available.filter(item => item.tool.id !== spotlightId)
      : available;
  const { sample, tool } = choices[Math.floor(Math.random() * choices.length)];
  const preview = /** @type {HTMLAnchorElement} */ (
    document.getElementById('catalog-hero-preview')
  );
  const label = document.getElementById('catalog-preview-label');
  const flow = document.getElementById('catalog-preview-flow');
  const input = document.getElementById('catalog-preview-input');
  const output = document.getElementById('catalog-preview-output');
  const code = document.getElementById('catalog-preview-code');
  const action = document.getElementById('catalog-preview-action');
  const status = document.getElementById('spotlight-status');

  if (!preview || !label || !flow || !input || !output || !code || !action) return;

  spotlightId = tool.id;
  preview.href = tool.href;
  preview.setAttribute('aria-label', `${tool.name}: ${tool.description}`);
  label.textContent = `${tool.name} · Local`;
  input.textContent = sample.input;
  output.textContent = sample.output;
  flow.setAttribute('aria-label', `${sample.input} to ${sample.output}`);
  code.textContent = sample.code;
  action.textContent = `Open ${tool.name}`;
  if (status) status.textContent = `${tool.name} is now featured.`;
}

async function loadCatalog() {
  try {
    const response = await fetch('/tools/catalog.json');
    if (!response.ok) throw new Error('The tool list could not be loaded.');
    tools = await response.json();
    renderSpotlight();
    renderCategories();
    for (const tool of tools) cards.push(createCard(tool));
    syncQuery(new URL(window.location.href).searchParams.get('q') ?? '', false);
  } catch {
    count.textContent = 'Tools unavailable';
    searchStatus.textContent = 'The tool list could not load';
    grid.setAttribute('aria-busy', 'false');
    emptyState.hidden = false;
    emptyState.querySelector('h3').textContent = 'The tool list could not load';
    emptyState.querySelector('p').textContent = 'Refresh this page to try again.';
    document.getElementById('clear-filters').hidden = true;
  }
}

mainSearch.addEventListener('input', () => syncQuery(mainSearch.value));

for (const button of document.querySelectorAll('[data-query]')) {
  button.addEventListener('click', () => {
    syncQuery(button.dataset.query ?? '');
    mainSearch.focus();
  });
}

sortSelect.addEventListener('change', () => {
  currentPage = 1;
  render();
});
previousPage.addEventListener('click', () => {
  if (currentPage > 1) {
    currentPage -= 1;
    render();
  }
});
nextPage.addEventListener('click', () => {
  if (currentPage < currentPageCount) {
    currentPage += 1;
    render();
  }
});
paginationPages.addEventListener('click', event => {
  const target = /** @type {Element} */ (event.target);
  const button = target.closest('button[data-page]');
  if (!(button instanceof HTMLButtonElement)) return;
  const page = Number(button.dataset.page);
  if (page === currentPage) return;
  currentPage = page;
  render();
  paginationPages.querySelector(`[data-page="${page}"]`)?.focus();
});
document.getElementById('clear-filters').addEventListener('click', () => {
  setCategory('all');
  syncQuery('');
});

const refreshSpotlight = /** @type {SVGSVGElement} */ (
  document.getElementById('refresh-spotlight')
);
refreshSpotlight.addEventListener('click', () => {
  renderSpotlight(true);
});
refreshSpotlight.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    refreshSpotlight.click();
  } else if (event.key === ' ') {
    event.preventDefault();
  }
});
refreshSpotlight.addEventListener('keyup', event => {
  if (event.key !== ' ') return;
  event.preventDefault();
  refreshSpotlight.click();
});

window.addEventListener('keydown', event => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)
    return;
  event.preventDefault();
  mainSearch.focus();
});

window.addEventListener('popstate', () => {
  syncQuery(new URL(window.location.href).searchParams.get('q') ?? '', false);
});

loadCatalog();
