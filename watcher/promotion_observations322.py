"""Read-only follow-up for unfinished officer checks. Never supplies promotion authority."""
from __future__ import annotations

import copy
import math
import hmac
import re

import launch_operations229 as launch

PATH = '/queue/promotion-observations?keyVersion=promotion-observations-v2'
MEMBER_PATH = PATH + '&standingBindings=1'
STATE_KEY = 'promotionObservations322'
COOLDOWN_KEY = 'promotionObservationRetryAt322'
LAST_RECURRING_READ = 'promotionStandingReadAt324'
SWEEPS_KEY = 'promotionObservationSweeps322'
LIFETIME = 86400
MAX_JOBS = 2048
MAX_BATCH = 10
REFRESH_BATCH = 5
RECHECKABLE = frozenset({
    'launch-read-window-exhausted', 'native-roster-changed-or-expired', 'scan-expired',
    'selection-read-expired', 'rate-limit-exceeds-scan', 'rate-limit-retries-exhausted',
    'native-snapshot-changed', 'launch-page-verification-changed', 'read-service-unavailable',
})
STANDINGS = frozenset({'knight','non-knight','not-in-discord-server'})
OUTCOMES = STANDINGS | {'unverified','pending-verification','unavailable'}


def _integer(value, low, high):
    return type(value) is int and low <= value <= high


def binding_witness(value):
    return isinstance(value,str) and re.fullmatch('[a-f0-9]{64}',value) is not None


def _refresh_due(job, row):
    window = min(job['issued'], job['snapshotAt']) + 600
    interval = 120 if row[2] < window else 900 if row[0] == 'non-knight' else 300
    return row[2] + interval


def _standing_link(prior, previous, receipt, witness, job, now):
    link={'binding':witness}
    if prior.get('binding')==witness and _receipt(previous,job,now) and previous[1]==receipt[1]:
        if previous[0] in STANDINGS and previous[0]!=receipt[0]:
            link.update(previousStanding=previous[0],changedAt=receipt[2])
        elif previous[0]==receipt[0] and 'previousStanding' in prior:
            link.update(previousStanding=prior['previousStanding'],changedAt=prior['changedAt'])
    return link


def _named_sweep(proof, control, kind, secret):
    if (not isinstance(proof,dict) or set(proof) != {'id','mac','pageMacs'}
            or not isinstance(proof['id'],str) or not re.fullmatch(r'[0-9]{9,11}:[0-9]{1,10}',proof['id'])
            or proof['id'].split(':')[0] != str(control['observedAt'])
            or not isinstance(proof['mac'],str) or not re.fullmatch('[0-9a-f]{32}',proof['mac'])):
        return False
    macs = proof['pageMacs']
    if (not isinstance(macs,list) or not 1 <= len(macs) <= (1000 if kind == 'members' else 50)
            or any(not isinstance(m,str) or not re.fullmatch('[0-9a-f]{32}',m) for m in macs)
            or len(set(macs)) != len(macs) or control['mac'] not in macs):
        return False
    expected = launch.sweep_mac(secret,proof['id'],[{'mac':m} for m in macs],member_checks=kind=='members')
    return hmac.compare_digest(proof['mac'],expected)


def _result_source(record, control, now):
    """The projection can nominate only the exact, separately signed page."""
    if not isinstance(record, dict):
        return False
    observed = control['observedAt']
    snap = record.get('snapshotAt')
    return (record.get('version') == 2 and record.get('protocol') == launch.DIRECTIVE_PROTOCOL
            and record.get('controlId') == control['id'] and record.get('scopeHash') == control['scopeHash']
            and record.get('actorGuid') == control['guid'] and record.get('observedAt') == observed
            and record.get('startedAt') == observed and record.get('coverageKind') == 'selected-guids'
            and record.get('targetGuids') == control['targetGuids']
            and record.get('targetsDigest') == launch.targets_digest276(control['targetGuids'])
            and record.get('confirmations') == '[]' and type(record.get('running')) is bool
            and type(record.get('completed')) is bool and not (record['running'] and record['completed'])
            and _integer(record.get('snapshotId'), 1, 2**53-1)
            and _integer(snap, now-LIFETIME+1, now+5) and abs(snap-observed) < 600
            and record.get('expiresAt') == min(observed, snap)+600)


def _same_job(job, kind, control, now):
    return (isinstance(job, dict) and job.get('kind') == kind and job.get('scope') == control['scopeHash']
            and job.get('issued') == control['observedAt'] and _integer(job.get('issued'), now-LIFETIME+1, now+5)
            and _integer(job.get('snapshotId'),1,2**53-1) and _integer(job.get('snapshotAt'),now-LIFETIME+1,now+5)
            and abs(job['snapshotAt']-job['issued']) < 600 and isinstance(job.get('results'),dict)
            and isinstance(job.get('pending'),list) and job.get('control',control) == control
            and job.get('targetsDigest') == launch.targets_digest276(control['targetGuids']))


def _receipt(row, job, now):
    return (isinstance(row,list) and len(row) in (3,4) and (len(row)==3 or type(row[3]) is int and row[3]==2)
            and isinstance(row[0],str) and row[0] in OUTCOMES
            and (row[0]!='not-in-discord-server' or len(row)==4)
            and _integer(row[2],max(job['snapshotAt'],job['issued'])-5,min(now+5,job['issued']+LIFETIME-1))
            and _integer(row[1],job['snapshotAt'],row[2]+5))


def _fresh_member_outcomes(record,control):
    """The caller supplies only selected reads admitted on this process's real Worker path."""
    page=record['page']
    targets=control['targetGuids']
    if (not record['completed'] or record['running'] or record['coveredGuids']!=targets
            or not isinstance(page,dict) or page['snapshotId']!=record['snapshotId'] or page['snapshotAt']!=record['snapshotAt']):
        return None
    outcomes={}
    held={'below-knight':'non-knight','not-in-discord-server':'not-in-discord-server',
          'unverified-member':'unverified','pending-verification':'pending-verification',
          'discord-entitlement-unknown':'retry','discord-entitlement-unavailable':'retry'}
    for key in ('promotions','held'):
        for row in page[key]:
            guid=row['guid']
            if guid in outcomes or guid not in targets:
                return None
            if key=='promotions':
                if row['reason']!='knight-veteran' or row['targetName']!='Veteran' or not row.get('intent'):
                    return None
                outcomes[guid]='knight'
            else:
                outcomes[guid]=held.get(row['reason'],'unavailable')
    return [outcomes.get(guid,'retry') for guid in targets]


class ObservationQueue:
    """Private state is saved by the Watcher's existing atomic, single-writer store."""
    def __init__(self, state_dict, save, report=None, clock=None):
        self.state = state_dict
        self.save = save
        self.report = report
        self.clock = clock
        self.next_poll = 0
        self.member_source = {}
        self.member_sweep = None
        self.next_refresh = 0

    def reset_member_source(self):
        # Only the currently installed, authenticated envelope can initiate a
        # recurring read. A completed job need not retain raw GUIDs on disk.
        self.member_source = {}
        self.member_sweep = None
        self.next_refresh = 0

    def _commit(self, jobs, cooldown=None, sweep=None):
        old = self.state.get(STATE_KEY)
        old_cooldown = self.state.get(COOLDOWN_KEY)
        old_sweeps = self.state.get(SWEEPS_KEY)
        # A named-realm v4 page is shared with manual checks. Retain its
        # lane-specific envelope witness just once for all pending pages.
        needed = {job['sweepMac'] for job in jobs.values() if job.get('pending') and isinstance(job.get('sweepMac'),str)}
        proofs = {mac: old_sweeps[mac] for mac in needed if isinstance(old_sweeps,dict) and mac in old_sweeps}
        if sweep and sweep['mac'] in needed:
            proofs[sweep['mac']] = sweep
        if cooldown is None:
            cooldown = old_cooldown
        if jobs == (old or {}) and (cooldown or 0) == (old_cooldown or 0) and proofs == (old_sweeps or {}):
            return False
        if jobs:
            self.state[STATE_KEY] = jobs
        else:
            self.state.pop(STATE_KEY, None)
        if cooldown:
            self.state[COOLDOWN_KEY] = cooldown
        else:
            self.state.pop(COOLDOWN_KEY, None)
        if proofs:
            self.state[SWEEPS_KEY] = proofs
        else:
            self.state.pop(SWEEPS_KEY,None)
        try:
            self.save()
        except Exception:
            if old is None:
                self.state.pop(STATE_KEY, None)
            else:
                self.state[STATE_KEY] = old
            if old_cooldown is None:
                self.state.pop(COOLDOWN_KEY, None)
            else:
                self.state[COOLDOWN_KEY] = old_cooldown
            if old_sweeps is None:
                self.state.pop(SWEEPS_KEY,None)
            else:
                self.state[SWEEPS_KEY] = old_sweeps
            raise
        return True

    def clear(self):
        # Replacing an officer or roster retires their jobs. The upstream
        # Discord role-read bucket still has its original deadline.
        self.reset_member_source()
        return self._commit({})

    def cooldown_until(self, now):
        due = self.state.get(COOLDOWN_KEY)
        return due if _integer(due, math.floor(now)+1, math.floor(now)+LIFETIME+1) else 0

    def defer_role_reads(self, delay, now):
        if _integer(delay, 1, LIFETIME):
            until = max(self.cooldown_until(now), math.ceil(now)+delay)
            self._commit(self._jobs(int(now),None), cooldown=until)
        return self.cooldown_until(now)

    def _jobs(self, now, scope):
        stored = self.state.get(STATE_KEY)
        if not isinstance(stored, dict):
            return {}
        return {key: job for key, job in stored.items() if isinstance(job, dict)
                and _integer(job.get('issued'), now-LIFETIME+1, now+5)
                and _integer(job.get('snapshotAt'), now-LIFETIME+1, now+5)
                and (scope is None or job.get('scope') == scope)}

    def expire(self, now):
        """Drop private records at their original deadline even when service is paused."""
        if LAST_RECURRING_READ in self.state and not _integer(self.state[LAST_RECURRING_READ],now-30,now+30):
            self.state.pop(LAST_RECURRING_READ)
            self.save()
        return self._commit(self._jobs(int(now), None), cooldown=self.cooldown_until(now))

    def _report(self, jobs, kind):
        if self.report:
            records = [job for job in jobs.values() if job.get('kind') == kind]
            pending = sum(len(job['pending']) for job in records)
            statuses = [row[0] for job in records for i,row in job['results'].items() if int(i) not in job['pending']]
            retired = statuses.count('unavailable')
            self.report(f"background {kind} observations: {len(statuses)-retired} checked "
                        f"({statuses.count('knight')} Knight+, {statuses.count('non-knight')} below Knight, "
                        f"{statuses.count('not-in-discord-server')} outside the Discord server, "
                        f"{statuses.count('unverified')} unverified, "
                        f"{statuses.count('pending-verification')} pending verification), "
                        f"{retired} changed or unavailable, {pending} pending (original requests from the last 24h)")

    def seed(self, envelope, projection, *, secret, actor, guild, realm, prime_binding, kind, now, roster_at=None,
             fresh_controls=()):
        """Import traceable unfinished work, including a pre-upgrade result on disk.

        Verify original control bytes at issuance. This never passes an expired
        control into a launch reader or changes the projection file.
        """
        now = int(now)
        if (kind not in ('members', 'initiates') or not isinstance(envelope, dict)
                or not isinstance(envelope.get('controls'), list) or not envelope['controls']
                or not isinstance(envelope['controls'][0], dict)):
            return False
        issued = envelope['controls'][0].get('observedAt')
        if (not _integer(issued, now-LIFETIME+1, now+5)
                or not launch.valid_sweep(secret, envelope, issued, actor, guild, realm, prime_binding,
                                          member_checks=kind == 'members')):
            return False
        scope = envelope['controls'][0]['scopeHash']
        jobs = self._jobs(now, scope)
        sweep = None if prime_binding else dict(id=envelope['id'],mac=envelope['mac'],
                                                pageMacs=[c['mac'] for c in envelope['controls']])
        if kind == 'members':
            # Reconstruct on each source load, including restart with a nil
            # projection. The original receipts still identify exact ordinals.
            self.member_source = {kind+'/'+c['id']:(c,roster_at) for c in envelope['controls']
                                  if c['confirmations']=='[]' and c['version'] in (4,7)}
            self.member_sweep = sweep
            self.next_refresh = 0
        records = (projection.get('records') if isinstance(projection,dict) and projection.get('version')==1
                   and projection.get('id')==envelope['id'] else None)
        if not isinstance(records,list) or len(records)!=len(envelope['controls']):
            records = [None]*len(envelope['controls'])
        for control, record in zip(envelope['controls'], records):
            if control['version'] not in (4, 5, 7) or control['confirmations'] != '[]':
                continue
            key = kind + '/' + control['id']
            earlier = jobs.get(key)
            matching_record = _result_source(record,control,now)
            if (matching_record and record['completed'] and isinstance(record.get('page'),dict)
                    and _same_job(earlier,kind,control,now) and earlier['snapshotId']==record['snapshotId']
                    and type(earlier.get('nativeResult323')) is int
                    and earlier['nativeResult323']==record['page'].get('fetchedAt')):
                # A reread of the original projection cannot drop omitted
                # subjects queued by the authenticated normal-path selection.
                continue
            if matching_record and kind=='members' and control['id'] in fresh_controls and (earlier or len(jobs)<MAX_JOBS):
                outcomes=_fresh_member_outcomes(record,control)
                if outcomes is not None:
                    fetched=record['page']['fetchedAt']
                    same=(_same_job(earlier,kind,control,now) and earlier['snapshotId']==record['snapshotId']
                          and earlier['snapshotAt']==record['snapshotAt'])
                    if same and earlier.get('nativeResult323')==fetched:
                        continue
                    results=dict(earlier['results']) if same else {}
                    bindings=dict(earlier.get('standingBindings323',{})) if same else {}
                    failures=dict(earlier.get('failedAt324',{})) if same else {}
                    pending=[]
                    for i,status in enumerate(outcomes):
                        past=results.get(str(i))
                        failed=failures.get(str(i))
                        if _integer(failed,issued,now+5) and failed>fetched:
                            if i in earlier['pending']:
                                pending.append(i)
                            continue
                        if _receipt(past,earlier,now) and past[2]>fetched:
                            continue
                        failures.pop(str(i),None)
                        prior=bindings.pop(str(i),{})
                        if status=='retry':
                            results.pop(str(i),None)
                            pending.append(i)
                        else:
                            results[str(i)]=[status,record['snapshotAt'],fetched]+([2] if status in ('unavailable','not-in-discord-server') else [])
                            witnesses = fresh_controls.get(control['id'],{}) if isinstance(fresh_controls,dict) else {}
                            witness = witnesses.get(control['targetGuids'][i])
                            if status in STANDINGS and binding_witness(witness):
                                bindings[str(i)] = _standing_link(prior,past,results[str(i)],witness,earlier,now)
                    row=dict(kind=kind,scope=scope,issued=issued,snapshotId=record['snapshotId'],snapshotAt=record['snapshotAt'],
                             targetsDigest=record['targetsDigest'],pending=pending,results=results,nativeResult323=fetched,due=now)
                    if bindings:
                        row['standingBindings323']=bindings
                    if failures:
                        row['failedAt324']=failures
                    if pending:
                        row['control']=copy.deepcopy(control)
                        if control['version']==4:
                            row['sweepMac']=envelope['mac']
                    jobs[key]=row
                    continue
            if (kind == 'members' and _same_job(earlier,kind,control,now)
                    and (matching_record and (earlier['snapshotId'],earlier['snapshotAt']) == (record['snapshotId'],record['snapshotAt'])
                         and (record['running'] or record.get('stoppedReason') in RECHECKABLE)
                         or record is None and type(roster_at) is int and roster_at == earlier['snapshotAt'])):
                # Late .322 removed the raw control at completion. Restore only
                # matching legacy ordinals from their existing durable receipt
                # and the original signed envelope. No native authority is created.
                legacy = []
                results = dict(earlier['results'])
                for i in range(len(control['targetGuids'])):
                    row = results.get(str(i))
                    if _receipt(row,earlier,now) and len(row)==3 and row[0]=='unavailable':
                        results[str(i)] = [*row,2]
                        legacy.append(i)
                if legacy:
                    pending = list(dict.fromkeys([*earlier['pending'],*legacy]))
                    earlier = jobs[key] = dict(earlier,control=copy.deepcopy(control),results=results,pending=pending,due=now)
                    earlier['legacyOrdinals323'] = sorted(set(earlier.get('legacyOrdinals323',[])) | set(legacy))
                    if control['version']==4:
                        earlier['sweepMac'] = envelope['mac']
            if not matching_record:
                continue
            if (earlier and earlier.get('control') == control and control['version']==4
                    and earlier.get('sweepMac') != envelope['mac']):
                earlier = jobs[key] = dict(earlier,sweepMac=envelope['mac'],due=min(now,earlier['due']))
            indexes = list(range(len(control['targetGuids'])))
            if record['completed']:
                if record.get('coveredGuids') != control['targetGuids']:
                    continue
                # Complete transport coverage can still contain a target whose
                # Discord lookup failed. Retry only that account observation.
                page = record.get('page') or {}
                held = page.get('held', []) if isinstance(page,dict) else []
                if not isinstance(held,list) and held != {}:
                    continue
                unknown = {row['guid'] for row in held if isinstance(row,dict)
                           and isinstance(row.get('guid'), str) and row.get('reason') == 'discord-entitlement-unknown'}
                indexes = [i for i in indexes if control['targetGuids'][i] in unknown]
            elif not record['running'] and record.get('stoppedReason') not in RECHECKABLE:
                indexes = []
            if not indexes:
                if earlier and earlier.get('control') == control:
                    # Normal completion or an operator/source refusal supersedes
                    # the pending fallback; never turn it into a new worker read.
                    if not earlier['results']:
                        del jobs[key]
                    else:
                        jobs[key] = {k: v for k, v in earlier.items() if k != 'control'}
                        jobs[key]['pending'] = []
                continue
            if earlier or len(jobs) >= MAX_JOBS:
                if earlier and earlier.get('control') == control and not record['running']:
                    pending = [i for i in earlier['pending'] if i in indexes]
                    due = now if earlier['due'] == record['expiresAt'] and earlier['due'] > now else earlier['due']
                    if pending:
                        jobs[key] = dict(earlier, pending=pending, due=due)
                    elif earlier['results']:
                        jobs[key] = {k:v for k,v in earlier.items() if k != 'control'}
                        jobs[key]['pending'] = []
                    else:
                        del jobs[key]
                continue
            jobs[key] = dict(kind=kind, scope=scope, issued=issued,
                             snapshotId=record['snapshotId'], snapshotAt=record['snapshotAt'],
                             targetsDigest=record['targetsDigest'], control=copy.deepcopy(control),
                             pending=indexes, results={},
                             due=max(now, record['expiresAt']) if record['running'] else now)
            if control['version']==4:
                jobs[key]['sweepMac'] = envelope['mac']
        changed = self._commit(jobs,sweep=sweep)
        if changed:
            self._report(jobs,kind)
        return changed

    def member_ownership(self,epoch,now):
        """Return each GUID the signed lane can still check, its deadline and known account witness."""
        owners={}
        jobs=self._jobs(now,None)
        for key,(control,stamp) in self.member_source.items():
            issued=control['observedAt']
            if stamp!=epoch or abs(issued-epoch)>=600:
                continue
            bound=min(issued,epoch)
            job=jobs.get(key)
            current=_same_job(job,'members',control,now) and job['snapshotAt']==epoch
            for i,guid in enumerate(control['targetGuids']):
                deadline=bound+600   # A first signed read can still acquire this snapshot.
                witness=None
                if current:
                    row=job['results'].get(str(i))
                    if i in job['pending'] and job.get('control')==control:
                        deadline=bound+LIFETIME
                    elif _receipt(row,job,now):
                        if row[0] not in STANDINGS or row[1]!=epoch:
                            continue
                        deadline=bound+LIFETIME
                    link=job.get('standingBindings323',{}).get(str(i))
                    if isinstance(link,dict) and binding_witness(link.get('binding')):
                        witness=link['binding']
                elif job and job.get('snapshotAt')!=epoch and not job.get('pending'):
                    continue   # A completed page on an earlier roster cannot rebase.
                if now<deadline:
                    owners[guid]=(deadline,witness)
        return owners

    def _due_member_refresh(self, jobs, now, desktop_guids):
        if not self.member_source or now < self.next_refresh:
            return None
        selected = None
        earliest = now + LIFETIME
        for key, (control, epoch) in self.member_source.items():
            job = jobs.get(key)
            if (not job or type(epoch) is not int or epoch!=job['snapshotAt']
                    or not _same_job(job,'members',control,now)):
                continue
            candidates = []
            for i in range(len(control['targetGuids'])):
                receipt = job['results'].get(str(i))
                if (control['targetGuids'][i] in desktop_guids or i in job['pending'] or not _receipt(receipt,job,now)
                        or receipt[0] not in STANDINGS or receipt[1]!=epoch):
                    continue
                due = _refresh_due(job,receipt)
                retry = job.get('retry323',{}).get(str(i))
                if isinstance(retry,list) and len(retry)==2 and _integer(retry[1],job['issued'],job['issued']+LIFETIME):
                    due=max(due,retry[1])
                earliest = min(earliest,due)
                if due<=now:
                    candidates.append((due,i))
            if candidates:
                candidates.sort()
                choice=(candidates[0][0],key,[i for _,i in candidates[:REFRESH_BATCH]])
                if selected is None or choice[:2]<selected[:2]:
                    selected=choice
        self.next_refresh=earliest if earliest>now else now+5
        return selected

    def tick(self, call, *, scope_hash, now, secret, actor, source_current=None, legacy_display=None,
             only_recurring=False, desktop_guids=()):
        """Service one small bounded slice. The Worker independently checks identity and privacy."""
        now = int(now)
        jobs = self._jobs(now, scope_hash)
        if now < self.next_poll or self.cooldown_until(self.clock() if self.clock else now):
            return self._commit(jobs)
        cooldown = 0
        pending_by_key={}
        for key,job in jobs.items():
            if only_recurring or not job.get('pending') or type(job.get('due')) is not int or job['due']>now:
                continue
            indexes=job['pending']
            control=job.get('control')
            targets=control.get('targetGuids') if isinstance(control,dict) else None
            if desktop_guids and job.get('kind')=='members' and isinstance(targets,list) and isinstance(indexes,list):
                indexes=[i for i in indexes if not _integer(i,0,len(targets)-1) or targets[i] not in desktop_guids]
            if indexes:
                pending_by_key[key]=indexes
        eligible=[(jobs[key]['due'],key) for key in pending_by_key]
        refresh = self._due_member_refresh(jobs,now,desktop_guids)
        last = self.state.get(LAST_RECURRING_READ)
        if type(last) is int and now < last+(30 if only_recurring else 5):
            refresh = None
        if not eligible and refresh is None:
            return self._commit(jobs,cooldown=0)
        # Old unfinished subjects keep priority over a merely scheduled repeat.
        # A scheduled repeat older than the next retry of a failed subject can run.
        first = min(eligible) if eligible else None
        untreated=[pair for pair in eligible if any(str(i) not in jobs[pair[1]].get('retry323',{})
                   for i in pending_by_key[pair[1]])]
        if untreated:
            first=min(untreated)
        recurring = refresh is not None and not untreated and (first is None or refresh[0] < first[0])
        key = refresh[1] if recurring else first[1]
        job = copy.deepcopy(jobs[key])
        control = self.member_source[key][0] if recurring else job.get('control')
        targets = control.get('targetGuids') if isinstance(control, dict) else None
        pending = job.get('pending')
        if (job.get('kind') not in ('initiates', 'members') or not isinstance(targets, list)
                or not isinstance(pending, list) or not (pending or recurring) or len(pending) > len(targets)
                or any(not _integer(i, 0, len(targets)-1) for i in pending) or len(set(pending)) != len(pending)
                or not isinstance(job.get('results'), dict) or control.get('scopeHash') != scope_hash
                or control.get('observedAt') != job['issued'] or control.get('confirmations') != '[]'
                or control.get('version') not in (4, 5, 7)
                or key != job['kind'] + '/' + str(control.get('id'))
                or not _integer(job.get('snapshotId'), 1, 2**53-1)
                or not _integer(job.get('snapshotAt'), now-LIFETIME+1, now+5)
                or not launch.validate_selected_control(secret, control, job['issued'], actor, 'OLYMPUS PRIME',
                        launch.PRIME_REALM_LABEL, prime_binding=control['version'] != 4,
                        automatic_initiates=job['kind'] == 'initiates', member_checks=job['kind'] == 'members')
                or launch.targets_digest276(targets) != job.get('targetsDigest')):
            del jobs[key]
            return self._commit(jobs)
        backoff = job.get('retry323',{})
        if not isinstance(backoff,dict):
            backoff = {}
        def retry_state(i):
            pair = backoff.get(str(i))
            if (isinstance(pair,list) and len(pair)==2 and _integer(pair[0],1,6)
                    and _integer(pair[1],job['issued'],job['issued']+LIFETIME)):
                return pair
            return (0,0)
        indexes = refresh[2] if recurring else [i for i in pending_by_key[key] if retry_state(i)[1] <= now][:MAX_BATCH]
        if not indexes:
            jobs[key] = dict(job,due=min(retry_state(i)[1] for i in pending_by_key[key]))
            return self._commit(jobs)
        guids = sorted(targets[i] for i in indexes)
        body = dict(kind=job['kind'], snapshotId=job['snapshotId'], snapshotAt=job['snapshotAt'],
                    control=control, guids=guids)
        if control['version']==4:
            proofs = self.state.get(SWEEPS_KEY)
            sweep = self.member_sweep if recurring else proofs.get(job.get('sweepMac')) if isinstance(proofs,dict) else None
            if not _named_sweep(sweep,control,job['kind'],secret):
                # A legacy persisted v4 job can heal only from its real signed
                # envelope during an ordinary source read. Never generate proof.
                jobs[key] = dict(job,due=now+60)
                return self._commit(jobs,cooldown=0)
            body['sweep'] = sweep
        self.next_poll = now + 5
        if source_current is not None and not source_current():
            return self._commit(jobs,cooldown=0)
        if recurring:
            # A restart between dispatch and its outcome must still yield
            # to other work. This pacing mark carries no identity or authority.
            self.state[LAST_RECURRING_READ]=now
            try:
                self.save()
            except Exception:
                if last is None:
                    self.state.pop(LAST_RECURRING_READ,None)
                else:
                    self.state[LAST_RECURRING_READ]=last
                raise
        capture = (legacy_display if job['kind']=='members' and (recurring or any(i in job.get('legacyOrdinals323',[]) for i in indexes))
                   else None)
        before = capture(job) if capture else None
        ok, reply = call('POST', MEMBER_PATH if job['kind']=='members' else PATH, body, retries=1)
        received = math.ceil(self.clock()) if self.clock else now
        outcomes = self._validated(reply, job, guids, now) if ok else None
        if recurring and source_current is not None and not source_current():
            delay=reply.get('retryAfterSeconds') if isinstance(reply,dict) and (outcomes is not None or not ok and reply.get('httpStatus')==429) else None
            if _integer(delay,1,LIFETIME):
                self.defer_role_reads(delay,received)
            return False
        retry = []
        minimum = 0
        if (recurring and not ok and isinstance(reply,dict) and reply.get('httpStatus') in (400,404,409,422)):
            # The original signed source was refused. A later native Sync
            # can establish a new one; this cohort cannot probe it again.
            for i in range(len(targets)):
                old=job['results'].get(str(i))
                if _receipt(old,job,now) and old[0] in STANDINGS:
                    job['results'][str(i)]=['unavailable',job['snapshotAt'],received,2]
            job.pop('standingBindings323',None)
            job.pop('failedAt324',None)
            job.pop('retry323',None)
            job['pending']=[]
            job.pop('control',None)
            jobs[key]=job
            return self._commit(jobs)
        if outcomes is None:
            delay = reply.get('retryAfterSeconds') if isinstance(reply, dict) else None
            minimum = delay if _integer(delay, 1, LIFETIME) else 0
            retry = indexes
            if not ok and isinstance(reply,dict) and reply.get('httpStatus') == 429:
                cooldown = received + (max(5,delay) if _integer(delay, 1, LIFETIME) else 60)
        else:
            historic = before if before and capture(job)==before else None
            witnesses = {r['guid']:r.get('bindingWitness') for r in reply['results']}
            for index in indexes:
                outcome = outcomes[targets[index]]
                bindings = job.setdefault('standingBindings323',{})
                prior = bindings.get(str(index),{})
                if outcome == 'retry':
                    retry.append(index)
                else:
                    bindings.pop(str(index),None)
                    # Ordinals remain interpretable against their original signed
                    # group. Retired subjects leave no separate GUID/role lookup.
                    previous=job['results'].get(str(index))
                    receipt = [outcome, reply['rosterObservedAt'], reply['observedAt']]
                    job['results'][str(index)] = receipt + ([2] if outcome in ('unavailable','not-in-discord-server') else [])
                    backoff.pop(str(index),None)
                    witness = witnesses[targets[index]]
                    if outcome in STANDINGS and binding_witness(witness):
                        link = _standing_link(prior,previous,receipt,witness,job,now)
                        if prior.get('historicalDisplay'):
                            # A new physical display cannot adopt a former
                            # generation's character-only archival exception.
                            link['historyAnchor324']=prior['historicalDisplay']
                        elif prior.get('historyAnchor324'):
                            link['historyAnchor324']=prior['historyAnchor324']
                        if prior.get('historyBlocked324') or prior.get('binding') not in (None,witness):
                            link['historyBlocked324']=True
                        if (historic and (recurring or index in job.get('legacyOrdinals323',[]))
                                and not link.get('historyBlocked324')
                                and link.get('historyAnchor324',historic['key'])==historic['key']
                                and historic['fetchedAt']<=reply['observedAt']):
                            link['historicalDisplay']=historic['key']
                        bindings[str(index)] = link
            if not job['standingBindings323']:
                job.pop('standingBindings323')
            if 'retryAfterSeconds' in reply:
                cooldown = received + reply['retryAfterSeconds']
        for i in retry:
            count = min(6,retry_state(i)[0]+1)
            delay = max(minimum,min(900,30 * 2**(count-1)))
            backoff[str(i)] = [count,min(job['issued']+LIFETIME,received+delay)]
        if job['kind']=='members':
            failures=dict(job.get('failedAt324',{}))
            for i in indexes:
                if i in retry:
                    failures[str(i)]=received
                else:
                    failures.pop(str(i),None)
            if failures:
                job['failedAt324']=failures
            else:
                job.pop('failedAt324',None)
        if not recurring:
            job['pending'] = [i for i in pending if i not in indexes] + retry
            job['due'] = max(received+5,min((retry_state(i)[1] for i in job['pending']),default=0))
        if backoff:
            job['retry323'] = backoff
        else:
            job.pop('retry323',None)
        if not job['pending']:
            job.pop('control',None)
        jobs[key] = job
        self.next_refresh=0
        changed = self._commit(jobs,cooldown=cooldown)
        if changed and outcomes and any(status != 'retry' for status in outcomes.values()):
            self._report(jobs,job['kind'])
        return changed

    def standing_rows(self, envelope, names, *, secret, actor, guild, realm, prime_binding, kind, roster_at, now,
                      display_witnesses=None, historical_display=None):
        """Map a dated binding to a verified-row ordinal for the officer viewer."""
        controls = envelope.get('controls') if isinstance(envelope,dict) else None
        if kind!='members' or not isinstance(controls,list) or not controls or not isinstance(controls[0],dict):
            return []
        issued=controls[0].get('observedAt')
        if (not _integer(issued,now-LIFETIME+1,now+5) or not launch.valid_sweep(secret,envelope,issued,actor,
                guild,realm,prime_binding,member_checks=True)):
            return []
        jobs=self._jobs(now,controls[0]['scopeHash'])
        if any(j.get('kind')==kind and j['issued']>issued for j in jobs.values()):
            return []
        rows=[]
        for control in controls:
            job=jobs.get(kind+'/'+control['id'])
            if control['confirmations']!='[]' or not _same_job(job,kind,control,now):
                continue
            for i,guid in enumerate(control['targetGuids']):
                row=job['results'].get(str(i))
                if (guid not in names or i in job['pending'] or not _receipt(row,job,now)
                        or row[0] not in STANDINGS or row[1]!=roster_at or str(i) in job.get('failedAt324',{})):
                    continue
                link = job.get('standingBindings323',{}).get(str(i))
                if not isinstance(link,dict) or not binding_witness(link.get('binding')):
                    continue
                entry=dict(verifiedIndex=names[guid],kind=kind,standing=row[0],checkedAt=row[2],
                           expiresAt=min(min(issued,job['snapshotAt'])+LIFETIME,_refresh_due(job,row)))
                if now>=entry['expiresAt']:
                    continue
                if display_witnesses is not None:
                    if link['binding'] != display_witnesses.get(guid):
                        continue
                elif historical_display and link.get('historicalDisplay')==historical_display:
                    entry['characterOnly']=True
                else:
                    continue
                if (link.get('previousStanding') in STANDINGS and link['previousStanding']!=row[0]
                        and _integer(link.get('changedAt'),issued,row[2])):
                    entry.update(previousStanding=link['previousStanding'],changedAt=link['changedAt'])
                rows.append(entry)
        return sorted(rows,key=lambda r:r['verifiedIndex'])

    def latest_member_observations(self,envelope,*,secret,actor,guild,realm,prime_binding,roster_at,now,kind='members'):
        controls=envelope.get('controls') if isinstance(envelope,dict) else None
        if kind!='members' or not isinstance(controls,list) or not controls or not isinstance(controls[0],dict):
            return {}
        issued=controls[0].get('observedAt')
        if (not _integer(issued,now-LIFETIME+1,now+5)
                or not launch.valid_sweep(secret,envelope,issued,actor,guild,realm,prime_binding,member_checks=True)):
            return {}
        jobs=self._jobs(now,controls[0]['scopeHash'])
        if any(job.get('kind')==kind and job['issued']>issued for job in jobs.values()):
            return {}
        observations={}
        for control in controls:
            job=jobs.get(kind+'/'+control['id'])
            if (control['confirmations']!='[]' or not _same_job(job,kind,control,now)
                    or job['snapshotAt']!=roster_at):
                continue
            for i,guid in enumerate(control['targetGuids']):
                row=job['results'].get(str(i))
                failed=job.get('failedAt324',{}).get(str(i))
                if _integer(failed,issued,min(now+5,issued+LIFETIME-1)) and (not _receipt(row,job,now) or failed>=row[2]):
                    observations[guid]=('retry',failed,None)
                elif i not in job['pending'] and _receipt(row,job,now) and row[1]==roster_at:
                    link=job.get('standingBindings323',{}).get(str(i),{})
                    witness=link.get('binding') if isinstance(link,dict) else None
                    if row[0] not in STANDINGS or binding_witness(witness) and now<_refresh_due(job,row):
                        observations[guid]=(row[0],row[2],witness)
        return observations

    @staticmethod
    def _validated(reply, job, guids, now):
        required = {'scopeHash','kind','snapshotId','snapshotAt','rosterObservedAt','observedAt','results'}
        if (not isinstance(reply, dict) or set(reply) not in (required, required | {'retryAfterSeconds'})
                or 'retryAfterSeconds' in reply and not _integer(reply['retryAfterSeconds'], 1, LIFETIME)
                or reply['scopeHash'] != job['scope'] or reply['kind'] != job['kind']
                or type(reply['snapshotId']) is not int or type(reply['snapshotAt']) is not int
                or reply['snapshotId'] != job['snapshotId'] or reply['snapshotAt'] != job['snapshotAt']
                or not _integer(reply['observedAt'], max(now-30, job['issued']), min(now+30, job['issued']+LIFETIME-1))
                or not _integer(reply['rosterObservedAt'], job['snapshotAt'], reply['observedAt']+5)
                or not isinstance(reply['results'], list) or len(reply['results']) != len(guids)):
            return None
        outcomes = {}
        for row in reply['results']:
            if (not isinstance(row, dict) or set(row) not in ({'guid','status'},{'guid','status','bindingWitness'})
                    or 'bindingWitness' in row and (job['kind']!='members' or not isinstance(row.get('status'),str) or row['status'] not in STANDINGS
                                                     or not binding_witness(row['bindingWitness']))
                    or row['guid'] not in guids
                    or not isinstance(row['status'], str) or row['status'] not in OUTCOMES | {'retry'}
                    or row['guid'] in outcomes):
                return None
            outcomes[row['guid']] = row['status']
        return outcomes
