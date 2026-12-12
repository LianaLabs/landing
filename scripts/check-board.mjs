// Keep all board writes inside the test page. The real list is checked separately on demand.
export function installBoard(page) {
  const original = page.fetch.bind(page);
  const posts = ['Invoice totals', 'Booking calendar'].map((title, i) => ({
    id: String(i + 1),
    title,
    body: 'Turn spreadsheet rows into a useful file.',
    status: i ? 'done' : 'planned',
    tool_url: 'https://lianalabs.org/tools/',
    author_name: 'Tester',
    created_at: '2026-12-01',
    tool_request_empathy: [{ count: i ? 7 : 0 }],
    tool_request_replies: [],
  }));
  // Pagination phase: 45 posts so page size 4 spans twelve pages.
  if (page.localStorage.getItem('liana.boardTestPaged') === '1') {
    for (let i = 3; i <= 45; i++) {
      posts.push({
        id: String(i),
        title: `Request ${i}`,
        body: 'Turn spreadsheet rows into a useful file.',
        status: 'reviewing',
        tool_url: '',
        author_name: 'Tester',
        created_at: '2026-12-01',
        tool_request_empathy: [{ count: 0 }],
        tool_request_replies: [],
      });
    }
  }
  const mock = (page.board = { calls: [], fail: true });
  page.fetch = async (input, init) => {
    const url = new URL(String(input), page.location.href);
    if (!url.pathname.endsWith('/public-content')) return original(input, init);
    const data = init.body ? JSON.parse(init.body) : Object.fromEntries(url.searchParams);
    mock.calls.push(data);
    const post = posts.find(item => item.id === (data.id ?? data.requestId));
    switch (data.action) {
      case 'board_list': {
        if (mock.fail) return Response.json({ error: 'unavailable' }, { status: 503 });
        const limit = Number.parseInt(String(data.limit ?? '20'), 10) || 20;
        const offset = Number.parseInt(String(data.offset ?? '0'), 10) || 0;
        const term = String(data.q ?? '')
          .trim()
          .toLowerCase();
        const filtered = term
          ? posts.filter(post =>
              [post.title, post.body, post.author_name].join(' ').toLowerCase().includes(term),
            )
          : posts;
        return Response.json({
          requests: filtered.slice(offset, offset + limit),
          total: filtered.length,
          limit,
          offset,
        });
      }
      case 'board_thread':
        return Response.json({ request: post });
      case 'empathize':
        await new Promise(resolve => {
          mock.finish = resolve;
        });
        post.tool_request_empathy[0].count = 1;
        return Response.json({ reacted: true, count: 1 });
      case 'create_request': {
        const request = {
          id: '3',
          title: data.title,
          body: data.body,
          author_name: data.authorName,
          created_at: '2026-12-12',
          tool_request_replies: [],
        };
        posts.unshift(request);
        return Response.json({ request });
      }
      case 'create_reply':
        post.tool_request_replies.push({
          body: data.body,
          author_name: data.authorName,
          created_at: '2026-12-12',
        });
        return Response.json({ reply: {} });
      default:
        throw new Error('Unexpected board action');
    }
  };
}

export async function checkBoard({ call, evaluate, check, shot, base, sleep }) {
  const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${installBoard})(globalThis)`,
  });
  const waitFor = async expression => {
    for (let i = 0; i < 80; i++) {
      if (await evaluate(expression)) return;
      await sleep(50);
    }
    await check(expression);
  };
  try {
    for (const [width, height] of [
      [1440, 900],
      [1024, 768],
      [768, 1024],
      [390, 844],
      [320, 568],
    ]) {
      await call('Emulation.setDeviceMetricsOverride', {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: width < 650,
      });
      await call('Page.navigate', { url: base + '/tools/requests/' });
      await waitFor(
        "!!globalThis.board && document.querySelector('#board-status')?.dataset.state==='error'",
      );
      await evaluate('window.$ = selector => document.querySelector(selector); board.fail=false;');
      await evaluate("$('#refresh-requests').click()");
      await waitFor("document.querySelectorAll('.request-card').length===2");
      await evaluate(
        "Promise.all(document.querySelector('.request-intro').getAnimations().map(a=>a.finished)).then(()=>true)",
      );
      await check('document.documentElement.scrollWidth<=innerWidth');
      await check(
        `Math.abs($('h1').getBoundingClientRect().top - $('header').getBoundingClientRect().bottom - ${width <= 650 ? 24 : Math.min(56, Math.max(36, width * 0.05))})<1`,
      );
      await check(
        "Math.abs($('h1').getBoundingClientRect().left - $('.site-nav').getBoundingClientRect().left)<1",
      );
      if (width > 900) {
        await check(
          "Math.abs($('.inquiry-panel').getBoundingClientRect().left - $('.site-footer-support').getBoundingClientRect().left)<1",
        );
        await check(
          "$('#request-name').getBoundingClientRect().top === $('#request-email').getBoundingClientRect().top",
        );
      }
      if (width === 1440 || width === 390) {
        await shot('board-' + width);
      }
      if (width !== 320)
        await evaluate("localStorage.removeItem('liana.public-cache.v1:tool-requests:list')");
    }
    await evaluate(`
      $('#request-search').value='missing';
      $('#request-search').dispatchEvent(new Event('input'));
    `);
    await waitFor("/No requests match/.test($('#request-list').textContent)");
    await evaluate(`
      $('#request-search').value='';
      $('#request-search').dispatchEvent(new Event('input'));
      $('#request-title').value='Invoice totals';
      $('#request-title').dispatchEvent(new Event('input'));
    `);
    await waitFor("!!$('#similar-list button')");
    await evaluate("$('#similar-list button').click()");
    await waitFor("$('#thread-title').textContent==='Invoice totals'");
    await evaluate(
      "$('#empathy-btn').click(); $('#empathy-btn').click(); $('#back-to-requests').click(); document.querySelectorAll('.request-card')[1].click()",
    );
    await waitFor("$('#thread-title').textContent==='Booking calendar'");
    await evaluate('board.finish()');
    await waitFor("!!localStorage.getItem('liana.empathy.v1')");
    await check(
      `localStorage.getItem('liana.empathy.v1')==='["1"]' && $('#empathy-count').textContent==='(7)' && !$('#empathy-btn').disabled && !$('#thread-tool-link').hidden && board.calls.filter(c=>c.action==='empathize').length===1`,
    );
    await evaluate("$('#back-to-requests').click(); $('.request-card').click()");
    await waitFor(
      "$('#thread-title').textContent==='Invoice totals' && $('#empathy-btn').disabled",
    );
    await check("$('#empathy-count').textContent==='(1)'");
    await evaluate(`
      $('#back-to-requests').click();
      $('#request-name').value='Sample';
      $('#request-email').value='private@example.com';
      $('#request-title').value='New tool';
      $('#request-body').value='Convert my weekly reports.';
    `);
    await check("!$('#request-form').checkValidity()");
    await evaluate(`
      document.querySelectorAll('#request-form input[type=checkbox]').forEach(box=>{box.checked=true});
      $('#request-form').requestSubmit();
    `);
    await waitFor("$('#thread-title').textContent==='New tool'");
    await check(
      "$('#request-form-status').dataset.state==='success' && !document.body.innerText.includes('private@example.com')",
    );
    await evaluate(`
      $('#reply-name').value='Reader';
      $('#reply-body').value='<b>Useful</b>';
      $('#reply-form').requestSubmit();
    `);
    await waitFor("$('.request-reply-body')?.textContent==='<b>Useful</b>'");
    await check("!$('.request-reply-body b') && document.documentElement.scrollWidth<=innerWidth");
    await shot('board-thread-320');
    // Pagination phase: 45 mock posts, page size 4 (12 pages), server-side search.
    await call('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await evaluate(
      "localStorage.setItem('liana.boardTestPaged','1'); localStorage.removeItem('liana.public-cache.v1:tool-requests:list')",
    );
    await call('Page.navigate', { url: base + '/tools/requests/' });
    await waitFor('!!globalThis.board');
    await evaluate(
      "window.$ = selector => document.querySelector(selector); board.fail=false; $('#refresh-requests').click()",
    );
    await waitFor("document.querySelectorAll('.request-card').length===4");
    await check(
      "$('#request-page-status').textContent==='Page 1 of 12' && !$('#request-pager').hidden && $('#request-newer').disabled && /Showing 1–4 of 45 requests/.test($('#request-count').textContent)",
    );
    await evaluate("$('#request-older').click()");
    await waitFor(
      "document.querySelectorAll('.request-card').length===4 && $('#request-page-status').textContent==='Page 2 of 12'",
    );
    await check("document.querySelector('.request-card-title').textContent==='Request 5'");
    for (let page = 3; page <= 12; page++) {
      await evaluate("$('#request-older').click()");
      await waitFor(`$('#request-page-status').textContent==='Page ${page} of 12'`);
    }
    await check(
      "document.querySelectorAll('.request-card').length===1 && $('#request-older').disabled",
    );
    await evaluate("$('#request-newer').click()");
    await waitFor("$('#request-page-status').textContent==='Page 11 of 12'");
    await evaluate(
      "$('#request-search').value='Request 4'; $('#request-search').dispatchEvent(new Event('input'))",
    );
    await waitFor("/matching/.test($('#request-count').textContent)");
    await check(
      "$('#request-count').textContent.includes('7 requests matching') && document.querySelectorAll('.request-card').length===4 && $('#request-page-status').textContent==='Page 1 of 2'",
    );
    await evaluate("localStorage.removeItem('liana.boardTestPaged')");
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
}
