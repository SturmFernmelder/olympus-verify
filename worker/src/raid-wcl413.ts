/** Build .413. Mirror the Watcher's public guild reader and hourly compaction.
 * Player names exist only in memory for the caller's exact character match. */
import {credentialFetch} from './discord';

const guild = 836891;
const launch = 1793833200;
const year = 365 * 86400;
const pageSize = 20;
const maxPages = 5;
// One token, up to five listing pages, then at most 24 single-report reads.
// A busy window is held intact. Do not publish a truncated report list.
const maxReports = 24;
const sizes = new Map([[249, 40], [2981, 20], [3052, 10]]);
type Pull = {at: number; size: number; names: Set<string>};
type Rows = Array<[number, number, string[]]>;

const recent = `
query Recent($guild: Int!, $start: Float!, $end: Float!, $page: Int!, $limit: Int!) {
  reportData {
    reports(guildID: $guild, startTime: $start, endTime: $end, page: $page, limit: $limit) {
      current_page has_more_pages data { code visibility startTime }
    }
  }
}`;
const attendance = `
query Attendance($code: String!) {
  reportData {
    report(code: $code, allowUnlisted: false) {
      code visibility guild { id } region { slug } startTime endTime
      masterData(translate: false) { actors(type: "Player") { id type name server } }
      fights(translate: false) {
        encounterID gameZone { id } difficulty size startTime endTime
        inProgress kill friendlyPlayers
      }
    }
  }
}`;

function check(condition: unknown): asserts condition {
  if (!condition) throw Error('report unavailable');
}

function object(value: unknown): Record<string, unknown> {
  check(value && typeof value === 'object' && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function millis(value: unknown): number {
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0);
  return value;
}

async function post(signal: AbortSignal, path: '/oauth/token' | '/api/v2/client', authorization: string,
  body: string, limit: number) {
  check(!signal.aborted);
  const response = await credentialFetch('https://www.warcraftlogs.com' + path, {
    method: 'POST', body, signal,
    headers: {
      Authorization: authorization, Accept: 'application/json',
      'Content-Type': path === '/oauth/token' ? 'application/x-www-form-urlencoded' : 'application/json'
    }
  });
  const stream = response.body;
  check(stream);
  const reader = stream.getReader();
  let done = false;
  try {
    const headers = response.headers;
    check(response.status === 200 && !response.redirected &&
      /^application\/json(?:\s*;|$)/i.test(headers.get('Content-Type') ?? ''));
    const length = headers.get('Content-Length');
    check(length === null || (/^[0-9]+$/.test(length) && Number(length) > 0 && Number(length) <= limit));
    const encoding = (headers.get('Content-Encoding') ?? 'identity').toLowerCase();
    check(['identity', 'gzip', 'br'].includes(encoding));
    // Workers may expose the compressed length while streaming decoded bytes.
    const bytes = new Uint8Array(limit);
    let offset = 0;
    for (;;) {
      const packet = await reader.read();
      if (packet.done) {
        done = true;
        break;
      }
      check(offset + packet.value.byteLength <= limit);
      bytes.set(packet.value, offset);
      offset += packet.value.byteLength;
    }
    check(offset > 0 && (length === null || encoding !== 'identity' || Number(length) === offset));
    return object(JSON.parse(new TextDecoder('utf-8', {fatal: true, ignoreBOM: false}).decode(bytes.subarray(0, offset))));
  } finally {
    if (!done) void reader.cancel().catch(() => undefined);
  }
}

type Session = {token: string; signal: AbortSignal};
async function query({token, signal}: Session, query: string, variables: Record<string, string | number>) {
  const result = await post(signal, '/api/v2/client', 'Bearer ' + token, JSON.stringify({query, variables}),
    query === recent ? 32 * 1024 : 1024 * 1024);
  check(!('errors' in result));
  return object(object(result.data).reportData);
}

async function discover(session: Session, start: number, end: number) {
  const reports = new Map<string, number>();
  const hidden = new Set<string>();
  for (let page = 1; page <= maxPages; page++) {
    const result = await query(session, recent, {guild, start, end, page, limit: pageSize});
    const {current_page, has_more_pages, data} = object(result.reports);
    check(current_page === page && typeof has_more_pages === 'boolean' && Array.isArray(data) && data.length <= pageSize);
    const before = reports.size + hidden.size;
    for (const item of data) {
      const {code, visibility, startTime} = object(item);
      check(typeof code === 'string' && /^[A-Za-z0-9]{16}$/.test(code));
      if (visibility !== 'public') {
        check((visibility === 'private' || visibility === 'unlisted') && !reports.has(code));
        hidden.add(code);
        continue;
      }
      const opened = millis(startTime);
      check(opened >= start && opened <= end && !hidden.has(code) &&
        (!reports.has(code) || reports.get(code) === opened));
      reports.set(code, opened);
    }
    check(reports.size <= maxReports);
    if (page > 1 || has_more_pages) check(reports.size + hidden.size > before);
    if (!has_more_pages) return [...reports].sort((a, b) => b[1] - a[1]);
  }
  throw Error('report unavailable');
}

function player({type, name, server}: Record<string, unknown>): string | undefined {
  if (type !== 'Player' || typeof server !== 'string' || !/^normal(?:-us)?$/i.test(server) ||
    typeof name !== 'string') return;
  const full = !name.includes(' ') && name.indexOf('-') === name.lastIndexOf('-') ? name.replace('-', ' ') : name;
  if (/^\p{L}[\p{L}\p{M}'’-]{0,23} \p{L}[\p{L}\p{M}'’-]{0,23}$/u.test(full)) return full.normalize('NFC');
}

function consume(report: Record<string, unknown>, code: string, start: number, now: number, pulls: Map<string, Pull>) {
  check(report.code === code && report.visibility === 'public' && object(report.guild).id === guild &&
    millis(report.startTime) === start);
  const {fights, region} = report;
  check(Array.isArray(fights) && fights.length <= 1000);
  if (!fights.length || region === null) return;
  const {slug} = object(region);
  check(typeof slug === 'string');
  if (slug.toLowerCase() !== 'us') return;

  // The same numeric actor ID means different players in different reports.
  const {actors} = object(report.masterData);
  check(Array.isArray(actors));
  const players = new Map<number, string | undefined>();
  for (const entry of actors) {
    const actor = object(entry);
    const id = actor.id;
    check(typeof id === 'number' && Number.isSafeInteger(id) && id > 0 && !players.has(id));
    check('type' in actor && 'name' in actor && 'server' in actor);
    players.set(id, player(actor));
  }
  const end = Math.min(millis(report.endTime), now * 1000);
  const earliest = Math.max(launch, now - year) * 1000;
  for (const entry of fights) {
    const fight = object(entry);
    // Nullable fields are expected on trash and live fights. A missing selection
    // indicates an incomplete GraphQL result and must not clear a whole window.
    check('encounterID' in fight && 'inProgress' in fight && 'kill' in fight &&
      'gameZone' in fight && 'size' in fight && 'difficulty' in fight);
    const {encounterID, gameZone, size, friendlyPlayers} = fight;
    if (typeof encounterID !== 'number' || !Number.isSafeInteger(encounterID) || encounterID <= 0 ||
      fight.inProgress !== false || typeof fight.kill !== 'boolean') continue;
    // WCL Normal is 3 for all three raids. Local combat logs use other IDs.
    if (fight.difficulty !== 3 || !gameZone || typeof size !== 'number') continue;
    const zone = object(gameZone).id;
    if (typeof zone !== 'number' || sizes.get(zone) !== size) continue;
    const opened = start + millis(fight.startTime);
    const closed = start + millis(fight.endTime);
    if (opened < earliest || closed > end || closed - opened < 10000 || closed - opened > 3600000) continue;
    check(Array.isArray(friendlyPlayers));
    const ids = new Set<number>();
    for (const id of friendlyPlayers) {
      check(Number.isSafeInteger(id));
      ids.add(id);
      check(ids.size <= size);
    }
    const at = Math.floor(opened / 1000);
    const key = at + ':' + size;
    const pull = pulls.get(key) ?? {at, size, names: new Set<string>()};
    for (const id of ids) {
      const name = players.get(id);
      if (name) pull.names.add(name);
    }
    if (pull.names.size) pulls.set(key, pull);
    check(pull.names.size <= size && pulls.size <= 1000);
  }
}

function compact(pulls: Map<string, Pull>, now: number): Rows {
  // Latest proof per character, size and UTC hour, retaining the real pull time.
  const seen = new Set<string>();
  const rows: Rows = [];
  for (const {at, size, names} of [...pulls.values()].sort((a, b) => b.at - a.at || b.size - a.size)) {
    if (at <= now - year) continue;
    const keep: string[] = [];
    for (const name of names) {
      const key = Math.floor(at / 3600) + ':' + size + ':' + name;
      if (seen.has(key)) continue;
      seen.add(key);
      keep.push(name);
    }
    if (keep.length) rows.push([at, size, keep.sort()]);
    check(rows.length <= 100 && seen.size <= 3000);
  }
  return rows.reverse();
}

export async function fetchGuild413(client: string, secret: string, from: number, until: number, now: number): Promise<Rows> {
  try {
    check(typeof client === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(client) &&
      typeof secret === 'string' && /^[!-~]{1,512}$/.test(secret));
    check([from, until, now].every(Number.isSafeInteger) && Number.isSafeInteger(now * 1000) &&
      from >= 0 && from >= now - year && from < until && until <= now && until - from <= 7 * 86400);
    // Keep room in the HTTP waitUntil budget for matching and the D1 receipt.
    const signal = AbortSignal.timeout(21000);
    const {access_token} = await post(signal, '/oauth/token', 'Basic ' + btoa(client + ':' + secret),
      'grant_type=client_credentials', 16384);
    check(typeof access_token === 'string' && /^[A-Za-z0-9._~+/=-]{1,8192}$/.test(access_token));
    const session = {token: access_token, signal};
    const reports = await discover(session, from * 1000, until * 1000);
    const pulls = new Map<string, Pull>();
    for (const [code, start] of reports) {
      const {report} = await query(session, attendance, {code});
      consume(object(report), code, start, now, pulls);
    }
    check(!signal.aborted);
    return compact(pulls, now);
  } catch {
    // Provider bodies, parser errors and network exceptions can include private data.
    throw Error('report unavailable');
  }
}
