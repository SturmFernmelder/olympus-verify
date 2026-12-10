import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import discord_ban_audit as audit


def rows(*ids):
    return [{"user": {"id": value, "username": "private"}, "reason": "private"} for value in ids]


class BanAuditTests(unittest.TestCase):
    def test_paginates_to_empty_even_after_short_page(self):
        pages = {None: rows("9"), "9": rows("10", "11"), "11": []}
        self.assertEqual(audit.scan(audit.FOREVER, lambda guild, cursor: pages[cursor]), {"9", "10", "11"})

    def test_full_page_and_empty_follow_up(self):
        people = tuple(str(x) for x in range(1, 1001))
        calls = []
        def fetch(guild, after):
            calls.append(after)
            return rows(*people) if after is None else []
        self.assertEqual(len(audit.scan(audit.ASMONGOLD, fetch)), 1000)
        self.assertEqual(calls, [None, "1000"])

    def test_rejects_malformed_unordered_and_duplicate_data(self):
        for bad in [rows("10", "9"), rows("9", "9"), rows("09"), rows(123), rows(str(2**64)), {}, [None]]:
            with self.subTest(bad=bad), self.assertRaises(audit.AuditError):
                audit.scan(audit.FOREVER, lambda guild, after: bad)

    def test_change_between_reads_holds_comparison(self):
        calls = 0
        def fetch(guild, after):
            nonlocal calls
            if guild == audit.ASMONGOLD or after is not None:
                return []
            calls += 1
            return rows(str(calls))
        with self.assertRaisesRegex(audit.AuditError, "changed"):
            audit.stable_scans(fetch)

    def test_compares_ids_and_leaks_no_names_or_reasons(self):
        live = audit.stable_scans(lambda guild, after: [] if after else (
            rows("2", "3", "10") if guild == audit.FOREVER else rows("3", "4")))
        self.assertEqual(audit.compare(live), {
            "counts": {"forever": 3, "asmongold": 2, "both": 1, "forever_only": 2, "asmongold_only": 1},
            "forever_only": ["2", "10"], "asmongold_only": ["4"]})

    def test_offline_exports_require_counts_scope_and_declared_completeness(self):
        good = {"guild_id": audit.FOREVER, "captured_at": 1, "complete": True, "count": 1, "user_ids": ["10"]}
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "export.json"
            for bad in [{"complete": False}, {"count": 2}, {"guild_id": audit.ASMONGOLD},
                        {"captured_at": False}, {"user_ids": ["10", "10"]}, {"user_ids": ["oops"]}]:
                path.write_text(json.dumps(dict(good, **bad)), encoding="utf-8")
                with self.subTest(bad=bad), self.assertRaises(audit.AuditError):
                    audit.read_export(path, audit.FOREVER)
            path.write_text(json.dumps(good), encoding="utf-8")
            self.assertEqual(audit.read_export(path, audit.FOREVER), ({"10"}, 1))

    def test_output_new_file_only_stdout_counts_only(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()) as stdout:
            paths = [Path(tmp) / name for name in ("a", "b", "delta")]
            for guild, path, who in zip(audit.GUILDS, paths, ["123456789", "987654321"]):
                path.write_text(json.dumps({"guild_id": guild, "captured_at": 1,
                    "complete": True, "count": 1, "user_ids": [who]}), encoding="utf-8")
            args = ["--exports", *map(str, paths[:2]), "--output", str(paths[2])]
            self.assertEqual(audit.main(args), 0)
            self.assertNotIn("123456789", stdout.getvalue())
            self.assertEqual(json.loads(paths[2].read_text())["forever_only"], ["123456789"])
            with contextlib.redirect_stderr(io.StringIO()):
                self.assertEqual(audit.main(args), 1)


if __name__ == "__main__":
    unittest.main()
