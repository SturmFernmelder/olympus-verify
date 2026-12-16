"""Read-only officer view of verification and promotion checks written by the Watcher."""
from __future__ import annotations

import argparse
from dataclasses import dataclass
from datetime import datetime
import hashlib
from pathlib import Path
import re
import time
import unicodedata

import launch_operations229 as launch
import savedvars_source280
from desktop_standing import RANKS


DISPLAY = "OlympusVerifyLists"
CHECKS = "OlympusInitiateChecks"
REVIEW, CHECKING, WAITING, HELD, STALE = "Review in WoW", "Checking", "Awaiting eligibility", "Held", "Stale"
VERIFIED_MEMBERS = "Verified members"
VETERAN_STANDING = "Veteran standing"
VETERAN_CANDIDATES = "Veteran candidates"
VETERANS_WITH_KNIGHT = "Veteran · Knight+"
STANDING_FILE = "OlympusPromotionStanding"
MEMBER_CHECKS = "OlympusMemberChecks"
STANDING_LABELS = {
    "knight": ("Knight or higher", "Yes"),
    "non-knight": ("Below Knight", "No"),
    "not-in-discord-server": ("Outside Discord server", "No"),
}
GUID = re.compile(r"Player-[0-9]{1,6}-[0-9a-fA-F]{4,16}")
CONTROL = re.compile(r"([0-9]{9,11}):[0-9]{1,10}")


def items(value, limit):
    if value == {}:  # Lua serializes an empty array and an empty table identically.
        return []
    if type(value) is not list or len(value) > limit:
        raise ValueError
    return value


def string(value, limit):
    if (type(value) is not str or not 0 < len(value) <= limit
            or any(unicodedata.category(c) in {"Cc", "Cf", "Cs"} for c in value)):
        raise ValueError
    return value


def timestamp(value):
    if type(value) is not int or not 0 < value <= 2147483647:
        raise ValueError
    return value


@dataclass(frozen=True)
class Row:
    name: str
    discord: str
    state: str
    target: str = ""
    checked: int = 0
    next_step: str = ""
    change: str = ""
    changed_at: int = 0
    staged_until: int = 0
    rank: str = "Member"


@dataclass(frozen=True)
class View:
    message: str
    rows: tuple[Row, ...] = ()
    snapshot: int = 0
    targets: int = 0
    completed: int = 0
    groups: int = 0
    realm: str = ""


def read_display(display):
    guild, realm = string(display["guild"], 128), string(display["realm"], 128)
    if display["version"] != 2 or launch.canonical_guild(guild) != "OLYMPUS PRIME":
        raise ValueError
    scope = hashlib.sha256(f"native-scope|1|{guild}|{realm}".encode()).hexdigest()[:16]
    verified, seen = {}, set()
    snapshot = timestamp(display["verified"]["snapshotAt"])
    fetched = timestamp(display["verified"]["fetchedAt"])
    if fetched < snapshot:
        raise ValueError
    for key in ("verified", "unverified", "unknown"):
        section = display[key]
        if section["snapshotAt"] != snapshot or section["fetchedAt"] != fetched:
            raise ValueError
        for person in items(section["members"], 1000):
            guid = string(person["guid"], 40)
            if not GUID.fullmatch(guid) or guid in seen or len(seen) >= 1000:
                raise ValueError
            seen.add(guid)
            if key == "verified":
                if person["status"] != "member":
                    raise ValueError
                name = string(person["name"], 100)
                handle = person.get("username")
                verified[guid] = (name, "@" + string(handle, 100) if handle else "")
    return guild, realm, scope, snapshot, fetched, verified


def completed_group(record, targets, guild, realm, snapshot, now, *, member_check=False):
    page = record["page"]
    scheme = launch.rank_scheme(page["rankProfile"], page["rankSchemeDigest"])
    fetched = timestamp(page["fetchedAt"])
    expiry = timestamp(page["expiresAt"])
    if (record["running"] is not False or record.get("stoppedReason") or record["coveredGuids"] != targets
            or page["guild"] != guild or page["realm"] != realm or page["canonicalGuild"] != "OLYMPUS PRIME"
            or page["scopeHash"] != record["scopeHash"] or page["snapshotId"] != record["snapshotId"]
            or page["snapshotAt"] != record["snapshotAt"] or page["protocol"] != launch.PROTOCOL
            or not scheme or page["rankNames"] != list(scheme["names"])
            or page["status"] not in ("ready", "partial") or page["entitlements"]["scanned"] != len(targets)
            or page["entitlements"].get("retryAfterSeconds") is not None
            or page["scan"]["expiresAt"] != record["expiresAt"] or page["scan"]["startedAt"] != record["observedAt"]
            or not record["snapshotAt"] <= fetched <= now or not fetched < expiry <= record["expiresAt"]
            or page["actions"] != {"automatic": False, "roleGrants": False, "removals": False, "requiresNativeRecheck": True}
            or any(type(flag) is not bool for flag in page["actions"].values())):
        raise ValueError
    recommendations, holds, identified = {}, {}, set()
    for key in ("held", "promotions"):
        for item in items(page[key], len(targets)):
            guid = item["guid"]
            if guid not in targets or guid in identified:
                raise ValueError
            identified.add(guid)
            if key == "held":
                holds[guid] = item["reason"]
            if key == "promotions":
                intent = item["intent"]
                start_slot = scheme["member" if member_check else "initiate"]
                if (item["currentSlot"] != start_slot or intent["startSlot"] != start_slot
                        or intent["acknowledgedSteps"] != 0
                        or intent["actorGuid"] != record["actorGuid"]
                        or (item["targetName"], item["reason"]) not in (("Member", "verified-initiate"), ("Veteran", "knight-veteran"))
                        or member_check and (item["targetName"], item["reason"]) != ("Veteran", "knight-veteran")
                        or not launch._directive_intent(item, page, now, stale=True)):
                    raise ValueError
                recommendations[guid] = (item["name"], item["targetName"])
    fresh = snapshot == record["snapshotAt"] and now < expiry
    return recommendations, holds, fetched, fresh


def project(display, checks, now):
    """Join by GUID, exact native scope and source clock. Return only display fields."""
    try:
        return project_checks(read_display(display), checks, now)
    except (AttributeError, KeyError, IndexError, TypeError, ValueError, OverflowError):
        return View("The verification list is incomplete. Waiting for an update.")


def project_checks(source, checks, now):
    try:
        guild, realm, scope, snapshot, fetched, verified = source
        if fetched > now:
            raise ValueError
        if now >= snapshot + 600:
            return View("Roster expired. Waiting for a current verification list.", snapshot=snapshot, realm=realm)
        if not checks:
            return View("Waiting for the Watcher’s first Initiate check.", snapshot=snapshot, realm=realm)
        records = items(checks["records"], 50)
        if not records and checks.get("version") == 1 and not checks.get("id"):
            if checks.get("kind") == "no-native-initiates":
                if (set(checks) != {"version", "kind", "scopeHash", "snapshotId", "snapshotAt", "records"}
                        or type(checks["version"]) is not int or type(checks["snapshotId"]) is not int or checks["snapshotId"] < 1
                        or timestamp(checks["snapshotAt"]) != snapshot or checks["scopeHash"] != scope):
                    return View("Empty check is stale. Waiting for a matching roster.", snapshot=snapshot, realm=realm)
                return View("No native Initiates on the latest complete roster.", snapshot=snapshot, realm=realm)
            return View("Waiting for a complete Initiate check.", snapshot=snapshot, realm=realm)
        if checks["version"] != 1 or not records or checks["id"] != records[0]["controlId"]:
            raise ValueError
        rows, controls, covered = [], set(), set()
        actors, observed = set(), set()
        completed = 0
        for record in records:
            control = record["controlId"]
            match = CONTROL.fullmatch(control)
            issued = timestamp(record["observedAt"])
            targets = items(record["targetGuids"], 20)
            actor = record["actorGuid"]
            if (not match or int(match[1]) != issued or issued > now or control in controls or not GUID.fullmatch(actor)
                    or record["version"] != 2 or record["protocol"] != launch.DIRECTIVE_PROTOCOL
                    or record["scopeHash"] != scope or record["confirmations"] != "[]" or record["coverageKind"] != "selected-guids"
                    or not targets or any(not GUID.fullmatch(guid) for guid in targets) or actor in targets
                    or sorted(set(targets)) != targets or covered.intersection(targets)
                    or record["targetsDigest"] != launch.targets_digest276(targets)):
                raise ValueError
            covered.update(targets)
            controls.add(control)
            observed.add(issued)
            actors.add(actor)
            source = record.get("snapshotAt")
            if source is not None:
                source = timestamp(source)
                timestamp(record["snapshotId"])
                if record["expiresAt"] != min(issued, source) + 600 or source > now:
                    raise ValueError
            if len(actors) != 1 or len(observed) != 1:
                raise ValueError
            state, recommendations, holds, checked = HELD, {}, {}, 0
            if record["completed"] is True:
                recommendations, holds, checked, fresh = completed_group(record, targets, guild, realm, snapshot, now)
                state = HELD if fresh else STALE
                completed += 1
            elif record["completed"] is False and record["running"] is True and source is not None and not record.get("stoppedReason"):
                state = CHECKING
            elif record["completed"] is not False or record["running"] is not False or not record.get("stoppedReason"):
                raise ValueError
            if now >= issued + 600 or source is not None and (source != snapshot or now >= source + 600):
                state = STALE
            for guid in targets:
                member = verified.get(guid)
                if member is None or holds.get(guid) == "selected-rank-changed":
                    continue
                name, discord = member
                ready = recommendations.get(guid)
                if state == HELD and ready and ready[0] == name:
                    rows.append(Row(name, discord, REVIEW, ready[1], checked))
                elif state == HELD and checked and not ready and (guid not in holds or (
                        fetched > checked and holds[guid] in {"verification-unknown", "pending-verification", "unverified-initiate"})):
                    rows.append(Row(name, discord, WAITING, checked=checked))
                else:
                    rows.append(Row(name, discord, state, checked=checked))
        rows.sort(key=lambda r: r.name.casefold())
        return View("Each promotion requires a separate officer click in WoW.",
                    tuple(rows), snapshot, len(covered), completed, len(records), realm)
    except (AttributeError, KeyError, IndexError, TypeError, ValueError, OverflowError):
        return View("The Watcher files have different scopes or contain incomplete data. Waiting for an update.")


def veteran_view(standing, digest, members, snapshot, realm, now, staged=None):
    """Read dated Discord standing and distinguish a current signed promotion."""
    fields = {"version", "displaySha256", "rows"}
    desktop_page = "desktopOnly" in standing
    if (set(standing) not in (fields, fields | {"memberChecksSha256"}, fields | {"desktopOnly"})
            or desktop_page and standing["desktopOnly"] is not True or type(standing["version"]) is not int
            or standing["version"] != 1 or standing["displaySha256"] != digest):
        raise ValueError
    has_stage_file = "memberChecksSha256" in standing
    if has_stage_file and not re.fullmatch("[0-9a-f]{64}", standing["memberChecksSha256"]):
        raise ValueError
    verified = list(members.items())
    rows, seen = [], set()
    desktop_rows = 0
    required = {"verifiedIndex", "kind", "standing", "checkedAt", "expiresAt"}
    optional = {"characterOnly", "stagedUntil", "previousStanding", "changedAt", "desktopOnly"}
    for entry in items(standing["rows"], len(verified)):
        character_only = "characterOnly" in entry
        marked_desktop = "desktopOnly" in entry
        if marked_desktop:
            if desktop_page or entry["desktopOnly"] is not True:
                raise ValueError
            desktop_rows += 1
        desktop_only = desktop_page or marked_desktop
        if (not required <= set(entry) <= required | optional or character_only and entry["characterOnly"] is not True
                or desktop_only and "stagedUntil" in entry or ("previousStanding" in entry) != ("changedAt" in entry)):
            raise ValueError
        index = entry["verifiedIndex"]
        checked, expires = timestamp(entry["checkedAt"]), timestamp(entry["expiresAt"])
        if (type(index) is not int or not 0 <= index < len(verified) or index in seen
                or entry["kind"] not in RANKS or entry["kind"] != "members" and not desktop_only
                or entry["standing"] not in STANDING_LABELS
                or not snapshot <= checked <= now or not checked < expires <= checked + 86400):
            raise ValueError
        status = entry["standing"]
        deadline = timestamp(entry["stagedUntil"]) if "stagedUntil" in entry else 0
        previous = entry.get("previousStanding")
        change_time = timestamp(entry["changedAt"]) if "changedAt" in entry else 0
        if (deadline and (not has_stage_file or character_only or status != "knight" or deadline > snapshot + 600)
                or change_time and (previous not in STANDING_LABELS or previous == status
                                    or not snapshot <= change_time <= checked)):
            raise ValueError
        seen.add(index)
        if now < expires:
            guid, (name, handle) = verified[index]
            label, qualifies = STANDING_LABELS[status]
            rank = RANKS[entry["kind"]]
            if rank == "Veteran":
                next_step = "Already Veteran"
            elif status == "not-in-discord-server":
                next_step = "Await Discord rejoin"
            elif status == "non-knight":
                next_step = "Review for Member" if rank == "Initiate" else "Await Knight rank"
            elif rank == "Initiate" and not character_only and now < snapshot + 600:
                next_step = "Review Initiate"
            elif deadline and now < deadline and deadline <= (staged or {}).get((guid, name), 0):
                next_step = "Reload to review"
            elif desktop_only or character_only or now >= snapshot + 600:
                next_step = "Sync when idle"
            else:
                next_step = "Await promotion check"
            change = ""
            if previous == "not-in-discord-server":
                change = "Rejoined Discord"
            elif previous:
                change = "Previously " + STANDING_LABELS[previous][0].lower()
            rows.append(Row(name, handle if not character_only and now < snapshot + 600 else "",
                            label, qualifies, checked, next_step, change, change_time,
                            min(deadline, expires) if next_step == "Reload to review" else 0, rank))
    if desktop_rows and desktop_rows == len(seen):
        raise ValueError  # A page of desktop observations uses the top-level marker.
    rows.sort(key=lambda row: row.name.casefold())
    return View("Select a character for the next step. Each promotion requires an officer click in WoW."
                if rows else "Waiting for the Watcher to check Discord standing.",
                tuple(rows), snapshot, realm=realm)


class Files:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.cached = {}

        self.display_receipts = {}  # Scope digest -> (snapshot, fetched, file digest). No member data.
        self.last_clock = 0

    def read(self, key):
        snap = savedvars_source280.read(self.directory / (key + ".lua"), self.cached.get(key))
        if set(snap.data) != {key}:
            raise ValueError
        self.cached[key] = snap
        return snap

    def staged_members(self, digest, scope, snapshot, realm, now):
        """A staged label must still match the actual dated Member check on disk."""
        if not digest or now >= snapshot + 600:
            return {}
        try:
            sealed = self.read(MEMBER_CHECKS)
            if sealed.digest != digest:
                return {}
            data = sealed.data[MEMBER_CHECKS]
            records = items(data["records"], 1000)
            if data["version"] != 1 or not records or records[0]["controlId"] != data["id"]:
                return {}
            staged, seen, overlaps = {}, set(), set()
            for record in records:
                targets = items(record["targetGuids"], 20)
                if len(set(targets)) != len(targets):
                    return {}
                overlaps.update(seen.intersection(targets))
                seen.update(targets)
                if record["completed"] is not True or record["snapshotAt"] != snapshot or record["confirmations"] != "[]":
                    continue
                match = CONTROL.fullmatch(record["controlId"])
                if (not match or int(match[1]) != record["observedAt"] or record["observedAt"] != record["startedAt"]
                        or record["expiresAt"] != min(record["observedAt"], snapshot) + 600
                        or record["scopeHash"] != scope or record["protocol"] != launch.DIRECTIVE_PROTOCOL
                        or record["coverageKind"] != "selected-guids"
                        or record["targetsDigest"] != launch.targets_digest276(targets)):
                    return {}
                recommendations, _, _, fresh = completed_group(record, targets, "OLYMPUS PRIME", realm, snapshot, now, member_check=True)
                if fresh:
                    page = record["page"]
                    for row in items(page["promotions"], len(targets)):
                        if row["guid"] in recommendations:
                            staged[(row["guid"], row["name"])] = min(record["expiresAt"], page["expiresAt"], row["intent"]["expiresAt"])
            return {key: expiry for key, expiry in staged.items() if key[0] not in overlaps}
        except (AttributeError, KeyError, IndexError, OSError, TypeError, ValueError, OverflowError):
            return {}

    def get(self, now, *, verified_members=False, veteran_standing=False):
        try:
            if now < self.last_clock:
                return View("The local clock moved backward. Waiting for the clock to catch up.")
            self.last_clock = now
            display = self.read(DISPLAY)
            source = read_display(display.data[DISPLAY])
            guild, realm, scope, snapshot, fetched, members = source
            if fetched > now:
                raise ValueError
            if (verified_members or veteran_standing) and (guild != "OLYMPUS PRIME" or realm != launch.PRIME_REALM_LABEL):
                return View("Waiting for a current OLYMPUS PRIME verification list.")
            # Track observed redactions even when the separate promotion file is missing.
            # Neither a stale restore nor a same-second conflicting file may revive an identity.
            prior = self.display_receipts.get(scope)
            if prior and (snapshot < prior[0] or fetched < prior[1]):
                return View("An older verification list was restored. Waiting for a current Watcher update.")
            if prior and (snapshot, fetched) == prior[:2] and display.digest != prior[2]:
                self.display_receipts[scope] = (snapshot, fetched, None)
                return View("Conflicting verification lists have the same timestamps. Waiting for a newer Watcher update.")
            self.display_receipts[scope] = (snapshot, fetched, display.digest)
            if veteran_standing:
                if now >= snapshot + 86400:
                    return View("The dated Veteran checks have expired.", snapshot=snapshot, realm=realm)
                standing = self.read(STANDING_FILE).data[STANDING_FILE]
                staged = self.staged_members(standing.get("memberChecksSha256"), scope, snapshot, realm, now)
                return veteran_view(standing, display.digest, members, snapshot, realm, now, staged)
            if now >= snapshot + 600:
                return View("Roster expired. Waiting for a current verification list.", snapshot=snapshot, realm=realm)
            if verified_members:
                rows = tuple(sorted((Row(name, handle, "Verified", checked=fetched) for name, handle in members.values()),
                                    key=lambda row: row.name.casefold()))
                return View("A blank Discord handle is pending. Each promotion has its own eligibility check in WoW.",
                            rows, snapshot, realm=realm)
            return project_checks(source, self.read(CHECKS).data[CHECKS], now)
        except (AttributeError, KeyError, IndexError, OSError, TypeError, ValueError, OverflowError):
            self.cached.clear()
            if veteran_standing:
                return View("Waiting for the Watcher to match its Veteran checks to the verification list.")
            return View("Waiting for the Watcher’s roster and Initiate check files.")


def filtered(rows, query, state):
    query = query.strip().casefold()
    return tuple(row for row in rows if (state == "All" or state == row.state)
                 and (query in row.name.casefold() or query in row.discord.casefold()))


def knight_filter(rows, state):
    if state not in (VETERAN_CANDIDATES, VETERANS_WITH_KNIGHT):
        return rows
    current = state == VETERANS_WITH_KNIGHT
    return tuple(sorted((row for row in rows if row.target == "Yes" and (row.rank == "Veteran") == current),
                        key=lambda row: (row.next_step != "Reload to review", row.checked, row.name.casefold())))


def veteran_guidance(row):
    instructions = {
        "Reload to review": "After a safe reload, check Promotions. For Veteran via Guild, select the character in WoW’s Guild roster and choose Veteran directly. Do not promote through Alt.",
        "Sync when idle": "The character met the Discord requirement. Use Sync in WoW while safely idle for a fresh signed checklist. Only a current promotion check can authorize an officer click.",
        "Already Veteran": "The roster already lists Veteran. The observed Discord role does not explain who changed the rank or why.",
        "Review Initiate": "Check this character in Ready Initiates in WoW. A signed recommendation is required. If it says Veteran via Guild, choose Veteran directly in the Guild roster.",
        "Review for Member": "Check Ready Initiates in WoW for a signed Member recommendation. The Watcher will keep checking Discord standing.",
        "Await promotion check": "The Knight requirement was met. Wait for “Reload to review” here. If no current promotion check arrives, use Sync in WoW when safely idle.",
        "Await Discord rejoin": "The Watcher will recheck their Discord membership automatically. Veteran requires a Knight-or-higher Discord role.",
        "Await Knight rank": "The Member is in Discord and was below Knight at the last check. The Watcher will recheck their roles automatically.",
    }
    guidance = instructions[row.next_step]
    if row.staged_until:
        until = datetime.fromtimestamp(row.staged_until).strftime("%H:%M:%S")
        guidance = f"This check is available until {until} local time. {guidance}"
    if row.change:
        at = datetime.fromtimestamp(row.changed_at).strftime("%b %d %H:%M:%S")
        return f"{row.change}, observed {at}. {guidance}"
    return guidance


def show(root, directory, clock=time.time):
    from tkinter import StringVar, ttk

    root.title("Olympus officer roster")
    root.minsize(660, 330)
    root.geometry("940x510")
    body = ttk.Frame(root, padding=12)
    body.pack(fill="both", expand=True)
    body.columnconfigure(0, weight=1)
    body.rowconfigure(2, weight=1)
    summary, message = StringVar(root), StringVar(root)
    ttk.Label(body, textvariable=summary).grid(row=0, column=0, sticky="w", pady=(0, 10))
    bar = ttk.Frame(body)
    bar.grid(row=1, column=0, sticky="ew", pady=(0, 8))
    bar.columnconfigure(1, weight=1)
    query, state = StringVar(root), StringVar(root, "All")
    ttk.Label(bar, text="Character or Discord").grid(row=0, column=0, padx=(0, 6))
    ttk.Entry(bar, textvariable=query).grid(row=0, column=1, sticky="ew")
    ttk.Label(bar, text="Show").grid(row=0, column=2, padx=(12, 6))
    ttk.Combobox(bar, state="readonly", width=20, textvariable=state,
                 values=("All", REVIEW, CHECKING, WAITING, HELD, STALE, VERIFIED_MEMBERS, VETERAN_STANDING,
                         VETERAN_CANDIDATES, VETERANS_WITH_KNIGHT)).grid(row=0, column=3)
    basic = ("name", "discord", "state", "target", "checked")
    tree = ttk.Treeview(body, columns=(*basic, "rank", "step"), displaycolumns=basic, show="headings")
    tree.grid(row=2, column=0, sticky="nsew")
    scroll = ttk.Scrollbar(body, orient="vertical", command=tree.yview)
    scroll.grid(row=2, column=1, sticky="ns")
    tree.configure(yscrollcommand=scroll.set)
    for key, label, width in (("name", "Character", 160), ("discord", "Discord", 135),
                              ("state", "Check", 150), ("target", "Recommended rank", 115),
                              ("checked", "Last checked", 125), ("rank", "WoW rank", 84), ("step", "Next step", 160)):
        tree.heading(key, text=label)
        tree.column(key, width=width, minwidth=70)
    detail = ttk.Label(body, textvariable=message, justify="left", wraplength=870)
    detail.grid(row=3, column=0, sticky="ew", pady=(8, 0))
    body.bind("<Configure>", lambda event: detail.configure(wraplength=max(250, event.width-30)))
    files, current, shown = Files(directory), View(""), None

    def selected_detail(*_):
        if state.get() not in (VETERAN_STANDING, VETERAN_CANDIDATES, VETERANS_WITH_KNIGHT) or not shown:
            return
        selection = tree.selection()
        if selection:
            message.set(veteran_guidance(shown[tree.index(selection[0])]))

    def draw(*_):
        nonlocal shown
        members = state.get() == VERIFIED_MEMBERS
        veteran = state.get() in (VETERAN_STANDING, VETERAN_CANDIDATES, VETERANS_WITH_KNIGHT)
        tree.heading("target", text="Meets Knight rule?" if veteran else "Recommended rank")
        tree.heading("state", text="Discord standing" if veteran else "Check")
        tree.configure(displaycolumns=(*basic, "rank", "step") if veteran else basic)
        visible = filtered(current.rows, query.get(), "All" if members or veteran else state.get())
        visible = knight_filter(visible, state.get())
        if not visible and current.rows:
            if state.get() == VETERAN_CANDIDATES:
                message.set("No checked Member or Initiate matches this search with a Knight-or-higher Discord role.")
            elif state.get() == VETERANS_WITH_KNIGHT:
                message.set("No current Veteran with a confirmed Knight-or-higher Discord role matches this search.")
            elif veteran:
                message.set("No confirmed Veteran check matches this search. The Watcher retries unfinished checks automatically.")
            elif members:
                message.set("No verified members match this search.")
            else:
                message.set("No verified Initiates match these filters. Change the search or select All.")
        elif not current.rows and current.groups:
            message.set("Waiting for a verified roster member to match the latest Initiate checks.")
        else:
            message.set(current.message)
        if visible == shown:
            selected_detail()
            return
        previous = tree.selection()
        selected_name = tree.item(previous[0], "values")[0] if previous else None
        tree.delete(*tree.get_children())
        shown = visible
        for row in visible:
            checked = datetime.fromtimestamp(row.checked).strftime("%b %d %H:%M:%S" if veteran else "%H:%M:%S") if row.checked else "—"
            state_label = f"{row.state} · rejoined" if row.change == "Rejoined Discord" else row.state
            iid = tree.insert("", "end", values=(row.name, row.discord or "—", state_label, row.target or "—", checked,
                                                  row.rank if veteran else "", row.next_step))
            if veteran and row.name == selected_name:
                tree.selection_set(iid)
        selected_detail()

    def refresh(*_):
        nonlocal current
        now = int(clock())
        members = state.get() == VERIFIED_MEMBERS
        veteran = state.get() in (VETERAN_STANDING, VETERAN_CANDIDATES, VETERANS_WITH_KNIGHT)
        current = files.get(now, verified_members=members, veteran_standing=veteran)
        if current.snapshot:
            age = now - current.snapshot
            prefix = f"OLYMPUS PRIME · {current.realm} · roster {age // 60}m {age % 60}s ago"
            if veteran:
                checked = knight_filter(current.rows, state.get())
                if state.get() == VETERAN_CANDIDATES:
                    count = f"{len(checked)} Knight+ Members and Initiates"
                elif state.get() == VETERANS_WITH_KNIGHT:
                    count = f"{len(checked)} current Veterans with Knight+"
                else:
                    count = f"{len(checked)} characters with dated Discord checks"
                if checked:
                    oldest = datetime.fromtimestamp(min(row.checked for row in checked)).strftime("%b %d %H:%M:%S")
                    count += f" · oldest check {oldest}"
            elif members:
                count = f"{len(current.rows)} verified members"
            else:
                count = f"{len(current.rows)} verified Initiates · {current.completed}/{current.groups} groups checked"
            summary.set(f"{prefix} · {count}")
        else:
            summary.set("OLYMPUS PRIME")
        draw()

    def poll():
        refresh()
        root.after(2000, poll)

    query.trace_add("write", draw)
    state.trace_add("write", refresh)
    tree.bind("<<TreeviewSelect>>", selected_detail)
    poll()
    return tree, query, state


def main():
    from tkinter import Tk, filedialog

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--addon-dir", type=Path)
    directory = parser.parse_args().addon_dir
    root = Tk()
    if not directory:
        root.withdraw()
        directory = filedialog.askdirectory(title="Choose the installed OlympusVerify addon folder")
        if not directory:
            root.destroy()
            return
        root.deiconify()
    show(root, directory)
    root.mainloop()


if __name__ == "__main__":
    main()
