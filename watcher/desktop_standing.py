"""Read-only Discord observations for a strict native roster without signed promotion pages."""
from __future__ import annotations

import copy
import hmac
import json
import math

from promotion_observations322 import LIFETIME, STANDINGS

PATH = '/queue/desktop-standing?keyVersion=desktop-standing-v1'
STATE = 'desktopStanding325'
STATUS = STANDINGS | {'retry','unavailable'}
RANKS = {'initiates': 'Initiate', 'members': 'Member', 'veterans': 'Veteran'}
KINDS = {rank: kind for kind, rank in RANKS.items()}


def knight_display(payload, source, subjects, guild, realm, now):
    """Display only. Derive no recommendation from a role or the character's current rank."""
    if not source or not payload:
        return None, None
    _, epoch, actor, digest, _ = source
    if payload['displaySha256'] != digest or not epoch <= now < epoch + 600:
        return None, None
    rows = []
    deadline = epoch + 600
    for entry in payload['rows']:
        subject = subjects.get(entry['verifiedIndex'])
        if (not subject or subject[2] != RANKS.get(entry['kind']) or entry.get('characterOnly')
                or entry['standing'] not in STANDINGS or not epoch <= entry['checkedAt'] < entry['expiresAt']
                or now >= entry['expiresAt']):
            continue
        if entry['checkedAt'] > now:
            deadline = min(deadline, entry['checkedAt'])
            continue
        guid, name, rank = subject
        deadline = min(deadline, entry['expiresAt'])
        rows.append(dict(guid=guid, name=name, rank=rank, observedAt=entry['checkedAt'],
                         expiresAt=min(epoch + 600, entry['expiresAt']), status=entry['standing']))
    return dict(version=1, guild=guild, realm=realm, actorGuid=actor, snapshotAt=epoch, rows=rows), deadline


class DesktopStanding:
    def __init__(self,state,save,seal):
        self.state,self.save,self.seal=state,save,seal
        self.context=None
        self.book={}
        self.due=0

    def _tag(self,book):
        return self.seal('desktop-standing-receipts-v1|'+json.dumps(book,separators=(',',':'),sort_keys=True))

    def _save(self,book):
        record={'book':book,'tag':self._tag(book)} if book else None
        old=self.state.get(STATE)
        if old!=record:
            if record is None:
                self.state.pop(STATE,None)
            else:
                self.state[STATE]=record
            try:
                self.save()
            except Exception:
                if old is None:
                    self.state.pop(STATE,None)
                else:
                    self.state[STATE]=old
                raise
        self.book=book

    def clear(self):
        self.context=None
        self.due=0
        self._save({})

    def bind(self,source,epoch,actor,digest,targets):
        """Each target binds its verified account, display ordinal and attested native rank."""
        context=(source,epoch,actor,digest,targets)
        if context==self.context:
            return
        record=self.state.get(STATE)
        book=record.get('book') if isinstance(record,dict) else None
        if (not isinstance(book,dict) or book.get('source')!=source or book.get('epoch')!=epoch
                or not isinstance(record.get('tag'),str) or not hmac.compare_digest(record['tag'],self._tag(book))):
            book={'source':source,'epoch':epoch,'subjects':{},'next':0}
        live={w for w,_,_ in targets.values()}
        # An unrelated change in display order or fetchedAt cannot starve the
        # last members. Changed or erased bindings retire immediately.
        book={**book,'subjects':{w:r for w,r in book['subjects'].items() if w in live}}
        self._save(book)
        self.context=context
        self.due=0

    def projection(self,now):
        """Return the visible rows and the earliest accepted receipt still ahead of this clock."""
        if self.context is None:
            return None,None
        _,epoch,_,digest,targets=self.context
        if not epoch<=now<epoch+LIFETIME or self.book.get('refused'):
            return None,None
        rows=[]
        next_visibility=None
        for witness,index,kind in targets.values():
            row=self.book['subjects'].get(witness,{})
            if row.get('status') not in STANDINGS or now>=row['due']:
                continue
            if row['at']>now:
                next_visibility=min(next_visibility or row['at'],row['at'])
                continue
            entry=dict(verifiedIndex=index,kind=kind,standing=row['status'],checkedAt=row['at'],
                       expiresAt=min(epoch+LIFETIME,row['due']))
            # The viewer also independently applies its ten-minute handle limit.
            if now>=epoch+600:
                entry['characterOnly']=True
            if row.get('previous') in STANDINGS:
                entry.update(previousStanding=row['previous'],changedAt=row['changed'])
            rows.append(entry)
        payload=dict(version=1,desktopOnly=True,displaySha256=digest,rows=sorted(rows,key=lambda r:r['verifiedIndex']))
        return payload,next_visibility

    @staticmethod
    def _valid(reply,epoch,count,start,end):
        return (isinstance(reply,dict) and set(reply) in ({'snapshotAt','observedAt','results'},
                {'snapshotAt','observedAt','results','retryAfterSeconds'}) and type(reply['snapshotAt']) is int
                and reply['snapshotAt']==epoch and type(reply['observedAt']) is int
                and max(epoch,start-5)<=reply['observedAt']<=min(end+5,epoch+LIFETIME-1)
                and isinstance(reply['results'],list) and len(reply['results'])==count
                and all(isinstance(v,str) and v in STATUS for v in reply['results'])
                and ('retryAfterSeconds' not in reply or type(reply['retryAfterSeconds']) is int
                     and 1<=reply['retryAfterSeconds']<=LIFETIME))

    def tick(self,call,now,clock,current,rate):
        if self.context is None or now<self.due or now<self.book['next']:
            return False
        captured=self.context
        _,epoch,actor,_,targets=captured
        if not epoch<=now<epoch+LIFETIME:
            self.clear()
            return True
        if self.book.get('refused') or rate.cooldown_until(now):
            return False
        records=self.book['subjects']
        candidates=sorted((records.get(w,{}).get('due',0),k,g,w) for g,(w,_,k) in targets.items())
        if not candidates or candidates[0][0]>now:
            self.due=candidates[0][0] if candidates else epoch+LIFETIME
            return False
        # The Worker checks one exact native rank per request. Alternate
        # equal-deadline cohorts without adding an extra request to a turn.
        kinds=list(RANKS)
        if self.book.get('lastKind') in kinds:
            start=kinds.index(self.book['lastKind'])+1
            kinds=kinds[start:]+kinds[:start]
        earliest={k for due,k,_,_ in candidates if due==candidates[0][0]}
        kind=next(k for k in kinds if k in earliest)
        selected=[(g,w) for due,k,g,w in candidates if due<=now and k==kind][:5]
        if not current():
            self.clear()
            return True
        selected.sort()
        # Reserve this slice before I/O. Even a stopped process yields to the
        # next untouched subjects when it restarts, without applying a result.
        book={**self.book,'subjects':records.copy(),'next':now+5,'lastKind':kind}
        for _,w in selected:
            prior=records.get(w,{})
            book['subjects'][w]={**prior,'status':'retry','due':now+30}
        self._save(book)
        body=dict(actorGuid=actor,snapshotAt=epoch,targets=[dict(guid=g,bindingWitness=w) for g,w in selected])
        if kind!='members':
            body['kind']=kind
        ok,reply=call('POST',PATH,body,retries=1)
        end=math.ceil(clock())
        valid=ok and self._valid(reply,epoch,len(selected),now,end)
        if valid and 'retryAfterSeconds' in reply:
            rate.defer_role_reads(reply['retryAfterSeconds'],end)
        elif not ok and isinstance(reply,dict) and reply.get('httpStatus')==429:
            delay=reply.get('retryAfterSeconds')
            rate.defer_role_reads(delay if type(delay) is int and 1<=delay<=LIFETIME else 60,end)
        if self.context!=captured:
            return True  # An in-flight reply cannot replace a newer source/display.
        if end>=epoch+LIFETIME or not current():
            self.clear()
            return True
        book=copy.deepcopy(book)
        if not ok and isinstance(reply,dict):
            if reply.get('httpStatus') in (400,404,409,422):
                self._save({**book,'subjects':{},'refused':True})
                return True
            if reply.get('httpStatus') in (401,403):
                delay=reply.get('retryAfterSeconds')
                self._save({**book,'subjects':{},'next':end+(delay if type(delay) is int and 1<=delay<=LIFETIME else 900)})
                return True
        for i,(_,w) in enumerate(selected):
            status=reply['results'][i] if valid else 'retry'
            old=records.get(w,{})
            if status in STANDINGS:
                at=reply['observedAt']
                row=dict(status=status,at=at,due=min(epoch+LIFETIME,at+(900 if status=='non-knight' else 300)))
                if old.get('status') in STANDINGS and old['status']!=status:
                    row.update(previous=old['status'],changed=at)
                elif old.get('status')==status and 'previous' in old:
                    row.update(previous=old['previous'],changed=old['changed'])
            elif status=='unavailable':
                row=dict(status=status,due=epoch+LIFETIME)
            else:
                attempts=min(6,old.get('attempts',0)+1)
                row=dict(status='retry',attempts=attempts,due=min(epoch+LIFETIME,end+min(900,30*2**(attempts-1))))
            book['subjects'][w]=row
        self._save(book)
        return True
