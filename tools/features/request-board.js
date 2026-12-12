import { readPublicCache, removePublicCache, writePublicCache } from '../../public-cache.js';
import { callSupabaseFunction } from '../../supabase-client.js';

const boardStatus = /** @type {HTMLElement} */ (document.getElementById('board-status'));
const requestForm = /** @type {HTMLFormElement} */ (document.getElementById('request-form'));
const requestSubmit = /** @type {HTMLButtonElement} */ (document.getElementById('request-submit'));
const requestFormStatus = /** @type {HTMLElement} */ (
  document.getElementById('request-form-status')
);
const requestList = /** @type {HTMLElement} */ (document.getElementById('request-list'));
const requestCount = /** @type {HTMLElement} */ (document.getElementById('request-count'));
const refreshButton = /** @type {HTMLButtonElement} */ (
  document.getElementById('refresh-requests')
);
const thread = /** @type {HTMLElement} */ (document.getElementById('request-thread'));
const threadTitle = /** @type {HTMLElement} */ (document.getElementById('thread-title'));
const threadMeta = /** @type {HTMLElement} */ (document.getElementById('thread-meta'));
const threadBody = /** @type {HTMLElement} */ (document.getElementById('thread-body'));
const repliesList = /** @type {HTMLElement} */ (document.getElementById('request-replies'));
const replyCount = /** @type {HTMLElement} */ (document.getElementById('reply-count'));
const replyForm = /** @type {HTMLFormElement} */ (document.getElementById('reply-form'));
const replyFormStatus = /** @type {HTMLElement} */ (document.getElementById('reply-form-status'));
const backButton = /** @type {HTMLButtonElement} */ (document.getElementById('back-to-requests'));
const searchInput = /** @type {HTMLInputElement} */ (document.getElementById('request-search'));
const similarBox = /** @type {HTMLElement} */ (document.getElementById('similar-requests'));
const similarList = /** @type {HTMLElement} */ (document.getElementById('similar-list'));
const empathyBtn = /** @type {HTMLButtonElement} */ (document.getElementById('empathy-btn'));
const empathyCountEl = /** @type {HTMLElement} */ (document.getElementById('empathy-count'));
const empathyLabel = /** @type {HTMLElement} */ (document.getElementById('empathy-label'));
const threadToolLink = /** @type {HTMLElement} */ (document.getElementById('thread-tool-link'));
const requestPager = /** @type {HTMLElement} */ (document.getElementById('request-pager'));
const newerButton = /** @type {HTMLButtonElement} */ (document.getElementById('request-newer'));
const olderButton = /** @type {HTMLButtonElement} */ (document.getElementById('request-older'));
const pageStatus = /** @type {HTMLElement} */ (document.getElementById('request-page-status'));
let selectedRequestId = '';
let lastRequests = [];
const PAGE_SIZE = 4;
let boardPage = 1;
let boardQuery = '';
/** Total known only after a paged response; null keeps legacy single-page mode. */
let boardTotal = null;
let boardLoadToken = 0;
const pendingEmpathy = new Set();
let threadLoad = 0;

const VISITOR_KEY = 'liana.visitorId';
const EMPATHY_KEY = 'liana.empathy.v1';
function visitorId() {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id || !/^[0-9a-f-]{36}$/iu.test(id)) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}
function reactedIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(EMPATHY_KEY) ?? '[]');
    return new Set(Array.isArray(raw) ? raw.filter(entry => typeof entry === 'string') : []);
  } catch {
    return new Set();
  }
}
function markReacted(requestId) {
  try {
    const ids = reactedIds();
    ids.add(requestId);
    localStorage.setItem(EMPATHY_KEY, JSON.stringify([...ids]));
  } catch {
    // Storage unavailable: the server still dedupes by visitor hash.
  }
}

const STATUS_LABELS = {
  reviewing: 'Under review',
  planned: 'Planned',
  done: 'Done',
  unavailable: 'Not possible',
};
function statusLabel(request) {
  const status = typeof request.status === 'string' ? request.status : 'reviewing';
  return STATUS_LABELS[status] ?? STATUS_LABELS.reviewing;
}
function statusKey(request) {
  const status = typeof request.status === 'string' ? request.status : 'reviewing';
  return status in STATUS_LABELS ? status : 'reviewing';
}
function getRelationCount(request, field) {
  const relation = request[field];
  return Array.isArray(relation) && Number.isFinite(Number(relation[0]?.count))
    ? Number(relation[0].count)
    : 0;
}
const requestListCacheKey = 'tool-requests:list';
const requestCacheTtlMs = 30 * 1000;
const requestCacheOptions = { ttlMs: requestCacheTtlMs, staleMs: 24 * 60 * 60 * 1000 };

function requestThreadCacheKey(requestId) {
  return `tool-requests:thread:${requestId}`;
}

function setStatus(element, message, state = '') {
  element.textContent = message;
  if (state) element.dataset.state = state;
  else delete element.dataset.state;
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function getReplyCount(request) {
  const relation = request.tool_request_replies;
  return Array.isArray(relation) && Number.isFinite(Number(relation[0]?.count))
    ? Number(relation[0].count)
    : 0;
}

function createRequestCard(request) {
  const card = document.createElement('button');
  card.className = 'request-card';
  card.type = 'button';
  card.dataset.requestId = request.id;
  card.setAttribute('aria-controls', 'request-thread');
  card.setAttribute('aria-pressed', String(request.id === selectedRequestId));

  const title = document.createElement('strong');
  title.className = 'request-card-title';
  title.textContent = request.title;
  const excerpt = document.createElement('span');
  excerpt.className = 'request-card-excerpt';
  excerpt.textContent = request.body;
  const meta = document.createElement('span');
  meta.className = 'request-card-meta';
  const author = document.createElement('span');
  author.textContent = request.author_name;
  const date = document.createElement('time');
  date.dateTime = request.created_at;
  date.textContent = formatDate(request.created_at);
  const replies = document.createElement('span');
  const count = getReplyCount(request);
  replies.textContent = `${count} ${count === 1 ? 'reply' : 'replies'}`;
  const status = document.createElement('span');
  status.className = `request-status request-status--${statusKey(request)}`;
  status.textContent = statusLabel(request);
  const empathy = document.createElement('span');
  empathy.textContent = `♥ ${getRelationCount(request, 'tool_request_empathy')}`;
  meta.append(author, date, replies, status, empathy);
  card.append(title, excerpt, meta);
  card.addEventListener('click', () => void loadThread(request.id, true));
  return card;
}

function syncPager() {
  if (boardTotal === null) {
    requestPager.hidden = true;
    return;
  }
  const totalPages = Math.max(1, Math.ceil(boardTotal / PAGE_SIZE));
  requestPager.hidden = totalPages <= 1;
  pageStatus.textContent = `Page ${boardPage} of ${totalPages}`;
  newerButton.disabled = boardPage <= 1;
  olderButton.disabled = boardPage >= totalPages;
}

function renderRequests(requests) {
  searchInput.disabled = false;
  lastRequests = requests;
  // Legacy deployments ignore limit/offset/q and return the first 50:
  // fall back to filtering that list client-side, as before.
  const legacyQuery = boardTotal === null ? searchInput.value.trim().toLowerCase() : '';
  const visible = legacyQuery
    ? requests.filter(request =>
        [request.title, request.body, request.author_name]
          .filter(Boolean)
          .some(field => String(field).toLowerCase().includes(legacyQuery)),
      )
    : requests;
  requestList.replaceChildren();
  if (boardTotal !== null) {
    const start = boardTotal === 0 ? 0 : (boardPage - 1) * PAGE_SIZE + 1;
    const end = Math.min(boardTotal, boardPage * PAGE_SIZE);
    requestCount.textContent = boardQuery
      ? `${boardTotal} ${boardTotal === 1 ? 'request' : 'requests'} matching "${boardQuery}"`
      : `Showing ${start}–${end} of ${boardTotal} ${boardTotal === 1 ? 'request' : 'requests'}`;
  } else {
    requestCount.textContent = legacyQuery
      ? `${visible.length} of ${requests.length} ${requests.length === 1 ? 'request' : 'requests'}`
      : `${requests.length} ${requests.length === 1 ? 'request' : 'requests'}`;
  }
  if (visible.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'request-empty-state';
    empty.textContent =
      boardQuery || legacyQuery
        ? 'No requests match your search. Try another keyword.'
        : 'No requests yet. Add the first idea to start the board.';
    requestList.append(empty);
    syncPager();
    return;
  }
  for (const request of visible) requestList.append(createRequestCard(request));
  syncPager();
}

async function loadRequests(forceRefresh = false) {
  const page = boardPage;
  const query = boardQuery;
  const token = ++boardLoadToken;
  // Only the default first page is cached; other pages/search fetch fresh.
  const cacheKey = page === 1 && !query ? requestListCacheKey : '';
  const cached = cacheKey ? readPublicCache(cacheKey) : null;
  const cachedRequests = Array.isArray(cached?.value)
    ? cached.value
    : Array.isArray(cached?.value?.requests)
      ? cached.value.requests
      : null;
  if (cacheKey && Array.isArray(cached?.value?.requests)) {
    boardTotal =
      typeof cached.value.total === 'number' && Number.isSafeInteger(cached.value.total)
        ? cached.value.total
        : null;
  }
  if (cachedRequests) {
    renderRequests(cachedRequests);
    if (cached.fresh && !forceRefresh) {
      setStatus(
        boardStatus,
        'Requests are public. Keep posts focused on the task, not personal information.',
      );
      return;
    }
  }
  refreshButton.disabled = true;
  if (cachedRequests) {
    setStatus(boardStatus, 'Showing saved requests while checking for updates.');
  } else if (page === 1 && !query) {
    searchInput.disabled = true;
    setStatus(boardStatus, 'Loading requests…');
    requestList.replaceChildren();
    const loading = document.createElement('p');
    loading.className = 'request-empty-state';
    loading.textContent = 'Loading requests…';
    requestList.append(loading);
  } else {
    setStatus(boardStatus, 'Loading requests…');
  }
  try {
    const params = {
      action: 'board_list',
      limit: String(PAGE_SIZE),
      offset: String((page - 1) * PAGE_SIZE),
    };
    if (query) params.q = query;
    const data = await callSupabaseFunction('public-content', { query: params });
    if (token !== boardLoadToken) return;
    if (!Array.isArray(data?.requests)) throw new Error('invalid_request_list');
    const requests = data.requests;
    boardTotal =
      typeof data.total === 'number' && Number.isSafeInteger(data.total) && data.total >= 0
        ? data.total
        : null;
    if (cacheKey) {
      writePublicCache(cacheKey, { requests, total: boardTotal }, requestCacheOptions);
    }
    if (boardTotal !== null && boardTotal > 0 && page > Math.ceil(boardTotal / PAGE_SIZE)) {
      boardPage = Math.ceil(boardTotal / PAGE_SIZE);
      return void loadRequests(true);
    }
    renderRequests(requests);
    setStatus(
      boardStatus,
      'Requests are public. Keep posts focused on the task, not personal information.',
    );
  } catch {
    if (token !== boardLoadToken) return;
    if (cachedRequests) {
      setStatus(boardStatus, 'Showing saved requests. The board could not refresh.', 'error');
    } else {
      requestList.replaceChildren();
      const empty = document.createElement('p');
      empty.className = 'request-empty-state';
      empty.textContent =
        'The board could not load. Check your connection and refresh to try again.';
      requestList.append(empty);
      requestCount.textContent = 'Unavailable';
      boardTotal = null;
      syncPager();
      setStatus(boardStatus, 'The public request board is temporarily unavailable.', 'error');
    }
  } finally {
    if (token === boardLoadToken) refreshButton.disabled = false;
  }
}

function createReply(reply) {
  const article = document.createElement('article');
  article.className = 'request-reply';
  const meta = document.createElement('p');
  meta.className = 'request-reply-meta';
  const author = document.createElement('strong');
  author.textContent = reply.author_name;
  const date = document.createElement('time');
  date.dateTime = reply.created_at;
  date.textContent = formatDate(reply.created_at);
  meta.append(author, date);
  const body = document.createElement('p');
  body.className = 'request-reply-body';
  body.textContent = reply.body;
  article.append(meta, body);
  return article;
}

function renderThread(request, focusHeading = false) {
  thread.hidden = false;
  threadTitle.textContent = request.title;
  threadMeta.textContent = `Posted by ${request.author_name} · ${formatDate(request.created_at)}`;
  const statusBadge = document.createElement('span');
  statusBadge.className = `request-status request-status--${statusKey(request)}`;
  statusBadge.textContent = statusLabel(request);
  threadMeta.append(document.createTextNode(' · '), statusBadge);
  threadBody.textContent = request.body;
  threadToolLink.replaceChildren();
  if (
    request.status === 'done' &&
    typeof request.tool_url === 'string' &&
    /^https?:\/\//iu.test(request.tool_url)
  ) {
    const link = document.createElement('a');
    link.href = request.tool_url;
    link.textContent = 'Open the finished tool ↗';
    threadToolLink.append(link);
    threadToolLink.hidden = false;
  } else {
    threadToolLink.hidden = true;
  }
  const currentEmpathyCount = getRelationCount(request, 'tool_request_empathy');
  replyForm.hidden = false;
  const reacted = reactedIds().has(request.id);
  empathyBtn.setAttribute('aria-pressed', String(reacted));
  empathyBtn.disabled = reacted || pendingEmpathy.has(request.id);
  empathyLabel.textContent = reacted ? 'Empathized' : 'Empathize';
  empathyCountEl.textContent = `(${currentEmpathyCount})`;
  const replies = Array.isArray(request.tool_request_replies) ? request.tool_request_replies : [];
  replyCount.textContent = `${replies.length} ${replies.length === 1 ? 'reply' : 'replies'}`;
  repliesList.replaceChildren();
  if (replies.length) {
    for (const reply of replies) repliesList.append(createReply(reply));
  } else {
    const empty = document.createElement('p');
    empty.className = 'request-empty-state';
    empty.textContent = 'No replies yet. Add the first helpful response.';
    repliesList.append(empty);
  }
  if (focusHeading) {
    threadTitle.tabIndex = -1;
    threadTitle.focus({ preventScroll: true });
    thread.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
}

async function loadThread(requestId, focusHeading = false) {
  const load = ++threadLoad;
  if (selectedRequestId !== requestId) {
    replyForm.reset();
    setStatus(replyFormStatus, '');
  }
  selectedRequestId = requestId;
  for (const card of requestList.querySelectorAll('.request-card')) {
    card.setAttribute('aria-pressed', String(card.dataset.requestId === requestId));
  }
  const cached = readPublicCache(requestThreadCacheKey(requestId));
  const cachedRequest =
    cached?.value && typeof cached.value === 'object' && cached.value.id === requestId
      ? cached.value
      : null;
  if (cachedRequest) {
    renderThread(cachedRequest, focusHeading);
    if (cached?.fresh) {
      setStatus(boardStatus, 'Request loaded.');
      return;
    }
    setStatus(boardStatus, 'Showing the saved request while checking for updates.');
  } else {
    thread.hidden = false;
    empathyBtn.disabled = true;
    threadToolLink.hidden = true;
    replyForm.hidden = true;
    replyCount.textContent = '';
    empathyCountEl.textContent = '';
    empathyLabel.textContent = 'Empathize';
    empathyBtn.setAttribute('aria-pressed', 'false');
    threadTitle.textContent = 'Loading request…';
    threadMeta.textContent = '';
    threadBody.textContent = '';
    repliesList.replaceChildren();
    setStatus(boardStatus, 'Loading request and replies…');
  }
  try {
    const data = await callSupabaseFunction('public-content', {
      query: { action: 'board_thread', id: requestId },
    });
    if (load !== threadLoad) return;
    const request = data?.request;
    if (!request || request.id !== requestId) throw new Error('not_found');
    writePublicCache(requestThreadCacheKey(requestId), request, requestCacheOptions);
    renderThread(request, !cachedRequest && focusHeading);
    setStatus(boardStatus, 'Request loaded.');
  } catch {
    if (load !== threadLoad) return;
    if (cachedRequest) {
      setStatus(boardStatus, 'Showing the saved request. Its replies may be out of date.', 'error');
    } else {
      thread.hidden = true;
      setStatus(
        boardStatus,
        'This request could not be opened. Refresh the board and try again.',
        'error',
      );
    }
  }
}

function getFormValues(form) {
  const values = new FormData(form);
  return {
    authorName: String(values.get('authorName') ?? '').trim(),
    authorEmail: String(values.get('authorEmail') ?? '')
      .trim()
      .toLowerCase(),
    title: String(values.get('title') ?? '').trim(),
    body: String(values.get('body') ?? '').trim(),
    website: String(values.get('website') ?? '').trim(),
    termsAccepted: values.get('termsAccepted') === 'on',
    publicPostConsent: values.get('publicPostConsent') === 'on',
    emailConsent: values.get('emailConsent') === 'on',
    internationalTransferConsent: values.get('internationalTransferConsent') === 'on',
  };
}

function errorMessage(error, fallback) {
  if (error instanceof Error && error.message === 'rate_limited') {
    return 'Please wait before posting again.';
  }
  if (error instanceof Error && error.message === 'consent_required') {
    return 'Please accept the terms, public-posting, email, and data-transfer notices before posting.';
  }
  if (error instanceof Error && error.message === 'invalid_email') {
    return 'Enter a valid email address.';
  }
  return fallback;
}

requestForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (requestSubmit.disabled || !requestForm.reportValidity()) return;
  requestSubmit.disabled = true;
  setStatus(requestFormStatus, 'Posting request…');
  try {
    const values = getFormValues(requestForm);
    if (
      !values.termsAccepted ||
      !values.publicPostConsent ||
      !values.emailConsent ||
      !values.internationalTransferConsent
    ) {
      throw new Error('consent_required');
    }
    const data = await callSupabaseFunction('public-content', {
      method: 'POST',
      body: { action: 'create_request', ...values },
    });
    requestForm.reset();
    checkSimilar();
    removePublicCache(requestListCacheKey);
    setStatus(requestFormStatus, 'Request posted to the public board.', 'success');
    boardPage = 1;
    boardQuery = '';
    searchInput.value = '';
    await loadRequests(true);
    if (typeof data?.request?.id === 'string') {
      await loadThread(data.request.id, true);
    }
  } catch (error) {
    setStatus(
      requestFormStatus,
      errorMessage(error, 'The request was not posted. Check your connection and try again.'),
      'error',
    );
  } finally {
    requestSubmit.disabled = false;
  }
});

replyForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!selectedRequestId || !replyForm.reportValidity()) return;
  const button = /** @type {HTMLButtonElement} */ (
    replyForm.querySelector('button[type="submit"]')
  );
  if (button.disabled || replyForm.hidden) return;
  const requestId = selectedRequestId;
  button.disabled = true;
  setStatus(replyFormStatus, 'Posting reply…');
  try {
    const values = getFormValues(replyForm);
    await callSupabaseFunction('public-content', {
      method: 'POST',
      body: {
        action: 'create_reply',
        requestId,
        authorName: values.authorName,
        body: values.body,
        website: values.website,
      },
    });
    removePublicCache(requestListCacheKey);
    removePublicCache(requestThreadCacheKey(requestId));
    if (requestId !== selectedRequestId) return;
    replyForm.reset();
    setStatus(replyFormStatus, 'Reply posted.', 'success');
    await loadThread(requestId);
    await loadRequests();
  } catch (error) {
    if (requestId !== selectedRequestId) return;
    setStatus(
      replyFormStatus,
      errorMessage(error, 'The reply was not posted. Check your connection and try again.'),
      'error',
    );
  } finally {
    button.disabled = false;
  }
});

empathyBtn.addEventListener('click', async () => {
  if (!selectedRequestId || empathyBtn.disabled) return;
  const requestId = selectedRequestId;
  pendingEmpathy.add(requestId);
  empathyBtn.disabled = true;
  try {
    const data = await callSupabaseFunction('public-content', {
      method: 'POST',
      body: { action: 'empathize', requestId, visitorId: visitorId() },
    });
    if (typeof data?.reacted !== 'boolean' || !Number.isInteger(data.count)) {
      throw new Error('invalid_empathy');
    }
    // A successful duplicate reports reacted=false (no new row inserted).
    markReacted(requestId);
    removePublicCache(requestListCacheKey);
    removePublicCache(requestThreadCacheKey(requestId));
    const post = lastRequests.find(item => item.id === requestId);
    if (post) {
      post.tool_request_empathy = [{ count: data.count }];
      renderRequests(lastRequests);
    }
    if (requestId !== selectedRequestId) return;
    empathyCountEl.textContent = `(${data.count})`;
    empathyBtn.setAttribute('aria-pressed', 'true');
    empathyLabel.textContent = 'Empathized';
  } catch (error) {
    if (requestId !== selectedRequestId) return;
    empathyBtn.disabled = false;
    setStatus(
      boardStatus,
      error instanceof Error && error.message === 'rate_limited'
        ? 'Please wait before empathizing again.'
        : 'Empathy was not recorded. Try again.',
      'error',
    );
  } finally {
    pendingEmpathy.delete(requestId);
  }
});

let searchTimer = 0;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    boardQuery = searchInput.value.trim();
    boardPage = 1;
    void loadRequests(true);
  }, 300);
});

newerButton.addEventListener('click', () => {
  if (boardPage > 1) {
    boardPage -= 1;
    void loadRequests();
  }
});
olderButton.addEventListener('click', () => {
  if (boardTotal === null || boardPage < Math.ceil(boardTotal / PAGE_SIZE)) {
    boardPage += 1;
    void loadRequests();
  }
});

const titleInput = /** @type {HTMLInputElement} */ (document.getElementById('request-title'));
const bodyInput = /** @type {HTMLTextAreaElement} */ (document.getElementById('request-body'));
let similarTimer = 0;
function checkSimilar() {
  const text = `${titleInput.value} ${bodyInput.value}`.toLowerCase();
  const words = text.split(/[^a-z0-9가-힣]+/iu).filter(word => word.length >= 3);
  similarList.replaceChildren();
  if (words.length === 0 || lastRequests.length === 0) {
    similarBox.hidden = true;
    return;
  }
  const matches = lastRequests
    .map(request => {
      const haystack = `${request.title} ${request.body}`.toLowerCase();
      const score = words.filter(word => haystack.includes(word)).length;
      return { request, score };
    })
    .filter(entry => entry.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
  if (matches.length === 0) {
    similarBox.hidden = true;
    return;
  }
  for (const { request } of matches) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = request.title;
    button.addEventListener('click', () => void loadThread(request.id, true));
    item.append(button);
    similarList.append(item);
  }
  similarBox.hidden = false;
}
for (const input of [titleInput, bodyInput]) {
  input.addEventListener('input', () => {
    clearTimeout(similarTimer);
    similarTimer = setTimeout(checkSimilar, 300);
  });
}

refreshButton.addEventListener('click', () => void loadRequests(true));
backButton.addEventListener('click', () => {
  const selected = requestList.querySelector('[aria-pressed="true"]');
  threadLoad++;
  selectedRequestId = '';
  thread.hidden = true;
  if (selected instanceof HTMLElement) selected.focus();
  else searchInput.focus();
  setStatus(boardStatus, '');
  for (const card of requestList.querySelectorAll('.request-card')) {
    card.setAttribute('aria-pressed', 'false');
  }
});

void loadRequests();
