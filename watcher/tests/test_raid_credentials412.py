"""Synthetic Windows client, in-memory setup requests and offline Watcher dispatch."""
import ctypes
from email.message import Message
import io
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from urllib.parse import urlencode

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import raid_credentials412 as credentials
import raid_providers411 as providers
import raid_sync411 as sync
import setup_raid_client as setup

PAIR = ('fixture-client', 'dummy-key+&=')
ENV = {'OLYMPUS_WCL_CLIENT_ID': 'env-id', 'OLYMPUS_WCL_CLIENT_SECRET': 'env-value'}
HOST = '127.0.0.1:12345'
BODY = urlencode(dict(once='dummy-once', client=PAIR[0], credential=PAIR[1])).encode()


class CredentialTests(unittest.TestCase):
    def setUp(self):
        self.file = Path(self.enterContext(tempfile.TemporaryDirectory())) / 'dummy.dpapi'

    def test_user_only_silent_dpapi_and_cleanup_with_mock_windows(self):
        # Exercise ctypes argument passing on any platform without touching the user's keys.
        dll = Mock()
        output = ctypes.create_string_buffer(b'dummy-output')

        def protect(source, description, entropy, reserved, prompt, flags, result):
            self.assertEqual((description, entropy, reserved, prompt, flags), (None, None, None, None, 1))
            blob = ctypes.cast(source, ctypes.POINTER(credentials._Blob)).contents
            self.assertEqual(ctypes.string_at(blob.ptr, blob.length), b'dummy-input')
            target = ctypes.cast(result, ctypes.POINTER(credentials._Blob)).contents
            target.length = len(output.value)
            target.ptr = ctypes.addressof(output)
            return True

        dll.CryptProtectData.side_effect = protect
        dll.CryptUnprotectData.return_value = False
        with patch.object(credentials, 'os', SimpleNamespace(name='nt')), \
                patch.object(ctypes, 'WinDLL', create=True, return_value=dll):
            self.assertEqual(credentials._dpapi(b'dummy-input', True), b'dummy-output')
            dll.LocalFree.assert_called_once_with(ctypes.addressof(output))
            self.assertEqual(output.raw, bytes(len(output)))
            with self.assertRaises(ValueError):
                credentials._dpapi(b'dummy-input', False)
            dll.CryptUnprotectData.assert_called_once()
            for value in [b'', b'x' * 8193]:
                with self.assertRaises(ValueError):
                    credentials._dpapi(value, True)
            dll.CryptProtectData.assert_called_once()

    def test_readback_required_and_no_replacement(self):
        self.assertIsNone(credentials.read_client(self.file))
        raw = json.dumps(PAIR).encode()
        with patch.object(credentials, '_dpapi', side_effect=[b'sealed', b'other']):
            with self.assertRaises(ValueError):
                credentials.provision(*PAIR, self.file)
        self.assertFalse(self.file.exists())
        with patch.object(credentials, '_dpapi', side_effect=[b'sealed', raw, raw, b'replacement', raw]):
            credentials.provision(*PAIR, self.file)
            self.assertEqual(credentials.read_client(self.file), PAIR)
            with self.assertRaises(FileExistsError):
                credentials.provision(*PAIR, self.file)
        self.assertEqual(self.file.read_bytes(), b'sealed')

    def test_invalid_input_and_unbounded_or_shared_files_never_reach_dpapi(self):
        with patch.object(credentials, '_dpapi') as api:
            for pair in [('', 'x'), ('a' * 129, 'x'), ('bad id', 'x'), ('id', 'x' * 513),
                         ('id', 'x\n'), ('id', ''), ('id', True)]:
                with self.assertRaises(ValueError):
                    credentials.provision(*pair, self.file)
            for data in [b'', b'x' * 8193]:
                self.file.write_bytes(data)
                with self.assertRaises(ValueError):
                    credentials.read_client(self.file)
            self.file.write_bytes(b'sealed')
            self.file.with_suffix('.link').hardlink_to(self.file)
            with self.assertRaises(ValueError):
                credentials.read_client(self.file)
            api.assert_not_called()

    def test_malformed_decrypted_pairs_are_rejected(self):
        self.file.write_bytes(b'sealed')
        for obj in [{}, ['x'], ['x', 'y', 'z'], [None, 'y'], ['x', 'bad value']]:
            with patch.object(credentials, '_dpapi', return_value=json.dumps(obj).encode()):
                with self.assertRaises(ValueError):
                    credentials.read_client(self.file)


class SetupTests(unittest.TestCase):
    def setUp(self):
        self.save = self.enterContext(patch.object(setup, 'provision'))
        self.clock = self.enterContext(patch.object(setup, 'time', SimpleNamespace(monotonic=Mock(return_value=1))))
        self.server = SimpleNamespace(host=HOST, until=601, once='dummy-once', saved=False)

    def request(self, path='/save', body=BODY, host=HOST, origin='http://' + HOST,
                mime='application/x-www-form-urlencoded', length=None, method='POST'):
        handler = setup._Setup.__new__(setup._Setup)
        handler.path, handler.server = path, self.server
        handler.headers = Message()
        handler.headers['Host'] = host
        handler.headers['Origin'] = origin
        handler.headers['Content-Type'] = mime
        handler.headers['Content-Length'] = str(len(body) if length is None else length)
        handler.rfile, handler.wfile = io.BytesIO(body), io.BytesIO()
        handler.send_response, handler.send_header, handler.end_headers = Mock(), Mock(), Mock()
        getattr(handler, 'do_' + method)()
        for value in PAIR:
            self.assertNotIn(value.encode(), handler.wfile.getvalue())
        handler.send_header.assert_any_call('Cache-Control', 'no-store')
        return handler

    def test_setup_form_and_provision_without_sockets(self):
        self.request('/', method='GET', host='other.invalid').send_response.assert_called_once_with(404)
        form = self.request('/', method='GET')
        self.assertIn(b'dummy-once', form.wfile.getvalue())
        self.request().send_response.assert_called_once_with(200)
        self.save.assert_called_once_with(*PAIR)
        self.assertTrue(self.server.saved)

    def test_wrong_origin_path_nonce_extra_fields_expiry_and_size_are_refused(self):
        for args in [dict(host='other.invalid'), dict(origin='https://other.invalid'), dict(path='/'),
                     dict(mime='text/plain'), dict(body=BODY.replace(b'dummy-once', b'wrong')),
                     dict(body=BODY + b'&client=extra'), dict(length=0), dict(length=-1),
                     dict(length='invalid'), dict(length=4097)]:
            req = self.request(**args)
            req.send_response.assert_called_once_with(400)
            if 'length' in args:
                self.assertEqual(req.rfile.tell(), 0)
        self.clock.monotonic.return_value = self.server.until
        self.request().send_response.assert_called_once_with(400)
        self.save.assert_not_called()
        self.assertFalse(self.server.saved)

    def test_provision_error_is_not_echoed(self):
        self.save.side_effect = ValueError(PAIR[1])
        self.request().send_response.assert_called_once_with(400)
        self.assertFalse(self.server.saved)

    def test_incomplete_or_late_body_is_rejected_after_read(self):
        self.request(length=len(BODY) + 1).send_response.assert_called_once_with(400)
        self.clock.monotonic.side_effect = [1, self.server.until]
        self.request().send_response.assert_called_once_with(400)
        self.save.assert_not_called()
        self.assertFalse(self.server.saved)

    def test_loopback_only_ephemeral_port_and_ten_minute_stop(self):
        with tempfile.TemporaryDirectory() as root, \
                patch.object(setup, 'LOCATION', Path(root) / 'dummy.dpapi'), \
                patch.object(setup, 'os', SimpleNamespace(name='nt')), \
                patch.object(setup, 'HTTPServer') as factory, patch('builtins.print') as output:
            server = factory.return_value.__enter__.return_value
            server.server_port = 12345
            self.clock.monotonic.side_effect = [1, 600, 601]
            with self.assertRaisesRegex(SystemExit, 'expired'):
                setup.main()
            factory.assert_called_once_with(('127.0.0.1', 0), setup._Setup)
            server.handle_request.assert_called_once_with()
            self.assertEqual(server.until, 601)
            self.assertNotIn(server.once, repr(output.mock_calls))


class SourceTests(unittest.TestCase):
    def setUp(self):
        self.config = Path(self.enterContext(tempfile.TemporaryDirectory())) / 'sources.json'
        self.reporter = Mock(secret='fixture')
        self.reporter.ready.return_value = True
        self.reporter.worker.call.return_value = True, dict(ok=True, mode='wcl', received=1, matched=1)
        self.enterContext(patch.object(sync.os, 'environ', ENV))
        self.enterContext(patch.object(sync.time, 'time', return_value=1797955200))
        self.read = self.enterContext(patch.object(credentials, 'read_client', return_value=PAIR))
        self.wcl = self.enterContext(patch.object(providers, 'warcraft411',
                                                 return_value=[(1797955000, 20, ['Test Player'])]))

    def tick(self, **options):
        self.config.write_text(json.dumps(dict(enabled=True, guild=17, **options)), encoding='utf-8')
        sync.Sync411(self.reporter, self.config).tick()
        for value in [*PAIR, *ENV.values(), 'Test Player']:
            self.assertNotIn(value, repr(self.reporter.mock_calls))

    def test_configured_windows_pair_takes_priority(self):
        self.tick(use_windows_client=True)
        self.read.assert_called_once_with()
        self.wcl.assert_called_once_with(*PAIR, [], 17)
        self.reporter.worker.call.assert_called_once()

    def test_no_environment_fallback_or_upload_if_windows_pair_unavailable(self):
        self.read.side_effect = [None, ValueError(PAIR[1]), ('', 'x'), ('x', None)]
        for _ in range(4):
            self.tick(use_windows_client=True)
        self.assertEqual(self.read.call_count, 4)
        self.wcl.assert_not_called()
        self.reporter.worker.call.assert_not_called()

    def test_legacy_environment_without_windows_option(self):
        self.tick()
        self.read.assert_not_called()
        self.wcl.assert_called_once_with('env-id', 'env-value', [], 17)
        self.reporter.worker.call.assert_called_once()
