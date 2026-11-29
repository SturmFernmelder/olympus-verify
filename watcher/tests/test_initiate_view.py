"""Read the actual two generated Lua formats through the officer view's poller."""
import copy
from pathlib import Path
import tempfile
import unittest

import test_directive_rank_transition as fixtures
import initiate_view as view
import launch_operations229 as launch
from watcher import Watcher, STRICT_DISPLAY_PROTOCOL


class InitiateViewTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.directory = Path(tmp.name)
        self.files = view.Files(self.directory)
        f = fixtures.DirectiveTransition()
        f.setUp()
        self.at = f.at
        self.display = dict(protocol=STRICT_DISPLAY_PROTOCOL, guild="OLYMPUS PRIME", realm="Native Realm",
                            fetchedAt=f.at, snapshotAt=f.at-1, verified=[], unverified=[], unknown=[])
        self.records = []
        for start, count in ((0, 20), (20, 2)):
            targets = [f"Player-1-{i:08X}" for i in range(start, start+count)]
            page = f.page()
            page.update(memberCount=25)
            page["entitlements"].update(scanned=count, total=25, unscanned=25-count)
            template = page["promotions"].pop()
            for i, guid in enumerate(targets, start=start):
                name = "Ñò Life" if i == 20 else f"Character {i:02d}"
                self.display["verified"].append(dict(name=name, guid=guid, username=f"handle_{i}",
                                                    displayName="Not a public field of this window", status="member"))
                row = copy.deepcopy(template)
                row.update(name=name, guid=guid)
                row["intent"].update(targetGuid=guid, name=name)
                page["promotions"].append(row)
            self.records.append(dict(version=2, protocol=launch.DIRECTIVE_PROTOCOL, controlId=f"{f.at}:{start+1}",
                            actorGuid=f.actor, confirmations="[]", scopeHash=f.scope, observedAt=f.at, startedAt=f.at,
                            targetGuids=targets, targetsDigest=launch.targets_digest276(targets), coverageKind="selected-guids",
                            snapshotId=12, snapshotAt=f.at-1, expiresAt=f.at+599, running=False, completed=True,
                            stoppedReason=None, attempts=1, page=page, coveredGuids=list(targets)))
        self.write()

    def write(self):
        display = Watcher.render_strict_display(self.display, self.display["fetchedAt"])
        checks = launch.render_sweep(self.records, self.at)
        self.assertIsInstance(checks, str)
        self.assertIsInstance(display, str)
        (self.directory / (view.DISPLAY + ".lua")).write_text(display, encoding="utf-8")
        (self.directory / (view.CHECKS + ".lua")).write_text(checks, encoding="utf-8")

    def test_all_pages_search_and_monotonic_expiration_without_rewrite(self):
        data = self.files.get(self.at)
        self.assertEqual((data.targets, data.completed, data.groups), (22, 2, 2))
        self.assertEqual(len(data.rows), 22)
        self.assertTrue(all(row.state == view.REVIEW and row.target == "Member" for row in data.rows))
        self.assertEqual(view.filtered(data.rows, "ÑÒ", "All"), view.filtered(data.rows, "@handle_20", view.REVIEW))
        self.assertEqual(len(view.filtered(data.rows, "Ñò", view.REVIEW)), 1)
        self.assertNotIn("Not a public field", repr(data))
        self.assertNotIn("synthetic-intent", repr(data))
        expired = self.files.get(self.at+500)
        self.assertTrue(all(row.state == view.STALE and not row.target for row in expired.rows))
        self.assertEqual(expired.rows[0].discord, "@handle_0")
        gone = self.files.get(self.at+599)
        self.assertIn("expired", gone.message)
        self.assertFalse(gone.rows)
        self.assertFalse(self.files.get(self.at+400).rows)  # Backdating the workstation cannot reopen a handle.

    def test_checking_held_then_completed_files_change_with_wow_open(self):
        final = copy.deepcopy(self.records)
        for rec, running in zip(self.records, (True, False)):
            rec.update(completed=False, running=running, attempts=0, page=None, coveredGuids=[],
                       stoppedReason=None if running else "source-unknown")
        self.write()
        initial = self.files.get(self.at)
        self.assertEqual(len(view.filtered(initial.rows, "", view.CHECKING)), 20)
        self.assertEqual(len(view.filtered(initial.rows, "", view.HELD)), 2)
        self.records = final
        p = self.records[0]["page"]
        old = p["promotions"].pop()
        p["held"].append(dict(guid=old["guid"], name=old["name"], reason="pending-verification"))
        self.display["fetchedAt"] += 1
        self.write()
        newer = self.files.get(self.at+1)
        self.assertEqual(len(view.filtered(newer.rows, "", view.WAITING)), 1)
        self.assertEqual(len(view.filtered(newer.rows, "", view.REVIEW)), 21)

    def test_newer_roster_clock_applies_separately_to_each_group(self):
        self.display["snapshotAt"] = self.at
        rec = self.records[-1]
        rec.update(snapshotAt=self.at, snapshotId=13, expiresAt=self.at+600)
        page = rec["page"]
        page.update(snapshotAt=self.at, snapshotId=13)
        page["scan"].update(expiresAt=rec["expiresAt"])
        for row in page["promotions"]:
            row["intent"].update(originSnapshotId=13, lastSnapshotId=13, originSnapshotAt=self.at, lastObservedAt=self.at)
        self.write()
        rows = self.files.get(self.at).rows
        self.assertEqual(len(view.filtered(rows, "", view.STALE)), 20)
        self.assertEqual(len(view.filtered(rows, "", view.REVIEW)), 2)

    def test_held_rank_change_is_excluded_but_unavailable_role_stays_held(self):
        page = self.records[0]["page"]
        for reason in ("selected-rank-changed", "discord-entitlement-unknown"):
            row = page["promotions"].pop()
            page["held"].append(dict(guid=row["guid"], name=row["name"], reason=reason))
        self.write()
        data = self.files.get(self.at)
        self.assertEqual(len(data.rows), 21)
        self.assertEqual(len(view.filtered(data.rows, "", view.REVIEW)), 20)
        self.assertEqual(len(view.filtered(data.rows, "", view.HELD)), 1)
        expired = self.files.get(self.at + 601)
        self.assertFalse(expired.rows)
        self.assertFalse(view.filtered(expired.rows, data.rows[0].discord, view.STALE))

    def test_explicit_intent_and_actor_required_even_for_a_verified_name(self):
        path = self.directory / (view.CHECKS + ".lua")
        original = path.read_text(encoding="utf-8")
        # A malformed local file must not display any positive recommendations.
        for changed in (original.replace("acknowledgedSteps=0", "acknowledgedSteps=1", 1),
                        original.replace("requiresNativeRecheck=true", "requiresNativeRecheck=1", 1),
                        original.replace("actorGuid=\"Player-1-0000AAAA\"", "actorGuid=\"Player-1-0000AAAB\"", 1)):
            self.assertNotEqual(changed, original)
            path.write_text(changed, encoding="utf-8")
            self.assertFalse(view.filtered(self.files.get(self.at).rows, "", view.REVIEW))

    def test_scope_guid_removal_or_partial_write_cannot_supply_readiness(self):
        dropped = self.display["verified"].pop()
        self.display["unverified"].append(dict(name=dropped["name"], guid=dropped["guid"], pending=True))
        self.write()
        self.assertEqual(len(self.files.get(self.at).rows), 21)
        self.display["realm"] = "Different Realm"
        self.write()
        self.assertFalse(self.files.get(self.at).rows)
        (self.directory / (view.CHECKS + ".lua")).write_text("OlympusInitiateChecks={", encoding="utf-8")
        self.assertFalse(self.files.get(self.at).rows)

    def test_zero_native_receipt_requires_matching_fresh_roster(self):
        receipt = dict(scopeHash=self.records[0]["scopeHash"], snapshotId=12, snapshotAt=self.at-1)
        path = self.directory / (view.CHECKS + ".lua")
        def write_receipt():
            path.write_text(launch.render_sweep([], self.at, receipt), encoding="utf-8")
        write_receipt()
        self.assertIn("No native Initiates", self.files.get(self.at).message)
        self.assertFalse(self.files.get(self.at).rows)
        receipt["snapshotAt"] -= 1
        write_receipt()
        self.assertIn("stale", self.files.get(self.at).message)
        receipt.update(snapshotAt=self.at-1, scopeHash="0"*16)
        write_receipt()
        self.assertIn("stale", self.files.get(self.at).message)
        path.write_text("OlympusInitiateChecks={version=1,records={}}", encoding="utf-8")
        self.assertIn("Waiting", self.files.get(self.at).message)
        self.assertIn("expired", self.files.get(self.at+600).message)

    def test_all_verified_needs_only_a_fresh_scoped_display_and_reflects_erasure(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.display["verified"][0]["username"] = None
        self.write()
        (self.directory / (view.CHECKS + ".lua")).unlink()
        get = lambda: self.files.get(self.at, verified_members=True)
        self.assertEqual(len(get().rows), 22)
        named = view.filtered(get().rows, "@handle_20", "All")
        self.assertEqual(named, (view.Row("Ñò Life", "@handle_20", "Verified", checked=self.at),))
        self.assertEqual(get().rows[0].discord, "")
        self.assertFalse(any(row.target for row in get().rows))
        erased = self.display["verified"].pop(20)
        self.display["fetchedAt"] += 1
        self.at += 1
        self.display["unknown"].append(dict(name=erased["name"], guid=erased["guid"], reason="link_review"))
        self.write()
        self.assertFalse(view.filtered(get().rows, "Ñò", "All"))
        self.display["realm"] = "Another realm"
        self.write()
        self.assertFalse(get().rows)
        (self.directory / (view.DISPLAY + ".lua")).unlink()
        self.assertFalse(get().rows)

    def test_observed_erasure_survives_restore_in_all_filters_even_with_missing_checks(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        char = self.display["verified"][20]
        self.write()
        path = self.directory / (view.DISPLAY + ".lua")
        before = path.read_bytes()
        self.assertTrue(view.filtered(self.files.get(self.at, verified_members=True).rows, char["username"], "All"))
        self.display["verified"].remove(char)
        self.display["fetchedAt"] += 2
        self.write()
        removed = path.read_bytes()
        (self.directory / (view.CHECKS + ".lua")).unlink()
        now = self.at + 2
        self.assertFalse(self.files.get(now).rows)  # The newer redaction arrives while checks are unavailable.
        path.unlink()
        self.assertFalse(self.files.get(now, verified_members=True).rows)
        path.write_text("OlympusVerifyLists={", encoding="utf-8")
        self.assertFalse(self.files.get(now).rows)
        path.write_bytes(before)
        for members in (False, True):
            stale = self.files.get(now, verified_members=members)
            self.assertIn("older", stale.message)
            self.assertFalse(stale.rows)
        self.display["snapshotAt"] -= 1
        self.display["fetchedAt"] += 1
        self.write()
        self.assertFalse(self.files.get(now+1, verified_members=True).rows)
        self.display["snapshotAt"] += 1
        self.display["fetchedAt"] -= 1
        now += 1
        path.write_bytes(removed)
        self.assertEqual(len(self.files.get(now, verified_members=True).rows), 21)
        self.display["verified"].append(char)
        self.write()  # Conflicting bytes with both identical source timestamps.
        self.assertFalse(self.files.get(now, verified_members=True).rows)
        path.write_bytes(removed)
        self.assertFalse(self.files.get(now, verified_members=True).rows)  # Same-stamp conflict remains held.
        self.display["verified"].remove(char)
        self.display["fetchedAt"] += 1
        self.write()
        current = self.files.get(now+1, verified_members=True)
        self.assertEqual(len(current.rows), 21)
        self.assertFalse(view.filtered(current.rows, char["username"], "All"))
        self.assertFalse(self.files.get(self.at+599, verified_members=True).rows)
        self.assertFalse(self.files.get(self.at+500, verified_members=True).rows)

    def test_window_search_and_filters(self):
        try:
            import tkinter as tk
        except ImportError:
            self.skipTest("Tk is unavailable")
        try:
            root = tk.Tk()
        except tk.TclError:
            self.skipTest("Tk requires a graphical display")
        root.withdraw()
        self.addCleanup(root.destroy)
        tree, query, state = view.show(root, self.directory, lambda: self.at)
        self.assertEqual(len(tree.get_children()), 22)
        query.set("@handle_20")
        self.assertEqual(len(tree.get_children()), 1)
        self.assertEqual(tree.item(tree.get_children()[0], "values")[:2], ("Ñò Life", "@handle_20"))
        state.set(view.STALE)
        self.assertFalse(tree.get_children())
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        (self.directory / (view.CHECKS + ".lua")).unlink()
        state.set(view.VERIFIED_MEMBERS)
        self.assertEqual(tree.item(tree.get_children()[0], "values")[:4], ("Ñò Life", "@handle_20", "Verified", "—"))
        self.write_standings(((20, "knight"),))
        state.set(view.VETERAN_STANDING)
        self.assertEqual(tree.item(tree.get_children()[0], "values")[:4], ("Ñò Life", "@handle_20", "Knight or higher", "Yes"))
        self.assertEqual(tree.heading("target", "text"), "Meets Knight rule?")
        self.assertEqual(tree.item(tree.get_children()[0], "values")[-1], "Await promotion check")
        query.set("")
        self.write_standings(((0, "non-knight"), (20, "knight")))
        state.set(view.VETERAN_CANDIDATES)
        self.assertEqual([tree.item(i, "values")[0] for i in tree.get_children()], ["Ñò Life"])

    def write_standings(self, outcomes, expires=None, checked=None, extra="", staged_digest=None, desktop=False, per_row=None):
        digest = self.files.read(view.DISPLAY).digest
        rows = []
        for index, outcome in outcomes:
            suffix = extra + (per_row or {}).get(index, "")
            rows.append(f'{{verifiedIndex={index},kind="members",standing="{outcome}",'
                        f'checkedAt={checked or self.at},expiresAt={expires or self.at + 3600}{suffix}}}')
        member_checks = f',memberChecksSha256="{staged_digest}"' if staged_digest else ""
        mode = ",desktopOnly=true" if desktop else ""
        content = f'{view.STANDING_FILE}={{version=1,displaySha256="{digest}"{member_checks}{mode},rows={{{",".join(rows)}}}}}'
        (self.directory / (view.STANDING_FILE + ".lua")).write_text(content, encoding="utf-8")

    def test_desktop_only_knight_appears_without_arming_a_promotion(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        self.write_standings(((0, "knight"), (1, "non-knight")), desktop=True)
        rows = self.files.get(self.at, veteran_standing=True).rows
        self.assertEqual([(r.target, r.next_step, r.staged_until) for r in rows],
                         [("Yes", "Sync when idle", 0), ("No", "Await Knight rank", 0)])
        for extra, digest in [("", "a"*64), (f",stagedUntil={self.at+60}", None)]:
            self.write_standings(((0, "knight"),), desktop=True, extra=extra, staged_digest=digest)
            self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)

    def test_dated_standings_without_sync_hide_old_handles_and_reflect_redaction(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        self.write_standings(((0, "not-in-discord-server"), (1, "non-knight"), (20, "knight")))
        get = lambda at: self.files.get(at, veteran_standing=True).rows
        self.assertEqual([(row.state, row.target) for row in get(self.at)],
                         [("Outside Discord server", "No"), ("Below Knight", "No"), ("Knight or higher", "Yes")])
        later = self.at + 601
        self.assertTrue(all(row.checked == self.at and row.discord == "" for row in get(later)))
        self.assertEqual(len(get(later)), 3)
        self.assertFalse(self.files.get(later, verified_members=True).rows)
        removed = self.display["verified"].pop()
        self.display["unknown"].append(dict(name=removed["name"], guid=removed["guid"], reason="link_review"))
        self.display["fetchedAt"] += 1
        self.write()
        self.assertFalse(get(later))

    def test_standing_rejects_ambiguous_indices_malformed_dates_and_unknown_outcomes(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        for outcomes, when in ((((22, "knight"),), self.at), (((0, "knight"), (0, "non-knight")), self.at),
                               (((1, "unavailable"),), self.at), (((0, "knight"),), self.at + 1)):
            self.write_standings(outcomes, checked=when)
            self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)
        self.write_standings(((0, "non-knight"),), expires=self.at + 1)
        self.assertTrue(self.files.get(self.at, veteran_standing=True).rows)
        self.assertFalse(self.files.get(self.at+1, veteran_standing=True).rows)
        self.write_standings(((0, "knight"),), expires=self.at+86400)
        self.assertFalse(self.files.get(self.at+86400, veteran_standing=True).rows)

    def test_historical_character_check_never_attaches_a_handle_even_with_fresh_display(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        self.write_standings(((0, "knight"),), extra=",characterOnly=true")
        self.assertEqual(self.files.get(self.at, veteran_standing=True).rows,
                         (view.Row("Character 00", "", "Knight or higher", "Yes", self.at, "Sync when idle"),))
        self.write_standings(((0, "knight"),), extra=",characterOnly=1")
        self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)

    def test_mixed_sources_distinguish_current_signed_and_desktop_only_knights(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        outcomes = ((0, "knight"), (1, "knight"), (2, "non-knight"), (3, "not-in-discord-server"))
        self.write_standings(outcomes, per_row={1: ",desktopOnly=true,characterOnly=true",
                                                2: ",desktopOnly=true", 3: ",desktopOnly=true"})
        current = self.files.get(self.at, veteran_standing=True).rows
        self.assertEqual([r.next_step for r in current],
                         ["Await promotion check", "Sync when idle", "Await Knight rank", "Await Discord rejoin"])
        self.assertEqual([r.discord for r in current], ["@handle_0", "", "@handle_2", "@handle_3"])
        self.assertTrue(all(not r.discord for r in self.files.get(self.at+600, veteran_standing=True).rows))

    def test_mixed_source_refuses_ambiguous_provenance_authority_or_duplicates(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        outcomes = ((0, "knight"), (1, "knight"))
        for suffix in (",desktopOnly=false", ",desktopOnly=1", ',desktopOnly="true"',
                       f",desktopOnly=true,stagedUntil={self.at+1}", ',desktopOnly=true,bindingWitness="private"'):
            with self.subTest(suffix=suffix):
                self.write_standings(outcomes, per_row={1: suffix}, staged_digest="a" * 64)
                self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)
        # All-desktop uses an envelope marker; a mixed page uses exact per-row markers.
        for kwargs in ({"extra": ",desktopOnly=true"}, {"desktop": True, "per_row": {1: ",desktopOnly=true"}}):
            self.write_standings(outcomes, **kwargs)
            self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)
        self.write_standings(((0, "knight"), (0, "non-knight"), (1, "knight")), per_row={1: ",desktopOnly=true"})
        self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)

    def test_rejoin_below_knight_gives_dated_guidance_without_promotion(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        self.write_standings(((0, "non-knight"),), extra=f',previousStanding="not-in-discord-server",changedAt={self.at}')
        row, = self.files.get(self.at, veteran_standing=True).rows
        self.assertEqual((row.change, row.changed_at, row.next_step), ("Rejoined Discord", self.at, "Await Knight rank"))
        self.assertIn("below Knight", view.veteran_guidance(row))
        for extra in (',previousStanding="knight"', f',changedAt={self.at}',
                      f',previousStanding="non-knight",changedAt={self.at}', f',previousStanding="knight",changedAt={self.at+1}'):
            self.write_standings(((0, "non-knight"),), extra=extra)
            self.assertFalse(self.files.get(self.at, veteran_standing=True).rows)

    def test_staged_veteran_requires_matching_sealed_projection_and_expires_on_screen(self):
        self.display["realm"] = launch.PRIME_REALM_LABEL
        self.write()
        source = view.read_display(self.files.read(view.DISPLAY).data[view.DISPLAY])
        record = copy.deepcopy(self.records[0])
        record["scopeHash"] = source[2]
        page = record["page"]
        page.update(realm=source[1], scopeHash=source[2])
        scheme = launch.rank_scheme(page["rankProfile"], page["rankSchemeDigest"])
        for row in page["promotions"]:
            row.update(currentSlot=scheme["member"], targetSlot=scheme["veteran"], targetName="Veteran", reason="knight-veteran")
            row["intent"].update(startSlot=scheme["member"], finalSlot=scheme["veteran"], reason="knight-veteran")
        path = self.directory / (view.MEMBER_CHECKS + ".lua")
        def publish():
            path.write_text(launch.render_sweep([record], self.at, member_checks=True), encoding="utf-8")
            return self.files.read(view.MEMBER_CHECKS).digest
        deadline = self.at + 20
        digest = publish()
        # Both GUIDs are in the same actual sealed current MemberChecks file. The
        # mixed receipt grants the staged label only to the selected signed row.
        self.write_standings(((0, "knight"), (1, "knight")), staged_digest=digest,
                             per_row={0: f",stagedUntil={deadline}", 1: ",desktopOnly=true"})
        signed, desktop = self.files.get(self.at, veteran_standing=True).rows
        self.assertEqual((signed.next_step, signed.staged_until), ("Reload to review", deadline))
        self.assertEqual((desktop.next_step, desktop.staged_until), ("Sync when idle", 0))
        self.write_standings(((0, "knight"),), expires=self.at+5, extra=f',stagedUntil={deadline}', staged_digest=digest)
        row, = self.files.get(self.at, veteran_standing=True).rows
        self.assertEqual((row.next_step, row.staged_until), ("Reload to review", self.at + 5))
        self.assertIn("local time", view.veteran_guidance(row))
        self.assertFalse(self.files.get(self.at+5, veteran_standing=True).rows)
        self.write_standings(((0, "knight"), (20, "knight")), extra=f',stagedUntil={deadline}', staged_digest=digest)
        def next_steps(at):
            return [r.next_step for r in self.files.get(at, veteran_standing=True).rows]
        self.assertEqual(next_steps(self.at+5), ["Reload to review", "Await promotion check"])
        path.unlink()
        self.assertEqual(next_steps(self.at+5), ["Await promotion check"] * 2)
        publish()
        self.assertEqual(next_steps(deadline), ["Await promotion check"] * 2)
        self.assertEqual(next_steps(self.at+600), ["Sync when idle"] * 2)
