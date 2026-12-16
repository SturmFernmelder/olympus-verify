"""Synthetic strict roster, signed pages and display-only role observations."""
import json
import unittest
from unittest.mock import patch

import test_member_checks314 as member
import desktop_standing
import initiate_view as view

watcher = member.watcher


class KnightStanding379(unittest.TestCase):
    def setUp(self):
        self.t = member.MemberChecks314()
        self.t.setUp()
        self.addCleanup(self.t.doCleanups)
        self.w, self.f, self.roster = self.t.w, self.t.f, self.t.roster
        self.f.db.pop('memberPromotionChecks')
        self.roster['exportedAt'] = self.f.at
        self.epoch = self.f.at
        members = self.roster['members']
        for i, name in enumerate(('Ñò Life', 'Start Two', 'Current One', 'Current Two', 'Current Three', 'Other Alt')):
            rank = 'Initiate' if i < 2 else 'Veteran' if i < 5 else 'Alt'
            members.append(dict(members[1], guid=f'Player-1-{9000+i:08X}', name=name, rank=rank,
                                rankIndex=self.t.scheme['names'].index(rank)))
        self.roster['total'] = len(members)
        self.ranks = {m['guid']: m['rank'] for m in members}
        self.start, self.vet, self.alt = (members[i]['guid'] for i in (-6, -4, -1))
        self.calls = []

    def start_checks(self):
        self.t.start()
        self.t.write_verified_display()

    def poll(self, *, override=None, hook=None, delay=5):
        self.f.at += delay
        def respond(method, path, body, retries):
            self.assertEqual((method, path, retries), ('POST', desktop_standing.PATH, 1))
            kind = body.get('kind', 'members')
            self.assertEqual(body['snapshotAt'], self.roster['exportedAt'])
            self.assertEqual(body['actorGuid'], self.roster['nativeScopeBinding']['observerGuid'])
            targets = body['targets']
            guids = [r['guid'] for r in targets]
            self.assertTrue(1 <= len(targets) <= 5)
            self.assertEqual(guids, sorted(set(guids)))
            self.assertEqual({self.ranks[g] for g in guids}, {desktop_standing.RANKS[kind]})
            self.assertTrue(all(r == dict(guid=r['guid'], bindingWitness=self.t.witness(r['guid'])) for r in targets))
            self.calls.append((kind, guids))
            if hook:
                return hook(body)
            return True, dict(snapshotAt=body['snapshotAt'], observedAt=self.f.at,
                              results=[(override or {}).get(g, 'knight') for g in guids])
        with patch.object(self.w.worker, 'call', side_effect=respond) as http:
            self.w.check_savedvars()
            self.w.pull_promotion_observations322()
        self.assertLessEqual(http.call_count, 1)
        return http.call_count

    def read(self):
        return watcher.savedvars.parse_file(self.w.knight_standing_file)['OlympusKnightStanding']

    def test_all_three_ranks_observed_no_implicit_promotion_or_cause(self):
        self.start_checks()
        for i in range(7):
            self.assertTrue(self.poll())
            if i == 0:
                self.w = watcher.Watcher(self.w.cfg)
                self.w.check_savedvars()
        self.assertEqual([kind for kind,_ in self.calls[:3]], ['initiates', 'members', 'veterans'])
        data = self.read()
        self.assertEqual(set(data), {'version','actorGuid','guild','realm','snapshotAt','rows','revision'})
        strict = watcher.savedvars.parse_file(self.w.strict_display_file)['OlympusVerifyLists']
        self.assertRegex(data['revision'], r'^[0-9a-f]{32}$')
        self.assertEqual(data['revision'], strict['revision'])
        self.assertEqual((data['snapshotAt'], data['actorGuid'], data['guild'], data['realm'], data['version']),
                         (self.epoch, self.roster['nativeScopeBinding']['observerGuid'],
                          'OLYMPUS PRIME', watcher.PRIME_REALM_LABEL, 1))
        expected = {g for g,rank in self.ranks.items() if rank in desktop_standing.KINDS}
        self.assertEqual(len(data['rows']), len(expected))
        self.assertEqual({row['guid'] for row in data['rows']}, expected)
        self.assertTrue(all(set(r) == {'guid','rank','name','observedAt','expiresAt','status'} and
                            r['expiresAt'] == min(self.epoch + 600, r['observedAt'] + 300) and
                            r['rank'] == self.ranks[r['guid']] and r['status'] == 'knight' for r in data['rows']))
        self.assertNotIn('private-fixture-handle', json.dumps(data))
        self.assertNotIn('Player-', json.dumps(self.w.state.d[desktop_standing.STATE]))
        self.assertFalse(self.w.member_checks or self.w.initiate_checks)
        rows = view.Files(self.w.knight_standing_file.parent).get(self.f.at, veteran_standing=True).rows
        self.assertEqual(len(rows), len(expected))
        self.assertFalse(any(r.staged_until for r in rows))
        candidates = view.knight_filter(rows, view.VETERAN_CANDIDATES)
        self.assertEqual(len(candidates), 23)
        self.assertEqual({r.rank for r in candidates}, {'Member', 'Initiate'})
        veterans = view.knight_filter(rows, view.VETERANS_WITH_KNIGHT)
        self.assertEqual([r.rank for r in veterans], ['Veteran'] * 3)
        self.assertTrue(all(r.next_step == 'Already Veteran' for r in veterans))
        self.assertEqual(next(r.next_step for r in rows if r.name == 'Ñò Life'), 'Review Initiate')
        self.f.at = self.epoch + 600
        self.w.check_savedvars()
        self.assertIsNone(self.read())
        rows = view.Files(self.w.knight_standing_file.parent).get(self.f.at, veteran_standing=True).rows
        self.assertFalse(rows)  # No old Knight result survives its five-minute refresh deadline.

    def test_redacted_rebound_and_changed_during_dispatch_never_retain_a_knight(self):
        self.start_checks()
        self.poll()
        self.assertIn(self.start, [r['guid'] for r in self.read()['rows']])
        self.t.write_verified_display(owner={self.start: 'changed'})
        self.assertNotIn(self.start, [r['guid'] for r in self.read()['rows']])
        self.t.write_verified_display(owner={self.start: None})
        self.assertNotIn(self.start, self.w._desktop_standing325.context[-1])
        def changed(body):
            self.w.strict_display_file.write_text('OlympusVerifyLists=nil\n', encoding='utf-8')
            return True, dict(snapshotAt=self.epoch, observedAt=self.f.at, results=['knight']*len(body['targets']))
        self.assertTrue(self.poll(hook=changed))
        self.assertIsNone(self.read())

    def test_new_export_and_signed_pages_remain_separate(self):
        self.t.install(self.t.controls)
        self.start_checks()
        with patch.object(self.w.worker,'call',side_effect=self.t.answer):
            self.w.pull_launch_operations()
            self.f.at += 10
            self.w.pull_launch_operations()
        self.assertTrue(all(r.record['completed'] for r in self.w.member_checks))
        before = self.w.member_checks_file.read_bytes()
        self.assertEqual(len(self.read()['rows']), 21)
        self.assertTrue(self.poll())
        self.assertTrue(self.poll(override={self.vet: 'not-in-discord-server'}))
        self.assertEqual(self.w.member_checks_file.read_bytes(), before)
        self.assertEqual([kind for kind,_ in self.calls], ['initiates','veterans'])
        rows = self.read()['rows']
        self.assertEqual(len(rows), 26)
        self.assertEqual(next(r['status'] for r in rows if r['guid'] == self.vet), 'not-in-discord-server')
        self.f.at += 1
        self.roster['exportedAt'] = self.f.at
        self.t.start()
        self.assertIsNone(self.read())
        self.t.write_verified_display()
        self.assertFalse(self.read()['rows'])

    def test_role_loss_retry_and_new_roster_never_create_authority(self):
        self.start_checks()
        for _ in range(7):
            self.poll()
        self.f.at = self.epoch + 300
        self.assertTrue(self.poll(override={self.start:'non-knight'}))
        lost = next(r for r in self.read()['rows'] if r['guid'] == self.start)
        self.assertEqual((lost['status'], lost['expiresAt']), ('non-knight', self.epoch + 600))
        self.assertTrue(self.poll())
        self.assertTrue(self.poll(override={self.vet:'retry'}))
        self.assertNotIn(self.vet, [r['guid'] for r in self.read()['rows']])
        self.assertFalse(self.w.member_checks)

    def test_expired_signed_action_keeps_observations_only_for_current_authenticated_binding(self):
        self.t.install(self.t.controls)
        self.f.at += 590
        self.epoch = self.roster['exportedAt'] = self.f.at
        self.start_checks()
        self.assertFalse(any(kind == 'members' for _,_,kind in self.w._desktop_standing325.context[-1].values()))
        self.f.at += 11
        def observe(method, path, body, retries):
            self.assertEqual((method, path, retries), ('POST', watcher.promotion_observations322.MEMBER_PATH, 1))
            return True, dict(scopeHash=body['control']['scopeHash'],kind='members',snapshotId=body['snapshotId'],
                snapshotAt=body['snapshotAt'],rosterObservedAt=body['snapshotAt'],observedAt=self.f.at,
                results=[dict(guid=g,status='knight',bindingWitness=self.t.witness(g)) for g in body['guids']])
        with patch.object(self.w.worker,'call',side_effect=observe):
            self.w.check_savedvars()
            self.w.pull_promotion_observations322()
        self.assertTrue(self.poll())
        self.assertEqual([kind for kind,_ in self.calls], ['initiates'])
        rows = self.read()['rows']
        self.assertEqual({r['rank'] for r in rows}, {'Initiate', 'Member'})
        self.assertTrue(all(self.epoch <= r['observedAt'] < r['expiresAt'] <= self.epoch+600 for r in rows))
        self.assertFalse(any(r.record.get('page') for r in self.w.member_checks))
        self.assertFalse(any(r.staged_until for r in view.Files(self.w.knight_standing_file.parent).get(
            self.f.at, veteran_standing=True).rows))

    def test_stale_unbound_and_failed_projection_hold_the_new_display(self):
        self.t.start()
        self.t.write_verified_display(bound=False)
        self.w._publish_standing323()
        self.assertFalse(self.poll())
        self.assertFalse(self.w.knight_standing_file.exists())
        self.t.write_verified_display()
        writer = self.w._write_projection280
        def locked(path, body, inputs):
            return None if path == self.w.knight_standing_file else writer(path, body, inputs)
        with patch.object(self.w, '_write_projection280', side_effect=locked):
            self.assertTrue(self.poll())
        self.assertFalse(self.read()['rows'])
        self.f.at += 5
        self.w.check_savedvars()
        self.assertTrue(self.read()['rows'])
        self.assertEqual(len(self.calls), 1)
