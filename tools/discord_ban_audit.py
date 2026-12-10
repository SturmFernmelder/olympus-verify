"""Compare the two guilds' ban inventories by Discord account ID (GET only).

Live: python tools/discord_ban_audit.py --live [--output PRIVATE/report.json]
Uses DISCORD_BOT_TOKEN from the process environment. No token files are opened.
Offline: use --exports FOREVER.json ASMONGOLD.json in place of --live.
Each private export is an object with guild_id, complete (true), count,
captured_at (Unix seconds) and user_ids (an array of decimal strings).
Offline completeness is the exporter's assertion. Live mode requires equal
results from two full scans. stdout always contains counts only.
"""

import argparse
import json
import math
import os
import re
import sys
import time
from pathlib import Path
from urllib import error, request

FOREVER = "1578862258392408185"
ASMONGOLD = "236932545793490944"
GUILDS = (FOREVER, ASMONGOLD)
API = "https://discord.com/api/v10"
PAGE_SIZE = 1000
MAX_BODY = 8 * 1024 * 1024


class AuditError(Exception):
    pass


class NoRedirect(request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def account_id(value):
    if (not isinstance(value, str) or not re.fullmatch(r"[1-9][0-9]{0,19}", value)
            or int(value) > (1 << 64) - 1):
        raise AuditError("Invalid snowflake in ban inventory.")
    return value


def read_page(opener, token, guild, after):
    if guild not in GUILDS:
        raise AuditError("Unexpected guild for ban inventory.")
    url = f"{API}/guilds/{guild}/bans?limit={PAGE_SIZE}"
    if after is not None:
        url += f"&after={account_id(after)}"
    req = request.Request(url, method="GET", headers={
        "Authorization": "Bot " + token,
        "User-Agent": "DiscordBot (https://olympus.roachcouncil.com, 1.0)",
    })
    for attempt in range(4):
        try:
            with opener.open(req, timeout=20) as resp:
                if resp.status != 200:
                    raise AuditError(f"Unexpected response for guild {guild}: {resp.status}")
                raw = resp.read(MAX_BODY + 1)
                if len(raw) > MAX_BODY:
                    raise AuditError("Oversized ban inventory page.")
                return json.loads(raw)
        except error.HTTPError as exc:
            with exc:
                if exc.code != 429 or attempt == 3:
                    raise AuditError(f"Discord returned HTTP {exc.code} for guild {guild}.") from None
                retry = exc.headers.get("Retry-After")
                if retry is None:
                    try:
                        body = json.loads(exc.read(4096))
                        retry = body.get("retry_after") if isinstance(body, dict) else None
                    except (ValueError, UnicodeError):
                        pass
                try:
                    wait = float(retry)
                except (ValueError, TypeError):
                    raise AuditError("Discord did not supply a usable retry delay.") from None
                if not math.isfinite(wait) or not 0 <= wait <= 60:
                    raise AuditError("Discord's retry delay exceeded the bounded audit window.")
            time.sleep(wait)
    raise AuditError("Rate limit persisted.")


def scan(guild, fetch_page):
    ids = set()
    after = None
    while True:
        rows = fetch_page(guild, after)
        if not isinstance(rows, list) or len(rows) > PAGE_SIZE:
            raise AuditError("Malformed Discord ban page.")
        # Discord documents ascending user-ID order. Following the last ID
        # until an empty page also copes with short intermediate pages.
        if not rows:
            return ids
        for row in rows:
            user = row.get("user") if isinstance(row, dict) else None
            user_id = account_id(user.get("id") if isinstance(user, dict) else None)
            if after is not None and int(user_id) <= int(after):
                raise AuditError("Discord ban pagination repeated or regressed.")
            ids.add(user_id)
            after = user_id


def stable_scans(fetch_page):
    first = {g: scan(g, fetch_page) for g in GUILDS}
    second = {g: scan(g, fetch_page) for g in GUILDS}
    if first != second:
        raise AuditError("Ban lists changed between scans. Repeat the comparison.")
    return second


def read_export(path, expected_guild):
    with path.open(encoding="utf-8-sig") as handle:
        export = json.load(handle)
    if (not isinstance(export, dict) or export.get("guild_id") != expected_guild
            or export.get("complete") is not True or type(export.get("count")) is not int
            or type(export.get("captured_at")) is not int or export["captured_at"] <= 0
            or not isinstance(export.get("user_ids"), list)):
        raise AuditError("Expected a complete, identified, timestamped guild export.")
    ids = {account_id(item) for item in export["user_ids"]}
    if len(ids) != len(export["user_ids"]) or export["count"] != len(ids):
        raise AuditError("Export count or uniqueness check failed.")
    return ids, export["captured_at"]


def compare(lists):
    forever, asmongold = (lists[g] for g in GUILDS)
    return {
        "counts": {
            "forever": len(forever), "asmongold": len(asmongold),
            "both": len(forever & asmongold),
            "forever_only": len(forever - asmongold), "asmongold_only": len(asmongold - forever),
        },
        "forever_only": sorted(forever - asmongold, key=int),
        "asmongold_only": sorted(asmongold - forever, key=int),
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--live", action="store_true")
    mode.add_argument("--exports", type=Path, nargs=2, metavar=("FOREVER", "ASMONGOLD"))
    parser.add_argument("--output", type=Path, help="Create a new JSON report in a private directory, including unmatched IDs.")
    args = parser.parse_args(argv)
    try:
        if args.live:
            token = os.environ.get("DISCORD_BOT_TOKEN")
            if not token:
                raise AuditError("The DISCORD_BOT_TOKEN process environment variable is unavailable.")
            opener = request.build_opener(NoRedirect())
            started = int(time.time())
            lists = stable_scans(lambda guild, after: read_page(opener, token, guild, after))
            source = {"source": "discord_api_two_scans", "started_at": started, "finished_at": int(time.time())}
        else:
            exports = {guild: read_export(path, guild) for guild, path in zip(GUILDS, args.exports)}
            lists = {guild: result[0] for guild, result in exports.items()}
            source = {"source": "operator_exports", "captured_at": {g: result[1] for g, result in exports.items()}}
        result = compare(lists)
        if args.output:
            # Create exclusively with user-only POSIX mode. On Windows the
            # new file inherits the selected private directory's ACL.
            with open(args.output, "x", encoding="utf-8",
                      opener=lambda path, flags: os.open(path, flags, 0o600)) as out:
                json.dump({**source, "forever_guild": FOREVER, "asmongold_guild": ASMONGOLD, **result}, out, indent=2)
                out.write("\n")
        print(json.dumps({**source, "counts": result["counts"]}))
        return 0
    except AuditError as exc:
        print(str(exc), file=sys.stderr)
    except (OSError, ValueError, UnicodeError) as exc:
        print(f"Ban comparison stopped: {type(exc).__name__}.", file=sys.stderr)
    return 1


if __name__ == "__main__":
    sys.exit(main())
