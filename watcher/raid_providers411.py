"""Optional read-only attendance sources for the local Watcher.

Names stay in memory for exact character matching. The sheet reports checked
boxes, never absences. Warcraft Logs reports positive participation in a
completed encounter, including a wipe. Neither identifies a Discord account.
"""
from __future__ import annotations

import base64
import csv
import datetime as dt
import io
import json
import re
import time
import unicodedata
from urllib import request
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

# The v2 API reports Normal as 3 for all three Forever raids.
# The 9, 242 and 243 values in raid_logs410 belong only to local combat logs.
_WCL_RAIDS = {(249, 3): 40, (2981, 3): 20, (3052, 3): 10}

_Rows = list[tuple[int, int, list[str]]]
_WCL = 'https://www.warcraftlogs.com'
_SHEETS = 'https://docs.google.com/spreadsheets/d/'
_CODE = re.compile(r'[A-Za-z0-9]{16}')
_MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split()
_LAUNCH = 1793833200  # 04 Nov 2026 at 23:00 UTC.


class ProviderError(Exception):
    """An unconfirmed source must never be treated as an empty attendance list."""


class _Redirects(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # Only Google may redirect, once, from the requested CSV export to
        # the signed file. OAuth and GraphQL never redirect, even same-host.
        target = urlsplit(newurl)
        if (req.full_url.startswith(_SHEETS) and req.get_method() == 'GET'
                and not req.has_header('Authorization') and target.scheme == 'https'
                and re.fullmatch(r'doc-[a-z0-9-]+-sheets\.googleusercontent\.com', target.netloc)
                and not target.fragment):
            return request.Request(newurl, headers={'Accept': 'text/csv'})
        raise ProviderError()


def _read(req: request.Request, mime: str, limit: int) -> bytes:
    with request.build_opener(_Redirects()).open(req, timeout=8) as res:
        if res.status != 200 or res.headers.get_content_type() != mime:
            raise ProviderError()
        length = res.headers.get('Content-Length')
        if length is not None and not 0 < int(length) <= limit:
            raise ProviderError()
        body = res.read(limit + 1)
        if not 0 < len(body) <= limit or (length is not None and len(body) != int(length)):
            raise ProviderError()
        return body


def _full_name(value: str) -> bool:
    if type(value) is not str or value.count(' ') != 1:
        return False
    return all(1 <= len(part) <= 24 and part[0].isalpha()
               and all(c.isalpha() or unicodedata.category(c)[0] == 'M' or c in "'’-" for c in part)
               for part in value.split(' '))


def _noon(label: str) -> int:
    # The attendance date is the server day, irrespective of the document
    # owner's zone. Parse the English date even on a non-English Windows PC.
    match = re.fullmatch(r'([A-Z][a-z]{2}) ([0-9]{1,2}), (20[0-9]{2})', label)
    if not match:
        raise ProviderError()
    year = int(match[3])
    day = dt.datetime(year, _MONTHS.index(match[1]) + 1, int(match[2]), 12)
    try:
        zone = ZoneInfo('America/Chicago')
    except ZoneInfoNotFoundError:
        # Windows can ship without an IANA database. At noon Chicago is on
        # DST from the second Sunday of March through the eve of the first
        # Sunday of November (US rules since 2007).
        march = dt.datetime(year, 3, 8, 12)
        nov = dt.datetime(year, 11, 1, 12)
        begin = march + dt.timedelta(days=(6 - march.weekday()) % 7)
        end = nov + dt.timedelta(days=(6 - nov.weekday()) % 7)
        zone = dt.timezone(dt.timedelta(hours=-5 if begin <= day < end else -6))
    return int(day.replace(tzinfo=zone).timestamp())


def sheet411(sheet_id: str, gid: int) -> _Rows:
    """Read a published Attendance tab. No Google account, notes or outreach data."""
    try:
        if (not re.fullmatch(r'[A-Za-z0-9_-]{20,120}', sheet_id)
                or type(gid) is not int or not 0 <= gid < 2**31):
            raise ProviderError()
        url = f'{_SHEETS}{sheet_id}/export?format=csv&gid={gid}'
        body = _read(request.Request(url, headers={'Accept': 'text/csv'}), 'text/csv', 128 * 1024)
        rows = list(csv.reader(io.StringIO(body.decode('utf-8-sig'), newline=''), strict=True))
        if (not 7 <= len(rows) <= 1000 or rows[1][1] != 'Olympus Raid Attendance'
                or rows[2][1] != 'Attendance' or rows[4][1] != 'Confirmed'
                or rows[6][1:5] != ['Player', 'Ony', 'Hyjal', 'Reached out to']):
            raise ProviderError()
        at = _noon(rows[2][2])
        columns = [(2, 40), (3, 20)]
        if rows[6][5:6] == ['Barrow']:
            columns.append((5, 10))
        boxes = [row for row in rows[7:] if any(row[1:5])]
        for row in boxes:
            if not _full_name(row[1]) or any(row[i] not in ('TRUE', 'FALSE') for i, _ in columns):
                raise ProviderError()
        result = []
        for index, size in columns:
            checked = [row[1] for row in boxes if row[index] == 'TRUE']
            if rows[4][index] != str(len(checked)):
                raise ProviderError()
            # A populated tab with an explicit zero is a valid correction.
            # Empty tabs must not retract previously confirmed checkmarks.
            if boxes:
                result.append((at, size, sorted(set(checked))))
        return result
    except Exception:
        # Do not surface CSV cells, signed URLs or provider error bodies.
        pass
    raise ProviderError('sheet unavailable')


# https://www.warcraftlogs.com/api/docs and /v2-api-docs/warcraft/reportfight.doc.html
# Actor IDs are scoped to one report. Never carry them over to another.
_GUILD_PAGES = 5
_PAGE_SIZE = 20
_RECENT = """
query Recent($guild: Int!, $start: Float!, $end: Float!, $page: Int!, $limit: Int!) {
  reportData {
    reports(guildID: $guild, startTime: $start, endTime: $end, page: $page, limit: $limit) {
      current_page has_more_pages data { code visibility startTime }
    }
  }
}"""
_FIGHTS = """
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
}"""


def _post(path: str, authorization: str, payload: bytes, mime: str) -> dict:
    req = request.Request(_WCL + path, payload, headers={
        'Authorization': authorization, 'Content-Type': mime, 'Accept': 'application/json',
    })
    return json.loads(_read(req, 'application/json', 16384 if path == '/oauth/token' else 2**20))


def _graphql(token: str, query: str, **variables) -> dict:
    payload = json.dumps(dict(query=query, variables=variables)).encode()
    response = _post('/api/v2/client', 'Bearer ' + token, payload, 'application/json')
    if 'errors' in response:
        raise ProviderError()
    return response['data']['reportData']


def _millis(value) -> int:
    if type(value) not in (int, float) or not 0 <= value < 2**53 or value != int(value):
        raise ProviderError()
    return int(value)


def _actor_name(actor: dict) -> str | None:
    if actor['type'] != 'Player' or str(actor['server']).lower() not in ('normal', 'normal-us'):
        return None
    name = actor['name']
    # A space is canonical. A single hyphen may separate first and last
    # in the combat-log format. Do not shorten or split ambiguous names.
    if type(name) is str and ' ' not in name and name.count('-') == 1:
        name = name.replace('-', ' ')
    return name if _full_name(name) else None


def _consume(report: dict, code: str, now: int, pulls: dict):
    if report['code'] != code or report['visibility'] != 'public':
        raise ProviderError()
    fights = report['fights']
    if not isinstance(fights, list) or len(fights) > 1000:
        raise ProviderError()
    if not fights or not report['region'] or report['region']['slug'].lower() != 'us':
        return
    actors = {}
    for actor in report['masterData']['actors']:
        number = actor['id']
        if type(number) is not int or number <= 0 or number in actors:
            raise ProviderError()
        actors[number] = _actor_name(actor)
    start, end = _millis(report['startTime']), _millis(report['endTime'])
    for fight in fights:
        if type(fight['encounterID']) is not int or fight['encounterID'] <= 0:
            continue
        if fight['inProgress'] is not False or type(fight['kill']) is not bool:
            continue
        size = fight['size']
        zone = fight['gameZone']
        if (type(size) is not int or not zone
                or type(zone['id']) is not int or type(fight['difficulty']) is not int
                or _WCL_RAIDS.get((zone['id'], fight['difficulty'])) != size):
            continue
        opened = start + _millis(fight['startTime'])
        closed = start + _millis(fight['endTime'])
        if not (max(_LAUNCH, now - 365 * 86400) * 1000 <= opened and 10000 <= closed - opened <= 3600000
                and closed <= min(end, now * 1000)):
            continue
        ids = fight['friendlyPlayers']
        if not isinstance(ids, list) or any(type(i) is not int for i in ids) or len(set(ids)) > size:
            raise ProviderError()
        names = {actors[i] for i in ids if actors.get(i)}
        if names:
            pulls.setdefault((opened // 1000, size), set()).update(names)


def _guild_reports(token: str, guild: int, now: int, pinned: list[str], *, since: int = 0) -> dict[str, int]:
    # .412: keep one seven-day window across all pages. Finish discovery
    # before loading fights so a broken cursor cannot yield a partial snapshot.
    start, end = max(since, now - 7 * 86400) * 1000, now * 1000
    public = {}
    hidden = set()
    for number in range(1, _GUILD_PAGES + 1):
        page = _graphql(token, _RECENT, guild=guild, start=start, end=end,
                        page=number, limit=_PAGE_SIZE)['reports']
        items, more = page['data'], page['has_more_pages']
        if (type(page['current_page']) is not int or page['current_page'] != number
                or type(more) is not bool or type(items) is not list or len(items) > _PAGE_SIZE):
            raise ProviderError()
        before = len(public) + len(hidden)
        for item in items:
            code, visibility = item['code'], item['visibility']
            if not _CODE.fullmatch(code) or visibility not in ('public', 'private', 'unlisted'):
                raise ProviderError()
            if visibility != 'public':
                if code in public or code in pinned:
                    raise ProviderError()
                hidden.add(code)
                continue
            opened = _millis(item['startTime'])
            if (not start <= opened <= end or code in hidden
                    or public.setdefault(code, opened) != opened):
                raise ProviderError()
        if (number > 1 or more) and len(public) + len(hidden) == before:
            raise ProviderError()
        if not more:
            return public
    raise ProviderError()


def warcraft411(client_id: str, client_secret: str, reports: list[str], guild_id: int | None,
                *, window: tuple[int, int] | None = None, pins_only: bool = False) -> _Rows:
    """Read pinned reports and one bounded window of a guild's public reports."""
    try:
        if (type(reports) is not list or len(reports) > 10 or any(not _CODE.fullmatch(v) for v in reports)
                or (not reports and (guild_id is None or pins_only))
                or (guild_id is not None and (type(guild_id) is not int or not 0 < guild_id < 2**31))
                or not re.fullmatch(r'[a-zA-Z0-9_-]{1,128}', client_id)
                or not re.fullmatch(r'[!-~]{1,512}', client_secret)):
            raise ProviderError()
        auth = base64.b64encode(f'{client_id}:{client_secret}'.encode('ascii')).decode('ascii')
        token = _post('/oauth/token', 'Basic ' + auth, b'grant_type=client_credentials',
                      'application/x-www-form-urlencoded')['access_token']
        if not re.fullmatch(r'[A-Za-z0-9._~+/=-]{1,8192}', token):
            raise ProviderError()
        now = int(time.time())
        since, until = window or (now - 7 * 86400, now)
        if not (type(since) is int and type(until) is int and now - 365 * 86400 <= since < until <= now
                and until - since <= 7 * 86400):
            raise ProviderError()
        recent = _guild_reports(token, guild_id, until, reports, since=since) if guild_id is not None and not pins_only else {}
        codes = sorted(recent, key=recent.get, reverse=True) + sorted(set(reports) - recent.keys())
        pulls = {}
        for code in codes:
            report = _graphql(token, _FIGHTS, code=code)['report']
            if guild_id is not None and (report.get('guild') or {}).get('id') != guild_id:
                raise ProviderError()
            if code in recent and _millis(report['startTime']) != recent[code]:
                raise ProviderError()
            _consume(report, code, now, pulls)
            if len(pulls) > 1000 or any(len(names) > size for (_, size), names in pulls.items()):
                raise ProviderError()
        return [(at, size, sorted(names)) for (at, size), names in sorted(pulls.items())]
    except Exception:
        # Provider errors can contain URLs, members and OAuth data.
        pass
    raise ProviderError('report unavailable')
