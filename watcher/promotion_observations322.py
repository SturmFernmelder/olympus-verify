"""Read-only follow-up for unfinished officer checks. Never supplies promotion authority."""
from __future__ import annotations

import copy
import math
import hmac
import re

import launch_operations229 as launch

PATH = '/queue/promotion-observations?keyVersion=promotion-observations-v1'
STATE_KEY = 'promotionObservations322'
COOLDOWN_KEY = 'promotionObservationRetryAt322'
SWEEPS_KEY = 'promotionObservationSweeps322'
LIFETIME = 86400
MAX_JOBS = 2048
MAX_BATCH = 10
RECHECKABLE = frozenset({
    'launch-read-window-exhausted', 'native-roster-changed-or-expired', 'scan-expired',
    'selection-read-expired', 'rate-limit-exceeds-scan', 'rate-limit-retries-exhausted',
    'native-snapshot-changed', 'launch-page-verification-changed', 'read-service-unavailable',
})
OUTCOMES = frozenset({'knight', 'non-knight', 'unverified', 'pending-verification', 'unavailable'})


def _integer(value, low, high):
    return type(value) is int and low <= value <= high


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


class ObservationQueue:
    """Private state is saved by the Watcher's existing atomic, single-writer store."""
    def __init__(self, state_dict, save, report=None, clock=None):
        self.state = state_dict
        self.save = save
        self.report = report
        self.clock = clock
        self.next_poll = 0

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
                and (scope is None or job.get('scope') == scope)}

    def expire(self, now):
        """Drop private records at their original deadline even when service is paused."""
        return self._commit(self._jobs(int(now), None), cooldown=self.cooldown_until(now))

    def _report(self, jobs, kind):
        if self.report:
            records = [job for job in jobs.values() if job.get('kind') == kind]
            pending = sum(len(job['pending']) for job in records)
            statuses = [row[0] for job in records for row in job['results'].values()]
            retired = statuses.count('unavailable')
            self.report(f"background {kind} observations: {len(statuses)-retired} checked "
                        f"({statuses.count('knight')} Knight+, {statuses.count('non-knight')} below Knight, "
                        f"{statuses.count('unverified')} unverified, "
                        f"{statuses.count('pending-verification')} pending verification), "
                        f"{retired} changed or unavailable, {pending} pending (original requests from the last 24h)")

    def seed(self, envelope, projection, *, secret, actor, guild, realm, prime_binding, kind, now):
        """Import traceable unfinished work, including a pre-upgrade result on disk.

        Verify original control bytes at issuance. This never passes an expired
        control into a launch reader or changes the projection file.
        """
        now = int(now)
        if (kind not in ('members', 'initiates') or not isinstance(envelope, dict)
                or not isinstance(projection, dict) or projection.get('version') != 1
                or envelope.get('id') != projection.get('id')
                or not isinstance(envelope.get('controls'), list) or not envelope['controls']
                or not isinstance(envelope['controls'][0], dict)
                or not isinstance(projection.get('records'), list)
                or len(envelope['controls']) != len(projection['records'])):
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
        for control, record in zip(envelope['controls'], projection['records']):
            if (control['version'] not in (4, 5, 7) or control['confirmations'] != '[]'
                    or not _result_source(record, control, now)):
                continue
            key = kind + '/' + control['id']
            earlier = jobs.get(key)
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

    def tick(self, call, *, scope_hash, now, secret, actor, source_current=None):
        """Service one small bounded slice. The Worker independently checks identity and privacy."""
        now = int(now)
        jobs = self._jobs(now, scope_hash)
        if now < self.next_poll or self.cooldown_until(self.clock() if self.clock else now):
            return self._commit(jobs)
        cooldown = 0
        eligible = [(job['due'], key) for key, job in jobs.items()
                    if job.get('pending') and type(job.get('due')) is int and job['due'] <= now]
        if not eligible:
            return self._commit(jobs,cooldown=0)
        _, key = min(eligible)
        job = copy.deepcopy(jobs[key])
        control = job.get('control')
        targets = control.get('targetGuids') if isinstance(control, dict) else None
        pending = job.get('pending')
        if (job.get('kind') not in ('initiates', 'members') or not isinstance(targets, list)
                or not isinstance(pending, list) or not pending or len(pending) > len(targets)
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
        indexes = pending[:MAX_BATCH]
        guids = sorted(targets[i] for i in indexes)
        body = dict(kind=job['kind'], snapshotId=job['snapshotId'], snapshotAt=job['snapshotAt'],
                    control=control, guids=guids)
        if control['version']==4:
            proofs = self.state.get(SWEEPS_KEY)
            sweep = proofs.get(job.get('sweepMac')) if isinstance(proofs,dict) else None
            if not _named_sweep(sweep,control,job['kind'],secret):
                # A legacy persisted v4 job can heal only from its real signed
                # envelope during an ordinary source read. Never generate proof.
                jobs[key] = dict(job,due=now+60)
                return self._commit(jobs,cooldown=0)
            body['sweep'] = sweep
        self.next_poll = now + 5
        if source_current is not None and not source_current():
            return self._commit(jobs,cooldown=0)
        ok, reply = call('POST', PATH, body, retries=1)
        received = math.ceil(self.clock()) if self.clock else now
        outcomes = self._validated(reply, job, guids, now) if ok else None
        if outcomes is None:
            delay = reply.get('retryAfterSeconds') if isinstance(reply, dict) else None
            job['due'] = now + (max(5,delay) if _integer(delay, 1, LIFETIME) else 30)
            if not ok and isinstance(reply,dict) and reply.get('httpStatus') == 429:
                cooldown = received + (max(5,delay) if _integer(delay, 1, LIFETIME) else 60)
        else:
            retry = []
            for index in indexes:
                outcome = outcomes[targets[index]]
                if outcome == 'retry':
                    retry.append(index)
                else:
                    # Ordinals remain interpretable against their original signed
                    # group. Retired subjects leave no separate GUID/role lookup.
                    job['results'][str(index)] = [outcome, reply['rosterObservedAt'], reply['observedAt']]
            job['pending'] = pending[len(indexes):] + retry
            job['due'] = now + (30 if retry and len(retry) == len(job['pending']) else 5)
            if not job['pending']:
                job.pop('control')
            if 'retryAfterSeconds' in reply:
                cooldown = received + reply['retryAfterSeconds']
        jobs[key] = job
        changed = self._commit(jobs,cooldown=cooldown)
        if changed and outcomes and any(status != 'retry' for status in outcomes.values()):
            self._report(jobs,job['kind'])
        return changed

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
            if (not isinstance(row, dict) or set(row) != {'guid','status'} or row['guid'] not in guids
                    or not isinstance(row['status'], str) or row['status'] not in OUTCOMES | {'retry'}
                    or row['guid'] in outcomes):
                return None
            outcomes[row['guid']] = row['status']
        return outcomes
