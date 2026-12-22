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


def listing(code=CODE, at=DAY, visibility='public'):
    return dict(code=code, visibility=visibility, startTime=at * 1000)


def page(number, rows, more=False):
    return data(reports=dict(current_page=number, has_more_pages=more, data=rows))


def fight(**kwargs):
    return dict(dict(encounterID=3337, gameZone={'id': 2981}, difficulty=3, size=20,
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
    return data(report=dict(dict(code=code, guild={'id': 17}, visibility='public', region={'slug': 'us'},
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
        first = page(1, [listing(), listing(OTHER), listing('C' * 16, visibility='private')])
        self.open.side_effect = [token(), first, report(), report(OTHER, fights=[fight(kill=True)])]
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
        self.assertEqual(json.loads(reqs[1].data)['variables'], dict(
            guild=17, start=(NOW - 604800) * 1000, end=NOW * 1000, limit=20, page=1))

    def test_guild_pages_use_one_interval_and_load_newest_public_reports_before_pins(self):
        pinned = '0' * 16
        first = [listing(), *(listing(f'{i:016d}', visibility='unlisted') for i in range(1, 20))]
        second = [listing(), listing(OTHER, DAY + 60), listing('C' * 16, visibility='private')]
        self.open.side_effect = [token(), page(1, first, True), page(2, second),
                                 report(OTHER, startTime=(DAY + 60) * 1000, endTime=(DAY + 180) * 1000),
                                 report(fights=[]), report(pinned, fights=[])]
        rows = providers.warcraft411('client', 'private', [pinned, CODE, pinned], 17)
        self.assertEqual(rows, [(DAY + 71, 20, ['Alpha Person', 'Bêta Person'])])
        queries = [json.loads(call.args[0].data) for call in self.open.call_args_list[1:]]
        for n, query in enumerate(queries[:2], 1):
            self.assertEqual(query['variables'], dict(
                guild=17, start=(NOW - 604800) * 1000, end=NOW * 1000, limit=20, page=n))
            self.assertIn('page: $page', query['query'])
            self.assertIn('endTime: $end', query['query'])
        self.assertEqual([q['variables']['code'] for q in queries[2:]], [OTHER, CODE, pinned])

    def test_invalid_cursor_or_incomplete_discovery_holds_before_any_detail_request(self):
        for pages in [
            [page(True, [])], [page(1, [], 0)], [page(1, [], True)], [page(1, [listing()] * 21)],
            [page(1, [listing('invalid')])], [page(1, [listing(visibility='other')])],
            [page(1, [listing(at=NOW + 1)])], [page(1, [listing(at=NOW - 604801)])],
            [page(1, [listing(OTHER, visibility='private')])],
            [page(1, [listing()], True), page(1, [listing(OTHER)])],
            [page(1, [listing()], True), page(2, [listing()])],
            [page(1, [listing()], True), page(2, [listing(visibility='unlisted')])],
            [page(1, [listing()], True), page(2, [listing(at=DAY + 1)])],
            [page(1, [listing()], True), response({'errors': [{'message': 'provider detail'}]})],
            [page(n, [listing(f'{n:016d}')], True) for n in range(1, 6)],
        ]:
            self.open.reset_mock()
            self.open.side_effect = [token(), *pages]
            with self.assertRaisesRegex(providers.ProviderError, '^report unavailable$'):
                providers.warcraft411('client', 'private', [OTHER], 17)
            self.assertEqual(self.open.call_count, 1 + len(pages))

    def test_archived_pins_are_still_checked_against_the_configured_guild(self):
        self.open.side_effect = [token(), report(), token(), report(guild={'id': 18})]
        self.assertEqual(len(providers.warcraft411('client', 'private', [CODE], 17, pins_only=True)), 1)
        with self.assertRaises(providers.ProviderError):
            providers.warcraft411('client', 'private', [CODE], 17, pins_only=True)

    def test_older_guild_slice_uses_exact_window_and_fresh_clock(self):
        when = NOW - 9 * 86400
        self.open.side_effect = [token(), page(1, [listing(at=when)]),
                                 report(startTime=when * 1000, endTime=(when + 120) * 1000)]
        rows = providers.warcraft411('client', 'private', [], 17, window=(when, when + 300))
        self.assertEqual(rows[0][:2], (when + 11, 20))
        params = json.loads(self.open.call_args_list[1].args[0].data)['variables']
        self.assertEqual((params['start'], params['end']), (when * 1000, (when + 300) * 1000))

    def test_empty_window_and_changed_report(self):
        self.open.side_effect = [token(), page(1, [])]
        self.assertEqual(providers.warcraft411('client', 'private', [], 17), [])
        for changed in [report(startTime=(DAY + 1) * 1000), report(visibility='unlisted'),
                        report(guild={'id': 99}), report(guild=None)]:
            self.open.side_effect = [token(), page(1, [listing()]), changed]
            with self.assertRaisesRegex(providers.ProviderError, '^report unavailable$'):
                providers.warcraft411('client', 'private', [], 17)

    def test_forever_api_normal_difficulty_is_independent_of_the_local_log(self):
        fights = [fight(gameZone={'id': zone}, size=size, difficulty=difficulty)
                  for zone, size, difficulty in [(249, 40, 3), (2981, 20, 3), (3052, 10, 3),
                                                (249, 40, 9), (2981, 20, 242), (3052, 10, 243)]]
        self.open.side_effect = [token(), report(fights=fights), token(), report(fights=fights[3:])]
        rows = providers.warcraft411('client', 'private', [CODE], None)
        self.assertEqual([size for _, size, _ in rows], [10, 20, 40])
        self.assertEqual(providers.warcraft411('client', 'private', [CODE], None), [])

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


if __name__ == '__main__':
    unittest.main()
