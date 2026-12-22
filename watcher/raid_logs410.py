"""Read Forever raid participation locally. No persistent cursor or raw log upload.

A replay after a restart is intentional. The receiver must deduplicate pulls and
bind character GUIDs to verified, active applicants. Missing evidence never
establishes an absence or a kill.
"""
from __future__ import annotations

import copy
import datetime as dt
import hashlib
import heapq
import os
import re
import stat
import time
from collections import Counter, deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable

# Start after the December summary. File names only aid discovery. Each
# record carries its own UTC offset, including on a clock-change night.
_FIRST = 1797832800  # 2026-12-21 00:00 CST
_WEEK = 7 * 86400
_BYTES = 4 * 1024 * 1024
_LINE = 32 * 1024
_LIMIT = 4
_FILE = re.compile(r'WoWCombatLog(?:-\d{6}_\d{6})?\.txt', re.ASCII)
_HEADER = re.compile(rb'COMBAT_LOG_VERSION,22,ADVANCED_LOG_ENABLED,[01],BUILD_VERSION,\d+\.\d+\.\d+,PROJECT_ID,18')
_TIME = re.compile(rb'(\d\d?)/(\d\d?)/(\d{4}) (\d\d?):(\d\d):(\d\d)\.\d{3}([+-])(\d\d?)(?::?(\d\d))?')
_ZONE = re.compile(rb'ZONE_CHANGE,(\d{1,5}),"[^"]{1,200}",(\d{1,4})')
_BOSS = rb'([1-9]\d{0,4}),"[^"]{1,200}",(\d{1,4}),(\d{1,2}),'
_START = re.compile(rb'ENCOUNTER_START,' + _BOSS + rb'(\d{1,5})')
_END = re.compile(rb'ENCOUNTER_END,' + _BOSS + rb'[01],(\d{1,8})')
# Forever build 1.60.1 emits instance map and difficulty, independent of
# locale and boss names (some names include commas).
_RAIDS = {(249, 9): 40, (2981, 242): 20, (3052, 243): 10}
_PLAYER = re.compile(rb'([A-Z_]+),(Player-[1-9]\d{0,5}-[0-9A-F]{8,16}),"[^"]{1,200}",'
                     rb'0x([0-9a-fA-F]{1,8}),0x[0-9a-fA-F]{1,8},')
_ACTIONS = frozenset(b'SWING_DAMAGE SWING_MISSED SPELL_DAMAGE SPELL_MISSED SPELL_PERIODIC_DAMAGE '
                     b'RANGE_DAMAGE RANGE_MISSED SPELL_HEAL SPELL_PERIODIC_HEAL SPELL_INTERRUPT SPELL_DISPEL'.split())


def _timestamp(stamp: bytes) -> int | None:
    m = _TIME.fullmatch(stamp)
    if not m:
        return None
    month, day, year, hour, minute, sec = map(int, m.groups()[:6])
    hours, minutes = int(m[8]), int(m[9] or 0)
    if hours > 14 or minutes > 59 or (hours == 14 and minutes) or year < 2026:
        return None
    try:
        value = dt.datetime(year, month, day, hour, minute, sec, tzinfo=dt.timezone.utc)
    except ValueError:
        return None
    return int(value.timestamp()) - (hours * 3600 + minutes * 60) * (1 if m[7] == b'+' else -1)


@dataclass
class _Pull:
    start: int
    boss: int
    size: int
    observer: str = ''
    counts: Counter = field(default_factory=Counter)
    last: int = 0

    def source(self, stamp: bytes, event: bytes) -> bool:
        # Restrict to friendly, player-controlled self, party or raid sources.
        # Never count a target, pet, outsider, passive aura or just a name.
        m = _PLAYER.match(event)
        if not m:
            return True
        flags = int(m[3], 16) & 0xffff
        if flags not in (0x511, 0x512, 0x514):
            return True
        guid = m[2].decode('ascii')
        if flags == 0x511:
            if (self.observer and self.observer != guid) or (not self.observer and guid in self.counts):
                return False
            self.observer = guid
        elif guid == self.observer:
            return False
        if m[1] not in _ACTIONS:
            return True
        when = _timestamp(stamp)
        if when is None or not self.start <= when <= self.start + 3600:
            return False
        self.last = max(self.last, when)
        self.counts[guid] += 1
        return len(self.counts) <= self.size

    def finish(self, end, match, accepts):
        boss, _, size, ms = map(int, match.groups())
        if (boss != self.boss or size != self.size or end < self.last
                or not 10 <= end - self.start <= 3600 or abs(ms - (end - self.start) * 1000) > 5000):
            return None
        players = sorted(g for g, n in self.counts.items() if n >= 2)
        if len(players) < 2 or self.observer not in players or accepts(self.observer) is not True:
            return None
        return dict(start=self.start, end=end, boss=boss, size=size, observer=self.observer, players=players)


@dataclass
class _Cursor:
    identity: tuple
    position: int = 0
    anchor: bytes = b''
    skipping: bool = False
    forever: bool = False
    zone: tuple | None = None
    pull: _Pull | None = None

    def consume(self, line: bytes, earliest: int, now: int, accepts):
        stamp, _, event = line.partition(b'  ')
        if event.startswith(b'COMBAT_LOG_VERSION,'):
            self.forever = bool(_HEADER.fullmatch(event))
            self.zone = self.pull = None
        elif not self.forever:
            return None
        elif event.startswith(b'ZONE_CHANGE,'):
            m = _ZONE.fullmatch(event)
            zone = tuple(map(int, m.groups())) if m else None
            if self.zone != zone:
                self.pull = None
            self.zone = zone
        elif event.startswith(b'ENCOUNTER_START,'):
            self.pull = None
            m, start = _START.fullmatch(event), _timestamp(stamp)
            if m and start is not None and earliest <= start <= now:
                boss, difficulty, size, instance = map(int, m.groups())
                if self.zone == (instance, difficulty) and _RAIDS.get(self.zone) == size:
                    self.pull = _Pull(start, boss, size)
        elif self.pull and event.startswith(b'ENCOUNTER_END,'):
            pull, self.pull = self.pull, None
            m, end = _END.fullmatch(event), _timestamp(stamp)
            if (m and end is not None and earliest <= pull.start and end <= now
                    and self.zone and int(m[2]) == self.zone[1]):
                return pull.finish(end, m, accepts)
        elif self.pull and not self.pull.source(stamp, event):
            self.pull = None
        return None


def _tail(stream, position):
    stream.seek(max(0, position - 128))
    return hashlib.sha256(stream.read(min(position, 128))).digest()


class RaidLogReader:
    """One reader per observer. Acknowledge an unmodified batch only after receipt."""

    def __init__(self, log_dir: Path | str, observer_guid: str | Callable[[str], bool], since: int = _FIRST):
        self._root = Path(log_dir)
        self._accepts = observer_guid if callable(observer_guid) else lambda guid: guid == observer_guid
        # Allow the preceding day for the read-only December validation.
        # The Worker separately enforces the later write cutoff.
        self._since = max(_FIRST - 86400, since)
        self._files: dict[Path, _Cursor] = {}
        self._pending: list[dict] = []
        self._seen = deque(maxlen=2048)
        self.backlog = False

    def ack(self, batch: list[dict]) -> bool:
        if not self._pending or self._pending != batch:
            return False
        self._pending.clear()
        return True

    def poll(self) -> list[dict]:
        now = int(time.time())
        earliest = max(self._since, now - _WEEK)
        self._pending = [p for p in self._pending if p['start'] >= earliest]
        if self._pending:
            return copy.deepcopy(self._pending)
        self.backlog = False
        try:
            with os.scandir(self._root) as entries:
                recent = heapq.nlargest(64, ((entry.stat(follow_symlinks=False).st_mtime, entry.name)
                                              for entry in entries if _FILE.fullmatch(entry.name)
                                              and entry.is_file(follow_symlinks=False)))
        except OSError:
            return []
        paths = [self._root / name for modified, name in reversed(recent) if modified >= earliest]
        self._files = {p: c for p, c in self._files.items() if p in paths}
        budget = _BYTES
        for path in paths:
            if budget <= 0 or len(self._pending) == _LIMIT:
                self.backlog = True
                break
            try:
                info = path.stat(follow_symlinks=False)
                if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                    continue
                with path.open('rb') as stream:
                    actual = os.fstat(stream.fileno())
                    if not os.path.samestat(info, actual):
                        continue
                    identity = (actual.st_dev, actual.st_ino)
                    c = self._files.get(path)
                    # Rotation and truncate/rewrite must never splice two pulls.
                    if (c is None or c.identity != identity or actual.st_size < c.position
                            or (c.position and c.anchor != _tail(stream, c.position))):
                        self._files[path] = c = _Cursor(identity)
                    stream.seek(c.position)
                    while c.position < actual.st_size and budget > 0:
                        if len(self._pending) == _LIMIT:
                            self.backlog = True
                            break
                        line = stream.readline(_LINE + 1)
                        budget -= len(line)
                        if len(line) > _LINE or c.skipping:
                            if not line:
                                break
                            c.skipping = not line.endswith(b'\n')
                            c.position += len(line)
                            c.forever = False
                            c.pull = c.zone = None
                            continue
                        if not line.endswith(b'\n'):
                            break  # an append will complete this record
                        c.position += len(line)
                        row = c.consume(line.rstrip(b'\r\n'), earliest, now, self._accepts)
                        if row:
                            key = (row['start'], row['boss'], row['size'])
                            if key not in self._seen:
                                self._seen.append(key)
                                self._pending.append(row)
                    c.anchor = _tail(stream, c.position)
                    if budget <= 0 and c.position < actual.st_size:
                        self.backlog = True
            except OSError:
                self._files.pop(path, None)
        return copy.deepcopy(self._pending)
