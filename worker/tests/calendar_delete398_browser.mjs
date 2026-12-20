// Exercise the real detail view and dialog with a local, isolated HTTP fixture.
// The D1 tests cover the underlying authority, dependencies and write races.
export async function checkDelete398(root, check, until) {
  const { default: { S, communityEvent } } = await import('/fixture-event-ui.js');
  // The previous scenario can leave a roster preview attached to document.body.
  // It would keep page buttons inert during the keyboard focus checks below.
  for (const preview of document.querySelectorAll('dialog[open]')) preview.close();
  const app = root.querySelector('#app'), original = location.href, before = window.fetch;
  const initial = { user: S.user, signedIn: S.signedIn, community: S.community, denied: S.denied };
  const admin = { id: 'fixture-admin', isAdmin: true };
  const capabilities = { confirmedGuildData: true, communityStaff: true, organizer: true };
  const community = { subject: { discordId: admin.id }, features: { events: true }, capabilities };
  const id = 'X'.repeat(22), path = '#/community/calendar/' + id, route = hash => history.replaceState(null, '', hash);
  const event = {
    id, title: 'Raid <i>fixture</i> · ' + 'A'.repeat(55), details: 'Cancelled raid', canManage: true,
    status: 'cancelled', revision: 8, startsAt: '2024-12-21T02:00:00Z', durationMin: 180, isRaid: true,
    organizer: { displayName: 'Test leader' }, canDeleteCancelled: true,
    counts: { yes: 0, no: 0, tentative: 0, accepted: 0, confirmed: 0, provisional: 0, earlier: 0, waitlisted: 0,
      byRole: { tank: 0, healer: 0, damage: 0 } }
  };
  let reads = 0, detail, respond;
  const writes = [], json = (data, status = 200) => new Response(JSON.stringify(data), { status });
  const byText = (node, label) => [...node.querySelectorAll('button')].find(b => b.textContent === label);
  const action = () => byText(app, 'Delete cancelled listing'), inspect = () => byText(app, 'Check current listing');
  const load = async (change = {}) => {
    detail = { event: { ...event, ...change }, signups: [], groupSeats: [], nextCursor: null };
    app.replaceChildren();
    await communityEvent(app, id);
  };
  function review() {
    const button = action();
    button.focus();
    button.click();
    const dialog = document.querySelector('.delete-review398').closest('dialog[open]'), input = dialog.querySelector('input');
    const type = value => { input.value = value; input.dispatchEvent(new Event('input')); };
    return { dialog, type, confirm: byText(dialog, 'Delete permanently'), cancel: byText(dialog, 'Cancel') };
  }
  // Observe the redirect without booting a second, authenticated SPA in this component fixture.
  let redirected = false;
  const redirect = e => { if (location.hash === '#/community/calendar') { e.stopImmediatePropagation(); redirected = true; } };
  try {
    window.fetch = async (path, init) => {
      if (path === '/api/community/event?id=' + id && init.method === 'GET') {
        return json({ ...detail, event: { deleteProof: 'private-fixture-' + (++reads), ...detail.event } });
      }
      if (path === '/api/community/events/cancel' && init.method === 'POST') {
        writes.push({ ...init, body: JSON.parse(init.body) });
        return respond();
      }
      return before(path, init);
    };
    route(path);
    Object.assign(S, { signedIn: true, denied: false, user: admin, community });
    for (const [role, state] of [
      ['signed out', { signedIn: false }], ['denied', { denied: true }], ['organizer', { user: { id: admin.id } }],
      ['unconfirmed admin', { community: { ...community, capabilities: { ...capabilities, confirmedGuildData: false } } }],
      ['missing staff authority', { community: { ...community, capabilities: { ...capabilities, communityStaff: false } } }],
      ['changed account', { community: { ...community, subject: { discordId: 'other' } } }]
    ]) {
      Object.assign(S, state);
      await load();
      check('no delete action for ' + role, !action());
      Object.assign(S, { signedIn: true, denied: false, user: admin, community });
    }
    for (const [state, change] of [
      ['server refusal', { canDeleteCancelled: false }], ['missing proof', { deleteProof: null }],
      ['other ID', { id: 'Y'.repeat(22) }], ['scheduled date', { status: 'scheduled' }],
      ['unfinished listing', { startsAt: new Date().toISOString() }], ['decline', { counts: { ...event.counts, no: 1 } }],
      ['attendance', { myAttendance: { state: 'absent', recordedAt: event.startsAt } }]
    ]) {
      await load(change);
      check('no delete action for ' + state, !action());
    }
    await load();
    const first = review(), { dialog, type, confirm, cancel } = first;
    const text = dialog.textContent.replace(/\s/g, ' '), fields = [...dialog.querySelectorAll('dd')].map(el => el.textContent);
    check('accessible heading and permanent warning', dialog.getAttribute('aria-labelledby') &&
      dialog.getAttribute('aria-describedby') && text.includes('permanent'));
    check('exact title as text', text.includes(event.title) && !dialog.querySelector('i'));
    check('exact ID, status and both zero record counts', fields[0] === id && fields[1] === 'Cancelled' &&
      fields.slice(-3).join('|') === '180 minutes|0 records|0 records');
    check('proof absent from page markup', !document.body.outerHTML.includes('private-fixture-'));
    check('full Chicago dates and times regardless of browser time zone', text.includes('America/Chicago') &&
      text.match(/Dec 20, 2024/g)?.length === 2 && text.includes('8:00 PM CST') && text.includes('11:00 PM CST'));
    check('review opens with warning visible and safe focus, without horizontal overflow',
      document.activeElement === (dialog.scrollHeight > dialog.clientHeight ? dialog.querySelector('h2') : cancel) &&
      dialog.querySelector('.delete-warning398').getBoundingClientRect().top >= dialog.getBoundingClientRect().top &&
      dialog.scrollWidth <= dialog.clientWidth + 1 && dialog.offsetWidth <= innerWidth && dialog.offsetHeight <= innerHeight);
    check('empty confirmation disabled', confirm.disabled);
    for (const value of ['delete', 'DELETE ', 'DELET']) {
      type(value);
      check('reject inexact confirmation ' + JSON.stringify(value), confirm.disabled);
    }
    type('DELETE');
    check('exact confirmation enables only the explicit final action', !confirm.disabled && !writes.length);
    cancel.click();
    confirm.click();
    await until(() => !dialog.isConnected);
    check('cancel discards the consent and restores focus', !writes.length && document.activeElement === action());
    for (const reason of ['account change', 'navigation', 'event redraw']) {
      const current = review();
      current.type('DELETE');
      if (reason === 'account change') S.user = { ...admin, id: 'other' };
      if (reason === 'navigation') route(path + '/roster');
      if (reason === 'event redraw') app.replaceChildren();
      current.confirm.click();
      await until(() => !current.dialog.isConnected);
      check(reason + ' prevents use of a prepared confirmation', !writes.length);
      S.user = admin;
      route(path);
      await load();
    }
    for (const [label, result, message] of [
      ['stale revision', () => json({ error: 'revision_conflict' }, 409), 'listing changed'],
      ['new dependency', () => json({ error: 'deletion_held' }, 409), 'protected records'],
      ['expired authority', () => json({ error: 'admin_required' }, 403), 'roster-confirmed administrator'],
      ['already removed', () => json({ error: 'event_not_found' }, 404), 'no longer exists'],
      ['lost response', () => { throw new Error('fixture disconnect'); }, 'could not be confirmed'],
      ['wrong receipt', () => json({ deleted: true, eventId: 'Y'.repeat(22) }), 'could not be confirmed']
    ]) {
      const count = writes.length, readCount = reads, current = review();
      respond = result;
      current.type('DELETE');
      current.confirm.click();
      current.confirm.click();
      await until(() => inspect() && !current.dialog.isConnected);
      check(label + ' blocks retry and requires a fresh read', writes.length === count + 1 && reads === readCount &&
        !action() && app.textContent.includes(message));
      inspect().click();
      await until(action);
      check(label + ' rechecks by GET without repeating the action', reads === readCount + 1 && writes.length === count + 1);
    }
    window.addEventListener('hashchange', redirect, true);
    let release;
    respond = () => new Promise(resolve => { release = () => resolve(json({ deleted: true, eventId: id })); });
    const last = review(), count = writes.length;
    check('fresh read requires new confirmation', last.confirm.disabled);
    last.type('DELETE');
    last.confirm.click();
    last.confirm.click();
    action().click();
    const request = writes.at(-1);
    check('one guarded write carries the reviewed revision, proof and immutable ID', writes.length === count + 1 &&
      action().disabled && request.credentials === 'same-origin' && request.headers['X-Olympus'] &&
      JSON.stringify(request.body) === JSON.stringify({ action: 'deleteCancelled', eventId: id, revision: event.revision,
        confirm: 'DELETE', proof: 'private-fixture-' + reads }));
    release();
    await until(() => redirected && !last.dialog.isConnected);
    check('matching receipt clears stale details and redirects to a fresh calendar', !app.textContent.includes(event.title) &&
      document.querySelector('.toasts').textContent.includes('permanently deleted') && !action());
  } finally {
    window.removeEventListener('hashchange', redirect, true);
    window.fetch = before;
    Object.assign(S, initial);
    history.replaceState(null, '', original);
  }
}
