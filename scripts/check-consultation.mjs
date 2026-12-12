// Runs in Chrome before chat.js loads. No consultation, OTP or mail leaves the page.
function installFixture(page) {
  const storageKey = 'liana.consultation.v1';
  const state = () => JSON.parse(page.localStorage.getItem(storageKey));
  const select = selector => page.document.querySelector(selector);
  const flow = selector => select('#chatFlow ' + selector);
  const fixture = {
    state,
    flow,
    starts: [],
    saves: [],
    submissions: [],
    refreshed: new Date(Date.now() + 6 * 86400000).toISOString(),
    submitted: new Date(Date.now() + 300 * 86400000).toISOString(),
    consent(email) {
      flow('input[type=email]').value = email;
      for (const box of page.document.querySelectorAll('#chatFlow input[type=checkbox]')) {
        box.checked = true;
      }
    },
    start(email) {
      fixture.consent(email);
      flow('form').requestSubmit();
    },
    choose(label) {
      const options = page.document.querySelectorAll('#chatFlow button.flow-option');
      [...options].find(button => button.textContent.includes(label)).click();
    },
  };
  page.fixture = fixture;
  if (state()?.accessKey === 'rotated') fixture.expiry = new Date(state().expiresAt).toISOString();
  const originalFetch = page.fetch.bind(page);
  page.fetch = async (url, init) => {
    if (!String(url.url ?? url).includes('chat-inbox')) return originalFetch(url, init);
    const { action, email, events, clientSubmissionId, summary, code } = JSON.parse(init.body);
    const key = new Headers(init.headers).get('x-session-key');
    if (action === 'session_start') {
      fixture.starts.push(email);
      if (email === 'late@example.com') {
        await new Promise(resolve => {
          fixture.release = resolve;
        });
      }
      return Response.json({
        sessionId: email,
        accessKey: 'key-' + email,
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      });
    }
    if (action === 'flow_save') {
      if (fixture.offline) {
        fixture.missing ??= events[0].clientId;
        return Response.json({ error: 'offline' }, { status: 503 });
      }
      fixture.saves.push({ key, events });
      return Response.json({
        saved: events.length,
        expiresAt: fixture.expiry ?? fixture.refreshed,
      });
    }
    if (action === 'submit_consultation') {
      const replayed = fixture.saves.some(
        save => save.key === key && save.events.some(event => event.clientId === fixture.missing),
      );
      fixture.submissions.push({ key, clientSubmissionId, summary, replayed });
      if (fixture.submissions.length === 1)
        return Response.json({ error: 'mail_failed' }, { status: 502 });
      fixture.expiry = fixture.submitted;
      return Response.json({ emailed: true, expiresAt: fixture.expiry });
    }
    if (action === 'otp_request') return Response.json({ accepted: true });
    if (action === 'otp_verify' && code === '123456') {
      fixture.expiry = fixture.submitted;
      const old = {
        clientId: 'restored',
        role: 'user',
        kind: 'answer',
        text: 'Previous project',
        ts: Date.now() - 86400000,
      };
      return Response.json({
        sessionId: email,
        accessKey: 'rotated',
        expiresAt: fixture.expiry,
        messages: [old, old],
      });
    }
    return Response.json({ error: 'invalid_code' }, { status: 400 });
  };
}

export async function checkConsultation({ call, evaluate, check, shot, press, base, sleep }) {
  const waitFor = async expression => {
    for (let attempt = 0; attempt < 80; attempt++) {
      if (await evaluate(expression)) return;
      await sleep(50);
    }
    await check(expression);
  };
  await evaluate("localStorage.removeItem('liana.consultation.v1')");
  const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${installFixture})(globalThis)`,
  });
  try {
    await call('Emulation.setDeviceMetricsOverride', {
      width: 320,
      height: 568,
      mobile: true,
      deviceScaleFactor: 1,
    });
    await call('Page.navigate', { url: `${base}/` });
    await waitFor("!!globalThis.fixture && !!document.getElementById('chatFlowEmail')");
    await evaluate("document.querySelector('#chatFab').click(); fixture.start('late@example.com')");
    await waitFor('!!fixture.release');
    await check('fixture.starts.length === 1');
    await evaluate(
      "document.querySelector('#chatReset').click(); fixture.start('typo@example.com')",
    );
    await waitFor("fixture.state().accessKey === 'key-typo@example.com'");
    await evaluate('fixture.release()');
    await check("fixture.state().accessKey === 'key-typo@example.com'");
    await check("fixture.saves.every(save => save.key !== 'key-late@example.com')");
    await evaluate("fixture.flow('.flow-back').click(); fixture.start('correct@example.com')");
    await waitFor(
      "fixture.state().accessKey === 'key-correct@example.com' && fixture.state().expiresAt === Date.parse(fixture.refreshed)",
    );
    await check(
      "fixture.starts.join() === 'late@example.com,typo@example.com,correct@example.com'",
    );

    await evaluate("fixture.offline = true; fixture.choose('Consult in English')");
    await waitFor('!!fixture.missing');
    await check(`[...document.querySelectorAll('#chatFlow, .chat-body')].some(element =>
      /auto|scroll/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight
    )`);
    await check(`(() => {
      const back = fixture.flow('.flow-back');
      back.scrollIntoView({behavior:'instant', block:'center'});
      back.focus();
      const box = back.getBoundingClientRect();
      return back === document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    })()`);
    await shot('chat-services-320');
    await press('Enter');
    await check("fixture.state().step === 'language'");
    await evaluate(
      "fixture.choose('Consult in English'); fixture.choose('Request a new free tool')",
    );
    await check("fixture.flow('a.flow-option').pathname === '/tools/requests/'");
    await evaluate(`
      fixture.flow('button.flow-option').click();
      fixture.choose('Website');
      fixture.choose('Not sure yet');
      fixture.choose('No rush');
      fixture.flow('form').requestSubmit();
    `);
    await waitFor("!!fixture.flow('.chat-error:not([hidden])')");
    await check('fixture.submissions.length === 0');
    await evaluate("fixture.offline = false; fixture.flow('form').requestSubmit()");
    await waitFor(
      "fixture.submissions.length === 1 && !!fixture.flow('.chat-error:not([hidden])')",
    );
    await check(
      "fixture.submissions[0].replayed && fixture.submissions[0].summary.email === 'correct@example.com' && fixture.submissions[0].key === 'key-correct@example.com'",
    );
    await evaluate("fixture.flow('form').requestSubmit()");
    await waitFor("fixture.state().step === 'submitted'");
    await check(
      'fixture.submissions.length === 2 && !!fixture.submissions[0].clientSubmissionId && fixture.submissions[0].clientSubmissionId === fixture.submissions[1].clientSubmissionId',
    );
    await check('fixture.state().expiresAt === Date.parse(fixture.submitted)');

    await evaluate(`
      document.querySelector('#chatReset').click();
      fixture.flow('.flow-restore-toggle').click();
      fixture.consent('restore@example.com');
      fixture.flow('.action').click();
    `);
    await waitFor("!!fixture.flow('#chatRestoreCode').getClientRects().length");
    await evaluate(
      "fixture.flow('#chatRestoreCode').value = '000000'; fixture.flow('.flow-back').click()",
    );
    await waitFor("!!fixture.flow('.chat-error:not([hidden])')");
    await check("!fixture.state().messages.some(message => message.id === 'restored')");
    await evaluate(
      "fixture.flow('#chatRestoreCode').value = '123456'; fixture.flow('.flow-back').click()",
    );
    await waitFor("fixture.state().accessKey === 'rotated'");
    await check(
      "fixture.state().messages[0].id === 'restored' && fixture.state().messages.filter(m => m.id === 'restored').length === 1",
    );
    await check('fixture.state().expiresAt === Date.parse(fixture.submitted)');
    await call('Page.navigate', { url: `${base}/?restored` });
    await waitFor(
      "location.search === '?restored' && !!document.querySelector('#chatMessages .chat-bubble')",
    );
    await check("fixture.starts.length === 0 && fixture.state().accessKey === 'rotated'");
    await check(
      "document.querySelector('#chatMessages .chat-bubble').textContent === 'Previous project'",
    );
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await evaluate("localStorage.removeItem('liana.consultation.v1')");
  }
}
