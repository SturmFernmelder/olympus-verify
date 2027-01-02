"""PRIME Co-GM ladder with signed, blank-realm roster and promotion fixtures."""
import json
import unittest
from unittest.mock import patch

import test_initiate_checks300 as initiates
import test_knight_standing379 as standing
import test_member_checks314 as members

watcher = members.watcher
COGM = next(p for p in watcher.native_rank_attestation.PROFILES if p['profile'] == 'olympus-cogm-ten-20270102-v1')


class CoGM424Tests(unittest.TestCase):
    def fixture(self, cls=members.MemberChecks314):
        t = cls()
        self.addCleanup(t.doCleanups)
        t.setUp()
        t.scheme = COGM
        t.roster['nativeRankTable']['names'] = list(COGM['names'])
        return t

    def test_member_queue_uses_exact_rank_table_across_both_signed_pages(self):
        t = self.fixture()
        self.assertEqual(COGM['names'], ('Guild Master', 'Co-Guild Master', 'Officer', 'Officer Alt',
                                         'Raid Leader', 'Veteran', 'Raider', 'Alt', 'Member', 'Initiate'))
        t.start()
        with patch.object(t.w.worker, 'call', side_effect=t.answer) as http:
            for _ in range(3):
                t.w.pull_launch_operations()
                t.f.at += 10
        self.assertEqual(http.call_count, 2)
        records = watcher.savedvars.parse_file(t.w.member_checks_file)['OlympusMemberChecks']['records']
        self.assertEqual([r['coveredGuids'] for r in records], [c['targetGuids'] for c in t.controls])
        for record in records:
            self.assertTrue(record['completed'])
            self.assertFalse(record['page']['actions']['automatic'])
            for row in record['page']['promotions']:
                self.assertEqual((row['currentSlot'], row['targetSlot'], row['targetName']), (8, 5, 'Veteran'))

    def test_member_continuations_require_matching_observed_alt_or_raider(self):
        t = self.fixture()
        controls = []
        for i, slot in enumerate((7, 6, 5)):
            row = t.roster['members'][i+1]
            row.update(rank=COGM['names'][slot], rankIndex=slot)
            step = {'guid': row['guid'], 'token': 'a.'+'b'*64, 'observedAt': t.at-1, 'from': slot+1, 'to': slot}
            controls.append(dict(t.controls[0], version=6, action=members.launch.PRIME_MEMBER_ACTION,
                                 id=f'{t.at}:{i+1}', targetGuids=[row['guid']],
                                 confirmations=json.dumps([step], separators=(',', ':'))))
        t.install(controls)
        t.start()
        self.assertEqual([read.running for read in t.w.member_checks], [True, True, False])
        self.assertEqual(t.w.member_checks[2].record['stoppedReason'], 'selected-target-unavailable')

    def test_initiate_target_is_member_eight_only(self):
        t = self.fixture(initiates.InitiateChecks300Tests)
        t.start()

        def respond(*args, **kwargs):
            ok, reply = t.answer(*args, **kwargs)
            page = reply['page']
            page.update(rankProfile=COGM['profile'], rankNames=list(COGM['names']), rankSchemeDigest=COGM['digest'])
            row = page['promotions'][0]
            row.update(targetSlot=8)
            row['intent'].update(rankProfile=COGM['profile'], rankSchemeDigest=COGM['digest'], finalSlot=8)
            return ok, reply

        with patch.object(t.w.worker, 'call', side_effect=respond):
            t.w.pull_launch_operations()
        records = watcher.savedvars.parse_file(t.w.initiate_checks_file)['OlympusInitiateChecks']['records']
        self.assertTrue(records[0]['completed'])
        self.assertEqual(records[0]['page']['promotions'][0]['targetSlot'], 8)
        self.assertFalse(records[0]['page']['actions']['automatic'])

    def test_older_valid_worker_profiles_do_not_cross_ladders(self):
        for cls in (members.MemberChecks314, initiates.InitiateChecks300Tests):
            with self.subTest(case=cls.__name__):
                t = self.fixture(cls)
                if cls is members.MemberChecks314:
                    t.scheme = watcher.native_rank_attestation.PROFILES[1]
                t.start()
                with patch.object(t.w.worker, 'call', side_effect=t.answer):
                    t.w.pull_launch_operations()
                read = (t.w.member_checks or t.w.initiate_checks)[0]
                self.assertEqual(read.record['stoppedReason'], 'invalid-selected-page')
                self.assertFalse(read.record['completed'])

    def test_standing_reads_veteran_five_but_excludes_raider_six_and_alt_seven(self):
        t = self.fixture(standing.KnightStanding379)
        t.t.scheme = COGM
        rows = t.roster['members']
        rows.append(dict(rows[1], rank='Raider', name='Current Raider', guid='Player-1-0000A024'))
        t.roster['total'] = len(rows)
        for row in rows:
            row['rankIndex'] = COGM['names'].index(row['rank'])
            t.ranks[row['guid']] = row['rank']
        t.start_checks()
        for _ in range(7):
            t.poll()
        self.assertEqual({r['guid'] for r in t.read()['rows']},
                         {g for g, rank in t.ranks.items() if rank in ('Initiate', 'Member', 'Veteran')})

    def test_expired_bound_roster_never_resubmitted(self):
        t = self.fixture()
        t.roster['exportedAt'] = t.f.at - 600
        with self.assertRaises(watcher.ExpiredRosterSource):
            t.start()
        self.assertFalse(t.f.calls)
        self.assertIsNone(t.w._verification_roster)
        self.assertFalse(t.w.member_checks)
