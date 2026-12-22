// node tests/raid_wcl413_test.mjs. Run the real reader and credentialFetch in
// Workerd. The only provider is an in-memory sequence of synthetic responses.
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {Miniflare, Log, LogLevel, convertV4MiniflareOptions} from 'miniflare';

const entry = `
  import {fetchGuild413} from '../src/raid-wcl413.ts';
  export default {async fetch(request) {
    try {
      return Response.json(await fetchGuild413(...await request.json()));
    } catch (error) {
      return Response.json({message: error.message, cause: 'cause' in error}, {status: 503});
    }
  }};`;
const script = buildSync({
  stdin: {contents: entry, resolveDir: import.meta.dirname}, bundle: true, write: false,
  platform: 'browser', target: 'es2022', format: 'esm', external: ['node:async_hooks']
}).outputFiles[0].text;
const now = 1797955200, day = 1797789600, week = 604800;
const args = ['fixture-id', 'fixture-only', now - week, now, now];
const token = {access_token: 'fixture.access'};
const origin = 'https://www.warcraftlogs.com';
const code = n => String(n).padStart(16, '0');
const item = (n = 1, visibility = 'public', at = day) => ({code: code(n), visibility, startTime: at * 1000});
const gql = reportData => ({data: {reportData}});
const page = (data, current_page = 1, has_more_pages = false) => gql({reports: {current_page, has_more_pages, data}});
const one = page([item()]);
const actor = (id, name, server = 'Normal-US', type = 'Player') => ({id, type, name, server});
const fight = (changes = {}) => ({
  encounterID: 3337, gameZone: {id: 2981}, difficulty: 3, size: 20, startTime: 11000, endTime: 71000,
  inProgress: false, kill: false, friendlyPlayers: [1], ...changes
});
const report = (changes = {}) => gql({report: {
  ...item(), guild: {id: 836891}, region: {slug: 'us'}, endTime: now * 1000,
  masterData: {actors: [actor(1, 'First-Player')]}, fights: [fight()], ...changes
}});
const redirect = () => new Response(null, {status: 307, headers: {Location: 'https://other.invalid/'}});
const json = {'Content-Type': 'application/json; charset=utf-8'};
const streamed = text => new Response(new ReadableStream({
  start(controller) {
    controller.enqueue(new TextEncoder().encode(text));
    controller.close();
  }
}), {headers: json});
let replies = [], calls = [], count = 0;
const runtime = new Miniflare(convertV4MiniflareOptions({
  script, modules: true, compatibilityDate: '2026-09-01', compatibilityFlags: ['nodejs_compat'],
  host: '127.0.0.1', port: 0, cf: false, telemetry: {enabled: false}, log: new Log(LogLevel.WARN),
  logRequests: false, unsafeRegisterWorker: false, unsafeLocalExplorer: false, unsafeObservability: false,
  async outboundService(request) {
    const {url, method, headers} = request;
    const oauth = !calls.length;
    const body = await request.text();
    calls.push({
      valid: method === 'POST' && url === origin + (oauth ? '/oauth/token' : '/api/v2/client') &&
        headers.get('Authorization') === (oauth ? 'Basic ' + btoa(args[0] + ':' + args[1]) : 'Bearer ' + token.access_token) &&
        headers.get('Accept') === 'application/json' &&
        headers.get('Content-Type') === (oauth ? 'application/x-www-form-urlencoded' : 'application/json') &&
        (oauth ? body === 'grant_type=client_credentials' : !body.includes(args[1]) && !body.includes(token.access_token)),
      body
    });
    const next = replies.shift();
    if (!next) return new Response(null, {status: 403});
    return next instanceof Response ? next : Response.json(next);
  }
}));

async function run(label, fixtures, expected = null, params = args) {
  calls = [];
  replies = fixtures.slice();
  const res = await runtime.dispatchFetch('https://fixture.invalid/', {method: 'POST', body: JSON.stringify(params)});
  assert.equal(calls.length, fixtures.length, label + ' request count');
  assert.ok(calls.every(c => c.valid), label + ' fixed host, headers and POST body');
  assert.equal(res.status, expected === null ? 503 : 200, label);
  assert.deepEqual(await res.json(), expected ?? {message: 'report unavailable', cause: false}, label);
  count++;
  return calls.slice(1).map(c => JSON.parse(c.body));
}

try {
  for (const params of [
    ['', ...args.slice(1)], ['bad:id', ...args.slice(1)], [args[0], 'line\nbreak', ...args.slice(2)],
    ...[[now, now], [day, now + 1], [now - week - 1, now], [day + .5, now],
      [now - 31536001, now - 31536000]].map(([start, end]) => [...args.slice(0, 2), start, end, now])
  ]) await run('invalid input makes no provider request', [], null, params);
  await run('confirmed empty listing', [token, page([])], []);
  await run('hidden only', [token, page([item(1, 'private'), item(2, 'unlisted')])], []);

  // Two large actor sets and repeated numeric IDs. Only friendly participants
  // of a closed fight can leave the reader. The latest proof is per hour/size.
  const extras = Array.from({length: 3200}, (_, i) => actor(i + 9, 'Unrelated Participant'));
  const actors = [
    actor(1, 'First-Player'), actor(2, 'Be\u0302ta Person', 'Normal'), actor(3, 'Other Realm', 'Other'),
    actor(4, 'Some Pet', 'Normal', 'Pet'), actor(5, 'Incomplete'), actor(6, 'Over-Split-Name'),
    actor(7, 'First  Last'), actor(8, 'Unlisted Player'), ...extras
  ];
  const queries = await run('scope, public pagination and latest hourly proof', [
    token, page([item(), item(3, 'unlisted')], 1, true), page([item(), item(2, 'public', day + 60), item(4, 'private')], 2),
    report({...item(2, 'public', day + 60), region: {slug: 'US'},
      masterData: {actors: [actor(1, 'Second Person', 'NORMAL'), ...extras]}, fights: [fight({friendlyPlayers: [1, 2]})]}),
    report({masterData: {actors}, fights: [
      fight({friendlyPlayers: [1, 2, 3, 4, 5, 6, 7, 7]}),
      fight({size: 10, gameZone: {id: 3052}, kill: true}),
      fight({size: 40, gameZone: {id: 249}, kill: true}),
      fight({startTime: 111999, endTime: 121999, kill: true}),
      fight({startTime: 3611000, endTime: 7211000})
    ]})
  ], [
    [day + 11, 10, ['First Player']], [day + 11, 20, ['Bêta Person']], [day + 11, 40, ['First Player']],
    [day + 71, 20, ['Second Person']], [day + 111, 20, ['First Player']], [day + 3611, 20, ['First Player']]
  ]);
  for (const [i, q] of queries.slice(0, 2).entries()) {
    assert.deepEqual(q.variables, {guild: 836891, start: (now - week) * 1000, end: now * 1000, limit: 20, page: i + 1});
    assert.match(q.query, /guildID:\s*\$guild/);
  }
  assert.deepEqual(queries.slice(2).map(q => q.variables), [{code: code(2)}, {code: code(1)}]);
  for (const q of queries.slice(2)) {
    assert.match(q.query, /allowUnlisted:\s*false/);
    assert.match(q.query, /actors\(type:\s*"Player"\)/);
  }
  const older = now - 9 * 86400;
  const [slice] = await run('historical window', [token, page([item(1, 'public', older)]),
    report({startTime: older * 1000})], [[older + 11, 20, ['First Player']]], [...args.slice(0, 2), older, older + 300, now]);
  assert.equal(slice.variables.start, older * 1000);
  assert.equal(slice.variables.end, (older + 300) * 1000);
  await run('non-US region', [token, one, report({region: {slug: 'eu'}})], []);
  await run('wrong local difficulties, zone, size, scope, state, duration or timestamps', [token, one, report({
    fights: [
      {size: 40, gameZone: {id: 249}, difficulty: 9}, {difficulty: 242}, {size: 10, gameZone: {id: 3052}, difficulty: 243},
      {gameZone: {id: 999}}, {size: 10}, {encounterID: 0}, {inProgress: true}, {kill: null}, {friendlyPlayers: [999]},
      {endTime: 20999}, {endTime: 3611001}, {startTime: (now - day - 8) * 1000, endTime: (now - day + 2) * 1000}
    ].map(fight)
  })], []);
  await run('fight extends past report end', [token, one, report({endTime: (day + 70) * 1000})], []);
  const launch = 1793833200;
  await run('prelaunch pull', [token, page([item(1, 'public', launch - 60)]), report({startTime: (launch - 60) * 1000})],
    [], [...args.slice(0, 2), launch - 60, launch + 600, now]);
  await run('a pull exactly at the retention boundary has expired', [
    token, page([item()]), report({fights: [fight({startTime: 0})]})
  ], [], [...args.slice(0, 2), day, day + 120, day + 31536000]);
  await run('overlap between uploads merges the same pull once', [
    token, page([item(), item(2)]), report(), report({...item(2), masterData: {actors: [
      actor(1, 'First Player'), actor(2, 'Second Player')
    ]}, fights: [fight({friendlyPlayers: [1, 1, 2]})]})
  ], [[day + 11, 20, ['First Player', 'Second Player']]]);

  const partial = {errors: [{message: 'fixture-only First Player'}], ...one};
  for (const reply of [
    redirect(), {access_token: 'bad token'}, streamed(JSON.stringify(token) + ' '.repeat(16384)),
    new Response('fixture-only First Player', {status: 401})
  ]) await run('OAuth errors and redirects stay private', [reply]);
  for (const reply of [
    redirect(), partial, page([item()], 2), page([], 1, true), page([], 1, 0),
    page(Array(21).fill(item())), page([item(1, 'other')]), page([{...item(), code: 'bad'}]),
    page([item(1, 'public', now + 1)]), page([item(1, 'public', now - week - 1)]),
    streamed(JSON.stringify(one) + ' '.repeat(32768))
  ]) await run('invalid listing stops discovery', [token, reply]);
  for (const second of [page([item()], 2), page([item(2)], 1), page([item(1, 'private')], 2),
    page([item(1, 'public', day + 1)], 2), partial]) {
    await run('incomplete cursor holds before any detail read', [token, page([item()], 1, true), second]);
  }
  const pages = Array.from({length: 5}, (_, i) => page([item(i + 1)], i + 1, true));
  await run('sixth listing page refused', [token, ...pages]);
  const publicItems = Array.from({length: 25}, (_, i) => item(i + 1));
  await run('overfull window refused intact', [token, page(publicItems.slice(0, 20), 1, true), page(publicItems.slice(20), 2)]);
  const limit = publicItems.slice(0, 24);
  await run('30-request bound with 24 public reports', [
    token, ...pages.map((_, i) => page(limit.slice(i * 5, i * 5 + 5), i + 1, i < 4)),
    ...limit.map(row => report({...row, fights: []}))
  ], []);

  for (const reply of [
    redirect(), {...report(), errors: []}, report({code: code(2)}), report({visibility: 'private'}), report({guild: null}),
    report({guild: {id: 17}}), report({startTime: day * 1000 + 1}), report({fights: Array(1001).fill({})}),
    report({fights: [{}]}), report({masterData: {actors: [{id: 1, type: 'Player', name: 'Wrong Player'}]}}),
    report({masterData: {actors: [actors[0], actors[0]]}}), report({masterData: {actors: [actor(0, 'No Id')]}}),
    report({fights: [fight({friendlyPlayers: [true]})]}), report({fights: [fight({startTime: 1.5})]}),
    report({fights: [fight({friendlyPlayers: Array.from({length: 21}, (_, i) => i + 1)})]}),
    streamed(JSON.stringify(report()) + ' '.repeat(1024 * 1024)),
    new Response(JSON.stringify(report()), {headers: {'Content-Type': 'text/html'}}),
    new Response(Buffer.concat([Buffer.from('{"other":"'), Buffer.from([255]), Buffer.from('",'+JSON.stringify(report()).slice(1))]),
      {headers: json}),
    new Response('{"fixture-only":"First Player"', {headers: json})
  ]) await run('unconfirmed report is never an empty result', [token, one, reply]);
  await run('late failure refuses previous positives', [
    token, page([item(), item(2)]), report(), {...report(item(2)), errors: [{message: 'fixture-only'}]}
  ]);
  const pulls = Array.from({length: 1001}, (_, i) => fight({startTime: i * 15000, endTime: i * 15000 + 11000}));
  await run('over 1000 distinct pulls across reports held before compaction', [
    token, page([item(), item(2)]), report({fights: pulls.slice(0, 500)}), report({...item(2), fights: pulls.slice(500)})
  ]);
  const many = Array.from({length: 40}, (_, i) => actor(i + 1, 'Member ' + 'A'.repeat(1 + i % 20) + (i < 20 ? 'B' : 'C')));
  const all = many.map(a => a.id);
  const forty = fight({gameZone: {id: 249}, size: 40, friendlyPlayers: all});
  await run('two reports cannot combine into an impossible pull', [
    token, page([item(), item(2)]), report({masterData: {actors: many}, fights: [forty]}),
    report({...item(2), fights: [forty]})
  ]);
  const first = now - week;
  for (const [n, template] of [[101, fight()], [76, forty]]) {
    const fights = Array.from({length: n}, (_, i) => ({...template, startTime: i * 3600000, endTime: i * 3600000 + 60000}));
    await run('compact packet held over 100 rows or 3000 names', [
      token, page([item(1, 'public', first)]), report({startTime: first * 1000, masterData: {actors: many}, fights})
    ]);
  }
  console.log('PASS', count, 'offline WCL scenarios in Workerd with mocked outbound requests');
} finally {
  await runtime.dispose();
}
