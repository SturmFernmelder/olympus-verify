"""Offline Forever combat log fixtures. No filesystem state outside the fixture."""
import copy
import datetime as dt
import os
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import raid_logs410 as logs

ME = 'Player-99-0000AAAA'
ALLY = 'Player-99-0000BBBB'
OTHER = 'Player-99-0000CCCC'
START = 1797832800
BOSS = '3337,"Summit, Guardian",242,20'


def record(t, text, offset=-6):
    zone = dt.timezone(dt.timedelta(hours=offset))
    stamp = dt.datetime.fromtimestamp(t, zone).strftime('%m/%d/%Y %H:%M:%S')
    return f'{stamp}.101{offset:+d}  {text}\r\n'.encode()


def header(t=START):
    return (record(t, 'COMBAT_LOG_VERSION,22,ADVANCED_LOG_ENABLED,0,BUILD_VERSION,1.60.1,PROJECT_ID,18')
            + record(t, 'ZONE_CHANGE,2981,"Hyjal Summit",242'))


def play(t, player, flags, action='SPELL_HEAL'):
    return record(t, f'{action},{player},"Private-Character-Realm",0x{flags},0x80000000,'
                     f'{OTHER},"Target",0x514,0x0,10293,"Private ability",0x2,1,2,3')


def pull(t=START, extra=b'', won=0):
    return (record(t, 'ENCOUNTER_START,' + BOSS + ',2981')
            + play(t + 1, ME, '511') + play(t + 2, ME, '10511')
            + play(t + 3, ALLY, '514', 'SWING_DAMAGE') + play(t + 4, ALLY, '40514')
            + extra + record(t + 60, f'ENCOUNTER_END,{BOSS},{won},60000'))


class RaidLogTests(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        self.path = Path(fixture.name)
        self.file = self.path / 'WoWCombatLog-122126_000000.txt'
        clock = patch.object(logs.time, 'time', return_value=START + 3600)
        self.now = clock.start()
        self.addCleanup(clock.stop)
        self.reader = logs.RaidLogReader(self.path, ME)

    def scan(self, raw, observer=ME, **options):
        self.file.write_bytes(raw)
        # Keep tests independent of the CI machine's clock.
        os.utime(self.file, (self.now.return_value, self.now.return_value))
        return logs.RaidLogReader(self.path, observer, **options).poll()

    def test_forever_three_maps_comma_in_name_and_victory_or_wipe(self):
        raw = header() + pull()
        self.assertEqual(self.scan(raw), [
            dict(start=START, end=START + 60, boss=3337, size=20, observer=ME, players=[ME, ALLY])])
        for instance, difficulty, boss, size in [(249, 9, 1084, 40), (3052, 243, 3484, 10)]:
            raw = (header() + pull(won=1)).replace(b'2981', str(instance).encode())
            raw = raw.replace(b'242', str(difficulty).encode()).replace(b'3337', str(boss).encode())
            row, = self.scan(raw.replace(b',20,', f',{size},'.encode()))
            self.assertEqual((row['size'], row['boss']), (size, boss))

    def test_party_source_only_no_pet_target_auras_or_outside_players(self):
        extra = b''.join(play(START + 5, OTHER, flags) * 2 for flags in
                         ('528', '518', '522', '1114', '5114', 'a48', '0'))
        extra += play(START + 6, OTHER, '514', 'SPELL_AURA_REMOVED') * 2
        extra += play(START + 7, OTHER, '514')
        extra += play(START + 8, 'Pet-99-AAAAAA00', '514') * 2
        row, = self.scan(header() + pull(extra=extra))
        self.assertEqual(row['players'], [ME, ALLY])
        row, = self.scan(header() + pull(extra=play(START + 7, OTHER, '512') * 2))
        self.assertEqual(row['players'], [ME, ALLY, OTHER])

    def test_observer_must_be_self_and_active_and_unique(self):
        raw = header() + pull()
        self.assertTrue(self.scan(raw, observer=lambda guid: guid == ME))
        self.assertFalse(self.scan(raw, observer=lambda guid: guid == ALLY))
        self.assertFalse(self.scan(raw, observer=ALLY))
        self.assertFalse(self.scan(raw.replace(b'511,', b'514,')))
        self.assertFalse(self.scan(header() + pull(extra=play(START + 7, OTHER, '511'))))
        self.assertFalse(self.scan(header() + pull(extra=play(START + 7, ME, '514'))))
        self.assertFalse(self.scan(raw.replace(b'SPELL_HEAL', b'SPELL_AURA_APPLIED')))

    def test_wrong_project_map_difficulty_or_corrupt_pull(self):
        raw = header() + pull()
        for invalid in [
            pull(), raw.replace(b'PROJECT_ID,18', b'PROJECT_ID,1'),
            raw.replace(b'2981', b'3052'), raw.replace(b'242', b'243'),
            raw.replace(b',20,', b',40,'), raw.replace(b'END,3337', b'END,3347'),
            raw.replace(b'20,0,60000', b'20,2,60000'), raw.replace(b'60000', b'40000'),
            raw.replace(b'.101-6', b'.101'), raw.replace(b'12/21/2026', b'02/31/2027'),
            header() + pull(extra=header()), header() + pull(extra=record(START + 9, 'ZONE_CHANGE,1,"Outside",0')),
            header() + pull(extra=play(START + 62, OTHER, '514')),
            header() + pull(extra=b''.join(play(START + 8, f'Player-99-{i:08X}', '514') for i in range(19))),
        ]:
            self.assertFalse(self.scan(invalid))

    def test_clock_change_midnight_and_offsets(self):
        self.assertEqual(logs._timestamp(b'12/20/2026 23:00:00.000-7'), START)
        self.assertEqual(logs._timestamp(b'12/21/2026 11:30:00.000+05:30'), START)
        self.assertEqual(logs._timestamp(b'12/21/2026 06:00:00.000+0'), START)
        self.assertEqual(logs._timestamp(b'12/21/2026 20:00:00.000+14'), START)
        self.assertIsNone(logs._timestamp(b'12/21/2026 20:00:00.000+14:01'))
        first = logs._timestamp(b'11/1/2026 01:45:00.000-5')
        second = logs._timestamp(b'11/1/2026 01:45:00.000-6')
        self.assertEqual(second - first, 3600)

    def test_summary_cutoff_and_rolling_seven_days(self):
        preceding = header() + pull(START - 7200)
        self.assertFalse(self.scan(preceding))
        self.assertTrue(self.scan(preceding, since=START - 86400))
        self.assertFalse(self.scan(header() + pull(START - 90000), since=0))
        self.assertFalse(self.scan(header() + pull(START + 3601)))
        self.assertFalse(self.scan(header() + pull(), since=START + 1))
        self.now.return_value = START + 7 * 86400
        self.assertTrue(self.scan(header() + pull()))
        self.assertTrue(self.reader.poll())
        self.now.return_value += 1
        self.assertFalse(self.reader.poll())
        self.assertFalse(self.scan(header() + pull()))

    def test_partial_writes_and_subzone_within_map(self):
        raw = header() + pull(extra=record(START + 9, 'ZONE_CHANGE,2981,"The Rootspire",242'))
        self.scan(raw[:-1])
        self.assertFalse(self.reader.poll())
        with self.file.open('ab') as stream:
            stream.write(raw[-1:])
        os.utime(self.file, (START + 90,) * 2)
        first = self.reader.poll()
        self.assertEqual(len(first), 1)
        changed = copy.deepcopy(first)
        changed[0]['players'].pop()
        self.assertFalse(self.reader.ack(changed))
        self.assertEqual(self.reader.poll(), first)
        self.assertTrue(self.reader.ack(first))
        self.assertFalse(self.reader.ack(first))
        self.assertFalse(self.reader.poll())
        self.assertEqual(logs.RaidLogReader(self.path, ME).poll(), first)

    def test_max_four_rows_replay_and_rotation(self):
        raw = header() + b''.join(pull(START + 90 * n) for n in range(6))
        self.scan(raw)
        first = self.reader.poll()
        self.assertEqual(len(first), 4)
        self.assertTrue(self.reader.backlog)
        self.reader.ack(first)
        second = self.reader.poll()
        self.assertEqual(len(second), 2)
        self.reader.ack(second)
        self.assertFalse(self.reader.backlog)
        self.file.rename(self.path / 'WoWCombatLog-122126_020000.txt')
        self.scan(raw + pull(START + 1000))
        row, = self.reader.poll()
        self.assertEqual(row['start'], START + 1000)

    def test_bad_line_budget_truncate_and_resume(self):
        start, tail = pull().rsplit(b'\r\n', 2)[:2]
        self.scan(header() + start + b'\r\n')
        self.assertFalse(self.reader.poll())
        self.scan(b'x' * 1700 + b'\n' + tail + b'\n')
        self.assertFalse(self.reader.poll())
        raw = header() + pull(extra=b'x' * (logs._LINE + 5) + b'\n') + header() + pull(START + 120)
        self.scan(raw)
        with patch.object(logs, '_BYTES', 500):
            self.assertFalse(self.reader.poll())
            self.assertTrue(self.reader.backlog)
            for _ in range(20):
                rows = self.reader.poll()
                if rows:
                    break
        self.assertEqual([r['start'] for r in rows], [START + 120])

    def test_other_files_and_missing_folder(self):
        self.scan(header() + pull())
        self.file.rename(self.path / 'WoWChatLog.txt')
        self.assertFalse(self.reader.poll())
        self.assertFalse(logs.RaidLogReader(self.path / 'missing', ME).poll())
