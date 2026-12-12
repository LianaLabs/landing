// Keep all board writes inside the test page. The real list is checked separately on demand.
function installBoard(page) {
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
  const mock = (page.board = { calls: [], fail: true });
  page.fetch = async (input, init) => {
    const url = new URL(String(input), page.location.href);
    if (!url.pathname.endsWith('/public-content')) return original(input, init);
    const data = init.body ? JSON.parse(init.body) : Object.fromEntries(url.searchParams);
    mock.calls.push(data);
    const post = posts.find(item => item.id === (data.id ?? data.requestId));
    switch (data.action) {
      case 'board_list':
        if (mock.fail) return Response.json({ error: 'unavailable' }, { status: 503 });
        return Response.json({ requests: posts });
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
    await check("/No requests match/.test($('#request-list').textContent)");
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
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  }
}
