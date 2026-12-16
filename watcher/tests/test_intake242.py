"""Current-policy durable intake behavior using real Watcher custody and synthetic files."""
from __future__ import annotations
import copy
import hashlib
import hmac
import io
import json
from pathlib import Path
import sys
import tempfile
import time
import unittest
from unittest.mock import patch
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import watcher
import intake242
import intake_schema280
import native_membership227

SECRET = "test-key"


def original(eid="a", kind="verify"):
    body=dict(id=eid,type=kind,source="native-whisper-event242",character="First Last",code="ABCDEF",guid="Player-1-ABCD",requestedAt=int(time.time()))
    if kind=="donation":
        body=dict(id=eid,type="donation",source=intake_schema280.V2,character="First Last",guid="Player-1-ABCD",requestedAt=int(time.time()),
                  requestedBy="Fern Melder",clientVersion="0.6.37",guild="OLYMPUS PRIME",realm="ForeverPvE",
                  donation=dict(version=2,kind="trade",copper=100,recipient="Fern Melder",collectorGuid="Player-1-CAFE",reference="TITHE-ABCD-EFGH"),
                  evidence=dict(kind="trade_complete_and_money_delta",confirmedLocal=True,automaticCredit=False,mac=""))
        body["evidence"]["mac"]=intake_schema280.tithe_mac(SECRET,body)
    body,digest=intake242._canonical_body(body)
    return dict(body=body,state="pending",attempted=False,sha256=digest)


def lua(value):
    if type(value) is dict:return "{"+",".join("["+lua(k)+"]="+lua(v) for k,v in value.items())+"}"
    if type(value) is list:return "{"+",".join(lua(v) for v in value)+"}"
    if value is None:return "nil"
    if type(value) is bool:return "true" if value else "false"
    return json.dumps(value,ensure_ascii=False)


class DurableIntake242Tests(unittest.TestCase):
    def watcher(self, rows, responses):
        temp=tempfile.TemporaryDirectory();self.addCleanup(temp.cleanup);root=Path(temp.name)
        w=watcher.Watcher(dict(wow_dir=str(root),account="SYNTHETIC",worker_url="https://test.invalid",watcher_token="synthetic-token",
                               verify_secret=SECRET,officer_character="Fern Melder",state_file=str(root/"state.json")))
        w.state.d["intake242"]=rows;w.state.save();w.worker.calls=[];w.worker.paused=lambda:None
        replies=list(responses)
        def call(method,path,body=None,retries=3):
            w.worker.calls.append((method,path,copy.deepcopy(body),retries))
            return replies.pop(0) if replies else (False,{})
        w.worker.call=call
        return w
    def write(self,w,rows,filename="OlympusVerify.lua",dbname="OlympusVerifyDB",metadata=None):
        w.sv_file.parent.mkdir(parents=True,exist_ok=True)
        w.sv_file.with_name(filename).write_text(dbname+"="+lua(dict(intake242=dict(entries=rows,**({"bridgeMetadata":metadata} if metadata else {})))),encoding="utf-8")
    def terminal(self,status="done",guid=""):
        r=original();r.update(state=status,attempted=True,acknowledgedAt=int(time.time())-30,
                             receipt=dict(id="a",status=status,character="First Last",guid=guid,discordRole=""))
        return r
    def test_unknown_verification_is_preserved_without_second_attempt(self):
        r=original();body=copy.deepcopy(r["body"]);digest=r["sha256"];w=self.watcher({"a":r},[(False,"network")])
        intake242.drain(w,False);intake242.drain(w,False)
        self.assertEqual(len(w.worker.calls),1);self.assertEqual(r["state"],"outcome_unknown")
        self.assertEqual((r["body"],r["sha256"]),(body,digest));w.state.save()
        restarted=watcher.Watcher(w.cfg);calls=[];restarted.worker.paused=lambda:None;restarted.worker.call=lambda *a,**k:(calls.append(a) or (False,{}))
        intake242.drain(restarted,False);self.assertEqual(calls,[])
    def _held_whisper(self, member):
        at = int(time.time()) - 7200
        eid = "e" * 32
        row = original(eid)
        proof = dict(version=1, member=member, observedAt=at, scopeHash="a"*16, mac="b"*32)
        row["body"].update(source="whisper", guidSource="native-whisper-event", locallyValid=True,
                           observationId="f"*32, observedAt=at, requestedAt=at, nativeMembership=proof)
        row["sha256"] = intake242._canonical_body(row["body"])[1]
        row.update(state="outcome_unknown" if member else "pending", attempted=True)
        if not member:
            row["policyHold"] = "server_intake_policy_held"
        w = self.watcher({eid: row}, [(True, dict(presenceOnly=True)), (True, dict(presenceOnly=True, verificationResults=[]))])
        self.write(w, {eid: dict(row["body"], status="pending")})
        return w, row, eid, at

    def _native(self, eid, code, when, member=True, guid="Player-1-ABCD"):
        record = original(eid)
        proof = dict(version=1, member=member, observedAt=when, scopeHash="a"*16, mac="b"*32)
        record["body"].update(source="whisper", guidSource="native-whisper-event", locallyValid=True,
                              observationId=eid, code=code, guid=guid, observedAt=when,
                              requestedAt=when, nativeMembership=proof)
        record["sha256"] = intake242._canonical_body(record["body"])[1]
        return record

    def test_longer_timeout_only_for_one_membership_whisper_ticket(self):
        worker = watcher.Worker("https://fixture.invalid", "fixture")
        now = int(time.time())
        first = self._native("a"*32, "ABCDEFG", now-5, False)["body"]
        second = self._native("b"*32, "ABCDEFG", now)["body"]
        other = self._native("c"*32, "BCDEFGH", now)["body"]
        for mode, retries, path, entries, timeout in (
                (True, 1, intake242.PATH, [first, second], 45),
                (True, 1, intake242.PATH, [second], 45),
                (True, 1, intake242.PATH, [second, other], 20),
                (True, 1, intake242.PATH, [original()["body"]], 20),
                (True, 1, intake242.PATH, [second]*26, 20),
                (True, 1, "/ingest/verify", [second], 20),
                (True, 3, intake242.PATH, [second], 20),
                (False, 1, intake242.PATH, [second], 20)):
            worker.membership_only = mode
            payload = dict(entries=entries, transportCapability="late-whisper-capacity285-v1")
            with patch.object(worker.opener, "open", return_value=io.BytesIO(b'{}')) as send:
                self.assertEqual(worker.call("POST", path, payload, retries=retries), (True, {}))
                self.assertEqual(send.call_count, 1)
                self.assertEqual(send.call_args.kwargs["timeout"], timeout)

    def test_isolated_whisper_timeout_is_uncertain_without_replay_or_final_backoff(self):
        row = self._native("a"*32, "ABCDEFG", int(time.time()))
        w = self.watcher({"a"*32: row}, [])
        w.worker.membership_only = True
        del w.worker.call
        with patch.object(w.worker.opener, "open", side_effect=TimeoutError("private")) as send, \
                patch.object(watcher.time, "sleep") as sleep, patch.object(watcher, "log") as log:
            intake242.drain(w, False)
            intake242.drain(w, False)
            self.assertEqual(send.call_count, 1)
            self.assertEqual(send.call_args.kwargs["timeout"], 45)
            sleep.assert_not_called()
            self.assertNotIn("private", str(log.call_args_list))
            self.assertNotIn("ABCDEFG", str(log.call_args_list))
            self.assertEqual(row["state"], "outcome_unknown")
            self.assertNotIn("receipt", row)

    def _display_followup(self, *, member=True, state="outcome_unknown", scope=None, tamper=False, age=7200):
        now = int(time.time())
        rows = {}
        for char, positive in (("a", False), ("b", member)):
            eid = char*32
            row = self._native(eid, "ABCDEFG", now-age-(char == "a"), positive)
            proof = row["body"]["nativeMembership"]
            proof["scopeHash"] = scope or hashlib.sha256(b"native-scope|1|OLYMPUS PRIME|Fixture Realm").hexdigest()[:16]
            proof["mac"] = "0"*32 if tamper else native_membership227.membership_mac(
                SECRET, "First Last", "Player-1-ABCD", "ABCDEFG", proof)
            row.update(state=state, attempted=True, sha256=intake242._canonical_body(row["body"])[1])
            rows[eid] = row
        w = self.watcher(rows, [])
        w.membership_only = True
        w.strict_display_file.parent.mkdir(parents=True, exist_ok=True)
        self.write(w, {key:dict(row["body"], status="pending") for key,row in rows.items()})
        return w, now

    def _read_display(self, w, snapshot, offsets, *, guid="Player-1-ABCD", name="First Last", resolves=None):
        calls = []
        def read(method, path, retries):
            self.assertEqual((method, path, retries), ("GET", watcher.STRICT_DISPLAY_PATH, 1))
            calls.append(offset)
            linked = resolves is not None and offset >= resolves
            return True, dict(protocol=watcher.STRICT_DISPLAY_BOUND, fetchedAt=snapshot+offset,
                snapshotAt=snapshot, guild="OLYMPUS PRIME", realm="Fixture Realm", unknown=[],
                verified=[dict(guid=guid, name=name, status="member", username="fixture_member", displayName=None,
                               bindingWitness="f"*64, verifiedAt=snapshot+offset)] if linked else [],
                unverified=[] if linked else [dict(guid=guid, name=name, pending=False)])
        w.worker.call = read
        for offset in offsets:
            with patch.object(watcher.time, "time", return_value=snapshot+offset):
                w.pull_strict_display()
        return calls

    def test_recovery_updates_display_without_replay_or_overwriting_unknown_history(self):
        for state in ("pending", "outcome_unknown"):
            w, now = self._display_followup(state=state)
            before = copy.deepcopy(w.state.d["intake242"])
            calls = self._read_display(w, now, [0, 10, 59, 60, 119, 120, 180, 300, 540], resolves=120)
            self.assertEqual(calls, [0, 60, 120])
            self.assertEqual(w.state.d["intake242"], before)
            text = w.strict_display_file.read_text("utf-8")
            self.assertIn('username = "fixture_member"', text)
            self.assertIn(f"snapshotAt = {now},", text)
            self.assertNotIn("ABCDEFG", text)
            self.assertNotIn("f"*64, text)

    def test_failed_extra_read_keeps_ordinary_cadence_and_stops_at_original_expiry(self):
        for first, expected in ((0, [120]), (480, [])):
            w, now = self._display_followup()
            self.assertEqual(self._read_display(w, now, [first]), [first])
            deadline = w._next_strict_display_pull
            original = w.strict_display_file.read_bytes()
            with patch.object(w.worker, "call", return_value=(False, "network")) as transport, \
                    patch.object(watcher.time, "time", return_value=now+first+60):
                w.pull_strict_display()
                transport.assert_called_once_with("GET", watcher.STRICT_DISPLAY_PATH, retries=1)
            self.assertEqual(w._next_strict_display_pull, deadline)
            self.assertEqual(w.strict_display_file.read_bytes(), original)
            self.assertEqual(self._read_display(w, now, [first+61, first+119, first+120], resolves=120), expected)

    def test_only_a_later_roster_rechecks_a_server_held_negative_without_replaying(self):
        for age, expected in ((7200, [0, 60]), (1, [0, 60]), (0, [0]), (-1, [0])):
            w, now = self._display_followup(member=False, state="pending", age=age)
            ledger = w.state.d["intake242"]
            del ledger["a"*32]
            row = ledger["b"*32]
            row["policyHold"] = "server_intake_policy_held"
            self.write(w, {"b"*32: dict(row["body"], status="pending")})
            before = copy.deepcopy(ledger)
            self.assertEqual(self._read_display(w, now, [0, 60, 120], resolves=60), expected)
            self.assertEqual(ledger, before)
            self.assertEqual("fixture_member" in w.strict_display_file.read_text("utf-8"), age > 0)

    def test_display_followup_expires_on_original_snapshot_even_if_poll_delayed(self):
        w, now = self._display_followup()
        self.assertEqual(self._read_display(w, now, [0, 60, 120, 180, 600, 605, 1200]), [0, 60, 120, 180])
        w, now = self._display_followup()
        self.assertEqual(self._read_display(w, now, [539, 599, 600, 659]), [539, 599])

    def test_no_extra_read_without_matching_positive_pending_evidence(self):
        for opts in (dict(member=False), dict(scope="f"*16), dict(tamper=True), dict(age=7*86400), dict(state="done")):
            w, now = self._display_followup(**opts)
            self.assertEqual(self._read_display(w, now, [0, 60, 120]), [0], opts)
        for opts in (dict(name="Another Name"), dict(guid="Player-1-BBBB")):
            w, now = self._display_followup()
            self.assertEqual(self._read_display(w, now, [0, 60, 120], **opts), [0], opts)
        w, now = self._display_followup()
        self.assertEqual(self._read_display(w, now, [0]), [0])
        self.write(w, {})
        self.assertEqual(self._read_display(w, now, [60, 120]), [])
        w, now = self._display_followup()
        self.assertEqual(self._read_display(w, now, [0]), [0])
        w._local_correspondence_blocked280 = frozenset({"b"*32})
        self.assertEqual(self._read_display(w, now, [60, 120]), [])

    def test_slow_whisper_cannot_spend_other_tickets_or_require_a_new_sync(self):
        now = int(time.time())
        rows = {char*32:self._native(char*32, char.upper()+"BCDEFG", now) for char in "abc"}
        first, second, third = rows.values()
        receipt = dict(id="b"*32, status="done", character="First Last", guid="Player-1-ABCD", outcome="member")
        w = self.watcher(rows, [(False, {}), (True, dict(version=242, acknowledgements=[receipt])), (False, {})])
        intake242.drain(w, False)
        self.assertTrue(first["attempted"])
        self.assertFalse(second["attempted"] or third["attempted"])
        intake242.drain(w, False)
        self.assertEqual(second["state"], "done")
        intake242.drain(w, False)
        intake242.drain(w, False)
        self.assertEqual(first["state"], "outcome_unknown")
        self.assertEqual(third["state"], "outcome_unknown")
        self.assertEqual([[e["id"] for e in p["entries"]] for _,_,p,_ in w.worker.calls],
                         [["a"*32], ["b"*32], ["c"*32]])

    def test_native_mail_has_a_separate_budget_and_preserves_same_ticket_conflicts(self):
        now = int(time.time())
        first = dict(body=dict(type="verify", source="mail", code="ABCDEFG", mailProof242={}))
        other = dict(body=dict(type="verify", source="mail", code="BCDEFGH", mailProof242={}))
        whisper = self._native("a"*32,"ABCDEFG",now-30)
        role = original("role","role")
        self.assertEqual(intake242._isolate_whispers([first,other],now),[first])
        self.assertEqual(intake242._isolate_whispers([role,first,other],now),[role])
        self.assertEqual(intake242._isolate_whispers([first,other,whisper],now),[first,whisper])

    def test_whispers_keep_conflicts_and_late_groups_intact(self):
        now = int(time.time())
        first = self._native("a"*32,"ABCDEFG",now-30,False)
        other = self._native("b"*32,"BCDEFGH",now-10)
        later = self._native("c"*32,"ABCDEFG",now-5)
        conflict = self._native("d"*32,"ABCDEFG",now-7,guid="Player-1-FFFF")
        self.assertEqual(intake242._isolate_whispers([first,other,later],now),[later,first])
        self.assertEqual(intake242._isolate_whispers([first,other,later,conflict],now),[first,later,conflict])
        self.assertEqual(intake242._isolate_whispers([first,other,later],now+600),[first,later])
        self.assertEqual(intake242._isolate_whispers([original("role","role"),other],now)[0]["body"]["type"],"role")

    def test_same_ticket_on_either_side_of_wire_limit_stays_together(self):
        now = int(time.time())
        rows = {("a"*32):self._native("a"*32,"ABCDEFG",now-10,False)}
        for i in range(24):
            eid = f"{i:024x}"
            rows[eid] = original(eid,"donation")
        rows["b"*32] = self._native("b"*32,"ABCDEFG",now-2)
        w = self.watcher(rows, [])
        intake242.drain(w,False)
        self.assertEqual([r["id"] for r in w.worker.calls[0][2]["entries"]],["b"*32,"a"*32])
        self.assertEqual(sum(r["attempted"] for r in rows.values()),2)
        intake242.drain(w,False)
        self.assertEqual(len(w.worker.calls[1][2]["entries"]),24)

    def test_oversized_ticket_stays_intact_and_does_not_starve_other_tickets(self):
        now = int(time.time())
        rows = {f"{i:032x}":self._native(f"{i:032x}","ABCDEFG",now) for i in range(26)}
        rows["c"*32] = self._native("c"*32,"BCDEFGH",now)
        w = self.watcher(rows, [])
        intake242.drain(w,False)
        self.assertFalse(w.worker.calls)
        self.assertFalse(any(r["attempted"] for r in rows.values()))
        self.assertEqual(sum(bool(r.get("custodyHold280")) for r in rows.values()),26)
        intake242.drain(w,False)
        self.assertEqual([r["id"] for r in w.worker.calls[0][2]["entries"]],["c"*32])

    def test_only_opaque_whisper_review_markers_reach_the_queue(self):
        for member, reason in ((True, "unknown"), (False, "held")):
            with self.subTest(reason=reason):
                w, row, eid, at = self._held_whisper(member)
                frozen = copy.deepcopy(row)
                expected = f"whisper-review-v1|{eid}|Player-1-ABCD|{at}|{int(member)}|{'b'*32}|{reason}"
                tag = hmac.new(SECRET.encode(), expected.encode(), hashlib.sha256).hexdigest()[:32]
                holds = []
                self.assertEqual(intake242.receipts(w, whisper_holds=holds), [])
                self.assertEqual(holds, [tag])
                w.membership_only = True
                w.queue_file.parent.mkdir(parents=True, exist_ok=True)
                with patch.object(w, "pull_strict_display"):
                    w.pull_queue()
                text = w.queue_file.read_text(encoding="utf-8")
                queue = intake242.savedvars.parse(text)["OlympusQueue"]
                self.assertEqual(queue["whisperReview"], {tag: True})
                self.assertFalse(queue["intakeReceipts242"])
                for private in (eid, row["body"]["character"], row["body"]["guid"], row["body"]["code"], "b"*32, SECRET):
                    self.assertNotIn(private, text)
                self.assertEqual(row, frozen)
                self.assertEqual([call[0] for call in w.worker.calls], ["GET", "GET"])

    def test_no_marker_for_missing_local_request_tampering_privacy_or_expiry(self):
        for variant in ("missing", "other", "terminal", "private", "conflict", "expired",
                        "not_attempted", "negative_unknown", "local_policy"):
            with self.subTest(variant=variant):
                w, row, eid, at = self._held_whisper(variant not in ("negative_unknown", "local_policy"))
                if variant == "missing": self.write(w, {})
                if variant == "other": self.write(w, {eid: dict(row["body"], guid="Player-1-FFFF", status="pending")})
                if variant == "terminal": self.write(w, {eid: dict(row["body"], status="done")})
                if variant == "private": w._local_correspondence_blocked280 = frozenset({eid})
                if variant == "conflict": row["sourceConflict"] = True
                if variant == "not_attempted": row["attempted"] = False
                if variant == "negative_unknown":
                    row.pop("policyHold")
                    row["state"] = "outcome_unknown"
                if variant == "local_policy": row["policyHold"] = "transport_identity_held"
                holds = []
                with patch.object(intake242.time, "time", return_value=at+(7*86400 if variant=="expired" else 100)):
                    self.assertEqual(intake242.receipts(w, whisper_holds=holds), [])
                self.assertEqual(holds, [])
                self.assertFalse(w.worker.calls)

    def test_display_wakes_only_after_an_exact_confirmed_verification(self):
        for status, outcome, guid, wake in [
                ("done", "member", "Player-1-ABCD", True),
                ("rejected", "source_expired", "Player-1-ABCD", False),
                ("done", "member", "Player-1-ABCE", False)]:
            with self.subTest(status=status, guid=guid):
                row = original()
                receipt = dict(id="a", character="First Last", guid=guid, status=status, outcome=outcome)
                w = self.watcher({"a": row}, [(True, dict(version=242, acknowledgements=[receipt]))])
                w.membership_only = True
                w._next_strict_display_pull = 999
                intake242.drain(w, False)
                self.assertEqual(w._next_strict_display_pull, 0 if wake else 999)
                self.assertEqual(len(w.worker.calls), 1)

    def test_expired_source_goes_to_server_then_explicit_rejected_receipt(self):
        r=original();r["body"]["requestedAt"]=1;r["sha256"]=intake242._canonical_body(r["body"])[1]
        receipt=dict(id="a",character="First Last",guid="Player-1-ABCD",status="rejected",outcome="source_expired")
        w=self.watcher({"a":r},[(True,dict(version=242,acknowledgements=[receipt]))]);intake242.drain(w,False)
        self.assertEqual(w.worker.calls[0][2]["entries"][0]["requestedAt"],1);self.assertEqual(r["state"],"rejected")
        self.assertEqual(r["body"]["requestedAt"],1)
    def test_only_explicit_original_pre_effect_deferral_can_retry(self):
        r=original();body=copy.deepcopy(r["body"]);at=int(time.time())
        receipt=dict(id="a",character="First Last",guid="Player-1-ABCD",outcome="membership_source_pending",originalNoEffect=True)
        deferred=dict(version=242,acknowledgements=[],deferred=[receipt]);done=dict(version=242,acknowledgements=[dict(id="a",character="First Last",guid="Player-1-ABCD",status="done",outcome="member")])
        w=self.watcher({"a":r},[(True,deferred),(True,done)])
        with patch.object(intake242.time,"time",return_value=at):intake242.drain(w,False)
        with patch.object(intake242.time,"time",return_value=at+59):intake242.drain(w,False)
        self.assertEqual(len(w.worker.calls),1);self.assertFalse(r["retrySchedule280"]["spent"])
        with patch.object(intake242.time,"time",return_value=at+61):intake242.drain(w,False)
        self.assertEqual(len(w.worker.calls),2);self.assertEqual(r["state"],"done");self.assertTrue(r["retrySchedule280"]["spent"])
        self.assertEqual(r["body"],body);self.assertEqual(w.worker.calls[0][2],w.worker.calls[1][2])
    def test_incomplete_no_effect_receipt_and_restart_never_create_retry_authority(self):
        for restart in (False,True):
            r=original();at=int(time.time());receipt=dict(id="a",outcome="membership_source_pending",originalNoEffect=True)
            if restart:receipt.update(character="First Last",guid="Player-1-ABCD")
            w=self.watcher({"a":r},[(True,dict(version=242,acknowledgements=[],deferred=[receipt]))])
            with patch.object(intake242.time,"time",return_value=at):intake242.drain(w,False)
            if restart:
                w=watcher.Watcher(w.cfg);w.worker.calls=[];w.worker.paused=lambda:None;w.worker.call=lambda *a,**k:(w.worker.calls.append(a) or (False,{}))
            before=len(w.worker.calls)
            with patch.object(intake242.time,"time",return_value=at+61):intake242.drain(w,False)
            self.assertEqual(len(w.worker.calls),before)
    def test_unknown_receipt_cannot_remove_pending_source(self):
        r=original();body=copy.deepcopy(r["body"]);w=self.watcher({"a":r},[(True,dict(version=242,acknowledgements=[dict(id="other",character="First Last",guid="Player-1-ABCD",status="done")]))])
        intake242.drain(w,False);self.assertEqual(r["state"],"pending");self.assertTrue(r["attempted"]);self.assertEqual(r["body"],body)
    def test_batch_is_bounded_and_lost_donation_originals_never_repost(self):
        rows={f"{i:024x}":original(f"{i:024x}","donation") for i in range(30)};before=copy.deepcopy(rows)
        w=self.watcher(rows,[(False,"outage"),(True,dict(version=242,acknowledgements=[]))])
        intake242.drain(w,False);intake242.drain(w,False);intake242.drain(w,False)
        self.assertEqual([len(c[2]["entries"]) for c in w.worker.calls],[25,5])
        first={r["id"] for r in w.worker.calls[0][2]["entries"]};second={r["id"] for r in w.worker.calls[1][2]["entries"]}
        self.assertFalse(first&second);self.assertEqual(first|second,set(rows))
        for eid,r in rows.items():self.assertEqual((r["body"],r["sha256"]),(before[eid]["body"],before[eid]["sha256"]));self.assertTrue(r["attempted"])
    def test_receipt_time_is_original_and_mac_matches_addon_contract(self):
        r=self.terminal();at=r["acknowledgedAt"];w=self.watcher({"a":r},[])
        with patch.object(intake242.time,"time",return_value=at+1):receipt=intake242.receipts(w)[0]
        self.assertEqual((receipt["observedAt"],receipt["expiresAt"]),(at,at+86400))
        message=f"intake242|a|done||first last||{at}|{at+86400}"
        self.assertEqual(receipt["mac"],hmac.new(SECRET.encode(),message.encode(),hashlib.sha256).hexdigest()[:32])
        with patch.object(intake242.time,"time",return_value=at+86400):self.assertEqual(intake242.receipts(w),[])
        self.assertEqual(r["acknowledgedAt"],at)
    def test_terminal_receipt_expires_after_24h_and_48h_without_post_or_state_change(self):
        for status in ("done","rejected"):
            r=self.terminal(status);w=self.watcher({"a":r},[]);before=copy.deepcopy(w.state.d)
            with patch.object(w.state,"save",wraps=w.state.save) as save:
                for age in (86400,86401,172801):
                    with patch.object(intake242.time,"time",return_value=r["acknowledgedAt"]+age):
                        self.assertEqual(intake242.receipts(w),[]);intake242.drain(w,False)
                self.assertEqual(w.state.d,before);save.assert_not_called();self.assertEqual(w.worker.calls,[])
    def test_receipt_is_stable_within_original_ack_window_and_not_renewed(self):
        r=self.terminal();w=self.watcher({"a":r},[]);at=r["acknowledgedAt"]
        with patch.object(intake242.time,"time",return_value=at+1):first=intake242.receipts(w)
        with patch.object(intake242.time,"time",return_value=at+100):later=intake242.receipts(w)
        self.assertTrue(first);self.assertEqual(first,later);self.assertEqual(first[0]["expiresAt"],at+86400)
    def test_owned_source_conflict_holds_but_foreign_savedvariables_cannot_adopt_or_poison(self):
        w=self.watcher({},[]);body=original()["body"];self.write(w,{"a":body});intake242.collect(w)
        r=w.state.d["intake242"]["a"];before=copy.deepcopy(r);foreign={**body,"character":"Different"}
        self.write(w,{"a":foreign},"Olympus.lua","OlympusDB");intake242.collect(w);self.assertEqual(r,before)
        self.write(w,{"a":foreign});intake242.collect(w);self.assertTrue(r["sourceConflict"])
        self.assertEqual((r["body"],r["sha256"]),(before["body"],before["sha256"]))
        only=self.watcher({},[]);self.write(only,{"a":body},"Olympus.lua","OlympusDB");intake242.collect(only)
        self.assertEqual(only.state.d["intake242"],{})
    def test_bridge_metadata_is_not_adopted_and_cannot_hide_owned_body_drift(self):
        w=self.watcher({},[]);body=original()["body"];metadata={"a":dict(untrusted=True,origin="OlympusRecordDB-pendingRoleUpdates",automaticAuthority=False)}
        self.write(w,{"a":body},metadata=metadata);self.write(w,{"a":body},"OlympusRecord.lua","OlympusRecordDB");intake242.collect(w)
        self.assertNotIn("a",w.state.d["intake242"])
        self.write(w,{"a":body});intake242.collect(w);r=w.state.d["intake242"]["a"];r.update(state="outcome_unknown",attempted=True);before=copy.deepcopy(r)
        self.write(w,{"a":{**body,"character":"Changed Name"}},metadata=metadata);intake242.collect(w);self.assertEqual(r,before)
        self.write(w,{"a":{**body,"character":"Changed Name"}});intake242.collect(w)
        self.assertTrue(r["sourceConflict"]);self.assertEqual((r["state"],r["attempted"],r["body"],r["sha256"]),("outcome_unknown",True,before["body"],before["sha256"]))
    def test_exact_observation_only_suppresses_its_own_saved_event(self):
        r=original();r["body"].update(source="whisper",guid="Player-1-ABCD",observationId="a"*32,observedAt=100);r.update(state="outcome_unknown",attempted=True)
        w=self.watcher({"a":r},[]);same=dict(type="whisper",guid="Player-1-ABCD",observationId="a"*32,ts=100)
        self.assertTrue(intake242.handles_verify(w,"First Last","ABCDEF",same))
        self.assertFalse(intake242.handles_verify(w,"First Last","ABCDEF",{**same,"observationId":"b"*32,"ts":701}))
        self.assertFalse(intake242.handles_verify(w,"First Last","ABCDEF",None));self.assertEqual((r["state"],r["attempted"]),("outcome_unknown",True))
    def test_legacy_observation_matches_exact_missing_proof_time_not_all_uses_of_code(self):
        r=original();r["body"].pop("guid");r["body"].update(source="whisper",observedAt=100);r["sha256"]=intake242._canonical_body(r["body"])[1]
        r.update(state="rejected",attempted=True);w=self.watcher({"a":r},[])
        self.assertTrue(intake242.handles_verify(w,"First Last","ABCDEF",dict(type="whisper",ts=100)))
        self.assertFalse(intake242.handles_verify(w,"First Last","ABCDEF",dict(type="whisper",ts=701)))
        self.assertFalse(intake242.handles_verify(w,"First Last","ABCDEF",dict(type="whisper",ts=100,guid="Player-1-ABCD")));self.assertEqual(r["state"],"rejected")
    def test_receipt_none_guid_is_signed_as_empty_without_changing_original_receipt(self):
        r=self.terminal(guid=None);w=self.watcher({"a":r},[]);at=r["acknowledgedAt"]
        with patch.object(intake242.time,"time",return_value=at+1):receipt=intake242.receipts(w)[0]
        self.assertEqual(receipt["guid"],"");self.assertIsNone(r["receipt"]["guid"])
        message=f"intake242|a|done||first last||{at}|{at+86400}"
        self.assertEqual(receipt["mac"],hmac.new(SECRET.encode(),message.encode(),hashlib.sha256).hexdigest()[:32])


if __name__=="__main__":unittest.main()
