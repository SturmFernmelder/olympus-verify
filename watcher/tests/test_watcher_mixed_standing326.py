"""Real signed Member pages share desktop standing with separately witnessed roster Members."""
import hashlib
import unittest
from unittest.mock import patch

import test_member_checks314 as member
from desktop_standing import PATH as DESKTOP
from promotion_observations322 import MEMBER_PATH as SIGNED

watcher=member.watcher


class MixedStandingTests(unittest.TestCase):
    def setUp(self):
        self.t=member.MemberChecks314()
        self.t.setUp()
        self.addCleanup(self.t.doCleanups)
        self.w,self.f,self.roster=self.t.w,self.t.f,self.t.roster
        self.roster['exportedAt']=self.t.at
        self.calls=[]

    def add_members(self,count):
        for i in range(count):
            self.roster['members'].append(dict(self.roster['members'][1],guid=f'Player-2-{10000+i:08X}',
                                               name=f'Other Member {i}'))
        self.roster['total']=len(self.roster['members'])

    def native(self,page):
        names={row['guid']:row['name'] for row in self.roster['members']}
        def result(*args,**kwargs):
            ok,reply=self.t.answer(*args,**kwargs)
            for row in reply['page']['promotions']:
                row['name']=row['intent']['name']=names[row['guid']]
            return ok,reply
        with patch.object(self.w.worker,'call',side_effect=result) as http:
            self.w._pull_launch_selected(self.w.member_checks[page])
        http.assert_called_once()
        self.assertTrue(self.w.member_checks[page].record['completed'])

    def poll(self,*,delay=0,hook=None):
        self.f.at+=delay
        def respond(method,path,body,retries):
            self.assertEqual((method,retries),('POST',1))
            if path==DESKTOP:
                targets=[row['guid'] for row in body['targets']]
                self.assertEqual(body['snapshotAt'],self.roster['exportedAt'])
                self.calls.append((path,targets))
                if hook:
                    return hook(body)
                return True,dict(snapshotAt=body['snapshotAt'],observedAt=self.f.at,results=['knight']*len(targets))
            self.assertEqual(path,SIGNED)
            guids=body['guids']
            self.calls.append((path,guids))
            return True,dict(scopeHash=body['control']['scopeHash'],kind='members',snapshotId=body['snapshotId'],
                snapshotAt=body['snapshotAt'],rosterObservedAt=body['snapshotAt'],observedAt=self.f.at,
                results=[dict(guid=g,status='knight',bindingWitness=self.t.witness(g)) for g in guids])
        with patch.object(self.w.worker,'call',side_effect=respond) as http:
            self.w.check_savedvars()
            self.w.pull_promotion_observations322()
        self.assertLessEqual(http.call_count,1)
        return http.call_count

    def page(self):
        return watcher.savedvars.parse_file(self.w.promotion_standing_file)['OlympusPromotionStanding']

    def test_superseded_twenty_yield_to_desktop_while_current_signed_member_is_staged(self):
        self.t.start()
        self.t.write_verified_display()
        self.native(0)
        self.f.at+=15
        self.roster['exportedAt']=self.f.at
        self.t.start()
        order=self.t.write_verified_display()
        self.native(1)
        self.assertNotEqual(self.w.member_checks[0].record['snapshotAt'],self.roster['exportedAt'])
        self.assertEqual(self.w.member_checks[1].record['snapshotAt'],self.roster['exportedAt'])
        signed=self.t.controls[1]['targetGuids'][0]
        expected=set(self.t.controls[0]['targetGuids'])
        self.assertEqual(set(self.w._desktop_standing325.context[-1]),expected)
        native_before=self.w.member_checks_file.read_bytes()
        for _ in range(4):
            self.assertEqual(self.poll(delay=5),1)
        self.assertEqual({g for path,targets in self.calls for g in targets if path==DESKTOP},expected)
        self.assertEqual(self.w.member_checks_file.read_bytes(),native_before)
        result=self.page()
        self.assertNotIn('desktopOnly',result)
        self.assertEqual(result['memberChecksSha256'],hashlib.sha256(native_before).hexdigest())
        rows={order[r['verifiedIndex']]:r for r in result['rows']}
        self.assertEqual(len(rows),len(result['rows']))
        self.assertEqual(set(rows),expected|{signed})
        self.assertIn('stagedUntil',rows[signed])
        self.assertNotIn('desktopOnly',rows[signed])
        self.assertTrue(all(rows[g].get('desktopOnly') is True and 'stagedUntil' not in rows[g] for g in expected))

    def test_active_signed_and_desktop_share_jittered_turns_and_resume_a_provider_cooldown(self):
        self.add_members(25)
        self.t.start()
        self.t.write_verified_display()
        self.native(0)
        self.assertTrue(self.w.member_checks[1].running)
        signed=set(self.t.controls[0]['targetGuids'])
        desktop=set(self.w._desktop_standing325.context[-1])
        self.assertEqual(len(desktop),25)
        self.assertFalse(signed & desktop)
        self.assertEqual(self.poll(delay=121),1)
        self.assertEqual(self.poll(delay=31),1)
        self.assertEqual(self.poll(delay=33),1)
        self.assertEqual(self.poll(delay=32,hook=lambda _:(False,{'httpStatus':429,'retryAfterSeconds':90})),1)
        self.assertEqual([path for path,_ in self.calls],[SIGNED,DESKTOP,SIGNED,DESKTOP])
        self.w=watcher.Watcher(self.w.cfg)
        self.w.check_savedvars()
        self.assertEqual(self.poll(delay=89),0)
        self.assertEqual(self.poll(delay=1),1)
        self.assertEqual(self.calls[-1][0],SIGNED)
        self.assertTrue(all(set(guids)<= (desktop if path==DESKTOP else signed) for path,guids in self.calls))

    def test_relinked_subject_withdraws_old_native_intent_and_keeps_new_desktop_receipt_separate(self):
        self.t.start()
        order=self.t.write_verified_display()
        self.native(0)
        target=self.t.controls[0]['targetGuids'][0]
        index=order.index(target)
        prior=next(r for r in self.page()['rows'] if r['verifiedIndex']==index)
        self.assertIn('stagedUntil',prior)
        self.f.at+=31
        self.t.write_verified_display(owner={target:'replacement'})
        native=self.w.member_checks_file.read_bytes()
        self.assertIsNone(self.w.member_checks[0].record['page'])
        self.assertFalse(any(r['verifiedIndex']==index for r in self.page()['rows']))
        checked=self.f.at+3
        self.assertEqual(self.poll(hook=lambda body:(True,dict(snapshotAt=body['snapshotAt'],observedAt=checked,
                                                             results=['knight']))),1)
        self.assertEqual(self.calls,[(DESKTOP,[target])])
        self.assertFalse(any(r['verifiedIndex']==index for r in self.page()['rows']))
        self.f.at=checked
        self.w.check_savedvars()
        row=next(r for r in self.page()['rows'] if r['verifiedIndex']==index)
        self.assertTrue(row['desktopOnly'])
        self.assertEqual(row['checkedAt'],checked)
        self.assertNotIn('stagedUntil',row)
        self.assertEqual(native,self.w.member_checks_file.read_bytes())
