"""Private, source-bound checkpoints for automatic read-only promotion queries."""
import hashlib
import hmac
import json
import os
import time

import launch_operations229 as launch
import savedvars_source280


def _digest(data):
    return hashlib.sha256(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False).encode()).hexdigest()


class ResumeStore:
    def __init__(self, owner):
        self.owner = owner
        self.next_expire = 0

    def expire(self, at):
        if at < self.next_expire:
            return
        self.next_expire = at + 60
        state = self.owner.state.d
        lanes = state.get('promotionResume322', {})
        recent = state.get('promotionSchedule322', {})
        changed = False
        if type(lanes) is not dict:
            state['promotionResume322'] = lanes = {}
            changed = True
        if type(recent) is not dict:
            state['promotionSchedule322'] = recent = {}
            changed = True
        for key, item in list(lanes.items()):
            value = item.get('value') if type(item) is dict else None
            if type(value) is not dict or type(value.get('expires')) is not int or value['expires'] <= at:
                del lanes[key]
                changed = True
        for key, dates in list(recent.items()):
            if (type(dates) is not list or len(dates) != 2 or any(type(i) is not int for i in dates)
                    or dates[1] < at - 7 * 86400):
                del recent[key]
                changed = True
        if changed:
            self.owner._save_state280()

    def key(self, text):
        return hmac.new(self.owner.secret.encode(), text.encode(), hashlib.sha256).hexdigest()

    def source_key(self, witness):
        return _digest([os.path.normcase(os.path.abspath(self.owner.sv_file)), witness])

    def lane(self, members):
        w = self.owner
        if members:
            return 'members', w._member_checks_mac, w._member_checks_witness, w.member_checks, w.member_checks_file, 'OlympusMemberChecks'
        return 'initiates', w._sweep_mac, w._sweep_witness, w.initiate_checks, w.initiate_checks_file, 'OlympusInitiateChecks'

    def save(self, members, body):
        w = self.owner
        lane, mac, witness, reads, _, _ = self.lane(members)
        book = w.state.d.get('promotionResume322')
        if type(book) is not dict:
            w.state.d['promotionResume322'] = book = {}
        expires = max((r.record['expiresAt'] or r.record['observedAt'] + 600 for r in reads), default=0)
        if not (mac and witness and reads) or time.time() >= expires:
            if book.pop(lane, None) is not None:
                w._save_state280()
            return
        # Only dispatch scheduling, read-only Worker cursors and evidence of
        # an actual ACK. Terminal promotion intents stay in the named projection.
        pages = []
        for read in reads:
            r = read.record
            pages.append(dict(source=read.native_digest, snapshot=r['snapshotId'], at=r['snapshotAt'],
                standingRefresh=read.standing_refresh, bindings=read.standing_witnesses,
                steps=read.dispatches, limits=read.rate_limits, stalls=read.stalled_slices, due=read.next_at,
                progress=sorted(read.progress_guids), scan=read.resume_scan_id, retry=read.retry_checkpoint,
                serviceUnavailable=r['stoppedReason'] == 'read-service-unavailable',
                cursor=read.cursor if read.running and read.retry_checkpoint else None))
        value = dict(control=mac, witness=self.source_key(witness), projection=hashlib.sha256(body.encode()).hexdigest(),
                     pages=pages, expires=expires)
        tag = self.key('promotion-resume|322|' + lane + '|' + _digest(value))
        previous = book.get(lane)
        if type(previous) is dict and previous.get('tag') == tag:
            return
        book[lane] = dict(value=value, tag=tag)
        w._save_state280()

    def restore(self, db, witness, members):
        w = self.owner
        lane, _, _, _, file, variable = self.lane(members)
        book = w.state.d.get('promotionResume322')
        entry = book.get(lane) if type(book) is dict else None
        envelope = w.valid_initiate_checks(db, member_checks=members)
        if not envelope or type(entry) is not dict or type(entry.get('value')) is not dict:
            return False
        value = entry['value']
        check = self.key('promotion-resume|322|' + lane + '|' + _digest(value))
        if (type(entry.get('tag')) is not str or len(entry['tag']) != 64 or not entry['tag'].isascii()
                or not hmac.compare_digest(check, entry['tag']) or time.time() >= value.get('expires', 0)
                or value.get('control') != envelope['mac'] or value.get('witness') != self.source_key(witness)):
            return False
        try:
            disk = savedvars_source280.read(file)
        except savedvars_source280.SourceUnavailable:
            return False
        if disk.digest != value['projection']:
            return False
        rows = disk.data[variable]['records']
        roster = db['roster']
        bound = 'nativeScopeBinding' in roster
        digest = launch.roster_content_digest(roster) if bound else launch.complete_roster_digest(roster)
        targets = {r.get('guid') for r in roster['members'] if r.get('rankIndex') == 9 and r.get('rank') == 'Initiate'}
        now = time.time()
        reads = []
        for control, row, checkpoint in zip(envelope['controls'], rows, value['pages'], strict=True):
            read = launch.SelectedRead(lambda: time.time(), member_checks=members, automatic_initiates=not members)
            same_source = (digest and digest == checkpoint['source'] and type(checkpoint['snapshot']) is int
                           and checkpoint['at'] == roster.get('exportedAt') == w.state.d['roster_sent'])
            # This receipt is scoped to this very read. It never becomes an
            # admission receipt for verification, discovery or another control.
            receipt = (dict(snapshot=checkpoint['snapshot'], exportedAt=checkpoint['at'], digest=digest,
                            boundPrimeRealm=bound) if same_source else None)
            read.request(control, receipt, roster, now, sweep_source=(digest, targets))
            read.custody_key = ('member-promotion-check:' if members else 'initiate-page:') + control['mac']
            read.dispatches, read.rate_limits = checkpoint['steps'], checkpoint['limits']
            read.standing_refresh = checkpoint.get('standingRefresh',0)
            read.standing_witnesses = dict(checkpoint.get('bindings',{}))
            read.progress_guids = set(checkpoint['progress'])
            read.stalled_slices = checkpoint['stalls']
            read.next_at = max(read.next_at, checkpoint['due'])
            if not row['running']:
                # Exact output bytes were authenticated above. Preserve this
                # original display row without recreating a missing intent/cursor.
                read.record = row
                if checkpoint.get('serviceUnavailable'):
                    read.record['stoppedReason'] = 'read-service-unavailable'
                read.original_display = True
                read.native_digest = checkpoint['source']
                if members and same_source:
                    read.resume_witness = witness
            elif read.running:
                read.record['attempts'] = row['attempts']
                read.retry_checkpoint = checkpoint['retry']
                read.cursor, read.resume_scan_id = checkpoint['cursor'], checkpoint['scan']
                read.resume_witness = witness
                # A new standing-triggered GET may be pending but never sent.
                # The durable ordinal dispatch claim distinguishes it from an uncertain GET.
                if (read.dispatches and not read.retry_checkpoint and not read.standing_refresh) or w.state.was_seen(dispatch_key(read)):
                    read.hold('source-unknown')
            reads.append(read)
        if members:
            w.member_checks, w._member_checks_mac, w._member_checks_witness = reads, envelope['mac'], witness
            w._member_projection_checked = True
            # A later observation can reach durable storage just before a crash
            # or a file write failure. Consume it before publishing the old page.
            if not w._stage_veterans324():
                w.write_member_checks()
        else:
            w.initiate_checks, w._sweep_mac, w._sweep_witness = reads, envelope['mac'], witness
            w._sweep_native_digest = digest
            w.write_initiate_checks()
        return True

    def scheduling(self, read):
        lane = 'm' if read.member_checks else 'i'
        book = self.owner.state.d.setdefault('promotionSchedule322', {})
        scope = lane + '|' + read.record['scopeHash'] + '|' + read.record['actorGuid'] + '|'
        return book, [(self.key(scope + guid), guid) for guid in read.record['targetGuids']]

    def order(self, read):
        book, keys = self.scheduling(read)
        scores = []
        for key, _ in keys:
            checked, tried = book.get(key, (0, 0))
            # Give incomplete subjects a short head start without letting a
            # persistently unavailable account take every new snapshot's first turn.
            scores.append((max(checked, tried - 60), tried))
        return min(scores)

    def note(self, read, now):
        book, keys = self.scheduling(read)
        if len(book) > 2200:
            for key in sorted(book, key=lambda k: book[k][1])[:len(book)-2000]:
                del book[key]
        confirmed = set(read.progress_guids)
        if read.record['completed']:
            held = read.record['page']['held']
            unknown = {r['guid'] for r in held if r['reason'] == 'discord-entitlement-unknown'}
            confirmed.difference_update(unknown)
            confirmed.update(g for g in read.record['coveredGuids'] if g not in unknown)
        for key, guid in keys:
            last = book.get(key, (0, 0))[0]
            book[key] = [int(now) if guid in confirmed else last, int(now)]


def dispatch_key(read):
    return 'promotion-get322:' + ':'.join(map(str, (read.custody_key, read.record['snapshotId'],
                                                     read.record['snapshotAt'], read.dispatches)))
