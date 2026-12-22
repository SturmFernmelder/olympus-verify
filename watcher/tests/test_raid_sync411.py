"""Synthetic sources and real Watcher startup/readiness. No live files or HTTP."""
import base64
import hmac
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import raid_log_upload410 as upload
import raid_providers411 as providers
import raid_sync411 as sync
import watcher
from test_raid_log_upload410 import HEALTH

AT = 1797955200
DATE = AT - 86400
PROD = 'https://olympus.roachcouncil.com'
OPTIONS = dict(enabled=True, sheet='private-sheet', gid=7, reports=['private-report'], guild=12)
ROWS = [(DATE, 20, ['Álpha Person', 'A\u0301lpha Person'])]
ENV = {'OLYMPUS_WCL_CLIENT_ID': 'private-client', 'OLYMPUS_WCL_CLIENT_SECRET': 'private-credential'}


def sign(key, text):
    return base64.urlsafe_b64encode(hmac.digest(key, text.encode(), 'sha256')).rstrip(b'=').decode()


class SyncTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.config = self.root / 'private.json'
        self.config.write_text(json.dumps(OPTIONS))
        self.marker = self.root / 'enabled'
        self.marker.touch()
        self.enterContext(patch.object(upload, 'MARKER', self.marker))
        self.messages = []
        self.enterContext(patch.object(watcher, 'log', self.messages.append))
        self.enterContext(patch.object(sync.time, 'time', return_value=AT))
        self.clock = self.enterContext(patch.object(sync.time, 'monotonic', return_value=1))
        self.enterContext(patch.dict(os.environ, ENV, clear=True))
        self.sheet = self.enterContext(patch.object(providers, 'sheet411', return_value=ROWS))
        self.wcl = self.enterContext(patch.object(providers, 'warcraft411', return_value=ROWS))
        self.stop = threading.Event()
        self.host = watcher.Watcher.__new__(watcher.Watcher)
        self.host.logs_dir = self.root
        self.host.membership_only = True
        self.host._custody_halted = False
        self.host.officer_id = 'test'
        self.host.secret = 'fixture'

    def launch(self, version=411, base=PROD):
        main = self.host.worker = watcher.Worker(base, 'synthetic')
        main.membership_only = True
        health = dict(HEALTH, build=f'2026-12-22.{version} test')
        main.call = Mock(return_value=(True, health))
        self.host.require_launch_worker()
        with patch.object(watcher.threading, 'Thread') as thread:
            self.host._start_raid_logs410(self.stop)
            reporter = thread.call_args.kwargs['target'].__self__
        if reporter.sources:
            reporter.sources.config = self.config
        reporter.worker.call = Mock(side_effect=lambda method, path, body, retries: (
            True, dict(ok=True, mode=body['mode'], received=len(body['days']), matched=1)))
        return reporter

    def test_only_reviewed_full_wcl_matches_and_recheck_before_sending(self):
        with patch.object(Path, 'home', return_value=self.root):
            report = (self.root / '.codex/private-backups/discord-federation330'
                      / 'titan400-20261220/raid-evidence-players.md')
            report.parent.mkdir(parents=True)
            report.write_text('## 9 December • Onyxia 40\n'
                              '| A | B | C | D | E | Alpha Person | Full | Present | 6 |\n'
                              '| A | B | C | D | E | Other Player | Prefix | Present | 1 |\n'
                              '| A | B | C | D | E | Only Local | Full | — | 1 |\n', encoding='utf-8')
            digest = sync.hashlib.sha256(report.read_bytes()).hexdigest()
            self.assertEqual(sync.reviewed411(digest), [(1796839200, 40, ['Alpha Person'])])
            self.config.write_text(json.dumps(dict(OPTIONS, reviewed=digest)))
            reporter = self.launch()
            reporter.sources.tick()
            self.assertEqual([x.args[2]['mode'] for x in reporter.worker.call.call_args_list],
                             ['sheet', 'reviewed', 'wcl'])
            report.write_text('modified')
            self.assertRaises(ValueError, sync.reviewed411, digest)

    def test_one_complete_packet_or_hold_when_sources_disabled(self):
        self.wcl.return_value = [(DATE + n, 20, ['Alpha Person']) for n in range(110)]
        reporter = self.launch()
        reporter.sources.tick()
        packets = [c.args[2] for c in reporter.worker.call.call_args_list]
        self.assertEqual([p['mode'] for p in packets], ['sheet', 'wcl'])
        self.assertEqual([row[0] for row in packets[1]['days']], [DATE + 109])
        reporter.worker.call.reset_mock()
        self.clock.return_value += 901
        original = sync.signed_sources411

        def disable(rows, mode, *args):
            if mode == 'wcl':
                self.config.write_text('{}')
            return original(rows, mode, *args)

        with patch.object(sync, 'signed_sources411', side_effect=disable):
            reporter.sources.tick()
        self.assertEqual([c.args[2]['mode'] for c in reporter.worker.call.call_args_list], ['sheet'])

    def test_health_gate_and_no_sync_on_preview(self):
        reader = self.launch()
        self.assertIsInstance(reader.sources, sync.Sync411)
        self.assertIsNotNone(reader.preview)
        reader.tick()
        self.sheet.assert_not_called()
        reader.worker.call.assert_not_called()
        self.assertIsNone(reader.preview)
        reader.tick()
        self.sheet.assert_called_once()
        self.assertIsNotNone(self.launch(411, 'https://olympus-verify.roach-council.workers.dev').sources)
        self.assertIsNone(self.launch(410).sources)
        self.assertIsNone(self.launch(411, 'https://preview.invalid').sources)

    def test_exact_projection_source_separation_and_retry_interval(self):
        reader = self.launch()
        reader.preview = None
        reader.tick()
        reader.tick()
        self.sheet.assert_called_once_with('private-sheet', 7)
        self.wcl.assert_called_once_with('private-client', 'private-credential', ['private-report'], 12)
        calls = reader.worker.call.call_args_list
        self.assertEqual(len(calls), 2)
        for call, mode in zip(calls, ('sheet', 'wcl')):
            tag = sign(b'olympus-site/titan-source-name411|fixture', f'{mode}|{AT}|Álpha Person')
            days = [[DATE, 20, [tag]]]
            signature = sign(b'olympus-site/titan-source411|fixture',
                             json.dumps([AT, mode, days], separators=(',', ':')))
            self.assertEqual(call.args, ('POST', upload.PATH, dict(mode=mode, at=AT, days=days, signature=signature)))
            self.assertEqual(call.kwargs, dict(retries=1))
        self.assertNotIn('private', repr(self.messages))
        self.assertNotIn('Person', repr(self.messages))
        self.clock.return_value += 900
        reader.tick()
        self.assertEqual(reader.worker.call.call_count, 4)

    def test_faults_hold_without_provider_details_or_false_receipts(self):
        reader = self.launch()
        reader.preview = None
        self.wcl.side_effect = TimeoutError('private-credential')
        valid = dict(ok=True, mode='sheet', received=1, matched=1)
        for response in [None, dict(valid, matched=True), dict(valid, matched=2), dict(valid, received=False),
                         dict(valid, mode='wcl'), dict(valid, detail='private'), dict(valid, received=0)]:
            reader.worker.call.side_effect = None
            reader.worker.call.return_value = True, response
            reader.tick()
            reader.tick()
            self.clock.return_value += 300
        self.assertEqual(reader.worker.call.call_count, 7)
        self.assertEqual(self.wcl.call_count, 7)
        self.assertNotIn('private', repr(self.messages))
        self.assertNotIn('acknowledged', repr(self.messages))

    def test_no_dispatch_if_disabled_stopped_or_changed_while_reading(self):
        reader = self.launch()
        reader.preview = None
        self.config.write_text('{}')
        reader.tick()
        self.sheet.assert_not_called()
        self.config.write_text(json.dumps(OPTIONS))
        self.clock.return_value += 300
        self.sheet.side_effect = lambda *_: (self.marker.unlink() or ROWS)
        reader.tick()
        reader.worker.call.assert_not_called()
        self.marker.touch()
        self.clock.return_value += 300
        self.sheet.side_effect = lambda *_: (self.stop.set() or ROWS)
        reader.tick()
        reader.worker.call.assert_not_called()

    def test_discovery_respects_enrollment_even_inside_current_week(self):
        for first in (False, 'yesterday', 0, AT + 1, AT, AT - 100):
            self.config.write_text(json.dumps(dict(enabled=True, guild=17, guild_since=first)))
            reader = self.launch()
            reader.sources.tick()
            if first != AT - 100:
                reader.worker.call.assert_not_called()
        self.wcl.assert_called_once_with('private-client', 'private-credential', [], 17,
                                         window=(AT - 100, AT))

    def test_live_discovery_survives_retired_pins_and_catches_up_after_restart(self):
        week = 7 * 86400
        start = AT - 3 * week
        config = dict(enabled=True, guild=17, reports=['A' * 16], guild_since=start)
        self.config.write_text(json.dumps(config))
        self.wcl.side_effect = [ROWS, providers.ProviderError('private'), ROWS, ROWS, ROWS, ROWS, ROWS, ROWS]
        for _ in range(4):
            reader = self.launch()
            reader.sources.tick()
            packet = reader.worker.call.call_args.args[2]
            self.assertEqual(len(packet['days']), 1)
            self.assertEqual(len(packet['days'][0][2]), 1)
        calls = self.wcl.call_args_list
        for c in calls[::2]:
            self.assertEqual(c.args[2:], ([], 17))
        self.assertEqual([c.kwargs for c in calls[1::2]], [
            dict(pins_only=True), dict(window=(start, start + week)),
            dict(window=(start + week, start + 2 * week)), dict(pins_only=True)])
        self.assertNotIn('private', repr(self.messages))

    def test_unconfirmed_receipt_does_not_advance_history(self):
        self.config.write_text(json.dumps(dict(enabled=True, guild=19, guild_since=AT - 21 * 86400)))
        reader = self.launch()
        reader.worker.call.side_effect = None
        reader.worker.call.return_value = (False, None)
        reader.sources.tick()
        self.assertFalse(self.config.with_suffix('.cursor').exists())
        self.clock.return_value += 301
        reader.sources.tick()
        self.assertEqual(self.wcl.call_args_list[1].kwargs['window'], self.wcl.call_args_list[3].kwargs['window'])

    def test_oversized_catchup_does_not_block_current_guild_window(self):
        self.config.write_text(json.dumps(dict(enabled=True, guild=19, guild_since=AT - 21 * 86400)))
        self.wcl.side_effect = [ROWS, [(DATE - 3600 * i, 10, ['Other Player']) for i in range(1, 102)]]
        reader = self.launch()
        reader.sources.tick()
        self.assertEqual(len(reader.worker.call.call_args.args[2]['days']), 1)
        self.assertIn('Raid sources wcl historical slice deferred', self.messages)

    def test_missing_credentials_and_empty_sheet_hold_old_data(self):
        reader = self.launch()
        reader.preview = None
        self.sheet.return_value = []
        with patch.dict(os.environ, {}, clear=True):
            reader.tick()
            self.clock.return_value += 300
            reader.tick()
        self.wcl.assert_not_called()
        reader.worker.call.assert_not_called()
        self.assertEqual(sum('missing credentials' in m for m in self.messages), 1)
        self.assertNotIn('private', repr(self.messages))


if __name__ == '__main__':
    unittest.main()
