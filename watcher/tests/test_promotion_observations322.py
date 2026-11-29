import copy
import hashlib
import json
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import launch_operations229 as launch
import promotion_observations322 as observations


class ObservationTests(unittest.TestCase):
    def setUp(self):
        self.state, self.saved = {}, Mock()
        self.queue = observations.ObservationQueue(self.state, self.saved)
        self.issued = 1795960810
        self.now = self.issued + 700
        self.guild = 'OLYMPUS PRIME'
        self.realm = launch.PRIME_REALM_LABEL
        self.scope = hashlib.sha256(f'native-scope|1|{self.guild}|{self.realm}'.encode()).hexdigest()[:16]
        self.secret = 'synthetic-observation-fixture'
        self.actor = 'Player-1-0000AAAA'
        self.targets = [f'Player-1-{i:08X}' for i in range(1, 13)]

    def page(self, kind='initiates', version=None):
        v = version or (5 if kind == 'initiates' else 7)
        control = dict(version=v, id=f'{self.issued}:3', scopeHash=self.scope, observedAt=self.issued,
                       action={4:'select-directive',5:launch.PRIME_INITIATE_ACTION,7:launch.PRIME_MEMBERS_ACTION}[v],
                       targetGuids=self.targets[:], guid=self.actor, confirmations='[]')
        control['mac'] = launch.selected_control_mac(self.secret, control)
        env = dict(version=1, id=control['id'], controls=[control])
        env['mac'] = launch.sweep_mac(self.secret, env['id'], [control], member_checks=kind=='members')
        record = dict(version=2, protocol=launch.DIRECTIVE_PROTOCOL, controlId=control['id'],
                      scopeHash=self.scope, actorGuid=self.actor, confirmations='[]', startedAt=self.issued,
                      observedAt=self.issued, running=False, completed=False, snapshotId=33,
                      snapshotAt=self.issued, expiresAt=self.issued+600, stoppedReason='launch-read-window-exhausted',
                      coverageKind='selected-guids', targetGuids=self.targets[:], coveredGuids=[],
                      targetsDigest=launch.targets_digest276(self.targets))
        return env, dict(id=env['id'],version=1,records=[record])

    def seed(self, pair, kind='initiates'):
        return self.queue.seed(*pair, kind=kind, now=self.now, secret=self.secret, actor=self.actor,
                               guild=self.guild, realm=self.realm, prime_binding=pair[0]['controls'][0]['version']!=4)

    def tick(self, call, scope=None):
        return self.queue.tick(call, now=self.now, scope_hash=self.scope if scope is None else scope,
                               secret=self.secret, actor=self.actor)

    def answer(self, f=lambda _: 'non-knight'):
        def http(method,path,body,retries):
            self.assertEqual((method,path,retries),('POST', observations.MEMBER_PATH if body['kind']=='members' else observations.PATH, 1))
            expected={'kind','snapshotId','snapshotAt','control','guids'}
            if body['control']['version']==4:
                expected.add('sweep')
                self.assertTrue(observations._named_sweep(body['sweep'],body['control'],body['kind'],self.secret))
            self.assertEqual(set(body),expected)
            self.assertLessEqual(len(body['guids']),10)
            self.assertEqual(body['control']['observedAt'], self.issued)
            self.assertEqual(body['guids'], sorted(set(body['guids'])))
            return True,dict(kind=body['kind'],snapshotId=33,snapshotAt=self.issued,scopeHash=self.scope,
                             rosterObservedAt=self.issued+1,observedAt=self.now,
                             results=[dict(guid=g,status=f(g),**({'bindingWitness':'a'*64} if body['kind']=='members' and f(g) in observations.STANDINGS else {}))
                                      for g in reversed(body['guids'])])
        return http

    def job(self):
        return next(iter(self.state[observations.STATE_KEY].values()))

    def test_restart_after_legacy_expiry_preserves_exact_observations_without_action_records(self):
        pair = self.page('members')
        self.assertTrue(self.seed(pair, 'members'))
        self.assertFalse(self.seed(pair, 'members'))
        self.queue = observations.ObservationQueue(self.state,self.saved)
        self.assertTrue(self.tick(self.answer(lambda g: 'unavailable' if g==self.targets[0] else 'knight')))
        self.assertEqual(self.job()['results']['0'],['unavailable',self.issued+1,self.now,2])
        self.assertEqual(self.job()['pending'],[10,11])
        self.now += 5
        self.queue = observations.ObservationQueue(self.state,self.saved)
        self.assertTrue(self.tick(self.answer()))
        done = self.job()
        self.assertEqual(len(done['results']),12)
        self.assertEqual(done['issued'],self.issued)
        self.assertNotIn('control',done)
        self.assertNotIn('Player-',json.dumps(done))
        self.assertFalse(self.seed(pair,'members'))
        self.assertEqual(self.saved.call_count,3)

    def test_legacy_named_realm_signed_sweeps_and_no_automatic_continuation_authority(self):
        for kind in ('initiates','members'):
            pair=self.page(kind,4)
            self.assertTrue(self.seed(pair,kind))
        env,p=self.page('members')
        env['controls'][0]['confirmations']='[{"token":"synthetic"}]'
        self.assertFalse(self.seed((env,p),'members'))
        self.assertEqual(len(self.state[observations.STATE_KEY]),2)

    def test_named_manual_page_or_wrong_lane_mac_cannot_run_after_restart(self):
        self.targets=self.targets[:1]
        pair=self.page('members',4)
        self.seed(pair,'members')
        proofs=self.state.pop(observations.SWEEPS_KEY)
        self.job().pop('sweepMac')
        self.queue=observations.ObservationQueue(self.state,self.saved)
        http=Mock(side_effect=self.answer())
        self.assertTrue(self.tick(http))
        http.assert_not_called()
        self.assertTrue(self.seed(pair,'members'))
        proof=next(iter(self.state[observations.SWEEPS_KEY].values()))
        wrong_lane=self.page('initiates',4)[0]['mac']
        self.assertNotEqual(proof['mac'],wrong_lane)
        proof['mac']=wrong_lane
        self.now+=61
        self.assertTrue(self.tick(http))
        http.assert_not_called()
        self.assertTrue(self.seed(pair,'members'))
        self.now+=61
        self.assertTrue(self.tick(http))
        http.assert_called_once()
        self.assertEqual(http.call_args.args[2]['sweep'],next(iter(proofs.values())))
        self.assertNotIn(observations.SWEEPS_KEY,self.state)

    def test_forged_snapshots_identity_target_or_control_refused(self):
        for key,val in [('scopeHash','1'*16),('actorGuid',self.targets[0]),('targetGuids',self.targets[::-1]),
                        ('targetsDigest','0'*64),('observedAt',self.issued-1),('controlId','other'),
                        ('snapshotAt',self.issued-observations.LIFETIME),('completed',True)]:
            with self.subTest(key=key):
                env,p=self.page()
                p['records'][0][key]=val
                self.assertFalse(self.seed((env,p)))
        env,p=self.page()
        env['mac']='0'*32
        self.assertFalse(self.seed((env,p)))
        self.now=self.issued+observations.LIFETIME
        self.assertFalse(self.seed(self.page()))
        self.assertFalse(self.state)

    def test_ongoing_native_page_finishes_normally_or_is_explicitly_stopped(self):
        for disposition in ('complete','operator-stopped'):
            self.now=self.issued
            env,p=self.page()
            record=p['records'][0]
            record.update(running=True,stoppedReason=None)
            self.assertTrue(self.seed((env,p)))
            http=Mock()
            self.assertFalse(self.tick(http))
            self.now+=7
            record.update(running=False,completed=disposition=='complete',stoppedReason=disposition)
            if record['completed']:
                record['coveredGuids']=self.targets[:]
            self.assertTrue(self.seed((env,p)))
            self.assertFalse(self.state)
            http.assert_not_called()

    def test_budget_hold_is_due_early_and_retry_does_not_starve_the_tail(self):
        self.now=self.issued
        env,p=self.page()
        record=p['records'][0]
        record.update(running=True,stoppedReason=None)
        self.seed((env,p))
        record.update(running=False,stoppedReason='native-roster-changed-or-expired')
        self.now+=1
        self.assertTrue(self.seed((env,p)))
        self.tick(self.answer(lambda g:'retry'))
        self.assertEqual(self.job()['pending'][:2],[10,11])
        self.now+=5
        self.tick(self.answer())
        self.assertIn('11',self.job()['results'])

    def test_completed_transport_with_one_failed_lookup_only_reads_that_subject(self):
        env,p=self.page()
        r=p['records'][0]
        r.update(completed=True,stoppedReason=None,coveredGuids=self.targets[:],page={'held':[
            {'guid':self.targets[2],'reason':'discord-entitlement-unknown'},
            {'guid':self.targets[4],'reason':'unverified-initiate'}]})
        self.assertTrue(self.seed((env,p)))
        self.assertEqual(self.job()['pending'],[2])
        http=Mock(side_effect=self.answer())
        self.tick(http)
        self.assertEqual(http.call_args.args[2]['guids'],[self.targets[2]])
        self.assertEqual(set(self.job()['results']),{'2'})

    def test_progressive_retry_backoff_per_subject_survives_restart_and_yields_to_siblings(self):
        self.seed(self.page('members'),'members')
        target=self.targets[0]
        http=Mock(side_effect=self.answer(lambda g:'retry' if g==target else 'knight'))
        self.tick(http)
        self.now+=5
        self.tick(http)
        self.assertEqual(http.call_args.args[2]['guids'],self.targets[10:])
        self.assertEqual(self.job()['pending'],[0])
        self.queue=observations.ObservationQueue(self.state,self.saved)
        self.now+=24
        self.tick(http)
        self.assertEqual(http.call_count,2)
        for delay in (60,120,240,480,900,900):
            self.now=self.job()['due']
            self.tick(http)
            self.assertEqual(http.call_args.args[2]['guids'],[target])
            self.assertEqual(self.job()['due']-self.now,delay)
        self.now=self.issued+observations.LIFETIME
        before=http.call_count
        self.tick(http)
        self.assertEqual(http.call_count,before)
        self.assertFalse(self.state)

    def test_legacy_missing_projection_migration_rejects_wrong_sources_and_new_generic_unavailable_is_terminal(self):
        env,display=self.page('members')
        self.seed((env,display),'members')
        job=self.job()
        job.pop('control')
        job.update(pending=[],results={'1':['unavailable',self.issued,self.issued+1]})
        def migrate(e=env,stamp=None):
            return self.queue.seed(e,None,kind='members',now=self.now,secret=self.secret,actor=self.actor,
                                   guild=self.guild,realm=self.realm,prime_binding=True,roster_at=stamp)
        self.assertFalse(migrate(stamp=self.issued+1))
        forged=copy.deepcopy(env)
        forged['controls'][0]['targetGuids'].reverse()
        self.assertFalse(migrate(forged,self.issued))
        job['targetsDigest']='0'*64
        self.assertFalse(migrate(stamp=self.issued))
        job['targetsDigest']=launch.targets_digest276(self.targets)
        self.assertTrue(migrate(stamp=self.issued))
        self.assertEqual(self.job()['pending'],[1])
        self.tick(self.answer(lambda _g:'unavailable'))
        self.assertFalse(self.job()['pending'])
        self.assertFalse(migrate(stamp=self.issued))
        self.assertFalse(self.seed((env,display),'members'))

    def test_absence_view_requires_v2_provenance_original_ordinal_and_matching_epoch(self):
        env,p=self.page('members')
        self.seed((env,p),'members')
        self.tick(self.answer(lambda _:'not-in-discord-server'))
        def rows():
            return self.queue.standing_rows(env,{self.targets[0]:0},secret=self.secret,actor=self.actor,
                guild=self.guild,realm=self.realm,prime_binding=True,kind='members',roster_at=self.issued+1,now=self.now,
                display_witnesses={self.targets[0]:'a'*64})
        self.assertEqual(len(rows()),1)
        row=self.job()['results']['0']
        row[1]+=1
        self.assertFalse(rows())
        row[1]-=1
        row.pop()
        self.assertFalse(rows())
        row.append(2.0)
        self.assertFalse(rows())

    def test_malformed_return_or_wrong_scope_cannot_complete_a_member(self):
        self.seed(self.page())
        def invalid(method,path,body,retries):
            ok,reply=self.answer()(method,path,body,retries)
            reply['results'][2] = reply['results'][0]
            return ok,reply
        self.tick(invalid)
        self.assertEqual(self.job()['results'],{})
        self.now+=30
        http=Mock()
        self.assertTrue(self.tick(http,'other-scope'))
        http.assert_not_called()
        self.assertFalse(self.state)

    def test_server_cooldown_survives_restart_and_absolute_lifetime_purges(self):
        self.seed(self.page())
        self.tick(lambda *a,**kw:(False,{'httpStatus':429,'retryAfterSeconds':80}))
        self.queue=observations.ObservationQueue(self.state,self.saved)
        self.now+=79
        http=Mock()
        self.assertFalse(self.tick(http))
        self.now=self.issued+observations.LIFETIME
        self.assertTrue(self.tick(http))
        self.assertFalse(self.state)
        http.assert_not_called()

    def test_modified_persisted_control_never_leaves_the_watcher(self):
        self.seed(self.page())
        self.job()['control']['targetGuids'][0]='Player-1-0000FFFF'
        http=Mock()
        self.assertTrue(self.tick(http))
        self.assertFalse(self.state)
        http.assert_not_called()

    def test_partial_discord_429_is_global_across_kinds_and_survives_restart(self):
        self.seed(self.page())
        self.seed(self.page('members'),'members')
        def mixed(method,path,body,retries):
            ok,result=self.answer(lambda g:'retry' if g==self.targets[1] else 'non-knight')(method,path,body,retries)
            result['retryAfterSeconds']=90
            return ok,result
        self.tick(mixed)
        self.assertEqual(self.state[observations.COOLDOWN_KEY],self.now+90)
        self.assertEqual(len(self.job()['results']),9)
        self.queue=observations.ObservationQueue(self.state,self.saved)
        http=Mock(side_effect=self.answer())
        self.now+=89
        self.assertFalse(self.tick(http))
        http.assert_not_called()
        self.now+=1
        self.assertTrue(self.tick(http))
        self.assertEqual(http.call_args.args[2]['kind'],'members')

    def test_reporting_and_offline_expiry_use_aggregates_only(self):
        messages=[]
        self.queue=observations.ObservationQueue(self.state,self.saved,messages.append)
        self.seed(self.page())
        states=dict(zip(self.targets,['unavailable','pending-verification','unverified','non-knight']))
        self.tick(self.answer(lambda g:states.get(g,'knight')))
        self.assertEqual(len(messages),2)
        self.assertIn('9 checked (6 Knight+, 1 below Knight, 0 outside the Discord server, 1 unverified, 1 pending verification)',messages[-1])
        self.assertIn('1 changed or unavailable, 2 pending',messages[-1])
        self.assertEqual(self.job()['results']['1'][0],'pending-verification')
        self.assertNotIn('Player-',str(messages))
        self.assertNotIn(self.scope,str(messages))
        self.now=self.issued+observations.LIFETIME
        self.assertTrue(self.queue.expire(self.now))
        self.assertFalse(self.state)

    def test_failed_durable_save_rolls_back_and_retries_only_the_read(self):
        self.seed(self.page())
        original=copy.deepcopy(self.state)
        self.saved.side_effect=OSError('disk unavailable')
        with self.assertRaises(OSError):
            self.tick(self.answer())
        self.assertEqual(self.state,original)

    def test_full_savedvariables_witness_only_read_immediately_before_a_due_http_slice(self):
        from watcher import Watcher
        witness = Mock(return_value='changed')
        http = Mock(side_effect=self.answer())
        owner = SimpleNamespace(membership_only=True, _custody_halted=False, _promotion_resume=Mock(),
                                _promotion_observations=self.queue, _publish_standing323=Mock(), _capture_historical_display323=Mock(),
                                _stage_veterans324=Mock(),
                                state=SimpleNamespace(d={'outbox':[]}),
                                launch_selected=SimpleNamespace(running=False), launch_scan=SimpleNamespace(phase='idle'),
                                _member_waiting=None, _sweep_waiting=None, member_checks=[], initiate_checks=[],
                                _observation_scope322=(self.scope,self.actor), _observed_sv322='original',
                                _launch_savedvars_witness=witness, secret=self.secret,
                                worker=SimpleNamespace(call=http,paused=lambda:False))
        def poll():
            Watcher.pull_promotion_observations322(owner)
        with patch('watcher.time.time',side_effect=lambda:self.now):
            poll()
            self.targets=self.targets[:1]
            self.seed(self.page())
            self.state[observations.COOLDOWN_KEY]=self.now+10
            poll()
            witness.assert_not_called()
            self.now+=10
            poll()
            witness.assert_called_once()
            http.assert_not_called()
            poll()
            witness.assert_called_once()
            self.now+=5
            witness.return_value='original'
            poll()
            self.assertEqual(witness.call_count,2)
            http.assert_called_once()
            self.now+=10
            poll()
            self.assertEqual(witness.call_count,2)
            self.assertFalse(self.job()['pending'])


if __name__ == '__main__':
    unittest.main()
