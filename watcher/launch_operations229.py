"""Dated, read-only launch queue projection. Never writes legacy invite custody."""
from __future__ import annotations

import hashlib
import hmac
import json
import math
import re
import time
import urllib.parse
from typing import Any, Callable
from native_rank_schemes import NATIVE_PROFILE, SCHEME_DIGEST as RANK_DIGEST, NAMES as RANK_NAMES, PROFILES, rank_scheme

PATH = "/queue/launch-operations?keyVersion=officer-operations-v234"
PROTOCOL = "officer-operations-v234"
DISCOVERY_PROTOCOL235 = "officer-operations-v235"
DISCOVERY_PATH235 = "/queue/launch-operations?keyVersion=" + DISCOVERY_PROTOCOL235
MAX_BYTES = 262144
MAX_PAGES = 50
MAX_REFRESH_ATTEMPTS = 50
MAX_RATE_RETRIES = 2
SOURCE_CHANGED_ERRORS = frozenset({'launch_cursor_source_changed', 'launch_cursor_role_source_changed'})
SELECTED_PROTOCOL = "promotion-selection-v274"
SELECTED_LEGACY_PROTOCOL = "promotion-selection-v273"
SELECTED_BATCH_PROTOCOL = "promotion-selection-v276"
DIRECTIVE_PROTOCOL = "promotion-selection-directive-v1"
PRIME_REALM_LABEL = "CAMWOW US2 Realm 3 PvE"
PRIME_INITIATE_ACTION = "select-prime-initiates"
PRIME_MEMBER_ACTION = "select-prime-member"
PRIME_MEMBERS_ACTION = "select-prime-members"
_DIRECTIVE_CONTROL_KEYS = {"version", "action", "id", "observedAt", "scopeHash", "guid", "targetGuids", "confirmations", "mac"}
_SELECTED_CONTROL_KEYS = {"version", "action", "id", "observedAt", "scopeHash", "guid", "targetGuid", "mac"}
_SELECTED_BATCH_CONTROL_KEYS = (_SELECTED_CONTROL_KEYS - {'targetGuid'}) | {'targetGuids'}
_SELECTED_KEYS = {"version", "protocol", "controlId", "actorGuid", "targetGuid", "scopeHash", "observedAt", "snapshotId", "snapshotAt", "startedAt", "expiresAt", "running", "stoppedReason", "attempts", "completed", "page", "coveredGuids"}
_SELECTED_BATCH_KEYS = (_SELECTED_KEYS - {'targetGuid'}) | {'targetGuids', 'targetsDigest', 'coverageKind'}
_DIRECTIVE_KEYS = _SELECTED_BATCH_KEYS | {'confirmations'}
_GUID = re.compile(r"Player-[0-9]{1,6}-[0-9A-Fa-f]{4,16}")
_KEYS = {"protocol", "fetchedAt", "expiresAt", "status", "snapshotId", "snapshotAt", "memberCount", "guild", "canonicalGuild", "realm", "scopeHash", "entitlements", "nextCursor", "pageCursor", "scan", "invites", "promotions", "riskBuffer", "held", "heldReasons", "motd", "actions", "rankProfile", "rankSchemeDigest", "rankNames"}


def canonical_guild(value: Any) -> str | None:
    if not isinstance(value, str) or len(value) > 96 or re.search(r"[\x00-\x1f\x7f]", value):
        return None
    name = value.strip().lower()
    if name in {"olympus prime", "olympus", "olympus i"}:
        return "OLYMPUS PRIME"
    for numeral in ("II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"):
        if name == "olympus " + numeral.lower():
            return "Olympus " + numeral
    return None


def _integer(value: Any, low: int = 0, high: int = 2147483647) -> bool:
    return type(value) is int and low <= value <= high


def _text(value: Any, limit: int = 128, multiline: bool = False) -> bool:
    forbidden = r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff]" if multiline else r"[\x00-\x1f\x7f\ud800-\udfff]"
    return isinstance(value, str) and len(value.encode("utf-8", errors="surrogatepass")) <= limit and not re.search(forbidden, value)


def _person(row: Any) -> bool:
    return isinstance(row, dict) and _text(row.get("name"), 100) and bool(row["name"]) and "|" not in row["name"] and isinstance(row.get("guid"), str) and _GUID.fullmatch(row["guid"]) is not None


def _directive_intent(row: dict[str, Any], page: dict[str, Any], at: int, stale: bool = False) -> bool:
    p = row.get('intent')
    scheme = rank_scheme(page.get('rankProfile'), page.get('rankSchemeDigest'))
    keys = {'version','id','actorGuid','targetGuid','name','subjectDigest','rankProfile','rankSchemeDigest','originSnapshotId','originSnapshotAt','originContext','startSlot','finalSlot','reason','issuedAt','expiresAt','acknowledgedSteps','lastSnapshotId','lastObservedAt'}
    return (scheme is not None and isinstance(p, dict) and set(p) == keys and type(p['version']) is int and p['version'] == 1
            and _text(p['id'], 160) and 8 <= len(p['id']) <= 160
            and isinstance(p['actorGuid'], str) and _GUID.fullmatch(p['actorGuid']) is not None and p['actorGuid'] != row['guid']
            and p['targetGuid'] == row['guid'] and p['name'] == row['name']
            and isinstance(p['subjectDigest'], str) and re.fullmatch('[a-f0-9]{64}', p['subjectDigest']) is not None
            and p['rankProfile'] == scheme['profile'] and p['rankSchemeDigest'] == scheme['digest']
            and _integer(p['originSnapshotId'], 1) and _integer(p['originSnapshotAt'], 1, at+5)
            and isinstance(p['originContext'], str) and re.fullmatch('[a-f0-9]{32}', p['originContext']) is not None
            and _integer(p['startSlot'], scheme['veteran']+1, scheme['initiate']) and p['finalSlot'] == row['targetSlot'] and p['reason'] == row['reason']
            and (p['finalSlot'] == scheme['veteran'] and p['reason'] == 'knight-veteran' or p['finalSlot'] == scheme['member'] and p['startSlot'] == scheme['initiate'] and p['reason'] == 'verified-initiate')
            and _integer(p['acknowledgedSteps'], 0, p['startSlot']-p['finalSlot']-1)
            and row['currentSlot'] == p['startSlot']-p['acknowledgedSteps']
            and _integer(p['issuedAt'], p['originSnapshotAt'], at+5) and _integer(p['expiresAt'], p['issuedAt']+1, p['issuedAt']+600)
            and (stale or at < p['expiresAt']) and page['expiresAt'] <= p['expiresAt']
            and p['lastSnapshotId'] == page['snapshotId'] and p['originSnapshotId'] <= p['lastSnapshotId']
            and _integer(p['lastObservedAt'], p['originSnapshotAt'], page['snapshotAt'])
            and (p['acknowledgedSteps'] == 0 and p['lastSnapshotId'] == p['originSnapshotId'] or p['acknowledgedSteps'] > 0 and p['lastSnapshotId'] > p['originSnapshotId'])
            and isinstance(row.get('intentToken'), str) and len(row['intentToken']) <= 4096
            and re.fullmatch(r'[-_A-Za-z0-9]+\.[a-f0-9]{64}', row['intentToken']) is not None)


def _confirmations(value: Any, targets: list[str]) -> list[dict[str, Any]] | None:
    if not _text(value, 8192) or not value.isascii():
        return None
    try:
        rows = json.loads(value)
        if not isinstance(rows, list) or len(rows) > 1 or rows and len(targets) != 1:
            return None
        seen = set()
        for row in rows:
            if (not isinstance(row, dict) or set(row) != {'guid','token','from','to','observedAt'}
                    or row['guid'] not in targets or row['guid'] in seen or not _integer(row['from'], 6, 9)
                    or row['to'] != row['from']-1 or not _integer(row['observedAt'], 1)
                    or not isinstance(row['token'], str) or len(row['token']) > 4096 or re.fullmatch(r'[-_A-Za-z0-9]+\.[a-f0-9]{64}', row['token']) is None):
                return None
            seen.add(row['guid'])
        return rows
    except (ValueError, TypeError, RecursionError, OverflowError):
        return None


def validate_page(report: Any, at: int, allow_stale: bool = False) -> bool:
    return _validate_page(report, at, allow_stale, 60)


def validate_discovery235(report: Any, at: int, allow_stale: bool = False) -> bool:
    return _validate_page(report, at, allow_stale, 60, discovery235=True)


def _validate_page(report: Any, at: int, allow_stale: bool, report_ttl: int, discovery235: bool = False) -> bool:
    expected = DISCOVERY_PROTOCOL235 if discovery235 else PROTOCOL
    if not isinstance(report, dict) or set(report) != _KEYS or report["protocol"] != expected or not isinstance(report["status"], str) or report["status"] not in {"ready", "partial", "held"}:
        return False
    rank_metadata=(report['rankProfile'],report['rankSchemeDigest'],report['rankNames'])
    scheme = rank_scheme(report['rankProfile'], report['rankSchemeDigest'])
    rankless = rank_metadata == (None,None,None)
    if not (scheme and report['rankNames'] == list(scheme['names'])) and not (rankless and (report['status']=='held' or discovery235 and report['status']=='partial')):
        return False
    if rankless and report['status']=='partial' and (report['promotions'] != [] or report['riskBuffer'] != []
            or not isinstance(report['heldReasons'],list) or not any(reason in report['heldReasons'] for reason in ('directive-rank-policy-held','native-rank-scheme-unconfirmed'))):
        return False
    fetched, expires = report["fetchedAt"], report["expiresAt"]
    if not _integer(fetched, 1) or not _integer(expires, 1) or not fetched < expires <= fetched + report_ttl or not fetched <= at + 5 or not allow_stale and at >= expires:
        return False
    scan = report["scan"]
    if not isinstance(scan, dict) or set(scan) != {"id", "startedAt", "expiresAt"}:
        return False
    identity = (report["snapshotId"], report["snapshotAt"], report["memberCount"], report["guild"], report["realm"], report["scopeHash"])
    if all(value is None for value in identity):
        if report["status"] != "held" or report["canonicalGuild"] is not None:
            return False
        if any(value is not None for value in scan.values()) or report["pageCursor"] is not None or report["nextCursor"] is not None:
            return False
    else:
        sid, snapshot, count, guild, realm, scope = identity
        if (not _integer(sid, 1) or not _integer(snapshot, 1) or not 0 <= fetched - snapshot < 600 or not _integer(count, 1, 1000)
                or not _text(guild) or not guild or guild != guild.strip() or canonical_guild(guild) != "OLYMPUS PRIME"
                or report["canonicalGuild"] != "OLYMPUS PRIME" or not _text(realm) or not realm or realm != realm.strip()
                or scope != hashlib.sha256(f"native-scope|1|{guild}|{realm}".encode()).hexdigest()[:16]):
            return False
        if (not isinstance(scan["id"], str) or not re.fullmatch(r"[0-9a-f]{32}", scan["id"])
                or not _integer(scan["startedAt"], 1) or not _integer(scan["expiresAt"], 1)
                or not scan["startedAt"] <= fetched < scan["expiresAt"] <= min(scan["startedAt"] + 600, snapshot + 600)
                or not _text(report["pageCursor"], 8192 if report_ttl == 600 or discovery235 else 4096) or not report["pageCursor"] or not report["pageCursor"].isascii()):
            return False
    entitlement = report["entitlements"]
    if (not isinstance(entitlement, dict) or set(entitlement) != {"offset", "pageSize", "scanned", "total", "unscanned", "retryAfterSeconds"}
            or entitlement["pageSize"] != 20 or any(not _integer(entitlement[key], 0, 1000) for key in ("offset", "scanned", "total", "unscanned"))
            or entitlement["offset"] > entitlement["total"] or entitlement["scanned"] > entitlement["total"] or entitlement["unscanned"] > entitlement["total"]
            or entitlement["retryAfterSeconds"] is not None and not _integer(entitlement["retryAfterSeconds"], 1, 86400)):
        return False
    cursor = report["nextCursor"]
    if cursor is not None and (not _text(cursor, 8192 if discovery235 else 4096) or not cursor or not cursor.isascii()):
        return False
    if report["status"] == "ready" and (cursor is not None or entitlement["unscanned"] != 0):
        return False
    if report["actions"] != {"automatic": False, "roleGrants": False, "removals": False, "requiresNativeRecheck": True} or any(type(v) is not bool for v in report["actions"].values()):
        return False
    if not isinstance(report["invites"], list) or len(report["invites"]) > 3 or entitlement["offset"] != 0 and report["invites"]:
        return False
    for key in ("promotions", "riskBuffer", "held", "heldReasons"):
        if not isinstance(report[key], list) or len(report[key]) > 1000:
            return False
    guids: set[str] = set()
    queue_ids, proof_ids = set(), set()
    for row in report["invites"]:
        if (not _person(row) or set(row) != {"queueId", "proofId", "name", "guid", "fullName", "scopeHash", "observedAt", "expiresAt", "reason", "source"}
                or not _integer(row["queueId"], 1) or row["queueId"] in queue_ids
                or not isinstance(row["proofId"], str) or not re.fullmatch(r"[0-9a-f]{32}", row["proofId"]) or row["proofId"] in proof_ids
                or not _text(row["fullName"], 100) or not row["fullName"] or "|" in row["fullName"] or row["fullName"].strip().lower() != row["name"].strip().lower()
                or row["scopeHash"] != report["scopeHash"] or not _integer(row["observedAt"], 1) or row["observedAt"] > fetched + 5
                or not _integer(row["expiresAt"], 1) or not row["observedAt"] < row["expiresAt"] <= row["observedAt"] + 60
                or row["reason"] != "knight-unguilded" or row["source"] not in ("native-who-unit-v233", "native-who-whisper-v242") or row["guid"] in guids
                or not allow_stale and at >= row["expiresAt"]):
            return False
        guids.add(row["guid"]); queue_ids.add(row["queueId"]); proof_ids.add(row["proofId"])
    for row in report["promotions"]:
        if (not _person(row) or set(row) not in ({"guid", "name", "currentSlot", "targetSlot", "targetName", "reason"}, {"guid", "name", "currentSlot", "targetSlot", "targetName", "reason", "intent", "intentToken"})
                or not scheme or not _integer(row["currentSlot"], scheme['veteran']+1, scheme['initiate']) or row["targetSlot"] not in (scheme['veteran'], scheme['member']) or type(row["targetSlot"]) is not int
                or row["targetSlot"] >= row["currentSlot"]
                or (row["targetSlot"], row["targetName"], row["reason"]) not in ((scheme['veteran'], "Veteran", "knight-veteran"), (scheme['member'], "Member", "verified-initiate"))
                or row["targetSlot"] == scheme['member'] and row["currentSlot"] != scheme['initiate'] and 'intent' not in row
                or 'intent' in row and not _directive_intent(row, report, at, allow_stale)
                or row["guid"] in guids):
            return False
        guids.add(row["guid"])
    for row in report["riskBuffer"]:
        if (not _person(row) or set(row) != {"guid", "name", "currentSlot", "level", "lastOnlineDays", "reason", "reviewOnly"}
                or type(row["currentSlot"]) is not int or row["currentSlot"] != 9 or row["reason"] != "unverified-initiate" or row["reviewOnly"] is not True
                or row["level"] is not None and not _integer(row["level"], 1, 255)
                or row["lastOnlineDays"] is not None and (type(row["lastOnlineDays"]) not in (int, float) or not math.isfinite(row["lastOnlineDays"]) or not 0 < row["lastOnlineDays"] <= 36500)
                or row["guid"] in guids):
            return False
        guids.add(row["guid"])
    for row in report["held"]:
        if not _person(row) or set(row) != {"guid", "name", "reason"} or not _text(row["reason"], 128) or not row["reason"] or row["guid"] in guids:
            return False
        guids.add(row["guid"])
    if any(not _text(reason, 128) or not reason for reason in report["heldReasons"]):
        return False
    motd = report["motd"]
    if (not isinstance(motd, dict) or set(motd) != {"short", "bulletin", "characters", "bytes", "maxBytes"}
            or not _text(motd["short"], 128) or not motd["short"] or "|" in motd["short"] or not _text(motd["bulletin"], 8192, True)
            or type(motd["maxBytes"]) is not int or motd["maxBytes"] != 128 or type(motd["bytes"]) is not int or motd["bytes"] != len(motd["short"].encode())
            or type(motd["characters"]) is not int or motd["characters"] != len(motd["short"].encode("utf-16-le")) // 2):
        return False
    return not (report["status"] == "held" and (report["invites"] or report["promotions"] or report["riskBuffer"]))


def _same_scan(page: dict[str, Any], first: dict[str, Any]) -> bool:
    return (all(page[key] == first[key] for key in ("protocol", "snapshotId", "snapshotAt", "memberCount", "guild", "canonicalGuild", "realm", "scopeHash", "scan", "rankProfile", "rankSchemeDigest", "rankNames"))
            and page["entitlements"]["total"] == first["entitlements"]["total"])


def control_mac(secret: str, value: dict[str, Any]) -> str:
    message = '|'.join(['launch-control', '1', value['action'], value['id'], str(value['observedAt']), value['scopeHash'], value['guid'], str(value['offset'])])
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()[:32]


def roster_content_digest(roster: Any) -> str | None:
    """Identify observed bytes independently of whether this roster qualifies for any operation."""
    if not isinstance(roster, dict):
        return None
    try:
        raw = json.dumps({key: value for key, value in roster.items() if key != 'exportedAt'},
                         sort_keys=True, ensure_ascii=False, allow_nan=False)
        return hashlib.sha256(raw.encode()).hexdigest()
    except (TypeError, ValueError, OverflowError):
        return None


def complete_roster_digest(roster: Any) -> str | None:
    """All native fields except the export timestamp; no normalization or restart inference."""
    if (not isinstance(roster, dict) or 'nativeScopeBinding' in roster or not _integer(roster.get('exportedAt'), 1)
            or not _integer(roster.get('total'), 1, 1000) or not isinstance(roster.get('members'), list)
            or len(roster['members']) != roster['total'] or canonical_guild(roster.get('nativeGuild')) != 'OLYMPUS PRIME'
            or not _text(roster.get('nativeRealm')) or not roster['nativeRealm']):
        return None
    guids, names = set(), set()
    for row in roster['members']:
        if (not _person(row) or row['guid'] in guids or row['name'].lower() in names
                or not _integer(row.get('rankIndex'), 0, 9) or not _text(row.get('rank')) or not row['rank']
                or not _integer(row.get('level'), 1, 255)):
            return None
        guids.add(row['guid']); names.add(row['name'].lower())
    return roster_content_digest(roster)


def validate_control(secret: str, value: Any, at: int, guid: Any, guild: Any, realm: Any) -> bool:
    if not isinstance(value, dict) or set(value) != {'version', 'action', 'id', 'observedAt', 'scopeHash', 'guid', 'offset', 'mac'}:
        return False
    if (type(value['version']) is not int or value['version'] != 1 or value['action'] not in ('scan', 'stop', 'recheck')
            or not isinstance(value['id'], str) or not re.fullmatch(r'[0-9]{9,11}:[0-9]{1,10}', value['id'])
            or not _integer(value['observedAt'], 1) or not at - 60 <= value['observedAt'] <= at + 5
            or value['guid'] != guid or not isinstance(guid, str) or _GUID.fullmatch(guid) is None
            or not _text(guild) or guild != guild.strip() or canonical_guild(guild) != 'OLYMPUS PRIME' or not _text(realm) or not realm
            or value['scopeHash'] != hashlib.sha256(f'native-scope|1|{guild}|{realm}'.encode()).hexdigest()[:16]
            or not _integer(value['offset'], 0, 980) or value['offset'] % 20 or value['action'] != 'recheck' and value['offset'] != 0
            or not isinstance(value['mac'], str) or not re.fullmatch(r'[0-9a-f]{32}', value['mac'])):
        return False
    return hmac.compare_digest(value['mac'], control_mac(secret, value))


class Scan:
    """Explicit local control; at most one request per five-second step, never an automatic restart."""
    def __init__(self, clock: Callable[[], float] = time.time, *, discovery235: bool = False):
        self.discovery235 = discovery235
        self.clock = clock
        self.pages: dict[int, dict[str, Any]] = {}
        self.control_id = ''
        self.scope_hash = ''
        self.phase = 'idle'
        self.cursor: str | None = None
        self.refresh: list[int] = []
        self.calls = 0
        self.refreshed = 0  # Shared auxiliary attempts: discovery retries and explicit rechecks/retries.
        self.next_at = 0.0
        self.complete = False
        self.stopped: str | None = None
        self.last_start = -math.inf
        self.expected_snapshot: tuple[int, int] | None = None
        self.rate_retry: tuple[int, str] | None = None
        self.rate_retries: dict[int, int] = {}

    def request(self, value: dict[str, Any], at: float) -> bool:
        action = value['action']
        if action == 'scan':
            if self.phase != 'idle' or at < self.last_start + 60:
                return False
            self.pages = {}; self.scope_hash = value['scopeHash']; self.calls = 0; self.refreshed = 0
            self.expected_snapshot = None
            self.rate_retry = None; self.rate_retries = {}
            self.cursor = None; self.complete = False; self.phase = 'discover'; self.last_start = at
        elif action == 'stop':
            self._stop('operator-stopped'); self.control_id = value['id']; return True
        else:
            page = self.pages.get(value['offset'])
            if (self.phase != 'idle' or self.stopped is not None or self.refreshed >= MAX_REFRESH_ATTEMPTS
                    or not page or page['scan']['expiresAt'] <= at or page['scopeHash'] != value['scopeHash']):
                return False
            self.phase = 'refresh'; self.refresh = [value['offset']]
        self.control_id = value['id']; self.stopped = None; self.next_at = max(self.next_at, at)
        return True

    def _stop(self, reason: str) -> None:
        self.phase = 'idle'; self.stopped = reason; self.rate_retry = None

    def expire(self, at: float) -> bool:
        if self.phase != 'idle' and self.pages and at >= self.pages[min(self.pages)]['scan']['expiresAt']:
            self._stop('scan-expired'); return True
        return False

    def defer_rate_limit(self, delay: Any) -> bool:
        """Honor a known transport pause without issuing or charging another GET."""
        if self.phase == 'idle':
            return False
        before = (self.phase, self.stopped)
        if not self.pages or not _integer(delay, 1, 86400):
            self._stop('source-refused')
        else:
            self.next_at = max(self.next_at, self.clock() + max(5, delay))
            if self.next_at >= self.pages[min(self.pages)]['scan']['expiresAt']:
                self._stop('rate-limit-exceeds-scan')
            else:
                self.stopped = 'rate-limited-wait'
        return before != (self.phase, self.stopped)

    def _rate_wait(self, offset: int, cursor: str | None, delay: Any) -> None:
        # Only an already captured signed cursor can preserve the original scan.
        # A cursorless first-request refusal must never bootstrap a new scan.
        if not self.pages or not _text(cursor, 4096) or not cursor or not cursor.isascii() or not _integer(delay, 1, 86400):
            self._stop('source-refused'); return
        if self.rate_retries.get(offset, 0) >= MAX_RATE_RETRIES:
            self._stop('rate-limit-retries-exhausted'); return
        if self.refreshed >= MAX_REFRESH_ATTEMPTS:
            self._stop('refresh-budget-exhausted'); return
        self.defer_rate_limit(delay)
        if self.phase != 'idle':
            self.rate_retry = (offset, cursor)

    def step(self, call: Callable[..., tuple[bool, Any]], at: float, on_rate_limit=None) -> bool:
        if self.phase == 'idle':
            return False
        if self.expire(at):
            return True
        if at < self.next_at:
            return False
        auxiliary = self.phase == 'refresh' or self.rate_retry is not None
        if auxiliary and self.refreshed >= MAX_REFRESH_ATTEMPTS:
            self._stop('refresh-budget-exhausted'); return True
        if self.phase == 'discover' and not auxiliary and self.calls - self.refreshed >= MAX_PAGES:
            self._stop('discovery-budget-exhausted'); return True
        if self.phase == 'refresh':
            if not self.refresh and self.rate_retry is None:
                self.phase = 'idle'; return True
        if self.rate_retry is not None:
            offset, cursor = self.rate_retry
            self.rate_retries[offset] = self.rate_retries.get(offset, 0) + 1
        elif self.phase == 'refresh':
            offset = self.refresh.pop(0)
            cursor = self.pages[offset]['pageCursor']
        else:
            offset = len(self.pages) * 20
            cursor = self.cursor
        path = (DISCOVERY_PATH235 if self.discovery235 else PATH) + ('&cursor=' + urllib.parse.quote(cursor, safe='') if cursor else '')
        # Spend each attempt, including refusal/unknown, before transport. The first
        # request for each discovery offset spends one of 50 discovery attempts;
        # every retry and explicit recheck shares the other 50 (at most 100 total).
        # Controls do not reset counters or five-second cross-request spacing.
        self.calls += 1
        if auxiliary:
            self.refreshed += 1
        try:
            okay, page = call('GET', path, retries=1)
        except Exception:
            self.next_at = self.clock() + 5
            self._stop('source-unknown'); return True
        self.next_at = self.clock() + 5
        if not okay:
            if isinstance(page, dict) and type(page.get('httpStatus')) is int and page['httpStatus'] == 429:
                if on_rate_limit:
                    on_rate_limit(page.get('retryAfterSeconds'))
                self._rate_wait(offset, cursor, page.get('retryAfterSeconds')); return True
            if (isinstance(page, dict) and type(page.get('httpStatus')) is int and page['httpStatus'] == 409
                    and isinstance(page.get('error'), str) and page['error'] in SOURCE_CHANGED_ERRORS):
                self._stop('snapshot-changed'); return True
            self._stop('source-refused'); return True
        validator = validate_discovery235 if self.discovery235 else validate_page
        if not validator(page, int(self.clock())) or page['scopeHash'] != self.scope_hash:
            self._stop('invalid-page'); return True
        if page['status'] == 'held':
            self._stop('source-held'); return True
        if self.expected_snapshot is not None and (page['snapshotId'],page['snapshotAt']) != self.expected_snapshot:
            self._stop('snapshot-changed'); return True
        if page['entitlements']['offset'] != offset or self.pages and not _same_scan(page, self.pages[min(self.pages)]):
            self._stop('snapshot-changed'); return True
        others = {row['guid'] for key, prior in self.pages.items() if key != offset for kind in ('invites', 'promotions', 'riskBuffer', 'held') for row in prior[kind]}
        if any(row['guid'] in others for kind in ('invites', 'promotions', 'riskBuffer', 'held') for row in page[kind]):
            self._stop('duplicate-identity'); return True
        self.pages[offset] = page
        if page['entitlements']['retryAfterSeconds'] is not None:
            if on_rate_limit:
                on_rate_limit(page['entitlements']['retryAfterSeconds'])
            self._rate_wait(offset, page['pageCursor'], page['entitlements']['retryAfterSeconds']); return True
        self.rate_retry = None; self.stopped = None
        if self.phase == 'discover':
            self.cursor = page['nextCursor']
            if self.cursor is None:
                self.complete = True
                self.phase = 'idle'  # only a new explicit chosen-page control can refresh
        else:
            if not self.refresh:
                self.phase = 'idle'
        return True

    def result(self) -> dict[str, Any]:
        return {'version': 3, 'controlId': self.control_id, 'scanComplete': self.complete, 'running': self.phase != 'idle',
                'stoppedReason': self.stopped, 'discoveredPages': len(self.pages), 'refreshedPages': self.refreshed,
                'pages': [self.pages[key] for key in sorted(self.pages)]}


def _lua(value: Any) -> str:
    if value is None:
        return "nil"
    if value is True:
        return "true"
    if value is False:
        return "false"
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False)
    if type(value) in (int, float):
        if not math.isfinite(value):
            raise ValueError('Invalid generated Lua value')
        return str(value)
    if isinstance(value, list):
        return "{" + ",".join(_lua(item) for item in value) + "}"
    keywords={'and','break','do','else','elseif','end','false','for','function','goto','if','in','local','nil','not','or','repeat','return','then','true','until','while'}
    if (not isinstance(value,dict) or any(not isinstance(key,str) or re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*',key) is None or key in keywords for key in value)):
        raise ValueError('Invalid generated Lua key')
    return "{" + ",".join(key + "=" + _lua(item) for key, item in value.items()) + "}"


def render_pages(result: Any, at: int) -> str | None:
    if not isinstance(result, dict) or set(result) != {'version', 'controlId', 'scanComplete', 'running', 'stoppedReason', 'discoveredPages', 'refreshedPages', 'pages'} or result['version'] != 3:
        return None
    pages = result['pages']
    if (not isinstance(pages, list) or len(pages) > MAX_PAGES or not _text(result['controlId'], 32)
            or type(result['scanComplete']) is not bool or type(result['running']) is not bool
            or result['stoppedReason'] is not None and not _text(result['stoppedReason'], 64)
            or not _integer(result['discoveredPages'], 0, 50) or result['discoveredPages'] != len(pages)
            or not _integer(result['refreshedPages'], 0, MAX_REFRESH_ATTEMPTS) or any(not (validate_discovery235 if isinstance(page,dict) and page.get('protocol')==DISCOVERY_PROTOCOL235 else validate_page)(page, at, allow_stale=True) for page in pages)):
        return None
    if pages and any(not _same_scan(page, pages[0]) or page['entitlements']['offset'] != index*20 for index, page in enumerate(pages)):
        return None
    people = [row['guid'] for page in pages for kind in ('invites', 'promotions', 'riskBuffer', 'held') for row in page[kind]]
    if len(set(people)) != len(people):
        return None
    # Opaque pagination material never needs to reach the game or its logs.
    safe_pages = [{key: value for key, value in page.items() if key not in {'nextCursor', 'pageCursor'}} for page in pages]
    safe = {**result, 'pages': safe_pages}
    return "-- Dated launch projection only; old pages are advisory, never action-fresh.\nOlympusLaunchQueue=" + _lua(safe) + "\n"


def _selected_targets276(value: Any) -> bool:
    return (isinstance(value, list) and 1 <= len(value) <= 20
            and all(isinstance(guid, str) and _GUID.fullmatch(guid) for guid in value)
            and all(value[i-1] < value[i] for i in range(1, len(value))))


def targets_digest276(value: list[str]) -> str:
    return hashlib.sha256(json.dumps(value, separators=(',', ':')).encode()).hexdigest()


def selected_control_mac(secret: str, value: dict[str, Any]) -> str:
    if value.get('version') in (4, 5, 6, 7):
        version = value['version']
        action = {4: 'select-directive', 5: PRIME_INITIATE_ACTION, 6: PRIME_MEMBER_ACTION, 7: PRIME_MEMBERS_ACTION}[version]
        message = '|'.join(['launch-selected-read', str(version), action, value['id'], str(value['observedAt']),
                            value['scopeHash'], value['guid'], ','.join(value['targetGuids']), value['confirmations']])
        return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()[:32]
    batch = value.get('version') == 3
    message = '|'.join(['launch-selected-read', '3' if batch else '2', 'select-many' if batch else 'select', value['id'], str(value['observedAt']),
                         value['scopeHash'], value['guid'], ','.join(value['targetGuids']) if batch else value['targetGuid']])
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()[:32]


def validate_selected_control(secret: str, value: Any, at: int, guid: Any, guild: Any, realm: Any, *,
                              prime_binding: bool = False, automatic_initiates: bool = False, member_checks: bool = False) -> bool:
    if not isinstance(value, dict) or automatic_initiates and member_checks:
        return False
    # Old controls remain historical originals; never upgrade them to the new ladder.
    member_read = prime_binding and not automatic_initiates and value.get('version') == 6
    expected = (4, 'select-directive')
    if prime_binding:
        expected = (6, PRIME_MEMBER_ACTION) if member_read else (5, PRIME_INITIATE_ACTION)
        if member_checks and not member_read:
            expected = (7, PRIME_MEMBERS_ACTION)
    if (set(value) != _DIRECTIVE_CONTROL_KEYS or type(value.get('version')) is not int or (value['version'], value['action']) != expected
            or prime_binding and not member_read and value['confirmations'] != '[]' or not _selected_targets276(value['targetGuids'])
            or member_read and len(value['targetGuids']) != 1
            or member_checks and value['confirmations'] != '[]' and len(value['targetGuids']) != 1
            or member_checks and member_read and value['confirmations'] == '[]'
            or not _text(value['confirmations'],8192) or not value['confirmations'].isascii()
            or not isinstance(value['id'], str) or re.fullmatch(r'[0-9]{9,11}:[0-9]{1,10}', value['id']) is None
            or not _integer(value['observedAt'], 1) or value['id'].split(':')[0] != str(value['observedAt'])
            or not at-(599 if automatic_initiates or member_checks else 60) <= value['observedAt'] <= at+5 or value['guid'] != guid
            or not isinstance(guid, str) or _GUID.fullmatch(guid) is None or guid in value['targetGuids']
            or not _text(guild) or canonical_guild(guild) != 'OLYMPUS PRIME' or guild != guild.strip() or not _text(realm) or not realm
            or value['scopeHash'] != hashlib.sha256(f'native-scope|1|{guild}|{realm}'.encode()).hexdigest()[:16]
            or not isinstance(value['mac'], str) or re.fullmatch('[a-f0-9]{32}', value['mac']) is None):
        return False
    # Confirm the small scalar envelope before parsing any untrusted nested JSON.
    if not hmac.compare_digest(value['mac'], selected_control_mac(secret, value)):
        return False
    confirmed = _confirmations(value['confirmations'], value['targetGuids'])
    if member_checks and value['confirmations'] != '[]' and not confirmed:
        return False
    return confirmed is not None


def validate_legacy_selected_control(secret: str, value: Any, at: int, guid: Any, guild: Any, realm: Any) -> bool:
    """Historical2/3 recognition only; no current Directive action admission."""
    if not isinstance(value, dict):
        return False
    batch = value.get('version') == 3
    if set(value) != (_SELECTED_BATCH_CONTROL_KEYS if batch else _SELECTED_CONTROL_KEYS):
        return False
    if (type(value['version']) is not int or value['version'] != (3 if batch else 2) or value['action'] != ('select-many' if batch else 'select')
            or not isinstance(value['id'], str) or not re.fullmatch(r'[0-9]{9,11}:[0-9]{1,10}', value['id'])
            or not _integer(value['observedAt'], 1) or value['id'].split(':')[0] != str(value['observedAt'])
            or not at-60 <= value['observedAt'] <= at+5 or value['guid'] != guid
            or not isinstance(guid, str) or _GUID.fullmatch(guid) is None
            or (not _selected_targets276(value['targetGuids']) if batch else not isinstance(value['targetGuid'], str) or _GUID.fullmatch(value['targetGuid']) is None)
            or not _text(guild) or guild != guild.strip() or canonical_guild(guild) != 'OLYMPUS PRIME'
            or not _text(realm) or not realm
            or value['scopeHash'] != hashlib.sha256(f'native-scope|1|{guild}|{realm}'.encode()).hexdigest()[:16]
            or not isinstance(value['mac'], str) or re.fullmatch(r'[0-9a-f]{32}', value['mac']) is None):
        return False
    return hmac.compare_digest(value['mac'], selected_control_mac(secret, value))


def sweep_mac(secret: str, sweep_id: str, controls: list[dict], *, member_checks: bool = False) -> str:
    signed_pages = ','.join(control['mac'] for control in controls)
    domain = 'member-promotion-checks' if member_checks else 'prime-initiate-sweep'
    message = f'{domain}|1|{sweep_id}|{signed_pages}'
    return hmac.new(secret.encode(), message.encode(), hashlib.sha256).hexdigest()[:32]


def valid_sweep(secret: str, envelope: Any, at: int, guid: Any, guild: Any, realm: Any, prime_binding: bool, *, member_checks: bool = False) -> bool:
    if (type(envelope) is not dict or set(envelope) != {'version', 'id', 'controls', 'mac'}
            or type(envelope['version']) is not int or envelope['version'] != 1
            or not isinstance(envelope['mac'], str) or re.fullmatch('[0-9a-f]{32}', envelope['mac']) is None):
        return False
    controls = envelope['controls']
    if type(controls) is not list or not 1 <= len(controls) <= (1000 if member_checks else MAX_PAGES):
        return False
    ids, guids = set(), set()
    for c in controls:
        if (not validate_selected_control(secret, c, at, guid, guild, realm,
                                          prime_binding=prime_binding, automatic_initiates=not member_checks, member_checks=member_checks)
                or not member_checks and c['confirmations'] != '[]' or c['observedAt'] != controls[0]['observedAt']
                or c['id'] in ids or not guids.isdisjoint(c['targetGuids']) or len(guids)+len(c['targetGuids']) > 1000):
            return False
        ids.add(c['id'])
        guids.update(c['targetGuids'])
    return (envelope['id'] == controls[0]['id']
            and hmac.compare_digest(envelope['mac'], sweep_mac(secret, envelope['id'], controls, member_checks=member_checks)))


def _selected_page(page: Any, record: dict[str, Any], covered: Any, at: int, allow_stale: bool = False) -> bool:
    # Only the recognized promotion-only envelope can opt into its longer
    # observation window. The public discovery validator stays fixed at60s.
    protocol = record.get('protocol')
    batch = protocol == DIRECTIVE_PROTOCOL
    if (protocol != DIRECTIVE_PROTOCOL or not isinstance(page, dict)
            or page.get('nextCursor') is not None or page.get('invites') != [] or page.get('riskBuffer') != []
            or page.get('status') == 'held'):
        return False
    if batch and (record.get('coverageKind') != 'selected-guids' or not _selected_targets276(record.get('targetGuids'))
                  or record.get('targetsDigest') != targets_digest276(record['targetGuids']) or covered != record['targetGuids']):
        return False
    report_ttl = 600
    if (not _validate_page(page, at, allow_stale, report_ttl)
            or page['snapshotId'] != record['snapshotId'] or page['snapshotAt'] != record['snapshotAt']
            or page['scopeHash'] != record['scopeHash'] or page['scan']['startedAt'] != record['startedAt']
            or page['scan']['expiresAt'] != record['expiresAt'] or page['expiresAt'] > record['expiresAt']
            or not isinstance(covered, list) or not 1 <= len(covered) <= 20
            or any(not isinstance(guid, str) or _GUID.fullmatch(guid) is None for guid in covered)
            or len(set(covered)) != len(covered) or not batch and record['targetGuid'] not in covered
            or len(covered) != page['entitlements']['scanned']):
        return False
    e = page['entitlements']
    if (e['offset'] % 20 or (e['offset'] != 0 or e['scanned'] != len(record['targetGuids']) if batch else e['scanned'] != min(20, e['total']-e['offset']))
            or e['total'] != page['memberCount'] or e['unscanned'] != max(0, e['total']-e['offset']-e['scanned'])):
        return False
    return (all(row['guid'] in covered for key in ('promotions', 'held') for row in page[key])
            and all('intent' in row and row['intent']['actorGuid'] == record['actorGuid'] for row in page['promotions']))


class SelectedRead:
    """One explicit new-source read. Never resets or resumes the discovery Scan."""
    def __init__(self, clock: Callable[[], float] = time.time, *, automatic_initiates: bool = False, member_checks: bool = False):
        self.clock = clock
        self.automatic_initiates = automatic_initiates
        self.member_checks = member_checks
        self.record: dict[str, Any] | None = None
        self.cursor: str | None = None
        self.next_at = 0.0
        self.native_digest: str | None = None
        self.native_guids: set[str] = set()
        self.prime_binding = False
        self.member_read = False
        self.progress_guids: set[str] = set()
        self.standing_witnesses = {}
        self.standing_refresh = 0
        self.dispatches = 0
        self.rate_limits = 0
        self.stalled_slices = 0
        self.resume_scan_id = None
        self.retry_checkpoint = False
        self.original_display = False
        self.resume_witness = None
        self.subject_digest = None

    @staticmethod
    def subjects(control, roster):
        watched = set(control['targetGuids']) | {control['guid']}
        rows = [(r['guid'], r.get('full'), r.get('name'), r.get('rankIndex'), r.get('rank'), r.get('level'))
                for r in roster['members'] if r.get('guid') in watched]
        rows.sort(key=lambda row: row[0])
        if len(rows) != len(watched) or len({row[0] for row in rows}) != len(watched):
            return None
        value = [roster.get('nativeGuild'), roster.get('nativeRealm'), roster.get('nativeScopeBinding'),
                 roster.get('nativeRankTable'), rows]
        return hashlib.sha256(json.dumps(value, sort_keys=True, separators=(',', ':')).encode()).hexdigest()

    def can_rebase(self, control, roster, at):
        """A fresh read of unchanged subjects; never reparents an old result or cursor."""
        r = self.record
        return (r is not None and not self.standing_refresh and not r['completed'] and (r['running'] or
                r['stoppedReason'] in {'native-roster-changed-or-expired', 'launch-read-window-exhausted'})
                and (not self.dispatches or self.retry_checkpoint or r['stoppedReason'] == 'launch-read-window-exhausted')
                and self.subject_digest and r['snapshotAt'] < roster['exportedAt']
                and at < r['expiresAt'] == min(control['observedAt'], roster['exportedAt']) + 600
                and self.subject_digest == self.subjects(control, roster))

    @property
    def running(self) -> bool:
        return self.record is not None and self.record['running']

    def request(self, control: dict[str, Any], accepted: Any, roster: Any, at: float,
                *, sweep_source: tuple[str | None, set[str]] | None = None, rebase=False) -> None:
        self.prime_binding = control.get('version') in (5, 6, 7)
        self.member_read = self.member_checks or control.get('version') == 6
        self.member_start_batch = control.get('version') == 7
        batch = self.prime_binding or control.get('version') == 4
        self.record = dict(version=2, protocol=DIRECTIVE_PROTOCOL, controlId=control['id'], actorGuid=control['guid'],
                           confirmations=control.get('confirmations'),
                           scopeHash=control['scopeHash'], observedAt=control['observedAt'],
                           snapshotId=None, snapshotAt=None, startedAt=control['observedAt'], expiresAt=None,
                           running=False, stoppedReason='native-roster-receipt-required', attempts=0, completed=False,
                           page=None, coveredGuids=[])
        if batch:
            targets = list(control['targetGuids'])
            self.record.update(protocol=DIRECTIVE_PROTOCOL, targetGuids=targets,
                               targetsDigest=targets_digest276(targets), coverageKind='selected-guids')
        else:
            self.record['targetGuid'] = control['targetGuid']
        self.cursor = None
        self.progress_guids.clear()
        self.standing_witnesses = {}
        self.standing_refresh = 0
        self.dispatches = self.stalled_slices = 0
        if not rebase:
            self.rate_limits = 0
        self.resume_scan_id = None
        self.retry_checkpoint = False
        self.original_display = False
        self.resume_witness = None
        self.native_digest = None
        self.native_guids = set()
        self.native_scheme = None
        self.member_scheme = None
        digest = (sweep_source[0] if sweep_source is not None else
                  roster_content_digest(roster) if self.prime_binding else complete_roster_digest(roster))
        if (not batch or not isinstance(accepted, dict) or digest is None or accepted.get('digest') != digest
                or self.prime_binding and accepted.get('boundPrimeRealm') is not True
                or accepted.get('exportedAt') != roster['exportedAt'] or not _integer(accepted.get('snapshot'), 1)
                or not 0 <= at-roster['exportedAt'] < 600):
            return
        r = self.record
        if self.member_checks or self.automatic_initiates:
            self.subject_digest = self.subjects(control, roster)
        r.update(snapshotId=accepted['snapshot'], snapshotAt=accepted['exportedAt'],
                 expiresAt=min(control['observedAt']+600, accepted['exportedAt']+600))
        if self.member_read or self.prime_binding:
            table = roster.get('nativeRankTable')
            rank_names = table.get('names') if isinstance(table, dict) else None
            scheme = next((p for p in PROFILES if list(p['names']) == rank_names), None)
            # Blank-realm Member controls use only the approved Steward and Co-GM ladders.
            # Initiates also need the exact observed ladder to distinguish Member 7 from 8.
            if not scheme or (self.prime_binding and self.member_read
                              and (scheme['member'], scheme['veteran']) not in ((8, 6), (8, 5))):
                r['stoppedReason'] = 'native-rank-scheme-unconfirmed'
                return
            self.native_scheme = scheme
        if self.member_read:
            confirmed = _confirmations(control['confirmations'], targets)
            self.member_step = confirmed[0] if confirmed else None
            self.member_scheme = scheme
            self.native_guids = {row['guid'] for row in roster['members']
                                 if not confirmed and row.get('rankIndex') == scheme['member'] and row.get('rank') == 'Member'
                                 or confirmed and row.get('rankIndex') == confirmed[0]['to'] and row['guid'] == confirmed[0]['guid']
                                 and scheme['veteran'] < confirmed[0]['to'] < scheme['initiate']
                                 and row.get('rank') == scheme['names'][confirmed[0]['to']]}
        else:
            self.native_guids = (sweep_source[1] if sweep_source is not None else
                                 {row['guid'] for row in roster['members']
                                  if not self.prime_binding or row.get('rankIndex') == 9 and row.get('rank') == 'Initiate'})
        self.native_digest = digest
        targets = control['targetGuids'] if batch else [control['targetGuid']]
        if any(guid not in self.native_guids for guid in targets):
            r['stoppedReason'] = 'selected-target-unavailable'
            return
        if at >= r['expiresAt']:
            r['stoppedReason'] = 'scan-expired'
            return
        r.update(running=True, stoppedReason=None)
        self.next_at = max(self.next_at, at)

    def hold(self, reason: str) -> bool:
        if not self.running:
            return False
        self.record.update(running=False, completed=False, stoppedReason=reason, page=None, coveredGuids=[])
        return True

    def expire(self, at: float) -> bool:
        return self.hold('scan-expired') if self.running and at >= self.record['expiresAt'] else False

    def expire_admission(self, at: float) -> bool:
        if self.expire(at):
            return True
        if self.running and not (self.automatic_initiates or self.member_checks) and not self.cursor and at >= self.record['observedAt']+60:
            return self.hold('selection-admission-expired')
        return False

    def source_changed(self, roster: Any) -> bool:
        if not self.running:
            return False  # A completed observation keeps its protocol-bound original source and dates.
        digest = roster_content_digest(roster) if self.prime_binding else complete_roster_digest(roster)
        if (digest != self.native_digest
                or roster.get('exportedAt') != self.record['snapshotAt']):
            return self.hold('native-roster-changed-or-expired')
        return False

    def defer_rate_limit(self, delay: Any) -> bool:
        if not self.running:
            return False
        if not _integer(delay, 1, 86400):
            return self.hold('source-refused')
        self.next_at = max(self.next_at, self.clock()+max(5, delay))
        limit = (self.record['expiresAt'] if self.cursor or self.automatic_initiates or self.member_checks
                 else min(self.record['expiresAt'], self.record['observedAt']+60))
        if self.next_at >= limit:
            return self.hold('rate-limit-exceeds-scan')
        self.record['stoppedReason'] = 'rate-limited-wait'
        return True

    def step(self, call: Callable[..., tuple[bool, Any]], at: float, source_current: Callable[[], bool] | None = None,
             on_rate_limit=None) -> bool:
        if not self.running:
            return False
        if self.expire_admission(at):
            return True
        r = self.record
        if at < self.next_at:
            return False
        automatic = self.automatic_initiates or self.member_checks
        if self.standing_refresh and self.dispatches >= 3*(len(r['targetGuids'])+1):
            return self.hold('launch-read-window-exhausted')
        if self.rate_limits >= 3 or not automatic and r['attempts'] >= 3:
            return self.hold('rate-limit-retries-exhausted')
        batch = r['protocol'] == DIRECTIVE_PROTOCOL
        query = dict(selectionId=r['controlId'], snapshotId=r['snapshotId'], snapshotAt=r['snapshotAt'], actorGuid=r['actorGuid'], confirmations=r['confirmations'])
        if self.automatic_initiates:
            query['autoInitiates'] = '1'
        if self.member_checks:
            query['memberChecks'] = '1'
        if automatic:
            query['resumeChecks'] = '1'
        want_standings = self.member_checks and r['confirmations'] == '[]'
        if want_standings:
            query['standingBindings'] = '1'
        if self.prime_binding:
            query['primeBinding'] = ('prime-guild-master-members' if self.member_start_batch else
                                     'prime-guild-master-member' if self.member_read else 'prime-guild-master')
        query.update(targetGuids=json.dumps(r['targetGuids'], separators=(',', ':'))) if batch else query.update(targetGuid=r['targetGuid'])
        if self.cursor:
            query['cursor'] = self.cursor
        self.dispatches += 1
        self.retry_checkpoint = False
        # The addon protocol reports up to three delivery attempts. Productive
        # read slices have a separate bounded budget and never grant an action.
        r['attempts'] = min(3, self.dispatches)
        try:
            okay, reply = call('GET', PATH+'&'+urllib.parse.urlencode(query), retries=1)
        except Exception:
            self.next_at = self.clock()+5
            return self.hold('source-unknown')
        self.next_at = self.clock()+5
        expired = self.clock() >= r['expiresAt']
        if not okay:
            limited = isinstance(reply, dict) and type(reply.get('httpStatus')) is int and reply['httpStatus'] == 429
            if limited and on_rate_limit:
                on_rate_limit(reply.get('retryAfterSeconds'))
            if expired:
                return self.hold('scan-expired')
            if automatic and (reply == 'read-service-unavailable' or isinstance(reply, dict)
                              and type(reply.get('httpStatus')) is int and 500 <= reply['httpStatus'] < 600):
                return self.hold('read-service-unavailable')
            if limited:
                self.rate_limits += 1
                if self.rate_limits >= 3 or not automatic and r['attempts'] >= 3:
                    return self.hold('rate-limit-retries-exhausted')
                changed = self.defer_rate_limit(reply.get('retryAfterSeconds'))
                self.retry_checkpoint = self.running
                return changed
            return self.hold('source-refused')
        keys = {'version', 'protocol', 'controlId', 'coveredGuids', 'page', 'actorGuid', 'coverageKind', 'targetGuids', 'targetsDigest'}
        partial = automatic and isinstance(reply, dict) and 'progressGuids' in reply
        if partial:
            keys.add('progressGuids')
        witnesses = {}
        if want_standings and isinstance(reply,dict) and 'standingWitnesses' in reply:
            keys.add('standingWitnesses')
            witnesses = reply['standingWitnesses']
            if (not isinstance(witnesses,dict) or not set(witnesses).issubset(r['targetGuids'])
                    or any(not isinstance(v,str) or not re.fullmatch('[a-f0-9]{64}',v) for v in witnesses.values())):
                return self.hold('invalid-selected-page')
        if (not isinstance(reply, dict) or set(reply) != keys
                or type(reply['version']) is not int or reply['version'] != 2 or reply['actorGuid'] != r['actorGuid']
                or reply['protocol'] != DIRECTIVE_PROTOCOL
                or reply['controlId'] != r['controlId']
                or (reply['targetGuids'] != r['targetGuids'] or reply['targetsDigest'] != r['targetsDigest'] or reply['coverageKind'] != 'selected-guids' if batch else reply['targetGuid'] != r['targetGuid'])):
            return self.hold('invalid-selected-page')
        page, covered = reply['page'], reply['coveredGuids']
        if isinstance(page, dict) and validate_page(page, int(self.clock())) and page['status'] == 'held' and covered == []:
            reasons = page['heldReasons']
            # Preserve only closed, validated source causes. These are diagnostics,
            # never a retry, policy activation, or promotion-authority signal.
            source_causes = {'selected-target-unavailable', 'directive-rank-policy-held',
                             'native-rank-scheme-unconfirmed', 'flagship-native-scope-unconfirmed',
                             'native-secret-unconfigured', 'selection-source-not-current',
                             'native-snapshot-unavailable', 'promotion-actor-unconfirmed',
                             'native-identity-ambiguous', 'entitlement-expired',
                             'native-snapshot-changed', 'launch-page-verification-changed',
                             'selection-read-expired', 'launch-read-window-exhausted'}
            for reason in reasons:
                if reason in source_causes:
                    return self.hold(reason)
            return self.hold('source-held')
        observation = {**r, 'protocol': reply['protocol']}
        scheme = rank_scheme(page.get('rankProfile'), page.get('rankSchemeDigest')) if isinstance(page, dict) else None
        if (not _selected_page(page, observation, covered, int(self.clock()), allow_stale=expired) or not set(covered) <= self.native_guids
                or (self.prime_binding and not self.member_read or self.automatic_initiates) and any(row['currentSlot'] != 9
                    or row['intent']['startSlot'] != 9 or row['intent']['acknowledgedSteps'] != 0 for row in page['promotions'])
                or (self.member_read or self.prime_binding) and (not scheme or scheme != self.native_scheme)
                or self.member_read and any(row['reason'] != 'knight-veteran' or row['targetSlot'] != scheme['veteran']
                    or row['intent']['startSlot'] not in (scheme['member'], scheme['initiate'])
                    or not scheme['veteran'] < row['currentSlot'] < scheme['initiate']
                    or self.member_step and row['currentSlot'] != self.member_step['to']
                    or (self.member_step is None) != (row['intent']['acknowledgedSteps'] == 0)
                    or not self.member_step and row['currentSlot'] != scheme['member'] for row in page['promotions'])
                or self.resume_scan_id is not None and page['scan']['id'] != self.resume_scan_id
                or r['page'] is not None and page['scan']['id'] != r['page']['scan']['id']):
            return self.hold('invalid-selected-page')
        marker = 'launch-read-window-continuation' in page['heldReasons']
        if not partial and not marker and on_rate_limit and page['entitlements']['retryAfterSeconds'] is not None:
            on_rate_limit(page['entitlements']['retryAfterSeconds'])
        if expired:
            return self.hold('scan-expired')
        if source_current is not None:
            try:
                if not source_current():
                    return self.hold('native-roster-changed-or-expired')
            except Exception:
                return self.hold('source-unknown')
        if partial or marker:
            progress = reply.get('progressGuids')
            if (not partial or not marker or page['status'] != 'partial' or page['entitlements']['retryAfterSeconds'] != 1
                    or not isinstance(progress, list) or len(progress) > len(covered)
                    or not all(isinstance(g, str) and g in covered for g in progress) or sorted(set(progress)) != progress):
                return self.hold('invalid-selected-page')
            new = set(progress) - self.progress_guids
            self.stalled_slices = 0 if new else self.stalled_slices + 1
            self.progress_guids.update(progress)
            if self.stalled_slices >= 3 or self.dispatches >= 3 * (len(covered) + 1):
                return self.hold('launch-read-window-exhausted')
            self.cursor, self.resume_scan_id = page['pageCursor'], page['scan']['id']
            self.retry_checkpoint = True
            r.update(page=None, coveredGuids=[], stoppedReason=None)
            return True
        r['page'] = json.loads(json.dumps(page))
        r['coveredGuids'] = list(covered)
        r['protocol'] = reply['protocol']
        self.cursor = page['pageCursor']
        if page['entitlements']['retryAfterSeconds'] is not None:
            self.rate_limits += 1
            if self.rate_limits >= 3 or not automatic and r['attempts'] >= 3:
                return self.hold('rate-limit-retries-exhausted')
            changed = self.defer_rate_limit(page['entitlements']['retryAfterSeconds'])
            self.resume_scan_id = page['scan']['id']
            self.retry_checkpoint = self.running
            return changed
        self.standing_witnesses = dict(witnesses)
        r.update(running=False, completed=True, stoppedReason=None)
        return True


def selected_projection(record: Any, at: int) -> dict | None:
    if not isinstance(record, dict):
        return None
    batch = record.get('protocol') == DIRECTIVE_PROTOCOL
    if (set(record) != _DIRECTIVE_KEYS or type(record['version']) is not int or record['version'] != 2
            or not batch or _confirmations(record['confirmations'], record['targetGuids']) is None or not _text(record['controlId'], 32)
            or not re.fullmatch(r'[0-9]{9,11}:[0-9]{1,10}', record['controlId'])
            or not _integer(record['observedAt'], 1) or record['controlId'].split(':')[0] != str(record['observedAt'])
            or record['startedAt'] != record['observedAt'] or not _integer(record['attempts'], 0, 3)
            or any(type(record[key]) is not bool for key in ('running', 'completed'))
            or not isinstance(record['coveredGuids'], list)
            or any(not isinstance(record[key], str) or _GUID.fullmatch(record[key]) is None for key in (('actorGuid',) if batch else ('actorGuid', 'targetGuid')))
            or batch and (record['coverageKind'] != 'selected-guids' or not _selected_targets276(record['targetGuids']) or record['targetsDigest'] != targets_digest276(record['targetGuids']))
            or not isinstance(record['scopeHash'], str) or not re.fullmatch(r'[0-9a-f]{16}', record['scopeHash'])
            or record['stoppedReason'] is not None and (not _text(record['stoppedReason'], 64) or not record['stoppedReason'])):
        return None
    if record['running'] and record['completed'] or not record['running'] and not record['completed'] and not record['stoppedReason']:
        return None
    known = record['snapshotId'] is not None or record['snapshotAt'] is not None or record['expiresAt'] is not None
    if known:
        if (not _integer(record['snapshotId'], 1) or not _integer(record['snapshotAt'], 1)
                or record['expiresAt'] != min(record['observedAt']+600, record['snapshotAt']+600)):
            return None
    elif (record['running'] or record['completed'] or record['attempts'] or record['page'] is not None
          or record['coveredGuids'] or not record['stoppedReason']):
        return None
    if record['completed'] and (record['running'] or record['stoppedReason'] is not None or record['page'] is None):
        return None
    if record['page'] is not None and not _selected_page(record['page'], record, record['coveredGuids'], at, allow_stale=True):
        return None
    if record['page'] is None and record['coveredGuids']:
        return None
    return {**record, 'page': None if record['page'] is None else
            {key: value for key, value in record['page'].items() if key not in {'pageCursor', 'nextCursor'}}}


def render_selected(record: Any, at: int) -> str | None:
    safe = selected_projection(record, at)
    if safe is None:
        return None
    return "-- Independent dated promotion observation; never renews discovery or native authority.\nOlympusLaunchSelected=" + _lua(safe) + "\n"

def member_projection_text(control_id: str, sanitized_records: list[dict]) -> str:
    return 'OlympusMemberChecks=' + _lua(dict(version=1, id=control_id, records=sanitized_records)) + '\n'


def render_sweep(records: list[dict], at: int, empty_receipt: dict | None = None, *, member_checks: bool = False,
                 original_displays=()) -> str | None:
    if not records:
        if member_checks:
            return None
        if (not isinstance(empty_receipt, dict) or set(empty_receipt) != {'scopeHash', 'snapshotId', 'snapshotAt'}
                or not _integer(empty_receipt['snapshotId'], 1) or not _integer(empty_receipt['snapshotAt'], 1)
                or not isinstance(empty_receipt['scopeHash'], str) or not re.fullmatch('[0-9a-f]{16}', empty_receipt['scopeHash'])):
            return None
        return 'OlympusInitiateChecks=' + _lua(dict(version=1, kind='no-native-initiates', records=[], **empty_receipt)) + '\n'
    if len(records) > (1000 if member_checks else MAX_PAGES):
        return None
    pages = [record if id(record) in original_displays else selected_projection(record, at) for record in records]
    if any(page is None for page in pages):
        return None
    # Existing installed addons recognize a closed read window; the private
    # checkpoint retains the more precise cause for observational follow-up.
    pages = [dict(page, stoppedReason='launch-read-window-exhausted')
             if page['stoppedReason'] == 'read-service-unavailable' else page for page in pages]
    if member_checks:
        return member_projection_text(records[0]['controlId'], pages)
    return 'OlympusInitiateChecks=' + _lua(dict(version=1, id=records[0]['controlId'], records=pages)) + '\n'
