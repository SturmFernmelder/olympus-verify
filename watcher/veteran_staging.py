"""Refresh an original signed Member page when a later Discord observation disagrees."""
import hmac
import json
import time

import codes
import savedvars_source280


def _current_lane(w, envelope, epoch, now):
    return (w.member_checks and w._member_checks_mac == envelope.get('mac')
            and 0 <= now - epoch < 600 and w.state.d.get('roster_sent') == epoch
            and w._member_checks_witness is not None
            and w._member_checks_witness == w._observed_sv322 == w._launch_savedvars_witness()
            and not w._custody_halted)


def _newer_selection(w, original, guid):
    """Match native Q.Current ordering for a first-step Member automatic page."""
    for candidate in (*w.initiate_checks, *w.member_checks, w.launch_selected):
        row = candidate.record
        if (candidate is original or not row or row.get('scopeHash') != original.record['scopeHash']
                or row.get('actorGuid') != original.record['actorGuid']
                or guid not in row.get('targetGuids', [row.get('targetGuid')])):
            continue
        if row['observedAt'] != original.record['observedAt']:
            if row['observedAt'] > original.record['observedAt']:
                return True
        elif candidate.member_checks or candidate is w.launch_selected:
            if int(row['controlId'].split(':')[-1]) >= int(original.record['controlId'].split(':')[-1]):
                return True
    return False


def saved_observations(w, envelope, epoch, now):
    source = w._observation_envelopes322.get(True)
    if (not source or source[0].get('mac') != envelope.get('mac')
            or w._observed_sv322 != w._launch_savedvars_witness()):
        return {}
    return w._promotion_observations.latest_member_observations(envelope, **source[1], roster_at=epoch, now=int(now))


def original_conflicted(record, observations, strict):
    """An older compatibility receipt lacks the private account witness and dispatch budget."""
    page = record.get('page')
    return (record.get('completed') and record.get('confirmations') == '[]' and page
            and any(strict and strict[0] >= page['fetchedAt'] or (event := observations.get(action['guid'])) and
                    (event[1] > page['fetchedAt'] or event[1] == page['fetchedAt'] and event[0] != 'knight')
                    for action in page['promotions']))


def current_display(w, epoch):
    # Each opaque witness itself binds a GUID, account, privacy generation and
    # exact roster. Even if the display file is locked or a crash interrupts
    # replacement, the authenticated binding set can withdraw an older intent.
    receipt = w.state.d.get('standingDisplayBindings323')
    if not isinstance(receipt,dict) or not isinstance(receipt.get('digest'),str):
        return None
    values, expires = receipt.get('bindings'), receipt.get('expiresAt')
    if not isinstance(values,list) or len(values)>1000 or type(expires) is not int:
        return None
    fetched = expires-86400
    if not epoch <= fetched <= time.time()+5 or time.time() >= expires:
        return None
    encoded = json.dumps(values,separators=(',',':'))
    tag = w._promotion_resume.key('standing-display-proof|'+receipt['digest']+'|'+encoded)
    if not isinstance(receipt.get('tag'),str) or not hmac.compare_digest(receipt['tag'],tag):
        return None
    return fetched, {value for value in values if isinstance(value,str)}


def respond(w, strict=None):
    source = w._observation_envelopes322.get(True)
    if not source or not w._standing_native323:
        return
    envelope = source[0]
    now, epoch = time.time(), w._standing_native323[0]
    if not _current_lane(w, envelope, epoch, now):
        return
    observed = saved_observations(w,envelope,epoch,now)
    if strict is None:
        strict = current_display(w,epoch)
    changed = False
    for read in w.member_checks:
        r = read.record
        if (not r or r['confirmations'] != '[]' or r['snapshotAt'] != epoch or not r['expiresAt']
                or now >= r['expiresAt'] or not r['completed'] or not r['page']):
            continue
        page = r['page']
        issued = {row['guid'] for row in page['promotions']}
        trigger = 0
        for guid in r['targetGuids']:
            if _newer_selection(w,read,guid):
                continue
            if strict and guid in issued and read.standing_witnesses.get(guid):
                bound_at, subjects = strict
                if (bound_at >= page['fetchedAt'] and bound_at > read.standing_refresh
                        and read.standing_witnesses[guid] not in subjects):
                    trigger = max(trigger,bound_at)
            event = observed.get(guid)
            if not event or event[1] < page['fetchedAt'] or event[1] <= read.standing_refresh:
                continue
            status, checked, binding = event
            same_subject = binding and read.standing_witnesses.get(guid) == binding
            if (guid in issued and (status != 'knight' or not same_subject)
                    or guid not in issued and status == 'knight' and binding):
                trigger = max(checked,trigger)
        if trigger:
            # Withdraw the original page as a unit. Each sibling is checked again
            # by the Worker; old intents are never spliced into a newer response.
            read.standing_refresh = trigger
            r.update(running=True, completed=False, stoppedReason=None, page=None, coveredGuids=[])
            read.cursor = read.resume_scan_id = None
            read.original_display = read.retry_checkpoint = False
            read.progress_guids.clear()
            read.standing_witnesses.clear()
            if read.dispatches >= 3*(len(r['targetGuids'])+1) or read.stalled_slices >= 3:
                read.hold('launch-read-window-exhausted')
            elif read.rate_limits >= 3:
                read.hold('rate-limit-retries-exhausted')
            changed = True
    if changed:
        w.write_member_checks()
    return changed


def annotate(w, rows, envelope, indexes, bindings, epoch, now):
    """Describe only an actually published, matching native first-step intent."""
    if not bindings or not rows or not _current_lane(w,envelope,epoch,now):
        return None
    try:
        disk = savedvars_source280.read(w.member_checks_file)
    except savedvars_source280.SourceUnavailable:
        return None
    tag = w._member_display_tag(envelope['mac'], w._member_checks_witness, disk.digest)
    saved = w.state.d.get('member_display_receipt314')
    if not isinstance(saved,str) or not hmac.compare_digest(saved,tag):
        return None
    eligible = {row['verifiedIndex']:row for row in rows if row['standing']=='knight' and not row.get('characterOnly')}
    staged = False
    projection = disk.data.get('OlympusMemberChecks')
    if not isinstance(projection,dict) or projection.get('id')!=envelope.get('id'):
        return None
    records = projection.get('records')
    if not isinstance(records,list) or len(records)!=len(w.member_checks):
        return None
    for read, emitted in zip(w.member_checks, records):
        r = read.record
        if (not r or not read.member_scheme or not r['completed'] or r['confirmations']!='[]' or r['snapshotAt']!=epoch or not r['page']
                or emitted.get('controlId')!=r['controlId'] or not emitted.get('completed')
                or not isinstance(emitted.get('page'),dict)):
            continue
        for action in emitted['page']['promotions']:
            guid = action['guid']
            row = eligible.get(indexes.get(guid))
            if (row is None or codes.normalize_character(action['name'])!=w._standing_native323[1].get(guid)
                    or not bindings.get(guid) or bindings[guid]!=read.standing_witnesses.get(guid)
                    or _newer_selection(w,read,guid) or action['currentSlot']!=read.member_scheme['member']
                    or action['reason']!='knight-veteran' or action['targetSlot']!=read.member_scheme['veteran']
                    or not action.get('intentToken') or action['intent']['acknowledgedSteps']!=0
                    or action not in r['page']['promotions']):
                continue
            expires = min(emitted['page']['expiresAt'], r['expiresAt'], action['intent']['expiresAt'])
            if now < expires:
                row['stagedUntil'] = expires
                staged = True
    return disk.digest if staged else None
