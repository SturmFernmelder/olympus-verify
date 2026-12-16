"""Officer-only read fallback with a complete native roster and authenticated v3 roster display."""
import json
import unittest
from unittest.mock import patch

import test_member_checks314 as member
from desktop_standing import PATH,STATE

watcher=member.watcher


class DesktopTests(unittest.TestCase):
    def setUp(self):
        self.fixture=member.MemberChecks314()
        self.fixture.setUp()
        self.addCleanup(self.fixture.doCleanups)
        self.w,self.f,self.roster=self.fixture.w,self.fixture.f,self.fixture.roster
        self.f.db.pop('memberPromotionChecks')
        self.f.db.pop('primeInitiateChecks',None)
        self.fixture.start()

    def display(self,w=None,**kwargs):
        return self.fixture.write_verified_display(watcher_instance=w or self.w,**kwargs)

    def poll(self,w=None,states=None,hook=None):
        w=w or self.w
        def respond(method,path,body,retries):
            self.assertEqual((method,path,retries),('POST',PATH,1))
            self.assertEqual(set(body),{'snapshotAt','actorGuid','targets'})
            self.assertEqual(body['actorGuid'],self.roster['nativeScopeBinding']['observerGuid'])
            self.assertEqual(body['snapshotAt'],self.roster['exportedAt'])
            targets=body['targets']
            self.assertTrue(1<=len(targets)<=5)
            self.assertEqual([r['guid'] for r in targets],sorted({r['guid'] for r in targets}))
            self.assertTrue(all(set(r)=={'guid','bindingWitness'} for r in targets))
            if hook:
                return hook(body)
            return True,dict(snapshotAt=body['snapshotAt'],observedAt=self.f.at,
                             results=[(states or {}).get(r['guid'],'non-knight') for r in targets])
        with patch.object(w.worker,'call',side_effect=respond) as http,patch.object(w,'_stage_veterans324') as stage:
            w.pull_promotion_observations322()
        stage.assert_not_called()
        return [r['guid'] for call in http.call_args_list for r in call.args[2]['targets']]

    def read(self,w=None):
        return watcher.savedvars.parse_file((w or self.w).promotion_standing_file)['OlympusPromotionStanding']

    def check_future_receipt(self,offset,arrival):
        members=[row['guid'] for row in self.roster['members'][1:]]
        self.display(owner={g:None for g in members[1:]})
        at=self.f.at
        self.f.at+=arrival
        def ahead(body):
            return True,dict(snapshotAt=body['snapshotAt'],observedAt=at+offset,results=['knight'])
        self.assertEqual(self.poll(hook=ahead),members[:1])
        self.assertFalse(self.read()['rows'])
        self.assertEqual(self.w._standing_retry_at323,at+offset)
        for elapsed in range(1,offset+1):
            self.f.at=at+elapsed
            self.w.check_savedvars()
            self.assertFalse(self.poll())
            rows=self.read()['rows']
            if elapsed<offset:
                self.assertFalse(rows)
            else:
                self.assertEqual([(r['verifiedIndex'],r['standing'],r['checkedAt']) for r in rows],[(0,'knight',at+offset)])
        self.assertIsNone(self.w._standing_retry_at323)

    def test_one_future_dated_receipt_appears_at_its_time_without_a_second_read(self):
        self.check_future_receipt(3,0)

    def test_fractional_worker_arrival_uses_original_checked_second(self):
        # Receipt admission rounds the response time up to the next integer second.
        self.check_future_receipt(6,0.25)

    def test_completed_signed_pages_from_nearby_epoch_yield_without_another_sync(self):
        t=self.fixture
        t.controls=[dict(t.controls[0],targetGuids=t.controls[0]['targetGuids'][:4])]
        t.install(t.controls)
        t.start()
        self.display()
        with patch.object(self.w.worker,'call',side_effect=t.answer) as first:
            self.w.pull_launch_operations()
        first.assert_called_once()
        old=self.roster['exportedAt']
        self.f.at+=15
        self.roster['exportedAt']=self.f.at
        t.start()
        self.display()
        cutoff=min(t.controls[0]['observedAt'],self.roster['exportedAt'])+600
        self.assertEqual(self.roster['exportedAt']-old,16)
        self.f.at=cutoff-1
        self.w.check_savedvars()
        self.assertFalse(self.w._signed_standing_source325())
        self.assertEqual(len(self.poll()),5)
        self.f.at=cutoff
        self.w.check_savedvars()
        self.assertFalse(self.w._signed_standing_source325())
        self.assertTrue(self.read()['desktopOnly'])

    def test_original_748_rows_452_verified_members_progress_and_restart_without_sync(self):
        members=self.roster['members']
        while len(members)<748:
            i=len(members)
            m=dict(members[1],guid='Player-1-'+format(20000+i,'08X'),name='Synthetic '+str(i))
            if i>452:
                m.update(rank='Initiate',rankIndex=9)
            members.append(m)
        self.roster['total']=len(members)
        self.f.at+=3
        self.roster['exportedAt']=self.f.at
        self.fixture.start()
        # A genuine strict-v3 response may arrive after the handle / action window.
        self.f.at+=701
        # The original 452-account case has no binding witnesses for its
        # other ranks. Witnessed Initiates now receive their own reads.
        order=self.display(owner={row['guid']: None for row in members if row['rank']=='Initiate'})
        self.assertEqual(len(self.w._desktop_standing325.context[-1]),452)
        actual=set()
        w=self.w
        for i in range(91):
            if i==44:
                w=watcher.Watcher(self.w.cfg)
                w.check_savedvars()
            self.f.at+=5
            read=self.poll(w)
            self.assertFalse(actual.intersection(read))
            actual.update(read)
        self.assertEqual(actual,set(order[:452]))
        safe=self.read(w)
        self.assertTrue(safe['desktopOnly'])
        self.assertNotIn('memberChecksSha256',safe)
        self.assertEqual({r['verifiedIndex'] for r in safe['rows']},set(range(452)))
        self.assertTrue(all(r['characterOnly'] and r['standing']=='non-knight' and 'stagedUntil' not in r for r in safe['rows']))
        self.assertNotIn('Player-',json.dumps(w.state.d[STATE]))
        self.assertFalse(w.member_checks)

    def test_redaction_rebound_binding_stale_display_and_changed_native_after_post(self):
        order=self.display()
        self.poll()
        checked=self.read()['rows']
        self.assertEqual(len(checked),5)
        index=checked[0]['verifiedIndex']
        subject=order[index]
        self.display(owner={subject:'different'})
        self.assertNotIn(index,[r['verifiedIndex'] for r in self.read()['rows']])
        self.display(owner={subject:None})
        self.assertNotIn(subject,self.w._desktop_standing325.context[-1])
        self.f.at+=5
        def race(body):
            self.w.strict_display_file.write_text('OlympusVerifyLists=nil\n',encoding='utf-8')
            return True,dict(snapshotAt=body['snapshotAt'],observedAt=self.f.at,results=['knight']*len(body['targets']))
        self.poll(hook=race)
        self.assertIsNone(self.read())
        self.assertNotIn(STATE,self.w.state.d)

    def test_authenticated_refusal_withdraws_prior_group_and_cannot_resume_on_restart(self):
        self.display()
        self.poll()
        self.assertTrue(self.read()['rows'])
        self.f.at+=5
        self.poll(hook=lambda _:(False,{'httpStatus':409}))
        self.assertIsNone(self.read())
        after=watcher.Watcher(self.w.cfg)
        after.check_savedvars()
        self.f.at+=901
        self.assertFalse(self.poll(after))
        self.assertTrue(after.state.d[STATE]['book']['refused'])

    def test_backoff_rate_limit_expiration_and_mutated_private_receipts(self):
        self.display()
        self.poll(hook=lambda _:(False,{'httpStatus':429,'retryAfterSeconds':90}))
        self.assertFalse(self.read()['rows'])
        after=watcher.Watcher(self.w.cfg)
        after.check_savedvars()
        self.f.at+=89
        self.assertFalse(self.poll(after))
        self.f.at+=1
        self.assertTrue(self.poll(after))
        book=after.state.d[STATE]['book']
        next(r for r in book['subjects'].values() if 'at' in r)['status']='knight'
        after.state.save()
        again=watcher.Watcher(after.cfg)
        again.check_savedvars()
        self.assertFalse(self.read(again)['rows'])
        self.f.at=self.roster['exportedAt']+86400
        self.assertFalse(self.poll(again))
        self.assertNotIn(STATE,again.state.d)

    def test_valid_signed_member_cohort_suppresses_desktop_only(self):
        self.display()
        self.poll()
        self.fixture.install(self.fixture.controls)
        self.f.write()
        self.w.check_savedvars()
        self.assertTrue(self.w._promotion_observations.member_source)
        self.assertIsNone(self.w._desktop_standing325.context)
        self.assertNotIn(STATE,self.w.state.d)

    def test_older_signed_controls_do_not_suppress_a_different_current_roster(self):
        self.fixture.install(self.fixture.controls)
        self.f.at+=720
        self.roster['exportedAt']=self.f.at
        self.fixture.start()
        self.display()
        self.assertFalse(self.w._signed_standing_source325())
        self.assertTrue(self.w._desktop_standing325.context)
        self.poll()
        self.assertTrue(self.read()['desktopOnly'])

    def test_rejoin_gain_loss_and_ambiguous_reply_keep_each_member_separate(self):
        order=self.display()
        first=sorted(order)[:3]
        initial=self.f.at
        self.poll(states={first[0]:'not-in-discord-server',first[1]:'knight'})
        for _ in range(4):
            self.f.at+=5
            self.poll()
        self.f.at=initial+300
        self.poll(states={first[0]:'knight',first[1]:'non-knight'})
        rows={order[r['verifiedIndex']]:r for r in self.read()['rows']}
        self.assertEqual((rows[first[0]]['previousStanding'],rows[first[0]]['standing']),('not-in-discord-server','knight'))
        self.assertEqual((rows[first[1]]['previousStanding'],rows[first[1]]['standing']),('knight','non-knight'))
        self.f.at+=300
        self.poll(states={first[0]:'retry'})
        self.assertNotIn(first[0],[order[r['verifiedIndex']] for r in self.read()['rows']])
        self.assertIn(first[1],[order[r['verifiedIndex']] for r in self.read()['rows']])
        self.f.at=initial+900
        self.poll(states={first[2]:'knight'})
        acquired=next(r for r in self.read()['rows'] if order[r['verifiedIndex']]==first[2])
        self.assertEqual((acquired['previousStanding'],acquired['standing']),('non-knight','knight'))
        self.assertNotIn('stagedUntil',acquired)
