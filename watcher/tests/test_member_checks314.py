"""Signed Veteran reads across the real SavedVariables and projection boundary."""
import copy
import hashlib
import json
import unittest
import urllib.parse
from unittest.mock import patch

import test_directive_rank_transition as directive
import test_prime_realm_binding298 as prime
from test_initiate_checks300 import assert_service_recovery

launch, watcher = prime.launch, prime.watcher


class MemberChecks314(unittest.TestCase):
    def setUp(self):
        fixture = prime.PrimeRealmBinding298Tests()
        self.addCleanup(fixture.doCleanups)
        fixture.setUp()
        self.f, self.w, self.roster = fixture.f, fixture.w, fixture.roster
        self.at = self.f.at
        control = fixture.selected_initiates()
        del self.f.db['launchControl']
        self.scheme = watcher.native_rank_attestation.PROFILES[1]
        self.roster['nativeRankTable']['names'] = list(self.scheme['names'])
        self.roster['exportedAt'] -= 1
        self.roster['members'][1].update(rankIndex=8, rank='Member')
        targets = [self.roster['members'][1]['guid']]
        for i in range(20):
            guid = f'Player-1-{3000+i:08X}'
            self.roster['members'].append(dict(self.roster['members'][1], name=f'Member {i}', guid=guid))
            targets.append(guid)
        self.roster['total'] = len(self.roster['members'])
        self.controls = [dict(control, version=7, action=launch.PRIME_MEMBERS_ACTION, id=f'{self.at}:{i+1}',
                              targetGuids=sorted(targets[i:i+20])) for i in range(0, len(targets), 20)]
        self.install(self.controls)
        self.w.member_checks_file.parent.mkdir(parents=True)

    def install(self, controls):
        for control in controls:
            control['mac'] = launch.selected_control_mac(prime.sources.SECRET, control)
        self.f.db['memberPromotionChecks'] = dict(version=1, id=controls[0]['id'], controls=controls,
            mac=launch.sweep_mac(prime.sources.SECRET, controls[0]['id'], controls, member_checks=True))

    def start(self):
        self.f.write()
        self.w.check_savedvars()

    def answer(self, method, path, retries, *, scheme=None):
        scheme = scheme or self.scheme
        query = urllib.parse.parse_qs(urllib.parse.urlsplit(path).query)
        control = next(c for c in self.controls if c['id'] == query['selectionId'][0])
        self.assertEqual((method, retries, query['memberChecks']), ('GET', 1, ['1']))
        self.assertNotIn('autoInitiates', query)
        self.assertEqual(query.get('primeBinding'), {4:None, 6:['prime-guild-master-member'], 7:['prime-guild-master-members']}[control['version']])
        targets = json.loads(query['targetGuids'][0])
        self.assertEqual(targets, control['targetGuids'])
        issued, observed, snapshot = control['observedAt'], int(query['snapshotAt'][0]), int(query['snapshotId'][0])
        fixture = directive.DirectiveTransition()
        fixture.at, fixture.actor, fixture.target, fixture.scope = issued, control['guid'], targets[0], control['scopeHash']
        page = fixture.page()
        page.update(rankProfile=scheme['profile'], rankNames=list(scheme['names']), rankSchemeDigest=scheme['digest'],
                    realm=self.roster['nativeRealm'] or watcher.PRIME_REALM_LABEL, snapshotId=snapshot,
                    snapshotAt=observed, memberCount=self.roster['total'], fetchedAt=self.f.at)
        page['scan']['expiresAt'] = min(issued, observed)+600
        page['entitlements'].update(scanned=len(targets), total=self.roster['total'], unscanned=self.roster['total']-len(targets))
        template = page['promotions'][0]
        page['promotions'] = []
        for guid in targets:
            row = copy.deepcopy(template)
            row.update(guid=guid, targetName='Veteran', reason='knight-veteran', currentSlot=scheme['member'], targetSlot=scheme['veteran'])
            row['intent'].update(targetGuid=guid, rankProfile=scheme['profile'], rankSchemeDigest=scheme['digest'],
                startSlot=scheme['member'], finalSlot=scheme['veteran'], reason='knight-veteran', originSnapshotId=snapshot,
                lastSnapshotId=snapshot, originSnapshotAt=observed, lastObservedAt=observed, issuedAt=self.f.at)
            page['promotions'].append(row)
        extra = {'standingWitnesses':{g:self.witness(g) for g in targets}} if query.get('standingBindings')==['1'] else {}
        return True, dict(version=2, protocol=launch.DIRECTIVE_PROTOCOL, controlId=control['id'], actorGuid=control['guid'],**extra,
            targetGuids=targets, coverageKind='selected-guids', targetsDigest=launch.targets_digest276(targets), coveredGuids=targets, page=page)

    def test_all_twenty_one_processed_with_original_clocks_and_private_worker_scope(self):
        self.start()
        self.assertFalse(self.w.initiate_checks)
        self.assertIsNone(self.w.launch_selected.record)
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as http:
            self.w.pull_launch_operations()
            self.w.pull_launch_operations()
            self.assertEqual(http.call_count, 1)
            self.f.at += 75
            self.w.pull_launch_operations()
            self.assertEqual(http.call_count, 2)
        records = watcher.savedvars.parse_file(self.w.member_checks_file)['OlympusMemberChecks']['records']
        self.assertEqual([r['coveredGuids'] for r in records], [c['targetGuids'] for c in self.controls])
        self.assertTrue(all(r['completed'] and r['attempts']==1 and r['expiresAt']==self.at+599 for r in records))
        self.assertTrue(all('pageCursor' not in r['page'] for r in records))
        self.assertFalse(self.w.launch_selected_file.exists())

    def test_bad_or_repurposed_control_is_not_sent(self):
        original = self.f.db['memberPromotionChecks']
        self.assertTrue(self.w.valid_initiate_checks(self.f.db, member_checks=True))
        self.assertIsNone(self.w.valid_initiate_checks(dict(self.f.db, primeInitiateChecks=original)))
        self.assertIsNone(self.w.valid_launch_control(dict(self.f.db, launchControl=self.controls[0])))
        for mutate in (lambda p: p[1].update(id=p[0]['id']), lambda p: p[1].update(targetGuids=p[0]['targetGuids'][:1]),
                       lambda p: p[0].update(version=5, action=launch.PRIME_INITIATE_ACTION),
                       lambda p: p[1].update(version=6, action=launch.PRIME_MEMBER_ACTION),
                       lambda p: p[1].update(confirmations=' [ ] ')):
            controls = copy.deepcopy(self.controls)
            mutate(controls)
            self.install(controls)
            self.assertIsNone(self.w.valid_initiate_checks(self.f.db, member_checks=True))
        self.f.db['memberPromotionChecks'] = dict(original, mac='0'*32)
        self.assertIsNone(self.w.valid_initiate_checks(self.f.db, member_checks=True))

    def test_new_sync_checks_the_missed_page_first_without_reusing_old_authority(self):
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer):
            self.w.pull_launch_operations()
        self.assertEqual([read.record['completed'] for read in self.w.member_checks], [True, False])

        self.f.at += 15
        self.roster['exportedAt'] = self.f.at
        self.controls = [dict(control, id=f'{self.f.at}:{index}', observedAt=self.f.at)
                         for index, control in enumerate(self.controls, 1)]
        self.install(self.controls)
        self.start()
        self.assertTrue(all(read.running and not read.record['page'] for read in self.w.member_checks))
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as send:
            self.w.pull_launch_operations()
            self.assertEqual(send.call_count, 1)
            self.assertEqual([read.record['completed'] for read in self.w.member_checks], [False, True])
            self.w.pull_launch_operations()
            self.assertEqual(send.call_count, 1)
            self.f.at += 10
            self.w.pull_launch_operations()
        self.assertTrue(all(read.record['completed'] for read in self.w.member_checks))
        records = watcher.savedvars.parse_file(self.w.member_checks_file)['OlympusMemberChecks']['records']
        self.assertEqual([row['controlId'] for row in records], [control['id'] for control in self.controls])
        self.assertTrue(all(row['snapshotAt'] == self.roster['exportedAt'] for row in records))

    def test_uncertain_read_never_replayed_and_remaining_pages_hold_at_expiry(self):
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=OSError()) as http:
            self.w.pull_launch_operations()
            self.assertEqual(self.w.member_checks[0].record['stoppedReason'], 'source-unknown')
            self.assertTrue(self.w.state.was_seen(self.w.member_checks[0].custody_key))
            self.f.at += 600
            self.w.pull_launch_operations()
            self.assertEqual(http.call_count, 1)
        records = watcher.savedvars.parse_file(self.w.member_checks_file)['OlympusMemberChecks']['records']
        self.assertEqual([r['stoppedReason'] for r in records], ['source-unknown', 'scan-expired'])
        self.assertEqual([r['attempts'] for r in records], [1, 0])

    def test_timestamp_only_sync_finishes_only_unstarted_pages_on_their_original_deadline(self):
        self.roster['exportedAt'] = self.at
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer):
            self.w.pull_launch_operations()
        finished = copy.deepcopy(self.w.member_checks[0].record)
        self.f.at += 15
        self.roster['exportedAt'] = self.f.at
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as send:
            self.w.pull_launch_operations()
        self.assertEqual(send.call_count, 1)
        first, second = [r.record for r in self.w.member_checks]
        self.assertEqual(first, finished)
        self.assertTrue(second['completed'])
        self.assertEqual((second['snapshotAt'], second['expiresAt']), (self.f.at, first['expiresAt']))

    def test_same_signed_set_cannot_extend_an_older_roster_deadline(self):
        self.start()  # This roster originally predates the controls by one second.
        self.f.at += 15
        self.roster['exportedAt'] = self.f.at
        self.start()
        with patch.object(self.w.worker, 'call') as send:
            self.w.pull_launch_operations()
        send.assert_not_called()
        self.assertTrue(all(r.record['stoppedReason'] == 'native-roster-changed-or-expired' for r in self.w.member_checks))

    def test_timestamp_only_export_waits_for_its_own_positive_receipt_before_first_dispatch(self):
        self.roster['exportedAt'] = self.at
        self.start()
        self.f.at += 15
        self.roster['exportedAt'] = self.f.at
        with patch.object(self.w, 'note_verification_roster_receipt') as delayed:
            self.start()
        self.assertTrue(self.w._member_waiting)
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as send:
            self.w.pull_launch_operations()
            send.assert_not_called()
            self.w.note_verification_roster_receipt(*delayed.call_args.args)
            self.w.pull_launch_operations()
        self.assertFalse(self.w._member_waiting)
        self.assertEqual(send.call_count, 1)
        first = self.w.member_checks[0].record
        self.assertTrue(first['completed'])
        self.assertEqual((first['snapshotAt'], first['expiresAt']), (self.f.at, self.at + 600))

    def test_changed_roster_during_import_preserves_completed_page_on_original_receipt(self):
        self.roster['exportedAt'] = self.at
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer):
            self.w.pull_launch_operations()
        def projection():
            return watcher.savedvars.parse_file(self.w.member_checks_file)['OlympusMemberChecks']

        before = projection()
        self.assertTrue(before['records'][0]['completed'])
        self.f.at += 15
        self.roster['exportedAt'] = self.f.at
        self.roster['online'] = self.roster.get('online', 0) + 1
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as send:
            self.w.pull_launch_operations()
            self.assertEqual(send.call_count, 1)
        after = projection()
        self.assertEqual((after['id'], after['records'][0]), (before['id'], before['records'][0]))
        self.assertTrue(after['records'][1]['completed'])
        self.assertEqual(after['records'][1]['snapshotAt'], self.f.at)
        self.assertEqual(after['records'][1]['expiresAt'], before['records'][1]['expiresAt'])

    def test_only_pages_with_unchanged_subjects_can_start_on_new_native_content(self):
        self.roster['exportedAt'] = self.at
        self.start()
        self.f.at += 15
        self.roster['exportedAt'] = self.f.at
        self.roster['members'][1]['level'] += 1
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as send:
            self.w.pull_launch_operations()
        self.assertEqual(send.call_count, 1)
        self.assertEqual(self.w.member_checks[0].record['stoppedReason'], 'native-roster-changed-or-expired')
        self.assertTrue(self.w.member_checks[1].record['completed'])

    def test_named_realm_directive_starts_at_member_seven(self):
        fixture = directive.DirectiveTransition()
        fixture.setUp()
        fixture.at = self.at
        roster, c = fixture.roster, fixture.control()
        roster.update(exportedAt=self.at-1)
        roster['members'][1].update(rankIndex=7, rank='Member')
        self.controls, self.roster = [c], roster
        read = launch.SelectedRead(lambda: self.f.at, member_checks=True)
        read.request(c, dict(exportedAt=roster['exportedAt'], snapshot=12, digest=launch.complete_roster_digest(roster)), roster, self.at)
        self.assertTrue(read.running)
        scheme = watcher.native_rank_attestation.PROFILES[0]
        read.step(lambda *args, **kwargs: self.answer(*args, **kwargs, scheme=scheme), self.at)
        self.assertTrue(read.record['completed'])
        self.assertEqual(read.record['page']['promotions'][0]['targetSlot'], 5)

    def test_clear_private_projection_after_request_disappears(self):
        self.start()
        del self.f.db['memberPromotionChecks']
        self.f.at += 1
        self.start()
        self.assertEqual(self.w.member_checks_file.read_text().strip(), 'OlympusMemberChecks=nil')
        self.assertFalse(self.w.member_checks)

    def test_a_thousand_distinct_requests_supported_and_oversize_rejected(self):
        targets = [f'Player-1-{i+3000:08X}' for i in range(1001)]
        controls = []
        for offset in range(0, 1000, 20):
            controls.append(dict(self.controls[0], id=f'{self.at}:{offset+1}', targetGuids=targets[offset:offset+20]))
        self.install(controls)
        self.assertTrue(self.w.valid_initiate_checks(self.f.db, member_checks=True))
        controls.append(dict(controls[0], id=f'{self.at}:1001', targetGuids=targets[1000:]))
        self.install(controls)
        self.assertIsNone(self.w.valid_initiate_checks(self.f.db, member_checks=True))

    def test_more_than_twenty_owned_continuations_and_nonmatching_step(self):
        controls = []
        for i, row in enumerate(self.roster['members'][1:]):
            row.update(rank=self.scheme['names'][7], rankIndex=7)
            step = dict(guid=row['guid'], token='a.'+'b'*64, observedAt=self.at-1)
            step.update({'from': 8, 'to': 7})
            controls.append(dict(self.controls[0], version=6, action=launch.PRIME_MEMBER_ACTION, id=f'{self.at}:{i+1}',
                                 targetGuids=[row['guid']], confirmations=json.dumps([step], separators=(',', ':'))))
        self.install(controls)
        self.roster['members'][1].update(rank='Veteran', rankIndex=6)
        self.start()
        self.assertEqual(len(self.w.member_checks), 21)
        self.assertEqual(self.w.member_checks[0].record['stoppedReason'], 'selected-target-unavailable')
        self.assertTrue(all(read.running for read in self.w.member_checks[1:]))
        with patch.object(self.w.worker, 'call', return_value=(False, {'httpStatus':429,'retryAfterSeconds':11})) as send:
            self.w.pull_launch_operations()
        params = urllib.parse.parse_qs(urllib.parse.urlsplit(send.call_args.args[1]).query)
        self.assertEqual(params['primeBinding'], ['prime-guild-master-member'])
        self.assertEqual(params['confirmations'], [controls[1]['confirmations']])
        self.assertNotIn('autoInitiates', params)

    def test_changed_source_during_transport_drops_positive(self):
        self.start()
        def swap(*args, **kwargs):
            result = self.answer(*args, **kwargs)
            self.f.db['lastCharacterGuid'] = self.controls[0]['targetGuids'][0]
            self.f.write(replace=True)
            return result
        with patch.object(self.w.worker, 'call', side_effect=swap) as http:
            self.w.pull_launch_operations()
            self.f.at += 5
            self.w.pull_launch_operations()
            self.assertEqual(http.call_count, 1)
        self.assertFalse(self.w.member_checks[0].record['completed'])
        self.assertIsNone(self.w.member_checks[0].record['page'])

    def test_delayed_positive_roster_ack_continues_only_same_export(self):
        self.start()
        witness = self.w._member_checks_witness
        accepted = self.w._verification_roster
        self.w._verification_roster = self.w._member_checks_mac = None
        self.w.read_member_checks(self.f.db, self.f.db['memberPromotionChecks'], witness)
        self.assertTrue(self.w._member_waiting)
        self.assertFalse(any(page.running for page in self.w.member_checks))
        self.w._verification_roster = accepted
        with patch.object(self.w.worker, 'call', side_effect=self.answer):
            self.w.pull_launch_operations()
        self.assertFalse(self.w._member_waiting)
        self.assertTrue(self.w.member_checks[0].record['completed'])

    def test_restart_imports_exact_terminal_display_and_dispatches_only_never_sent_pages(self):
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.answer):
            self.w.pull_launch_operations()
        before = watcher.savedvars.parse_file(self.w.member_checks_file)['OlympusMemberChecks']['records']
        self.assertTrue(before[0]['completed'] and before[1]['running'])
        restarted = watcher.Watcher(self.w.cfg)
        with patch.object(restarted.worker, 'call', side_effect=self.answer) as http:
            restarted.check_savedvars()
            restarted.pull_launch_operations()
            self.assertEqual(http.call_count, 1)
            self.assertEqual(urllib.parse.parse_qs(urllib.parse.urlsplit(http.call_args.args[1]).query)['selectionId'], [self.controls[1]['id']])
        after = watcher.savedvars.parse_file(self.w.member_checks_file)['OlympusMemberChecks']['records']
        self.assertEqual(after[0], before[0])
        self.assertTrue(after[1]['completed'])
        self.assertIsNone(restarted._verification_roster)

    def sliced_answer(self, count):
        def answer(method, path, retries):
            okay, reply = self.answer(method, path, retries)
            page, targets = reply['page'], reply['targetGuids']
            self.assertEqual(urllib.parse.parse_qs(urllib.parse.urlsplit(path).query)['resumeChecks'], ['1'])
            page.update(status='partial', promotions=[], pageCursor='cursor-for-slice-' + str(count))
            page['entitlements']['retryAfterSeconds'] = 1
            page['heldReasons'].append('launch-read-window-continuation')
            reply['progressGuids'] = targets[:count]
            return okay, reply
        return answer

    def test_productive_slices_survive_restart_and_do_not_spend_the_rate_limit_budget(self):
        self.start()
        active = self.w
        for count in range(1, 5):
            if count == 3:
                active = watcher.Watcher(self.w.cfg)
                active.check_savedvars()
                self.assertIsNone(active._verification_roster)
            with patch.object(active.worker, 'call', side_effect=self.sliced_answer(count)) as call:
                active.pull_launch_operations()
            self.assertEqual(call.call_count, 1)
            query = urllib.parse.parse_qs(urllib.parse.urlsplit(call.call_args.args[1]).query)
            self.assertEqual(query.get('cursor'), ['cursor-for-slice-' + str(count-1)] if count > 1 else None)
            read = active.member_checks[0]
            self.assertEqual(len(read.progress_guids), count)
            self.assertTrue(read.running)
            self.assertIsNone(read.record['page'])
            self.assertFalse(read.record['coveredGuids'])
            self.assertNotIn('cursor-for-slice-', active.member_checks_file.read_text())
            self.assertNotIn('intentToken', json.dumps(active.state.d['promotionResume322']))
            self.f.at += 6
        with patch.object(active.worker, 'call', side_effect=self.answer):
            active.pull_launch_operations()
        result = active.member_checks[0].record
        self.assertTrue(result['completed'])
        self.assertEqual(result['expiresAt'], self.at + 599)

    def test_pretransport_crash_tombstone_blocks_replay_of_uncertain_cursor(self):
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.sliced_answer(2)):
            self.w.pull_launch_operations()
        read = self.w.member_checks[0]
        self.w.state.seen(watcher.promotion_resume322.dispatch_key(read))
        self.w.state.save()
        restarted = watcher.Watcher(self.w.cfg)
        restarted.check_savedvars()
        self.assertEqual(restarted.member_checks[0].record['stoppedReason'], 'source-unknown')
        self.assertIsNone(restarted.member_checks[0].record['page'])
        self.assertTrue(restarted.member_checks[1].running)

    def test_upgrade_from_321_migrates_expired_members_before_legacy_restore(self):
        self.start()
        for read in self.w.member_checks:
            read.hold('launch-read-window-exhausted')
        self.w.write_member_checks()
        for field in ('promotionResume322', 'promotionSchedule322', 'promotionObservations322'):
            self.w.state.d.pop(field, None)
        self.w.state.save()
        self.f.at += 2000
        after = watcher.Watcher(self.w.cfg)
        original_restore = after.restore_member_display
        def restore(db, witness):
            jobs = after.state.d[watcher.promotion_observations322.STATE_KEY]
            self.assertEqual(len(jobs), 2)
            self.assertEqual(sorted(len(job['pending']) for job in jobs.values()), [1,20])
            self.assertTrue(all(job['issued'] == self.at for job in jobs.values()))
            original_restore(db, witness)
        with patch.object(after, 'restore_member_display', side_effect=restore) as restoring:
            after.check_savedvars()
            restoring.assert_called_once()
        with patch.object(after.worker, 'call', return_value=(False, None)) as call:
            after.pull_launch_operations()
            call.assert_not_called()
            after.pull_promotion_observations322()
        self.assertEqual(call.call_args.args[:2], ('POST', watcher.promotion_observations322.MEMBER_PATH))
        self.assertFalse(any(r.running for r in after.member_checks))

    def test_stalled_slices_stop_without_authority(self):
        self.start()
        read = self.w.member_checks[0]
        for _ in range(3):
            with patch.object(self.w.worker, 'call', side_effect=self.sliced_answer(0)):
                self.w._pull_launch_selected(read)
            self.f.at += 6
        self.assertFalse(read.running or read.record['completed'] or read.record['page'])
        self.assertEqual(read.record['stoppedReason'], 'launch-read-window-exhausted')

    def test_503_automatic_get_observes_members_when_service_recovers_without_a_sync(self):
        error = watcher.urllib.error.HTTPError('https://test.invalid/', 503, 'Unavailable', {}, None)
        assert_service_recovery(self, error, members=True)

    def test_genuine_rate_limits_remain_bounded_across_productive_slices_and_rebase(self):
        self.roster['exportedAt'] = self.at
        self.start()
        read = self.w.member_checks[0]
        rate_limit = (False, {'httpStatus':429, 'retryAfterSeconds':5})
        for count in range(1,3):
            with patch.object(self.w.worker, 'call', return_value=rate_limit):
                self.w._pull_launch_selected(read)
            self.f.at += 6
            with patch.object(self.w.worker, 'call', side_effect=self.sliced_answer(count)):
                self.w._pull_launch_selected(read)
            self.f.at += 6
        self.roster.update(exportedAt=self.f.at, online=2)
        self.start()
        self.assertFalse(read.cursor or read.progress_guids)
        self.assertEqual(read.rate_limits, 2)
        with patch.object(self.w.worker, 'call', return_value=rate_limit):
            self.w._pull_launch_selected(read)
        self.assertEqual(read.record['stoppedReason'], 'rate-limit-retries-exhausted')
        self.assertFalse(read.running or read.record['completed'] or read.record['page'])

    def test_200_discord_cooldown_blocks_other_pages_both_lanes_and_history_after_restart(self):
        guids = ['Player-1-000BB001', 'Player-1-000BB002']
        controls = []
        for i, guid in enumerate(guids):
            self.roster['members'].append(dict(self.roster['members'][1],name=f'Initiate {i}',guid=guid,
                                               rankIndex=9,rank='Initiate'))
            c = dict(self.controls[0], version=5, action=launch.PRIME_INITIATE_ACTION,
                     id=f'{self.at}:{101+i}', targetGuids=[guid])
            c['mac'] = launch.selected_control_mac(prime.sources.SECRET,c)
            controls.append(c)
        self.roster['total'] = len(self.roster['members'])
        self.f.db['primeInitiateChecks'] = dict(version=1, id=controls[0]['id'], controls=controls,
            mac=launch.sweep_mac(prime.sources.SECRET,controls[0]['id'],controls))
        self.start()
        self.w.initiate_checks[1].hold('launch-read-window-exhausted')
        self.w.write_initiate_checks()  # A genuine historical job is due now.
        def limited(*args, **kwargs):
            okay, reply = self.answer(*args, **kwargs)
            reply['page'].update(status='partial', promotions=[])
            reply['page']['heldReasons'].append('discord-rate-limited')
            reply['page']['entitlements']['retryAfterSeconds'] = 90
            return okay, reply
        with patch.object(self.w.worker,'call',side_effect=limited):
            self.w._pull_launch_selected(self.w.member_checks[0])
        self.assertEqual(self.w.member_checks[0].record['stoppedReason'],'rate-limited-wait')
        self.f.at += 89
        after = watcher.Watcher(self.w.cfg)
        after.check_savedvars()
        self.assertEqual(after._next_launch_read_at,self.at+90)
        self.assertIsNone(after.worker.paused())  # No Worker-wide pause on roster, whisper or health calls.
        with patch.object(after.worker,'call') as network:
            after._pull_launch_selected(after.initiate_checks[0])
            after._pull_launch_selected(after.member_checks[1])
            after.pull_launch_operations()
            scope, actor = after._observation_scope322
            after._promotion_observations.tick(network,scope_hash=scope,actor=actor,secret=after.secret,now=self.f.at)
            network.assert_not_called()
        self.f.at += 1
        with patch.object(after.worker,'call',side_effect=self.answer) as network:
            after._pull_launch_selected(after.member_checks[1])
        network.assert_called_once()
        self.assertTrue(after.member_checks[1].record['completed'])
        after._promotion_observations.expire(self.f.at)
        self.assertNotIn(watcher.promotion_observations322.COOLDOWN_KEY,after.state.d)

    def test_historical_outage_cooldown_outlives_old_envelope_and_blocks_fresh_sweep(self):
        self.start()
        for read in self.w.member_checks:
            read.hold('launch-read-window-exhausted')
        self.w.write_member_checks()
        def historical(method,path,body,retries):
            self.assertEqual((method,path),('POST',watcher.promotion_observations322.MEMBER_PATH))
            self.f.at += 4  # Retry-After begins on receipt.
            return True, dict(scopeHash=body['control']['scopeHash'],kind=body['kind'],snapshotId=body['snapshotId'],
                              snapshotAt=body['snapshotAt'],rosterObservedAt=body['snapshotAt'],observedAt=self.f.at,
                              retryAfterSeconds=800,results=[dict(guid=g,status='retry') for g in body['guids']])
        with patch.object(self.w.worker,'call',side_effect=historical) as network:
            self.w.pull_promotion_observations322()
        network.assert_called_once()
        until = self.f.at+800
        self.w._promotion_observations.clear()  # A change in guild/actor retires old jobs, not the provider's deadline.
        self.f.at += 650
        self.roster['exportedAt'] = self.f.at
        for i,c in enumerate(self.controls):
            c.update(id=f'{self.f.at}:{i+1}',observedAt=self.f.at)
        self.install(self.controls)
        self.f.write()
        after = watcher.Watcher(self.w.cfg)
        with patch.object(after.worker,'call',side_effect=self.f.transport) as network:
            after.check_savedvars()
            self.assertEqual([args.args[1] for args in network.call_args_list],['/ingest/roster'])
        self.assertTrue(after.member_checks[0].running)
        self.assertEqual(after._next_launch_read_at,until)
        self.f.at = until-1
        with patch.object(after.worker,'call') as network:
            after.pull_launch_operations()
            network.assert_not_called()
        self.f.at = until
        with patch.object(after.worker,'call',side_effect=self.answer) as network:
            after.pull_launch_operations()
            network.assert_called_once()

    def test_final_rate_limit_preserves_deadline_after_original_page_closes(self):
        self.start()
        read = self.w.member_checks[0]
        with patch.object(self.w.worker,'call',side_effect=self.sliced_answer(1)):
            self.w._pull_launch_selected(read)
        key = watcher.promotion_observations322.COOLDOWN_KEY
        self.assertNotIn(key,self.w.state.d)  # A productive one-second slice is ordinary scheduling.
        for delay in (6,6,800):
            self.f.at += 6
            with patch.object(self.w.worker,'call',return_value=(False,{'httpStatus':429,'retryAfterSeconds':delay})):
                self.w._pull_launch_selected(read)
        self.assertEqual(read.record['stoppedReason'],'rate-limit-retries-exhausted')
        self.assertEqual(self.w.state.d[key],self.f.at+800)
        self.w._defer_promotion_reads322(20)
        self.assertEqual(watcher.Watcher(self.w.cfg)._next_launch_read_at,self.f.at+800)

    @staticmethod
    def witness(guid, owner='original'):
        return hashlib.sha256((owner+'|'+guid).encode()).hexdigest()

    def write_verified_display(self, *, verified_at=None, bound=True, owner='original', missing=False, handle='private-fixture-handle', watcher_instance=None):
        active=watcher_instance or self.w
        roster=self.roster
        report=dict(protocol=watcher.STRICT_DISPLAY_PROTOCOL,guild=roster['nativeGuild'],realm=watcher.PRIME_REALM_LABEL,
                    fetchedAt=self.f.at,snapshotAt=roster['exportedAt'],unverified=[],unknown=[],
                    verified=[dict(name=m['name'],guid=m['guid'],status='member',username=handle,
                                   displayName=None) for m in roster['members'][1:]])
        if bound:
            report['protocol']=watcher.STRICT_DISPLAY_BOUND
            if not missing:
                for row in report['verified']:
                    account=owner.get(row['guid'],'original') if isinstance(owner,dict) else owner
                    if account is not None:
                        row['bindingWitness']=self.witness(row['guid'],account)
            if verified_at is not None:
                report['verified'][0]['verifiedAt']=verified_at
            active._next_strict_display_pull=0
            with patch.object(active.worker,'call',return_value=(True,report)):
                active.pull_strict_display()
        else:
            active.strict_display_file.write_text(watcher.Watcher.render_strict_display(report,self.f.at),encoding='utf-8')
        return [m['guid'] for m in report['verified']]

    def test_bound_display_requires_valid_worker_clock_and_witness(self):
        self.write_verified_display(verified_at=self.f.at-75)
        path=self.w.strict_display_file
        original=path.read_text(encoding='utf-8')
        self.assertEqual(original.count('verifiedAt = '),1)
        self.assertIn('verifiedAt = '+str(self.f.at-75),original)
        self.assertNotIn('bindingWitness',original)
        for clock in (True, '1', -1, 0, self.f.at+1, self.f.at-0.5):
            self.write_verified_display(verified_at=clock)
            self.assertEqual(path.read_text(encoding='utf-8'),original)
        self.write_verified_display(verified_at=self.f.at,missing=True)
        self.assertEqual(path.read_text(encoding='utf-8'),original)
        self.write_verified_display()
        self.assertNotIn('verifiedAt',path.read_text(encoding='utf-8'))

    def test_323_boot_recovers_only_unavailable_ordinal_despite_cleared_member_file(self):
        display_order=self.write_verified_display(bound=False)
        self.start()
        jobs=self.w.state.d[watcher.promotion_observations322.STATE_KEY]
        for job in jobs.values():
            c=job.pop('control')
            job['results']={str(i):['non-knight',self.roster['exportedAt'],self.at+1] for i in range(len(c['targetGuids']))}
            job['pending']=[]
        key='members/'+self.controls[0]['id']
        jobs[key]['results']['3'][0]='unavailable'
        original=copy.deepcopy(jobs)
        subject=self.controls[0]['targetGuids'][3]
        self.w.state.save()
        self.w.member_checks_file.write_text('OlympusMemberChecks=nil\n',encoding='utf-8')
        self.f.at+=700
        after=watcher.Watcher(self.w.cfg)
        after.check_savedvars()
        jobs=after.state.d[watcher.promotion_observations322.STATE_KEY]
        self.assertEqual(sum(len(j['pending']) for j in jobs.values()),1)
        self.assertEqual(jobs[key]['pending'],[3])
        self.assertTrue(all(r.record is None or not r.running for r in after.member_checks))
        def recovered(method,path,body,retries):
            self.assertEqual((method,path,retries,body['guids']),('POST',watcher.promotion_observations322.MEMBER_PATH,1,[subject]))
            return True,dict(scopeHash=body['control']['scopeHash'],kind='members',snapshotId=body['snapshotId'],
                             snapshotAt=body['snapshotAt'],rosterObservedAt=self.roster['exportedAt'],observedAt=self.f.at,
                             results=[dict(guid=subject,status='not-in-discord-server',bindingWitness=self.witness(subject))])
        with patch.object(after.worker,'call',side_effect=recovered) as network:
            after.pull_promotion_observations322()
            network.assert_called_once()
        jobs=after.state.d[watcher.promotion_observations322.STATE_KEY]
        for k,j in jobs.items():
            for i,result in j['results'].items():
                if (k,i)!=(key,'3'):
                    self.assertEqual(result,original[k]['results'][i])
        safe=watcher.savedvars.parse_file(after.promotion_standing_file)['OlympusPromotionStanding']
        self.assertEqual(safe['displaySha256'],watcher.savedvars_source280.read(after.strict_display_file).digest)
        self.assertEqual([r['verifiedIndex'] for r in safe['rows'] if r['standing']=='not-in-discord-server'],[display_order.index(subject)])
        self.assertEqual(len(safe['rows']),1)
        self.assertTrue(safe['rows'][0]['characterOnly'])
        raw=after.promotion_standing_file.read_text()
        self.assertNotIn('Player-',raw)
        self.assertNotIn('private-fixture',raw)
        restarted=watcher.Watcher(self.w.cfg)
        with patch.object(restarted.worker,'call',return_value=(False,'unreachable')) as network:
            restarted.check_savedvars()
            restarted.pull_promotion_observations322()
            # The just-resolved member keeps its full five-minute interval.
            # Previously checked siblings are now due for periodic follow-up.
            network.assert_called_once()
            self.assertNotIn(subject,network.call_args.args[2]['guids'])
        # Rebinding on a modern display can never reuse the archived fallback.
        self.write_verified_display(owner={subject:'replacement'},watcher_instance=restarted)
        replaced=watcher.savedvars.parse_file(restarted.promotion_standing_file)['OlympusPromotionStanding']
        self.assertFalse(replaced['rows'])

    def check_cross_account_display(self,handle,replacement):
        order=self.write_verified_display(handle=handle)
        self.start()
        with patch.object(self.w.worker,'call',side_effect=self.answer):
            self.w._pull_launch_selected(self.w.member_checks[0])
        subject=self.controls[0]['targetGuids'][0]
        index=order.index(subject)
        original=watcher.savedvars.parse_file(self.w.promotion_standing_file)['OlympusPromotionStanding']
        self.assertEqual(len(original['rows']),20)
        self.assertNotIn(self.witness(subject),self.w.strict_display_file.read_text())
        self.write_verified_display(owner={subject:replacement},handle=handle)
        current=watcher.savedvars.parse_file(self.w.promotion_standing_file)['OlympusPromotionStanding']
        self.assertNotEqual(current['displaySha256'],original['displaySha256'])
        self.assertEqual({r['verifiedIndex'] for r in current['rows']},{r['verifiedIndex'] for r in original['rows']}-{index})
        restarted=watcher.Watcher(self.w.cfg)
        restarted.check_savedvars()
        self.assertEqual(current,watcher.savedvars.parse_file(restarted.promotion_standing_file)['OlympusPromotionStanding'])
        self.f.at+=86401
        restarted.pull_promotion_observations322()
        self.assertEqual(restarted.state.d['standingDisplayBindings323'],{'retired':True})

    def test_real_changed_standing_restages_original_member_page_and_withdraws_loss(self):
        # Keep forty-nine other pages of real, signed first-pass discovery
        # active, as happens on the native roster's maximum-size case.
        rest=[]
        for i in range(1000-self.roster['total']):
            guid=f'Player-2-{i+1:08X}'
            self.roster['members'].append(dict(self.roster['members'][1],name=f'Guild Member {i}',guid=guid))
            rest.append(guid)
        self.roster['total']=len(self.roster['members'])
        targets=self.controls[0]['targetGuids']+self.controls[1]['targetGuids']+rest
        self.controls=[dict(self.controls[0],id=f'{self.at}:{i+1}',targetGuids=sorted(targets[i:i+20]))
                       for i in range(0,len(targets),20)]
        self.install(self.controls)
        order=self.write_verified_display()
        self.start()
        subject=self.controls[0]['targetGuids'][0]
        names={m['guid']:m['name'] for m in self.roster['members']}
        qualifies=False
        calls=[]
        def selected(method,path,retries):
            ok,reply=self.answer(method,path,retries)
            self.assertNotIn('cursor=',path)
            calls.append(reply['controlId'])
            p=reply['page']
            for row in p['promotions'][:]:
                guid=row['guid']
                row['name']=row['intent']['name']=names[guid]
                if guid==subject and not qualifies:
                    p['promotions'].remove(row)
                    p['held'].append(dict(guid=guid,name=names[guid],reason='below-knight'))
            return ok,reply
        def projection(owner):
            return watcher.savedvars.parse_file(owner.member_checks_file)['OlympusMemberChecks']['records']
        def sidecar(owner):
            return watcher.savedvars.parse_file(owner.promotion_standing_file)['OlympusPromotionStanding']
        def standing(owner,status):
            # Only the HTTP provider is substituted. The queue accepts the
            # original signed request and durably commits the recurring result.
            def send(method,path,body,retries):
                self.assertEqual((method,path,retries),('POST',watcher.promotion_observations322.MEMBER_PATH,1))
                self.assertIn(subject,body['guids'])
                results=[]
                for guid in body['guids']:
                    state=status if guid==subject else 'knight'
                    result=dict(guid=guid,status=state)
                    if state!='retry':
                        result['bindingWitness']=self.witness(guid)
                    results.append(result)
                return True,dict(scopeHash=body['control']['scopeHash'],kind='members',
                    snapshotId=body['snapshotId'],snapshotAt=body['snapshotAt'],rosterObservedAt=body['snapshotAt'],
                    observedAt=self.f.at,results=results)
            with patch.object(owner.worker,'call',side_effect=send) as http:
                owner.pull_promotion_observations322()
                self.assertEqual(http.call_count,1)
        with patch.object(self.w.worker,'call',side_effect=selected):
            self.w._pull_launch_selected(self.w.member_checks[0])
        old=projection(self.w)
        self.assertTrue(old[0]['completed'])
        self.assertFalse(any(x['guid']==subject for x in old[0]['page']['promotions']))
        self.assertTrue(old[1]['running'])  # A different signed page remains in the active sweep.
        self.f.at+=121
        qualifies=True
        standing(self.w,'knight')
        reopened=projection(self.w)
        self.assertTrue(reopened[0]['running'])
        self.assertFalse(reopened[0].get('page'))
        self.assertEqual(reopened[1],old[1])
        self.assertFalse(any(row.get('stagedUntil') for row in sidecar(self.w)['rows']))
        restarted=watcher.Watcher(self.w.cfg)
        restarted.check_savedvars()
        self.assertTrue(restarted.member_checks[0].running)
        with patch.object(restarted.worker,'call',side_effect=selected):
            restarted.pull_launch_operations()
        staged=projection(restarted)
        self.assertTrue(staged[0]['completed'])
        self.assertEqual(staged[0]['expiresAt'],old[0]['expiresAt'])
        self.assertEqual(staged[0]['attempts'],2)
        self.assertEqual(calls,[self.controls[0]['id']]*2)
        self.assertEqual(staged[1],old[1])
        self.assertEqual(len(staged[0]['page']['promotions']),len(old[0]['page']['promotions'])+1)
        visible=sidecar(restarted)
        self.assertEqual(visible['memberChecksSha256'],hashlib.sha256(restarted.member_checks_file.read_bytes()).hexdigest())
        action=next(row for row in visible['rows'] if row['verifiedIndex']==order.index(subject))
        self.assertEqual(action['stagedUntil'],staged[0]['page']['expiresAt'])
        viewer=watcher.initiate_view.Files(restarted.member_checks_file.parent)
        shown=viewer.get(self.f.at,veteran_standing=True)
        self.assertEqual(next(r.next_step for r in shown.rows if r.name==names[subject]),'Reload to review')
        self.f.at+=121
        # An independent fresh GET is required even if the earlier staged
        # action held an authentic seal. Reuse the same native snapshot.
        with patch.object(restarted._promotion_observations,'latest_member_observations',
                          return_value={subject:('retry',self.f.at,None)}):
            restarted._stage_veterans324()
        self.assertFalse(projection(restarted)[0].get('page'))
        with patch.object(restarted.worker,'call',side_effect=selected):
            qualifies=False
            restarted.pull_launch_operations()
            self.assertNotEqual(calls[-1],self.controls[0]['id'])  # A fresh first pass also gets a turn.
            self.f.at+=5
            restarted.pull_launch_operations()
        self.assertTrue(projection(restarted)[0]['completed'])
        self.assertFalse(any(r['guid']==subject for r in projection(restarted)[0]['page']['promotions']))
        self.assertEqual(calls.count(self.controls[0]['id']),3)
        self.f.at=old[0]['expiresAt']
        with patch.object(restarted.worker,'call') as http:
            restarted._stage_veterans324()
            restarted.pull_launch_operations()
            http.assert_not_called()

    def test_rebound_account_with_same_handle_cannot_inherit_standing_after_restart(self):
        self.check_cross_account_display('identical-name','new-account')

    def test_restore_reconciles_durable_loss_before_serving_a_prior_sealed_page(self):
        self.controls=[dict(self.controls[0],targetGuids=self.controls[0]['targetGuids'][:1])]
        self.install(self.controls)
        self.write_verified_display()
        self.start()
        with patch.object(self.w.worker,'call',side_effect=self.answer):
            self.w.pull_launch_operations()
        disk=lambda owner: watcher.savedvars.parse_file(owner.member_checks_file)['OlympusMemberChecks']['records'][0]
        original=disk(self.w)
        guid=original['page']['promotions'][0]['guid']
        initial=self.w.member_checks_file.read_bytes()
        self.f.at+=121
        def lost(method,path,body,retries):
            self.assertEqual((method,path,body['guids'],retries),('POST',watcher.promotion_observations322.MEMBER_PATH,[guid],1))
            return True,dict(kind='members',scopeHash=body['control']['scopeHash'],snapshotId=body['snapshotId'],
                snapshotAt=body['snapshotAt'],rosterObservedAt=body['snapshotAt'],observedAt=self.f.at,
                results=[dict(guid=guid,status='non-knight',bindingWitness=self.witness(guid))])
        with patch.object(self.w.worker,'call',side_effect=lost), patch.object(self.w,'_stage_veterans324',side_effect=RuntimeError('power loss')):
            with self.assertRaisesRegex(RuntimeError,'power loss'):
                self.w.pull_promotion_observations322()
        self.assertEqual(self.w.member_checks_file.read_bytes(),initial)
        restarted=watcher.Watcher(self.w.cfg)
        write=restarted._write_projection280
        def blocked(path,*args):
            return None if path==restarted.member_checks_file else write(path,*args)
        with patch.object(restarted.worker,'call') as send, patch.object(restarted,'_write_projection280',side_effect=blocked):
            restarted.check_savedvars()
            send.assert_not_called()
        self.assertTrue(restarted.member_checks[0].running)
        self.assertIsNotNone(restarted._member_publish_retry)
        second=watcher.Watcher(self.w.cfg)
        with patch.object(second.worker,'call') as send:
            second.check_savedvars()
            send.assert_not_called()
        self.assertFalse(disk(second).get('page'))
        self.assertEqual(disk(second)['expiresAt'],original['expiresAt'])

    def test_missing_handles_and_redacted_binding_never_join_prior_standing(self):
        self.check_cross_account_display(None,None)

    def test_partial_replacement_of_strict_list_revokes_standing_and_retries(self):
        self.write_verified_display(handle=None)
        self.start()
        with patch.object(self.w.worker,'call',side_effect=self.answer):
            self.w._pull_launch_selected(self.w.member_checks[0])
        strict=self.w.strict_display_file.read_bytes()
        sealed=self.w.member_checks_file.read_bytes()
        self.assertTrue(self.w.member_checks[0].record['page']['promotions'])
        original_write=self.w._write_projection280
        def write(path,body,inputs):
            return None if path in (self.w.strict_display_file,self.w.member_checks_file) else original_write(path,body,inputs)
        with patch.object(self.w,'_write_projection280',side_effect=write):
            self.write_verified_display(owner='new-account',handle=None)
        hidden=watcher.savedvars.parse_file(self.w.promotion_standing_file)['OlympusPromotionStanding']
        self.assertEqual(self.w.strict_display_file.read_bytes(),strict)
        self.assertEqual(self.w.member_checks_file.read_bytes(),sealed)
        self.assertFalse(self.w.member_checks[0].record.get('page'))
        self.assertFalse(hidden['rows'])
        self.assertEqual(self.w._next_strict_display_pull,self.f.at+30)
        restarted=watcher.Watcher(self.w.cfg)
        with patch.object(restarted.worker,'call') as http:
            restarted.check_savedvars()
            http.assert_not_called()
        restored=watcher.savedvars.parse_file(restarted.member_checks_file)['OlympusMemberChecks']['records']
        self.assertFalse(restored[0].get('page'))
        self.assertFalse(watcher.savedvars.parse_file(restarted.promotion_standing_file)['OlympusPromotionStanding']['rows'])

    def test_fresh_323_normal_member_scan_shows_only_explicit_outcomes_and_rechecks_missing(self):
        order=self.write_verified_display()
        self.start()
        native={r['guid']:r['name'] for r in self.roster['members']}
        targets=self.controls[0]['targetGuids']
        def answer(*args,**kw):
            ok,reply=self.answer(*args,**kw)
            p=reply['page']
            p['promotions']=p['promotions'][:1]
            reasons=['below-knight','not-in-discord-server','pending-verification','verification-unknown','discord-entitlement-unknown']
            p['held']=[dict(guid=g,name=native[g],reason=r) for g,r in zip(targets[1:],reasons)]
            return ok,reply
        with patch.object(self.w.worker,'call',side_effect=answer):
            self.w._pull_launch_selected(self.w.member_checks[0])
        self.assertTrue(self.w.member_checks[0].record['completed'])
        job=self.w.state.d[watcher.promotion_observations322.STATE_KEY]['members/'+self.controls[0]['id']]
        self.assertEqual(job['pending'],list(range(5,len(targets))))

        safe=watcher.savedvars.parse_file(self.w.promotion_standing_file)['OlympusPromotionStanding']
        self.assertEqual({order[r['verifiedIndex']]:r['standing'] for r in safe['rows']},
                         dict(zip(targets[:3],['knight','non-knight','not-in-discord-server'])))
        restarted=watcher.Watcher(self.w.cfg)
        restarted.check_savedvars()
        job=restarted.state.d[watcher.promotion_observations322.STATE_KEY]['members/'+self.controls[0]['id']]
        self.assertEqual(job['pending'],list(range(5,len(targets))))

    def test_standing_retries_failed_publication_and_invalidation_on_unchanged_source(self):
        self.write_verified_display()
        self.start()
        writer=self.w._write_projection280
        fail_next=True
        def write(path,body,inputs):
            nonlocal fail_next
            if path==self.w.promotion_standing_file and fail_next:
                fail_next=False
                return None
            return writer(path,body,inputs)
        def standing():
            value=watcher.savedvars.parse_file(self.w.promotion_standing_file)['OlympusPromotionStanding']
            return value['rows'] if value else None
        with patch.object(self.w,'_write_projection280',side_effect=write):
            with patch.object(self.w.worker,'call',side_effect=self.answer) as send:
                self.w._pull_launch_selected(self.w.member_checks[0])
                self.assertEqual(send.call_count,1)
                self.assertFalse(standing())
                self.f.at+=4
                self.w.check_savedvars()
                self.assertFalse(standing())
                self.f.at+=1
                self.w.check_savedvars()
                self.assertEqual(len(standing()),20)
                self.assertEqual(send.call_count,1)
            fail_next=True
            self.w.sv_file.unlink()
            with patch.object(self.w.worker,'call') as send:
                with self.assertRaises(watcher.SavedVariablesSourceUnavailable):
                    self.w.check_savedvars()
                self.assertEqual(len(standing()),20)
                self.f.at+=5
                with self.assertRaises(watcher.SavedVariablesSourceUnavailable):
                    self.w.check_savedvars()
                self.assertIsNone(standing())
                send.assert_not_called()

    def test_rebased_partial_discards_its_cursor_and_keeps_unchanged_subject_deadline(self):
        self.roster['exportedAt'] = self.at
        self.start()
        with patch.object(self.w.worker, 'call', side_effect=self.sliced_answer(3)):
            self.w.pull_launch_operations()
        original = self.w.member_checks[0].record.copy()
        self.f.at += 10
        self.roster.update(exportedAt=self.f.at, online=2)
        with patch.object(self.w.worker, 'call', return_value=(True, dict(trusted=True, snapshot=9, members=self.roster['total']))):
            self.start()
        read = self.w.member_checks[0]
        self.assertEqual((read.record['snapshotId'], read.record['expiresAt'], read.cursor, read.record['attempts']),
                         (9, original['expiresAt'], None, 0))
        self.assertFalse(read.progress_guids)
        with patch.object(self.w.worker, 'call', side_effect=self.answer) as call:
            self.w._pull_launch_selected(read)
        self.assertEqual(call.call_count, 1)
        self.assertNotIn('cursor=', call.call_args.args[1])
        self.assertTrue(read.record['completed'])
