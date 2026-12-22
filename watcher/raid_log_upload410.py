"""Optional local raid participation reporting. No chat, signup or membership actions."""
from __future__ import annotations

import base64
import hmac
import json
from pathlib import Path
import stat
import time

from raid_logs410 import RaidLogReader

PATH = '/ingest/raid-participation?keyVersion=raid-log-v1'
MARKER = Path(__file__).with_name('raid-participation.enabled')
_PREVIEW = 1797811200  # Dec 20, 2026 18:00 CST. Only the covered Hyjal session.
_RECORD = 1797832800  # Dec 21, 2026 00:00 CST.


def enabled() -> bool:
    try:
        info = MARKER.stat(follow_symlinks=False)
        return stat.S_ISREG(info.st_mode) and info.st_nlink == 1
    except OSError:
        return False


def _sign(key: bytes, message: str) -> str:
    mac = hmac.digest(key, message.encode('utf-8'), 'sha256')
    return base64.urlsafe_b64encode(mac).rstrip(b'=').decode('ascii')


def signed_body(batch: list[dict], mode: str, secret: str, at: int) -> dict:
    """Each player's lookup changes every pull. Only the observing GM has a stable pin."""
    player_key = ('olympus-site/titan-player410|' + secret).encode('utf-8')
    pulls = []
    for row in batch:
        start = row['start']
        participants = sorted(_sign(player_key, f'{start}|{guid}') for guid in row['players'])
        pulls.append([start, row['end'], row['size'], row['boss'], row['observer'], participants])
    canonical = json.dumps([at, mode, pulls], separators=(',', ':'))
    signature = _sign(('olympus-site/titan-log410|' + secret).encode('utf-8'), canonical)
    return dict(at=at, mode=mode, pulls=pulls, signature=signature)


def _receipt(response, mode, batch):
    return (type(response) is dict and set(response) == {'ok', 'mode', 'received', 'added'}
            and response['ok'] is True and response['mode'] == mode
            and type(response['received']) is int and response['received'] == len(batch)
            and type(response['added']) is int and 0 <= response['added'] <= sum(len(r['players']) for r in batch)
            and (mode != 'preview' or response['added'] == 0))


class Reporter:
    """Runs separately from verification. Owns its reader, HTTP opener and pending batches."""

    def __init__(self, directory, observer, worker, secret, active, log):
        self.worker, self.secret, self.active, self.log = worker, secret, active, log
        self.reader = RaidLogReader(directory, observer)
        self.preview = (RaidLogReader(directory, observer, since=_PREVIEW)
                        if _RECORD <= time.time() < _PREVIEW + 7 * 86400 else None)
        self.retry = 60
        self.sources = None  # Bound only by a production .411+ startup health check.

    def ready(self):
        return self.active() and enabled() and not self.worker.paused()

    def tick(self):
        if not self.ready():
            return 30
        if self.preview is not None:
            mode = 'preview'
            reader = self.preview
            rows = reader.poll()
            batch = [p for p in rows if _PREVIEW <= p['start'] < _RECORD
                     and p['end'] < _RECORD and p['size'] == 20][:1]
            if not batch and (rows or not reader.backlog):
                self.preview = None
        else:
            mode = 'record'
            # The historical preview is always read-only. Provider work runs
            # only on this independent reader thread, even with no local log.
            if self.sources is not None:
                try:
                    self.sources.tick()
                except Exception:
                    self.log('Raid sources check deferred')
                if not self.ready():
                    return 30
            reader = self.reader
            batch = reader.poll()
        if not batch:
            return 1 if reader.backlog or mode == 'preview' else 30
        body = signed_body(batch, mode, self.secret, int(time.time()))
        # A stop, pause or marker removal during parsing must prevent new dispatch.
        if not self.ready():
            return 30
        if mode == 'preview':
            self.preview = None  # one read-only attempt per startup, even on timeout
        ok, response = self.worker.call('POST', PATH, body, retries=1)
        if ok is True and _receipt(response, mode, batch):
            if mode == 'record':
                reader.ack(batch)
            self.log(f"Raid participation {mode} acknowledged, pulls={len(batch)}, added={response['added']}")
            self.retry = 60
            return 3
        self.log(f'Raid participation {mode} unconfirmed')
        if mode == 'preview':
            return 30
        # Idempotent record ingestion. Keep the reader batch intact until a
        # validated receipt, with a fresh request clock on the next attempt.
        delay, self.retry = self.retry, min(self.retry * 2, 900)
        return delay

    def run(self, stop):
        self.log('Raid participation reader started')
        while not stop.is_set():
            try:
                if not self.active() or not enabled():
                    return
                delay = self.tick()
            except Exception:
                # Never relay a path, player, body or credential from a parser
                # or transport error. The primary Watcher remains independent.
                self.log('Raid participation check deferred')
                delay = 300
            stop.wait(delay)
