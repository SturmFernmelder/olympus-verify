"""Recurring Member reads through signed envelopes, exact old receipts and real Watcher scheduling."""
import copy
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

import test_promotion_observations322 as obs
from watcher import Watcher


class RecurringTests(unittest.TestCase):
    def setUp(self):
        self.f=obs.ObservationTests()
        self.f.setUp()
        self.pair=self.f.page('members')
        self.f.now=self.f.issued+1
        self.opts=dict(kind='members',secret=self.f.secret,actor=self.f.actor,guild=self.f.guild,
                       realm=self.f.realm,prime_binding=True,roster_at=self.f.issued)

    def register(self,projection=True):
        f=self.f
        return f.queue.seed(self.pair[0],self.pair[1] if projection else None,now=f.now,**self.opts)

    def reply(self,http_statuses,bindings=None):
        f=self.f
        def response(method,path,body,retries):
            ok,reply=f.answer(lambda g:http_statuses.get(g,'non-knight'))(method,path,body,retries)
            reply['rosterObservedAt']=f.issued
            if bindings:
                for r in reply['results']:
                    if r['guid'] in bindings:
                        r['bindingWitness']=bindings[r['guid']]
            return ok,reply
        return Mock(side_effect=response)

    def rows(self):
        f=self.f
        return f.queue.standing_rows(self.pair[0],dict(zip(f.targets,range(len(f.targets)))),
            now=f.now,display_witnesses=dict.fromkeys(f.targets,'a'*64),**self.opts)

    def seed_completed(self,statuses):
        f=self.f
        self.register()
        first=self.reply(statuses)
        f.tick(first)
        f.now+=5
        f.tick(first)
        self.assertEqual(len(f.job()['results']),len(f.targets))
        self.assertNotIn('control',f.job())

    def test_absent_rejoins_knight_gains_and_losses_then_retries_without_stale_standing(self):
        f=self.f
        A,B,C=f.targets[:3]
        self.seed_completed({A:'not-in-discord-server',B:'knight'})
        f.now=f.issued+120
        updated=self.reply({A:'knight',B:'non-knight',C:'knight'})
        f.tick(updated)
        updated.assert_not_called()
        f.now+=1
        f.tick(updated)
        self.assertEqual(updated.call_args.args[2]['guids'],f.targets[:5])
        current={r['verifiedIndex']:r for r in self.rows()}
        self.assertEqual([current[i]['previousStanding'] for i in range(3)],
                         ['not-in-discord-server','knight','non-knight'])
        self.assertTrue(all(current[i]['changedAt']==f.now for i in range(3)))
        self.assertEqual(f.queue.latest_member_observations(self.pair[0],now=f.now,**self.opts)[A],('knight',f.now,'a'*64))
        # Finish the due siblings first, then fail the next genuine recheck.
        for _ in range(2):
            f.now+=5
            f.tick(updated)
        f.now=f.issued+241
        network=self.reply({A:'retry',B:'non-knight',C:'knight'})
        f.tick(network)
        self.assertNotIn(0,[r['verifiedIndex'] for r in self.rows()])
        self.assertEqual(f.queue.latest_member_observations(self.pair[0],now=f.now,**self.opts)[A],('retry',f.now,None))
        f.queue=obs.observations.ObservationQueue(f.state,f.saved)
        self.register(False)
        f.now+=31
        replacement=self.reply({A:'knight'},{A:'b'*64})
        for _ in range(4):
            f.tick(replacement)
            f.now+=5
        self.assertNotIn(0,[r['verifiedIndex'] for r in self.rows()])
        self.assertNotIn('previousStanding',f.job()['standingBindings323']['0'])

    def test_past_action_window_uses_five_and_fifteen_minutes_and_original_expiry(self):
        f=self.f
        f.now+=650
        first=f.now
        self.seed_completed(dict(zip(f.targets[:2],['knight','not-in-discord-server'])))
        immediate=self.reply({})
        f.now=first+299
        f.tick(immediate)
        immediate.assert_not_called()
        f.now+=1
        f.tick(immediate)
        self.assertEqual(immediate.call_args.args[2]['guids'],f.targets[:2])
        f.now=first+899
        f.tick(immediate)
        self.assertEqual(immediate.call_count,1)
        f.now+=1
        f.tick(immediate)
        self.assertEqual(immediate.call_args.args[2]['guids'],f.targets[2:7])
        f.now=f.issued+obs.observations.LIFETIME
        f.tick(immediate)
        self.assertEqual(immediate.call_count,2)
        self.assertNotIn(obs.observations.STATE_KEY,f.state)

    def test_legacy_119_below_knights_need_only_original_signed_source_and_rotating_reads(self):
        f=self.f
        f.targets=[f'Player-1-{i:08X}' for i in range(1,121)]
        # Exactly six authentic Member pages as in the old release. No raw
        # control, binding, new Sync, or completed projection is available.
        all_targets=f.targets[:]
        controls=[]
        jobs={}
        for offset in range(0,120,20):
            f.targets=all_targets[offset:offset+20]
            envelope,_=f.page('members')
            c=envelope['controls'][0]
            c['id']=f'{f.issued}:{offset+1}'
            c['mac']=obs.launch.selected_control_mac(f.secret,c)
            controls.append(c)
            statuses={str(i):['non-knight',f.issued,f.issued+1] for i in range(20)}
            if not offset:
                statuses['0']=['not-in-discord-server',f.issued,f.issued+1,2]
            jobs['members/'+c['id']]=dict(kind='members',scope=f.scope,issued=f.issued,snapshotId=33,
                snapshotAt=f.issued,targetsDigest=obs.launch.targets_digest276(f.targets),due=f.issued+5,
                results=statuses,pending=[])
        f.targets=all_targets
        env=dict(version=1,id=controls[0]['id'],controls=controls)
        env['mac']=obs.launch.sweep_mac(f.secret,env['id'],controls,member_checks=True)
        f.state[obs.observations.STATE_KEY]=jobs
        f.now=f.issued+1600
        f.queue.seed(env,None,now=f.now,**self.opts)
        http=self.reply({f.targets[-1]:'knight'})
        for i in range(24):
            if i==12:
                f.queue=obs.observations.ObservationQueue(f.state,f.saved)
                f.queue.seed(env,None,now=f.now,**self.opts)
            f.tick(http)
            f.now+=5
        read=[g for call in http.call_args_list for g in call.args[2]['guids']]
        self.assertCountEqual(read,f.targets)
        self.assertEqual(f.queue.latest_member_observations(env,now=f.now,**self.opts)[f.targets[-1]][0],'knight')
        f.queue.reset_member_source()
        f.now+=901
        f.tick(http)
        self.assertEqual(http.call_count,24)
        forged=copy.deepcopy(env)
        forged['controls'][0]['guid']=f.targets[-1]
        f.queue.seed(forged,None,now=f.now,**self.opts)
        f.tick(http)
        self.assertEqual(http.call_count,24)

    def test_active_automatic_page_allows_one_due_refresh_then_yields_and_manual_wins(self):
        f=self.f
        self.seed_completed({})
        http=self.reply({f.targets[0]:'knight'})
        owner=SimpleNamespace(membership_only=True,_custody_halted=False,_promotion_resume=Mock(),
            _promotion_observations=f.queue,_publish_standing323=Mock(),_capture_historical_display323=Mock(return_value=None),
            _stage_veterans324=Mock(),state=SimpleNamespace(d={}),_member_waiting=None,_sweep_waiting=None,
            launch_selected=SimpleNamespace(running=False),launch_scan=SimpleNamespace(phase='idle'),
            member_checks=[SimpleNamespace(running=True,dispatches=1,record={'expiresAt':f.issued+600})],initiate_checks=[],
            _observation_scope322=(f.scope,f.actor),_observed_sv322='current',_launch_savedvars_witness=lambda:'current',
            secret=f.secret,worker=SimpleNamespace(call=http,paused=lambda:False))
        with patch('watcher.time.time',side_effect=lambda:f.now):
            f.now=f.issued+122
            Watcher.pull_promotion_observations322(owner)
            self.assertEqual(f.queue.latest_member_observations(self.pair[0],now=f.now,**self.opts)[f.targets[0]][0],'knight')
            owner._stage_veterans324.assert_called_once()
            f.now+=5
            Watcher.pull_promotion_observations322(owner)
            http.assert_called_once()
            f.now+=25
            owner.launch_selected.running=True
            Watcher.pull_promotion_observations322(owner)
            http.assert_called_once()
            owner.launch_selected.running=False
            Watcher.pull_promotion_observations322(owner)
            self.assertEqual(http.call_count,2)

    def test_paced_restart_changed_source_and_worker_refusal(self):
        f=self.f
        self.seed_completed({})
        f.now=f.issued+121
        slow=self.reply({})
        at=f.now
        def limited(*args,**kwargs):
            ok,body=slow(*args,**kwargs)
            body['retryAfterSeconds']=75
            return ok,body
        f.queue.tick(limited,scope_hash=f.scope,secret=f.secret,actor=f.actor,now=at,
                     source_current=Mock(side_effect=[True,False]))
        self.assertEqual(f.queue.cooldown_until(at),at+75)
        self.assertTrue(all(r[2]<at for r in f.job()['results'].values()))
        f.queue=obs.observations.ObservationQueue(f.state,f.saved)
        self.register(False)
        denial=Mock(return_value=(False,{'httpStatus':409}))
        f.now+=74
        f.tick(denial)
        denial.assert_not_called()
        f.now+=1
        f.tick(denial)
        self.assertTrue(all(r[0]=='unavailable' for r in f.job()['results'].values()))
        self.assertFalse(self.rows())
        f.now+=600
        self.register(False)
        f.tick(denial)
        denial.assert_called_once()
