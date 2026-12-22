"""Offline attendance-provider fixtures. No live service or local credential access."""
import datetime as dt
from email.message import Message
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import raid_providers411 as providers

SHEET = 'A' * 44
CODE = 'A' * 16
OTHER = 'B' * 16
DAY = 1797789600
NOW = 1797955200
CSV = """,,,,,
,Olympus Raid Attendance,,,,
,Attendance,"Dec 20, 2026",,,
,,,,,
,Confirmed,1,1,2,
,,,,,
,Player,Ony,Hyjal,Reached out to,
,Álpha Person,TRUE,FALSE,TRUE,
,Bravo Person,FALSE,TRUE,FALSE,
,Charlie Person,FALSE,FALSE,TRUE,
"""


def response(raw, mime='application/json'):
    stream = io.BytesIO(raw if isinstance(raw, bytes) else json.dumps(raw).encode())
    stream.status = 200
    stream.headers = Message()
    stream.headers['Content-Type'] = mime + '; charset=utf-8'
    return stream


def data(**kwargs):
    return response({'data': {'reportData': kwargs}})


def token():
    return response({'access_token': 'access.token'})


def fight(**kwargs):
    return dict(dict(encounterID=3337, gameZone={'id': 2981}, difficulty=242, size=20,
                     startTime=11000, endTime=71000, inProgress=False, kill=False,
                     friendlyPlayers=[1, 2, 3, 4, 5]), **kwargs)


def report(code=CODE, **kwargs):
    actors = [
        dict(id=1, type='Player', name='Alpha-Person', server='Normal-US'),
        dict(id=2, type='Player', name='Bêta Person', server='Normal'),
        dict(id=3, type='Player', name='Wrong Realm', server='Other'),
        dict(id=4, type='Pet', name='Not Player', server='Normal'),
        dict(id=5, type='Player', name='Incomplete', server='Normal'),
        dict(id=6, type='Player', name='Not Participating', server='Normal'),
    ]
    return data(report=dict(dict(code=code, visibility='public', region={'slug': 'us'},
                                 startTime=DAY * 1000, endTime=(DAY + 120) * 1000,
                                 masterData=dict(actors=actors), fights=[fight()]), **kwargs))


class ProviderTests(unittest.TestCase):
    def setUp(self):
        network = patch.object(providers.request, 'build_opener')
        self.open = network.start().return_value.open
        self.addCleanup(network.stop)
        clock = patch.object(providers.time, 'time', return_value=NOW)
        clock.start()
        self.addCleanup(clock.stop)

    def from_sheet(self, text):
        self.open.return_value = response(text.encode('utf-8-sig'), 'text/csv')
        return providers.sheet411(SHEET, 7)

    def test_only_checked_raid_columns_and_server_noon(self):
        self.assertEqual(self.from_sheet(CSV), [(DAY, 40, ['Álpha Person']), (DAY, 20, ['Bravo Person'])])
        req = self.open.call_args.args[0]
        self.assertEqual(req.full_url, f'https://docs.google.com/spreadsheets/d/{SHEET}/export?format=csv&gid=7')
        self.assertEqual(req.get_method(), 'GET')
        self.assertFalse(req.has_header('Authorization'))
        self.assertEqual(self.open.call_args.kwargs['timeout'], 8)
        empty = CSV.replace('1,1,2', '0,0,2').replace('TRUE', 'FALSE')
        self.assertEqual(self.from_sheet(empty), [(DAY, 40, []), (DAY, 20, [])])
        self.assertEqual(self.from_sheet('\n'.join(empty.splitlines()[:7])), [])

    def test_windows_noon_handles_dst(self):
        with patch.object(providers, 'ZoneInfo', side_effect=providers.ZoneInfoNotFoundError):
            for label, hour in [('Mar 13, 2027', 18), ('Mar 14, 2027', 17),
                                ('Nov 6, 2027', 17), ('Nov 7, 2027', 18)]:
                day = providers._noon(label)
                self.assertEqual(dt.datetime.fromtimestamp(day, dt.timezone.utc).hour, hour)

    def test_malformed_or_partial_sheets_hold(self):
        for old, new in [('Attendance,', 'Other,'), ('Hyjal', 'Other'), ('1,1,2', '9,1,2'),
                         ('TRUE', '1'), ('Bravo Person', '=NOT PRIVATE'), ('Dec 20', 'Dec 39'),
                         ('Álpha Person', 'Alpha'), ('Bravo Person', 'Bravo\nPerson')]:
            with self.assertRaisesRegex(providers.ProviderError, '^sheet unavailable$'):
                self.from_sheet(CSV.replace(old, new))

    def test_block_credential_redirects_and_untrusted_hosts(self):
        redirect = providers._Redirects()
        req = providers.request.Request(providers._SHEETS + SHEET)
        target = 'https://doc-00-xx-sheets.googleusercontent.com/download'
        allowed = redirect.redirect_request(req, None, 302, '', {}, target)
        self.assertEqual(allowed.full_url, target)
        auth = providers.request.Request(providers._WCL + '/oauth/token', headers={'Authorization': 'Basic test'})
        for origin, dest in [(auth, target), (allowed, target), (req, target.replace('https:', 'http:')),
                             (req, target.replace('.com/', '.com.attacker.test/')), (req, 'https://accounts.google.com')]:
            with self.assertRaises(providers.ProviderError):
                redirect.redirect_request(origin, None, 302, '', {}, dest)

    def test_no_network_for_bad_settings(self):
        for sheet, gid in [(SHEET + '#', 7), (SHEET + '../', 7), (SHEET, True), (SHEET, -1)]:
            with self.assertRaises(providers.ProviderError):
                providers.sheet411(sheet, gid)
        for codes, guild in [([], None), ([CODE + '?'], None), ([CODE] * 11, None), ([], True)]:
            with self.assertRaises(providers.ProviderError):
                providers.warcraft411('client', 'private', codes, guild)
        self.open.assert_not_called()

    def test_report_scope_positive_attendance_and_duplicate_merge(self):
        page = data(reports=dict(has_more_pages=False, data=[dict(code=CODE, visibility='public'),
                                                            dict(code=OTHER, visibility='public'),
                                                            dict(code='C' * 16, visibility='private')]))
        self.open.side_effect = [token(), page, report(), report(OTHER, fights=[fight(kill=True)])]
        result = providers.warcraft411('client', 'private', [CODE, CODE], 17)
        self.assertEqual(result, [(DAY + 11, 20, ['Alpha Person', 'Bêta Person'])])
        reqs = [c.args[0] for c in self.open.call_args_list]
        self.assertEqual(len(reqs), 4)
        self.assertEqual(reqs[0].full_url, 'https://www.warcraftlogs.com/oauth/token')
        self.assertTrue(reqs[0].get_header('Authorization').startswith('Basic '))
        self.assertEqual(reqs[0].data, b'grant_type=client_credentials')
        for req in reqs[1:]:
            self.assertEqual(req.get_header('Authorization'), 'Bearer access.token')
            self.assertEqual(req.full_url, 'https://www.warcraftlogs.com/api/v2/client')
            self.assertEqual(req.get_method(), 'POST')
            self.assertNotIn(b'private', req.data)
        self.assertEqual(json.loads(reqs[1].data)['variables'], {'guild': 17, 'start': (NOW - 604800) * 1000})

    def test_empty_and_excluded_fights(self):
        fights = [fight(inProgress=True), fight(kill=None), fight(size=10), fight(encounterID=0),
                  fight(difficulty=9), fight(gameZone={'id': 1}), fight(endTime=11001),
                  fight(endTime=130000), fight(friendlyPlayers=[3, 4, 5])]
        for payload in [report(fights=fights), report(region={'slug': 'eu'}), report(fights=[])]:
            self.open.side_effect = [token(), payload]
            self.assertEqual(providers.warcraft411('client', 'private', [CODE], None), [])

    def test_provider_errors_are_distinct_from_no_positive_rows_and_private(self):
        truncated = response({})
        truncated.headers['Content-Length'] = '12345'
        for payload in [response({'errors': [{'message': 'private'}]}), report(OTHER),
                        report(visibility='private'), report(fights=[fight(friendlyPlayers=[True])]),
                        response(b'X' * (2**20 + 1)), response(b'private', 'text/html'), truncated,
                        TimeoutError('private'), report(startTime=float('nan'))]:
            self.open.side_effect = [token(), payload]
            with self.assertRaisesRegex(providers.ProviderError, '^report unavailable$') as fail:
                providers.warcraft411('client', 'private', [CODE], None)
            self.assertIsNone(fail.exception.__context__)
        self.open.side_effect = [token(), data(reports=dict(has_more_pages=True, data=[]))]
        with self.assertRaises(providers.ProviderError):
            providers.warcraft411('client', 'private', [], 17)


if __name__ == '__main__':
    unittest.main()
