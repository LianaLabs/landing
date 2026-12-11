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
let selectedRequestId = '';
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
  meta.append(author, date, replies);
  card.append(title, excerpt, meta);
  card.addEventListener('click', () => void loadThread(request.id, true));
  return card;
}

function renderRequests(requests) {
  requestList.replaceChildren();
  requestCount.textContent = `${requests.length} ${requests.length === 1 ? 'request' : 'requests'}`;
  if (requests.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'request-empty-state';
    empty.textContent = 'No requests yet. Add the first idea to start the board.';
    requestList.append(empty);
    return;
  }
  for (const request of requests) requestList.append(createRequestCard(request));
}

async function loadRequests(forceRefresh = false) {
  const cached = readPublicCache(requestListCacheKey);
  const cachedRequests = Array.isArray(cached?.value) ? cached.value : null;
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
  } else {
    setStatus(boardStatus, 'Loading requests…');
    requestList.replaceChildren();
    const loading = document.createElement('p');
    loading.className = 'request-empty-state';
    loading.textContent = 'Loading requests…';
    requestList.append(loading);
  }
  try {
    const data = await callSupabaseFunction('public-content', {
      query: { action: 'board_list' },
    });
    if (!Array.isArray(data?.requests)) throw new Error('invalid_request_list');
    const requests = data.requests;
    writePublicCache(requestListCacheKey, requests, requestCacheOptions);
    renderRequests(requests);
    setStatus(
      boardStatus,
      'Requests are public. Keep posts focused on the task, not personal information.',
    );
  } catch {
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
      setStatus(boardStatus, 'The public request board is temporarily unavailable.', 'error');
    }
  } finally {
    refreshButton.disabled = false;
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
  threadBody.textContent = request.body;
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
    threadTitle.focus();
  }
}

async function loadThread(requestId, focusHeading = false) {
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
    const request = data?.request;
    if (!request || request.id !== requestId) throw new Error('not_found');
    writePublicCache(requestThreadCacheKey(requestId), request, requestCacheOptions);
    renderThread(request, !cachedRequest && focusHeading);
    setStatus(boardStatus, 'Request loaded.');
  } catch {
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
  if (!requestForm.reportValidity()) return;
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
    removePublicCache(requestListCacheKey);
    setStatus(requestFormStatus, 'Request posted to the public board.', 'success');
    await loadRequests();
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
  button.disabled = true;
  setStatus(replyFormStatus, 'Posting reply…');
  try {
    const values = getFormValues(replyForm);
    await callSupabaseFunction('public-content', {
      method: 'POST',
      body: {
        action: 'create_reply',
        requestId: selectedRequestId,
        authorName: values.authorName,
        body: values.body,
        website: values.website,
      },
    });
    replyForm.reset();
    removePublicCache(requestListCacheKey);
    removePublicCache(requestThreadCacheKey(selectedRequestId));
    setStatus(replyFormStatus, 'Reply posted.', 'success');
    await loadThread(selectedRequestId);
    await loadRequests();
  } catch (error) {
    setStatus(
      replyFormStatus,
      errorMessage(error, 'The reply was not posted. Check your connection and try again.'),
      'error',
    );
  } finally {
    button.disabled = false;
  }
});

refreshButton.addEventListener('click', () => void loadRequests(true));
backButton.addEventListener('click', () => {
  selectedRequestId = '';
  thread.hidden = true;
  for (const card of requestList.querySelectorAll('.request-card')) {
    card.setAttribute('aria-pressed', 'false');
  }
});

void loadRequests();
