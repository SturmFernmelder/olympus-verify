"""Optional provider imports. No raw names, report IDs or provider credentials leave this PC for Olympus."""
from __future__ import annotations

import hashlib
import json
import re
import os
import stat
import tempfile
import time
import unicodedata
from pathlib import Path

from raid_log_upload410 import PATH, _sign

CONFIG = Path.home() / '.olympus-verify' / 'raid-sources.json'
WINDOW = 365 * 86400


def signed_sources411(rows, mode, secret, at):
    """One name tag per source request. A replay never starts a new raid day."""
    if mode not in ('sheet', 'wcl', 'reviewed'):
        raise ValueError('source')
    mac = ('olympus-site/titan-source-name411|' + secret).encode()
    days = []
    for start, size, names in rows:
        if not (type(start) is int and type(size) is int and size in (10, 20, 40)
                and type(names) is list and all(type(name) is str and 3 <= len(name) <= 49 for name in names)):
            raise ValueError('invalid provider data')
        if start + WINDOW <= at:
            continue
        tags = sorted({_sign(mac, f'{mode}|{at}|' + unicodedata.normalize('NFC', name)) for name in names})
        days.append([start, size, tags])
    if not _fits(days):
        raise ValueError('provider bounds')
    signature = _sign(('olympus-site/titan-source411|' + secret).encode(),
                      json.dumps([at, mode, days], separators=(',', ':')))
    return dict(mode=mode, at=at, days=days, signature=signature)


def _configuration(path):
    st = path.stat(follow_symlinks=False)
    if not stat.S_ISREG(st.st_mode) or st.st_nlink != 1 or not 0 < st.st_size <= 8192:
        raise ValueError('source file')
    opts = json.loads(path.read_text(encoding='utf-8-sig'))
    if type(opts) is not dict or opts.get('enabled') is not True:
        return {}
    return opts


def _compact(rows):
    """Single atomic snapshot. Repeated pulls need only the latest proof per player/hour."""
    last = {}
    for at, size, names in sorted(rows):
        for name in names:
            last[(at // 3600, size, name)] = at
    times = {}
    for (_, size, name), at in last.items():
        times.setdefault((at, size), set()).add(name)
    return [(at, size, sorted(names)) for (at, size), names in sorted(times.items())]


def reviewed411(digest):
    """Optional migration from the private December reconciliation, full matches only."""
    from raid_providers411 import _full_name, _noon
    report = (Path.home() / '.codex' / 'private-backups' / 'discord-federation330'
              / 'titan400-20261220' / 'raid-evidence-players.md')
    st = report.stat(follow_symlinks=False)
    if not stat.S_ISREG(st.st_mode) or not 0 < st.st_size <= 256 * 1024:
        raise ValueError('reviewed record')
    data = report.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError('review changed')
    groups, current = {}, None
    for line in data.decode('utf-8-sig').splitlines():
        if line.startswith('## '):
            heading = re.fullmatch(r'## (9|10|11|12|19) December .+ (10|20|40)', line)
            current = (_noon('Dec ' + heading[1] + ', 2026'), int(heading[2])) if heading else None
        if current and line.startswith('| '):
            cols = [part.strip() for part in line.split('|')]
            if (len(cols) == 11 and cols[7] == 'Full' and cols[8] in ('Present', 'Tank + DPS')
                    and _full_name(cols[6])):
                groups.setdefault(current, set()).add(cols[6])
    if not groups:
        raise ValueError('review empty')
    return [(start, size, sorted(names)) for (start, size), names in sorted(groups.items())]


def _fits(rows):
    return (len(rows) <= 100 and all(len(d[2]) <= 100 for d in rows)
            and sum(len(d[2]) for d in rows) <= 3000)


def _history(config, options, now):
    """Round-robin one older guild week or the original pins alongside live discovery.

    Use fixed windows so missed refreshes cannot leave gaps between adjacent weeks.
    A cursor contains just the next index. Missing or damaged cursors restart safely.
    """
    first, week = options['guild_since'], 7 * 86400
    if type(first) is not int or not 0 < first <= now:
        raise ValueError('history start')
    pins = options.get('reports', [])
    slices = [None] if pins else []
    until = now - week
    start = max(first, now - WINDOW + 1)
    while start < until:
        end = min(until, first + ((start - first) // week + 1) * week)
        slices.append((start, end))
        start = end
    if not slices:
        return None
    path = config.with_suffix('.cursor')
    index = 0
    try:
        if path.stat(follow_symlinks=False).st_size in (1, 2) and not path.is_symlink():
            index = int(path.read_text(encoding='ascii')) % len(slices)
    except (OSError, ValueError):
        pass
    return slices[index], (path, (index + 1) % len(slices)) if len(slices) > 1 else None


def _advance(path, index):
    # Only rotate after a validated receipt for the live packet. A bad archive
    # slice is retried next round and cannot starve other weeks or live raids.
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as temp:
        temp.write(str(index).encode('ascii'))
    os.replace(temp.name, path)


class Sync411:
    def __init__(self, reporter, config=CONFIG):
        self.reporter = reporter
        self.config = config
        self.next = {}
        self.missing = False

    def tick(self):
        if not self.reporter.ready() or not self.config.exists():
            return
        from raid_providers411 import sheet411, warcraft411
        # This runs on the optional reader thread. No verification calls wait for a provider.
        for mode in ['sheet', 'reviewed', 'wcl']:
            clock = time.monotonic()
            if self.next.get(mode, 0) > clock:
                continue
            self.next[mode] = clock + 300
            try:
                options = _configuration(self.config)
                if not options:
                    return
                if mode == 'sheet':
                    if not options.get('sheet'):
                        continue
                    rows = sheet411(options['sheet'], options['gid'])
                elif mode == 'reviewed':
                    if not options.get('reviewed'):
                        continue
                    rows = reviewed411(options['reviewed'])
                else:
                    if options.get('use_windows_client') is True:
                        from raid_credentials412 import read_client
                        client, credential = read_client() or (None, None)
                    else:
                        client = os.environ.get('OLYMPUS_WCL_CLIENT_ID')
                        credential = os.environ.get('OLYMPUS_WCL_CLIENT_SECRET')
                    if not client or not credential:
                        if not self.missing:
                            self.reporter.log('Raid sources WCL API inactive, missing credentials')
                            self.missing = True
                        continue
                    advance = None
                    guild, pins = options.get('guild'), options.get('reports', [])
                    if guild is None or 'guild_since' not in options:
                        rows = warcraft411(client, credential, pins, guild)
                    else:
                        # A historical report can disappear. It must never prevent
                        # a current complete guild window from reaching Olympus.
                        first, now = options['guild_since'], int(time.time())
                        if type(first) is not int or not 0 < first < now:
                            raise ValueError('invalid discovery start')
                        rows = warcraft411(client, credential, [], guild, window=(max(first, now - 7 * 86400), now))
                        if not self.reporter.ready() or _configuration(self.config) != options:
                            return
                        try:
                            history = _history(self.config, options, now)
                            if history:
                                window, advance = history
                                if window is None:
                                    older = warcraft411(client, credential, pins, guild, pins_only=True)
                                else:
                                    older = warcraft411(client, credential, [], guild, window=window)
                                combined = _compact(rows + older)
                                if not _fits(combined):
                                    raise ValueError('full packet')
                                rows = combined
                        except Exception:
                            self.reporter.log('Raid sources wcl historical slice deferred')
                if not self.reporter.ready() or _configuration(self.config) != options:
                    return
                if mode == 'wcl':
                    rows = _compact(rows)
                at = int(time.time())
                packet = signed_sources411(rows, mode, self.reporter.secret, at)
                if mode == 'sheet' and not packet['days']:
                    raise ValueError('incomplete sheet')
                if not self.reporter.ready() or _configuration(self.config) != options:
                    return
                ok, receipt = self.reporter.worker.call('POST', PATH, packet, retries=1)
                if not (ok is True and type(receipt) is dict and set(receipt) == {'ok', 'mode', 'received', 'matched'}
                        and receipt['ok'] is True and receipt['mode'] == mode and type(receipt['received']) is int
                        and receipt['received'] == len(packet['days']) and type(receipt['matched']) is int
                        and 0 <= receipt['matched'] <= sum(len(x[2]) for x in packet['days'])):
                    raise ValueError('unconfirmed receipt')
                self.reporter.log(f"Raid sources {mode} acknowledged, matched={receipt['matched']}")
                self.next[mode] = clock + (43200 if mode == 'reviewed' else 900)
                if mode == 'wcl' and advance and _configuration(self.config) == options:
                    try:
                        _advance(*advance)
                    except OSError:
                        self.reporter.log('Raid sources wcl history cursor deferred')
            except Exception:
                # A malformed export, denied access or a provider outage never clears prior history.
                self.reporter.log('Raid sources ' + mode + ' deferred')
