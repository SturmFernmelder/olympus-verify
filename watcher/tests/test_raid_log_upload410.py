"""Real Watcher transport with local Forever fixtures and fake HTTP only."""
import base64
import hashlib
import hmac
import io
import json
import os
from pathlib import Path
import sys
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import urllib.error

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import raid_log_upload410 as upload
import watcher
from test_raid_logs410 import ALLY, ME, START, header, pull

HEALTH = {'ok': True, 'build': '2026-12-22.410 test',
          'verification': {'mode': 'members-only', 'nativeScopePinned': True,
                           'nativeMembershipProofVersion': 1, 'nativeRosterProtocolVersion': 2}}


class UploadTests(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        self.root = Path(fixture.name)
        self.marker = self.root / 'raid-participation.enabled'
        self.marker.touch()
        self.clock = self.hold(patch.object(upload.time, 'time', return_value=START + 3600))
        self.hold(patch.object(upload, 'MARKER', self.marker))
        self.messages = []
        self.hold(patch.object(watcher, 'log', self.messages.append))
        self.hold(patch.object(watcher, 'PRIME_GUILD_MASTER_PIN', hashlib.sha256(('prime-guild-master|1|' + ME).encode()).hexdigest()))
        self.launch = watcher.Watcher.__new__(watcher.Watcher)
        self.launch.logs_dir = self.root
        self.launch._ack_settlement_pending = None
        self.launch._custody_halted = False
        self.launch.state = SimpleNamespace(d={}, save=Mock())
        self.launch.officer_id = 'synthetic'
        self.launch.secret = 'fixture-use-only'
        self.launch.membership_only = True
        main = self.launch.worker = watcher.Worker('https://test.invalid', 'synthetic')
        main.pause_state = self.launch.state
        main.membership_only = True
        main.call = Mock(return_value=(True, HEALTH))
        self.stop = threading.Event()
        self.file = self.root / 'WoWCombatLog-122126_000000.txt'
        self.write(header() + pull())

    def write(self, content):
        self.file.write_bytes(content)
        os.utime(self.file, (START + 300,) * 2)

    def hold(self, scope):
        result = scope.start()
        self.addCleanup(scope.stop)
        return result

    def launch_reporter(self, expect=True):
        self.launch.require_launch_worker()
        with patch.object(watcher.threading, 'Thread') as thread:
            self.launch._start_raid_logs410(self.stop)
            if expect:
                thread.return_value.start.assert_called_once()
                self.assertTrue(thread.call_args.kwargs['daemon'])
                reporter = thread.call_args.kwargs['target'].__self__
                self.assertIsNot(reporter.worker.opener, self.launch.worker.opener)
                self.assertIsNone(reporter.worker.pause_state)
                self.assertEqual(reporter.worker.base, self.launch.worker.base)
                reporter.worker.opener = Mock()
                return reporter
            thread.assert_not_called()

    def test_no_admission_by_default_or_before_current_profile(self):
        self.marker.unlink()
        self.launch_reporter(False)
        self.marker.touch()
        self.launch.worker.call.return_value = True, dict(HEALTH, build='2026-12-22.409 test')
        self.launch_reporter(False)
        self.launch.worker.call.return_value = True, HEALTH
        self.launch.membership_only = False
        self.launch_reporter(False)

    def test_transport_real_request_signature_separate_private_player_tags(self):
        self.write(header() + pull() + pull(START + 100))
        reporter = self.launch_reporter()
        reporter.preview = None
        reporter.worker.opener.open.return_value = io.BytesIO(b'{"ok":true,"mode":"record","received":2,"added":1}')
        reporter.tick()
        reporter.tick()
        reporter.worker.opener.open.assert_called_once()
        req = reporter.worker.opener.open.call_args.args[0]
        self.assertEqual(req.get_method(), 'POST')
        self.assertEqual(req.full_url, 'https://test.invalid' + upload.PATH)
        self.assertEqual(req.get_header('Authorization'), 'Bearer synthetic')
        self.assertNotIn(ALLY.encode(), req.data)
        self.assertNotIn(b'Private', req.data)
        self.assertNotIn(b'WoWCombatLog', req.data)
        body = json.loads(req.data)
        self.assertEqual(set(body), {'at', 'mode', 'pulls', 'signature'})
        self.assertEqual(body['mode'], 'record')
        self.assertEqual(body['at'], START + 3600)
        self.assertEqual(len(body['pulls']), 2)
        first, second = body['pulls']
        self.assertEqual(first[:5], [START, START + 60, 20, 3337, ME])
        self.assertFalse(set(first[5]).intersection(second[5]))

        def sign(key, data):
            digest = hmac.new(key, data, hashlib.sha256).digest()
            return base64.urlsafe_b64encode(digest).rstrip(b'=').decode()
        self.assertEqual(first[5], sorted(sign(b'olympus-site/titan-player410|fixture-use-only', f'{START}|{who}'.encode())
                                          for who in (ME, ALLY)))
        signed = json.dumps([START + 3600, 'record', body['pulls']], separators=(',', ':')).encode()
        self.assertEqual(body['signature'], sign(b'olympus-site/titan-log410|fixture-use-only', signed))
        self.assertEqual(self.messages, ['Raid participation record acknowledged, pulls=2, added=1'])

    def test_preview_once_record_separate_failures_retain_exact_batch(self):
        self.write(header() + pull(START - 3600) + pull())
        reporter = self.launch_reporter()
        reporter.worker.call = Mock(side_effect=[
            TimeoutError('private'), (False, 'temporary'),
            (True, {'ok': True, 'mode': 'record', 'received': 1, 'added': 0}),
        ])
        with self.assertRaises(TimeoutError):
            reporter.tick()
        self.assertIsNone(reporter.preview)
        self.assertEqual(reporter.tick(), 60)
        self.clock.return_value += 60
        reporter.tick()
        reporter.tick()
        calls = reporter.worker.call.call_args_list
        self.assertEqual([c.args[2]['mode'] for c in calls], ['preview', 'record', 'record'])
        self.assertEqual([c.args[2]['pulls'][0][0] for c in calls], [START - 3600, START, START])
        self.assertTrue(all(c.kwargs == {'retries': 1} for c in calls))
        self.assertEqual(calls[1].args[2]['pulls'], calls[2].args[2]['pulls'])
        self.assertNotEqual(calls[1].args[2]['signature'], calls[2].args[2]['signature'])
        self.assertNotIn('private', repr(self.messages))

    def test_date_limited_preview_and_pinned_observer(self):
        self.write(header() + pull(START - 3600))
        reporter = self.launch_reporter()
        reporter.worker.call = Mock(return_value=(True, dict(ok=True, mode='preview', received=1, added=0)))
        reporter.tick()
        reporter.tick()
        reporter.worker.call.assert_called_once()
        self.assertIn('preview acknowledged', self.messages[-1])
        self.clock.return_value = START + 7 * 86400
        self.assertIsNone(self.launch_reporter().preview)
        self.write(header() + pull())
        self.hold(patch.object(watcher, 'PRIME_GUILD_MASTER_PIN', 'invalid'))
        reporter.tick()
        reporter.worker.call.assert_called_once()

    def test_wrong_response_holds_and_no_body_data_logged(self):
        reporter = self.launch_reporter()
        reporter.preview = None
        valid = dict(ok=True, mode='record', received=1, added=1)
        reporter.worker.call = Mock()
        for invalid in [None, [], dict(valid, detail='private'), dict(valid, added=True),
                        dict(valid, ok=1), dict(valid, received=True), dict(valid, added=3),
                        dict(valid, received=2), dict(valid, mode='preview')]:
            reporter.worker.call.return_value = True, invalid
            self.assertGreaterEqual(reporter.tick(), 60)
        reporter.worker.call.return_value = True, valid
        reporter.tick()
        self.assertIn('record acknowledged', self.messages[-1])
        self.assertNotIn('private', repr(self.messages))
        self.assertFalse(upload._receipt(dict(valid, mode='preview'), 'preview', [dict(players=[ME, ALLY])]))

    def test_pauses_both_ways_without_concurrent_state_write(self):
        reporter = self.launch_reporter()
        reporter.preview = None
        self.launch.worker._pause_for(429, 70, 'simulated 429')
        reporter.tick()
        self.assertTrue(reporter.worker.paused())
        reporter.worker.opener.open.assert_not_called()
        self.clock.return_value += 71
        self.launch.state.save.reset_mock()
        reporter.worker.opener.open.side_effect = urllib.error.HTTPError('https://test.invalid', 307, 'private', {}, None)
        reporter.tick()
        self.assertEqual(self.launch.worker.paused()['httpStatus'], 307)
        self.launch.state.save.assert_not_called()
        self.launch._persist_raid_pause410()
        self.assertEqual(self.launch.state.d['worker_retry_status'], 307)
        self.launch.state.save.assert_called_once()
        self.launch._persist_raid_pause410()
        self.launch.state.save.assert_called_once()
        self.assertNotIn('private', repr(self.messages))

    def test_removing_marker_or_losing_custody_before_http_holds(self):
        reporter = self.launch_reporter()
        reporter.preview = None
        real_sign = upload.signed_body

        def revoke(*args):
            self.marker.unlink()
            return real_sign(*args)
        with patch.object(upload, 'signed_body', revoke):
            reporter.tick()
        self.marker.touch()
        self.launch._custody_halted = True
        reporter.tick()
        self.launch._custody_halted = False
        self.launch.worker.token = 'changed'
        reporter.tick()
        reporter.worker.opener.open.assert_not_called()

    def test_reader_fault_does_not_expose_file_or_retry_immediately(self):
        reporter = self.launch_reporter()
        reporter.tick = Mock(side_effect=OSError('PRIVATE_FILE'))
        wake = Mock()
        wake.is_set.side_effect = [False, True]
        reporter.run(wake)
        wake.wait.assert_called_once_with(300)
        self.assertNotIn('PRIVATE_FILE', repr(self.messages))
