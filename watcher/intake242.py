"""Durable addon observations; unknown verification effects are never automatically retried."""
from __future__ import annotations
import hashlib
import hmac
import json
import math
import time
import re
import codes
import savedvars
import savedvars_source280
import intake_schema280
import local_correspondence280 as local_privacy280
import native_membership227
PATH = "/ingest/intake242"
SOURCE_VERSION = "0.6.25"

# These are value-tree bounds, not authority or a financial schema. Native rows
# contain at most16 attachment records; the existing remote wire is8KiB,
# depth5/500values. Leave room for the complete local native proof factories
# and nested lists without accepting an unbounded SavedVariables JSON body.
MAX_BODY_BYTES = 65_536
MAX_BODY_DEPTH = 8
MAX_BODY_VALUES = 4_096
MAX_CONTAINER_ITEMS = 1_024
_VOLATILE = ("status", "acknowledgedAt", "outcome", "attempts", "serverReceipt")


def _canonical_body(entry):
    """Refuse a whole malformed row before sorted serialization; never repair it."""
    if type(entry) is not dict or len(entry) > MAX_CONTAINER_ITEMS or any(type(k) is not str for k in entry):
        return None
    body = {k: v for k, v in entry.items() if k not in _VOLATILE}
    remaining, values, active = MAX_BODY_BYTES, 0, set()

    def consume(size):
        nonlocal remaining
        remaining -= size
        if remaining < 0:
            raise ValueError("intake value size")

    def string(value):
        if len(value) > MAX_BODY_BYTES:
            raise ValueError("intake string size")
        # UTF8 encoding refuses lone surrogates. Account for the exact JSON
        # escapes without allocating a sorted or potentially huge JSON body.
        size = len(value.encode("utf-8")) + 2
        for char in value:
            if char in ('"', '\\'):
                size += 1
            elif ord(char) < 32:
                size += 1 if char in '\b\f\n\r\t' else 5
        consume(size)

    def visit(value, depth):
        nonlocal values
        values += 1
        if values > MAX_BODY_VALUES or depth > MAX_BODY_DEPTH:
            raise ValueError("intake value bounds")
        kind = type(value)
        if value is None:
            consume(4)
        elif kind is bool:
            consume(4 if value else 5)
        elif kind is str:
            string(value)
        elif kind is int:
            if abs(value) > 9_007_199_254_740_991:
                raise ValueError("intake integer bounds")
            consume(len(str(value)))
        elif kind is float:
            if not math.isfinite(value):
                raise ValueError("intake finite number")
            consume(len(repr(value)))
        elif kind in (dict, list):
            if len(value) > MAX_CONTAINER_ITEMS or id(value) in active:
                raise ValueError("intake container bounds")
            active.add(id(value))
            consume(2 + max(0, len(value) - 1))
            if kind is dict:
                for key, child in value.items():
                    if type(key) is not str:
                        raise ValueError("intake object key")
                    string(key)
                    consume(1)
                    visit(child, depth + 1)
            else:
                for child in value:
                    visit(child, depth + 1)
            active.remove(id(value))
        else:
            raise ValueError("intake value type")

    try:
        visit(body, 0)
        raw = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
        if len(raw.encode("utf-8")) > MAX_BODY_BYTES:
            return None
        return body, hashlib.sha256(raw.encode("utf-8")).hexdigest()
    except (ValueError, TypeError, OverflowError, RecursionError):
        return None


def _save_state(watcher):
    # A failed save may have committed. Never classify journal/serialization
    # failures as recoverable source input or continue into another relay lane.
    try:
        watcher.state.save()
    except (OSError, ValueError, TypeError, OverflowError, RecursionError):
        watcher._custody_halted = True
        raise

def _privacy_source280(watcher, snapshot=None):
    """Only a deny set from the same owned source; never proof or a replacement original."""
    unknown = False
    if snapshot is None:
        try:
            snapshot = savedvars_source280.owned(watcher)
        except (savedvars_source280.SourceUnavailable, AttributeError):
            snapshot, unknown = None, True
    data = snapshot.data if snapshot is not None else None
    db = data.get("OlympusVerifyDB") if type(data) is dict else None
    intake = db.get("intake242") if type(db) is dict else None
    blocked, malformed = local_privacy280.addon_marker(intake)
    prior = getattr(watcher, "_local_correspondence_blocked280", frozenset())
    # Accumulated process-local denial cannot make a previously held original eligible.
    blocked = frozenset(prior) | blocked
    watcher._local_correspondence_blocked280 = blocked
    return blocked, unknown or malformed, intake


def _privacy_body_denied280(watcher, body, source):
    if type(body) is not dict:
        return False
    blocked, unknown, intake = source
    eid = body.get("id")
    if type(eid) is str and (eid in blocked or eid in getattr(watcher, "_local_correspondence_blocked280", ())
                            or local_privacy280.addon_target_denied(intake, eid)):
        watcher._local_correspondence_blocked280 = frozenset(getattr(watcher, "_local_correspondence_blocked280", ())) | {eid}
        return True
    if local_privacy280.legacy(body):
        return True
    if local_privacy280.financial(body):
        semantic = {k: v for k, v in body.items() if k not in _VOLATILE}
        if unknown:
            # An unreadable source still needs the original full validation
            # before any financial body can reach hashing or adoption.
            return intake_schema280.financial_error(semantic, watcher.secret, watcher.officer) is not None
        # Readable-source privacy denial checks body shape only. The existing
        # policy validator must record sticky clock/key/officer holds, and an
        # original terminal ACK keeps its separate, unrenewed projection window.
        return intake_schema280.financial_shape_error(semantic) is not None
    return False


def _privacy_row_denied280(watcher, original, source):
    return type(original) is dict and (local_privacy280.FIELD in original
                                      or _privacy_body_denied280(watcher, original.get("body"), source))


def _financial_original_matches(original, receipt):
    if local_privacy280.local_only(original):
        return False
    fields = {"id", "character", "guid", "observedAt", "bodySHA256", "outcome", "originalNoEffect"}
    if (type(receipt) is not dict or set(receipt) != fields or receipt["originalNoEffect"] is not True
            or receipt["outcome"] != "receipt_collector_pending"):
        return False
    body = original.get("body")
    canonical = _canonical_body(body)
    return (canonical is not None and type(body) is dict and body.get("source") == intake_schema280.V2
            and receipt["id"] == body.get("id") and receipt["character"] == body.get("character")
            and receipt["guid"] == body.get("guid") and type(receipt["observedAt"]) is int
            and receipt["observedAt"] == body.get("requestedAt") and type(receipt["bodySHA256"]) is str
            and re.fullmatch(r"[0-9a-f]{64}", receipt["bodySHA256"]) is not None
            and receipt["bodySHA256"] == original.get("sha256") == canonical[1])


def _financial_retry_witness(watcher, original):
    """Never adopt serialized metadata as a fresh server receipt after restart."""
    witness = getattr(watcher, "_tithe_no_effect280", {}).get(id(original))
    metadata = original.get("collectorRetry280")
    if (type(witness) is not dict or witness.get("original") is not original or type(metadata) is not dict
            or metadata.get("spent") is not False or metadata != witness.get("metadata")
            or not _financial_original_matches(original, metadata.get("receipt"))):
        return None
    return witness


def _schedule_financial_retry(watcher, original, receipt, at):
    if not _financial_original_matches(original, receipt):
        return
    metadata = {"spent": False, "nextAt": at + 60, "receipt": dict(receipt)}
    original["collectorRetry280"] = metadata
    known = getattr(watcher, "_tithe_no_effect280", None)
    if known is None:
        known = watcher._tithe_no_effect280 = {}
    known[id(original)] = {"original": original, "metadata": {**metadata, "receipt": dict(receipt)}}


def _transport_identity_error(body):
    # Worker ordinary ACKs preserve at most100 UTF16 code units. Reject new
    # unsupported identities; retained originals are held, never truncated/id-only matched.
    character = body.get("character") if type(body) is dict else None
    try:
        return type(character) is not str or len(character.encode("utf-16-le")) // 2 > 100
    except UnicodeError:
        return True


def collect(watcher, snapshot=None):
    state = watcher.state.d.get("intake242", {})
    if type(state) is not dict:
        watcher._custody_halted = True
        raise ValueError("intake custody ledger held")
    if snapshot is None:
        try:
            snapshot = savedvars_source280.owned(watcher)
        except savedvars_source280.SourceUnavailable:
            return state
    source_privacy = _privacy_source280(watcher, snapshot)
    db = snapshot.data.get("OlympusVerifyDB")
    if type(db) is not dict:
        return state
    intake = db.get("intake242")
    rows = intake.get("entries") if type(intake) is dict else None
    values = rows.values() if type(rows) is dict else rows if type(rows) is list else ()
    changed, invalid = False, 0
    for entry in values:
        if type(entry) is not dict:
            invalid += 1
            continue
        eid = entry.get("id")
        if type(eid) is not str or re.fullmatch(r"[A-Za-z0-9:._-]{1,128}", eid) is None:
            invalid += 1
            continue
        # Denial precedes canonical-body hashing and same-ID adoption/comparison.
        if (_privacy_body_denied280(watcher, entry, source_privacy)
                or _privacy_row_denied280(watcher, state.get(eid), source_privacy)):
            invalid += 1
            continue
        canonical = _canonical_body(entry)
        if canonical is None:
            invalid += 1
            continue  # invalid input cannot taint an already held original
        body, digest = canonical
        metadata = intake.get("bridgeMetadata")
        # Historical foreign mirrors remain in SavedVariables and custody state.
        # They are neither re-imported nor upgraded into owned observations.
        if type(metadata) is dict and eid in metadata:
            invalid += 1
            continue
        policy = intake_schema280.policy_error(body, watcher.secret, watcher.officer)
        if policy or body.get("type") != "donation" and _transport_identity_error(body):
            invalid += 1
            continue
        original = state.get(eid)
        if original is None:
            watcher.state.d["intake242"] = state
            state[eid] = {"body": body, "sha256": digest, "state": "pending", "attempted": False}
            changed = True
        elif type(original) is not dict:
            watcher._custody_halted = True
            raise ValueError("intake custody row held")
        elif original.get("sha256") != digest and original.get("sourceConflict") is not True:
            original["sourceConflict"] = True
            changed = True
    diagnosis = getattr(watcher, "_source_counts280", None)
    if diagnosis is not None:
        diagnosis("intake", invalid)
    if changed:
        _save_state(watcher)
    return state


def _ordinary_no_effect_matches(original, receipt):
    if local_privacy280.local_only(original):
        return False
    body = original.get("body")
    canonical = _canonical_body(body)
    return (type(receipt) is dict and set(receipt) == {"id", "character", "guid", "outcome", "originalNoEffect"}
            and receipt.get("originalNoEffect") is True and receipt.get("outcome") in
                ("membership_source_pending", "approved_branch_authority_pending")
            and canonical is not None and canonical[1] == original.get("sha256")
            and type(body) is dict and body.get("type") in ("verify", "role", "guild")
            and receipt.get("id") == body.get("id") and receipt.get("character") == body.get("character")
            and receipt.get("guid") == body.get("guid", ""))



def _capacity_no_effect_matches285(original, receipt):
    """Only an exact source-issued no-dispatch receipt for this original body."""
    if local_privacy280.local_only(original):
        return False
    body = original.get("body")
    canonical = _canonical_body(body)
    return (type(receipt) is dict and set(receipt) == {"id", "character", "guid", "bodySHA256", "outcome", "originalNoEffect"}
            and receipt.get("originalNoEffect") is True and receipt.get("outcome") == "intake_capacity_pending285"
            and canonical is not None and canonical[1] == original.get("sha256")
            and type(body) is dict and body.get("type") in ("verify", "role", "guild", "donation")
            and receipt.get("id") == body.get("id") and receipt.get("character") == body.get("character")
            and receipt.get("guid") == body.get("guid", "") and type(receipt.get("bodySHA256")) is str
            and re.fullmatch(r"[0-9a-f]{64}", receipt["bodySHA256"]) is not None
            and receipt["bodySHA256"] == canonical[1])


def _capacity_original_current285(watcher, original, binding):
    body = original.get("body")
    ledger = watcher.state.d.get("intake242")
    return (type(body) is dict and type(ledger) is dict and ledger.get(body.get("id")) is original
            and original.get("state") == "pending" and original.get("attempted") is True
            and not original.get("sourceConflict") and not original.get("policyHold") and not original.get("custodyHold280")
            and binding == watcher._delivery_binding())


def _schedule_capacity_retry285(watcher, original, receipt, at, binding):
    # This separate closed branch may defer donations; membership receipts cannot.
    # The row, body and destination must still be the ones selected before POST.
    if (not _capacity_no_effect_matches285(original, receipt)
            or not _capacity_original_current285(watcher, original, binding)):
        return

    # Capacity alone means this row never entered a dispatcher. Let the existing
    # poll revisit it promptly; membership/collector deferrals keep their 60-second delay.
    metadata = {"spent": False, "nextAt": at + 5, "receipt": dict(receipt)}
    original["retrySchedule280"] = metadata
    known = getattr(watcher, "_intake_no_effect280", None)
    if known is None:
        known = watcher._intake_no_effect280 = {}
    known[id(original)] = {"original": original, "binding": binding,
                           "bodySHA256": original["sha256"],
                           "metadata": {**metadata, "receipt": dict(receipt)}}


def _ordinary_retry_witness(watcher, original):
    if local_privacy280.local_only(original):
        return None
    witness = getattr(watcher, "_intake_no_effect280", {}).get(id(original))
    metadata = original.get("retrySchedule280")
    canonical = _canonical_body(original.get("body"))
    if (type(witness) is not dict or witness.get("original") is not original
            or canonical is None or witness.get("bodySHA256") != canonical[1]
            or canonical[1] != original.get("sha256")
            or witness.get("binding") != watcher._delivery_binding() or type(metadata) is not dict
            or metadata != witness.get("metadata") or metadata.get("spent") is not False
            or not (_ordinary_no_effect_matches(original, metadata.get("receipt"))
                    or _capacity_no_effect_matches285(original, metadata.get("receipt"))
                    and _capacity_original_current285(watcher, original, witness.get("binding")))):
        return None
    return witness


def _schedule_ordinary_retry(watcher, original, receipt, at):
    if not _ordinary_no_effect_matches(original, receipt):
        return
    delay = 300 if receipt["outcome"] == "approved_branch_authority_pending" else 60
    metadata = {"spent": False, "nextAt": at + delay, "receipt": dict(receipt)}
    original["retrySchedule280"] = metadata
    known = getattr(watcher, "_intake_no_effect280", None)
    if known is None:
        known = watcher._intake_no_effect280 = {}
    known[id(original)] = {"original": original, "binding": watcher._delivery_binding(),
                           "bodySHA256": _canonical_body(original["body"])[1],
                           "metadata": {**metadata, "receipt": dict(receipt)}}


def isolated_native_whisper(payload):
    """Transport timeout selector only. Never evidence of delivery or eligibility."""
    if (type(payload) is not dict or payload.get("transportCapability") != "late-whisper-capacity285-v1"
            or type(payload.get("entries")) is not list or not 1 <= len(payload["entries"]) <= 25):
        return False
    ticket = None
    for body in payload["entries"]:
        if (type(body) is not dict or body.get("type") != "verify" or body.get("source") != "whisper"
                or type(body.get("nativeMembership")) is not dict or type(body.get("code")) is not str
                or codes.strict_code(body["code"]) != body["code"] or ticket and ticket != body["code"]):
            return False
        ticket = body["code"]
    return True


def _isolate_whispers(batch, now):
    """One native whisper ticket per POST, before the attempted bit is set.

    Discord work can take seconds per account. A lost aggregate response
    cannot be retried safely. Keep related observations together so the
    Worker's same-code conflict and historical proof checks still run.
    """
    def key(row):
        body = row["body"]
        code = body.get("code")
        return codes.normalize_code_input(code) if body.get("type") == "verify" and type(code) is str else None

    native = {key(row) for row in batch if row["body"].get("source") == "whisper"
              and type(row["body"].get("nativeMembership")) is dict and key(row)}
    # A mail witness can require the same full D1 budget as a whisper.
    # Isolate the ticket before applying the wire limit, including any
    # same-code sibling that might contradict its sender.
    native.update(key(row) for row in batch if row["body"].get("source") == "mail"
                  and type(row["body"].get("mailProof242")) is dict and key(row))
    if not native:
        return batch[:25]
    selected = key(batch[0])
    if selected not in native:
        return [row for row in batch if key(row) not in native][:25]
    group = [row for row in batch if key(row) == selected]
    # A fresh post-join observation can supersede a pre-join observation
    # from the very same character. Send both, newest first. Never prefer a
    # claimant across identities or change the historical classifier's order.
    first = group[0]["body"]
    if (len(group) > 1 and first.get("guid") and first.get("character")
            and all(b.get("source") == "whisper" and b.get("guid") == first["guid"]
                    and b.get("character") == first["character"]
                    and type(b.get("nativeMembership")) is dict
                    and type(b.get("observedAt")) is int
                    and b["nativeMembership"].get("observedAt") == b["observedAt"]
                    and now - 600 < b["observedAt"] <= now + 5
                    for b in (row["body"] for row in group))):
        group.sort(key=lambda row: row["body"]["observedAt"], reverse=True)
    return group


def drain(watcher, collect_inputs=True):
    state = collect(watcher) if collect_inputs else watcher.state.d.get("intake242", {})
    if type(state) is not dict:
        watcher._custody_halted = True
        raise ValueError("intake custody ledger held")
    if watcher.worker.paused() or watcher._custody_halted:
        return
    source_privacy = _privacy_source280(watcher)
    batch, changed, at = [], False, int(time.time())
    items = list(state.values())
    offset = getattr(watcher, "_intake_cursor280", 0) % max(1, len(items))
    ordered = items[offset:] + items[:offset]
    for original in ordered:
        if type(original) is not dict:
            watcher._custody_halted = True
            raise ValueError("intake custody row held")
        if _privacy_row_denied280(watcher, original, source_privacy):
            continue  # Intentional local minimization is not tampering or a fresh proof.
        policy = intake_schema280.policy_error(original.get("body"), watcher.secret, watcher.officer)
        if policy:
            if original.get("policyHold") != policy:
                original["policyHold"] = policy
                changed = True
            continue
        canonical = _canonical_body(original.get("body"))
        if canonical is None or canonical[1] != original.get("sha256"):
            if original.get("policyHold") != "intake_original_integrity_held":
                original["policyHold"] = "intake_original_integrity_held"
                changed = True
        if not policy and original.get("body", {}).get("type") != "donation" and _transport_identity_error(original.get("body")):
            if original.get("policyHold") != "transport_identity_held":
                original["policyHold"] = "transport_identity_held"
                changed = True
        if original.get("policyHold"):
            continue  # original remains held for attended review; never silently renew/re-authorize it
        if original.get("sourceConflict") or original.get("state") != "pending":
            continue
        # A loaded falsey/missing field is not evidence of a known unsent
        # original. Preserve the malformed value and all original bytes; this
        # fixed metadata hold does not classify any delivery outcome.
        if type(original.get("attempted")) is not bool:
            if original.get("custodyHold280") != "attempt_state_unqualified":
                original["custodyHold280"] = "attempt_state_unqualified"
                changed = True
            continue
        if original.get("custodyHold280"):
            continue
        if original["body"].get("type") == "donation" and original["attempted"] is True:
            witness = _financial_retry_witness(watcher, original)
            if witness is None:
                witness = _ordinary_retry_witness(watcher, original)
            if witness is None:
                original["state"] = "outcome_unknown"
                changed = True
                continue
            if witness["metadata"]["nextAt"] > at:
                continue
        if original["body"].get("type") != "donation" and original["attempted"] is True:
            witness = _ordinary_retry_witness(watcher, original)
            if witness is None:
                original["state"] = "outcome_unknown"
                changed = True
                continue
            if witness["metadata"]["nextAt"] > at:
                continue
        batch.append(original)
    if not batch:
        if changed:
            _save_state(watcher)
        return
    # Apply the wire limit after grouping. Related sender evidence may
    # otherwise straddle row 25. Keep oversized groups intact for review.
    batch = _isolate_whispers(batch, at)
    sent = {id(row) for row in batch}
    last = max(i for i, row in enumerate(ordered) if id(row) in sent)
    watcher._intake_cursor280 = (offset + last + 1) % len(items)
    if len(batch) > 1 and any(row["body"].get("type") == "verify" and row["body"].get("source") == "mail"
                              and type(row["body"].get("mailProof242")) is dict for row in batch):
        # Mail has no sender GUID. Never choose between competing originals
        # on a ticket or send them as independent attempts.
        for original in batch:
            original["custodyHold280"] = "mail_ticket_conflict"
        _save_state(watcher)
        return
    if len(batch) > 25:
        for original in batch:
            original["custodyHold280"] = "whisper_group_exceeds_transport_limit"
        _save_state(watcher)
        return
    for original in batch:
        original["attempted"] = True
        witness = _financial_retry_witness(watcher, original)
        if witness is not None:
            # Spend and persist before dispatch. Failed persistence is a global
            # custody halt; an unknown reply cannot reuse this original receipt.
            original["collectorRetry280"] = {**witness["metadata"], "spent": True}
            watcher._tithe_no_effect280.pop(id(original), None)
        ordinary = _ordinary_retry_witness(watcher, original)
        if ordinary is not None:
            original["retrySchedule280"] = {**ordinary["metadata"], "spent": True}
            watcher._intake_no_effect280.pop(id(original), None)
    _save_state(watcher)
    selected = {r["body"]["id"]: r for r in batch}
    # Transport receives a copy; it cannot mutate the frozen custody original.
    payload = json.loads(json.dumps({"entries": [r["body"] for r in batch],
                                           "transportCapability": "late-whisper-capacity285-v1"}, allow_nan=False))
    delivery_binding285 = watcher._delivery_binding()
    okay, response = watcher.worker.call("POST", PATH, payload, retries=1)
    if not okay or not isinstance(response, dict) or response.get("version") != 242:
        return
    # A new local deny marker may have appeared during the transport call.
    # Re-observe the owned source before accepting any response metadata.
    source_privacy = _privacy_source280(watcher)
    holds = response.get("policyHolds")
    for hold in holds if isinstance(holds, list) else []:
        if isinstance(hold, dict) and type(hold.get("id")) is str and hold.get("outcome") == "intake_policy_held":
            original = selected.get(hold.get("id"))
            if original is not None and not _privacy_row_denied280(watcher, original, source_privacy):
                original["policyHold"] = "server_intake_policy_held"
    deferred = response.get("deferred")
    for receipt in deferred if isinstance(deferred, list) else []:
        if type(receipt) is not dict or type(receipt.get("id")) is not str:
            continue
        if isinstance(receipt, dict) and receipt.get("outcome") == "receipt_collector_pending":
            original = selected.get(receipt.get("id"))
            if original and not _privacy_row_denied280(watcher, original, source_privacy) and original["body"].get("source") == intake_schema280.V2:
                _schedule_financial_retry(watcher, original, receipt, at)
        if isinstance(receipt, dict) and receipt.get("originalNoEffect") is True and receipt.get("outcome") in ("membership_source_pending", "approved_branch_authority_pending"):
            original = selected.get(receipt.get("id"))
            if original is not None and not _privacy_row_denied280(watcher, original, source_privacy):
                _schedule_ordinary_retry(watcher, original, receipt, at)
        if receipt.get("outcome") == "intake_capacity_pending285":
            original = selected.get(receipt["id"])
            if original is not None and not _privacy_row_denied280(watcher, original, source_privacy):
                _schedule_capacity_retry285(watcher, original, receipt, at, delivery_binding285)
    receipts = response.get("acknowledgements")
    if not isinstance(receipts, list):
        _save_state(watcher)
        return
    membership_changed = False
    for receipt in receipts:
        if not isinstance(receipt, dict) or type(receipt.get("id")) is not str or receipt.get("status") not in ("done", "rejected"):
            continue
        original = selected.get(receipt.get("id"))
        if (original is None or _privacy_row_denied280(watcher, original, source_privacy) or receipt.get("character") != original["body"].get("character", original["body"].get("name"))
                or original["body"].get("guid") and receipt.get("guid") != original["body"]["guid"]
                or _canonical_body(original["body"]) != (original["body"], original.get("sha256"))):
            continue
        original["state"] = receipt["status"]
        original["receipt"] = {k:receipt.get(k, "") for k in ("id","status","character","guid","discordRole","outcome")}
        original["acknowledgedAt"] = int(time.time())
        if (original["body"].get("type") == "verify" and receipt["status"] == "done"
                and receipt.get("outcome") in ("verified", "member", "resumed", "already_verified")):
            membership_changed = True
    _save_state(watcher)
    if membership_changed:
        watcher.wake_strict_display()

def _matching_whisper(eid, original, source, at):
    """Match an attempted original to the still-pending observation on disk."""
    _, unavailable, intake = source
    if (unavailable or type(intake) is not dict or type(original) is not dict
            or original.get("attempted") is not True or original.get("sourceConflict")
            or original.get("custodyHold280") or "receipt" in original):
        return None
    body = original.get("body")
    if (type(body) is not dict or body.get("type") != "verify" or body.get("source") != "whisper"
            or body.get("id") != eid or type(eid) is not str or not re.fullmatch("[a-f0-9]{32}", eid)
            or not codes.is_guid(body.get("guid")) or body.get("locallyValid") is not True):
        return None
    observed, proof = body.get("observedAt"), body.get("nativeMembership")
    if (type(observed) is not int or not at - 7 * 86400 < observed <= at + 5
            or type(proof) is not dict or proof.get("observedAt") != observed
            or type(proof.get("member")) is not bool
            or type(proof.get("mac")) is not str or not re.fullmatch("[a-f0-9]{32}", proof["mac"])):
        return None
    # Only project the identical, still-pending local request. Never expose
    # its id, character, code, GUID or membership proof to the display file.
    entries = intake.get("entries")
    saved = entries.get(eid) if type(entries) is dict else None
    if (type(saved) is not dict or saved.get("status") != "pending" or "serverReceipt" in saved
            or _canonical_body(saved) != (body, original.get("sha256"))):
        return None
    return body


def unresolved_whisper(watcher, unverified, scope, snapshot_at, at):
    """A reason for a fresh display GET only. Never refresh the original proof or POST."""
    ledger = watcher.state.d.get("intake242")
    if not unverified or type(ledger) is not dict:
        return False
    source = None
    for eid, original in ledger.items():
        if (type(original) is not dict or original.get("state") not in ("pending", "outcome_unknown")
                or original.get("policyHold") not in (None, "server_intake_policy_held")):
            continue
        body = original.get("body")
        if (type(body) is not dict or not codes.is_guid(body.get("guid")) or body["guid"] not in unverified
                or body.get("source") != "whisper" or body.get("guidSource") != "native-whisper-event"
                or body.get("bridgeUntrusted") or body.get("bridgeSender")
                or intake_schema280.policy_error(body, watcher.secret, watcher.officer)
                or codes.normalize_character(body["character"]) != unverified[body["guid"]]):
            continue
        if source is None:
            source = _privacy_source280(watcher)
        if _privacy_row_denied280(watcher, original, source) or not _matching_whisper(eid, original, source, at):
            continue
        proof = body["nativeMembership"]
        # Officer Recovery can resolve a held pre-join observation only
        # against a strictly later roster. The negative remains negative.
        if not proof["member"] and not (original["state"] == "pending"
                and original.get("policyHold") == "server_intake_policy_held" and proof["observedAt"] < snapshot_at):
            continue
        if (proof["scopeHash"] == scope and hmac.compare_digest(proof["mac"],
                native_membership227.membership_mac(watcher.secret, body["character"], body["guid"], body["code"], proof))):
            return True
    return False


def _whisper_hold(watcher, eid, original, source, at):
    """Display only. No terminal receipt, proof, retry or stored state change."""
    body = _matching_whisper(eid, original, source, at)
    if not body:
        return None
    observed, proof = body["observedAt"], body["nativeMembership"]
    if original.get("state") == "outcome_unknown" and not original.get("policyHold") and proof["member"]:
        reason = "unknown"
    elif original.get("state") == "pending" and original.get("policyHold") == "server_intake_policy_held":
        reason = "held"
    else:
        return None
    message = "|".join(("whisper-review-v1", eid, body["guid"], str(observed),
                        "1" if proof["member"] else "0", proof["mac"], reason))
    return hmac.new(watcher.secret.encode(), message.encode(), hashlib.sha256).hexdigest()[:32]


def receipts(watcher, *, whisper_holds=None):
    source_privacy = _privacy_source280(watcher)
    at = int(time.time())
    result = []
    for eid, original in watcher.state.d.get("intake242", {}).items():
        if _privacy_row_denied280(watcher, original, source_privacy):
            continue
        if whisper_holds is not None:
            token = _whisper_hold(watcher, eid, original, source_privacy, at)
            if token:
                whisper_holds.append(token)
        if original.get("state") not in ("done", "rejected") or not isinstance(original.get("receipt"), dict):
            continue
        receipt = dict(original["receipt"])
        if receipt.get("guid") is None:
            receipt["guid"] = ""
        observed = int(original.get("acknowledgedAt") or 0)
        if observed <= 0 or observed > at + 5:
            continue
        # Terminal ACK delivery is available only for its original24h window.
        # Keep the original ledger/body/ACK indefinitely until owner retention
        # policy says otherwise; this is projection visibility, never erasure.
        expires = observed + 86400
        if at >= expires:
            continue
        receipt.update(observedAt=observed, expiresAt=expires)
        message = "|".join(str(x) for x in ("intake242",receipt["id"],receipt["status"],receipt.get("guid") or "",codes.normalize_character(receipt["character"]),receipt.get("discordRole") or "",observed,expires))
        receipt["mac"] = hmac.new(watcher.secret.encode(),message.encode(),hashlib.sha256).hexdigest()[:32]
        result.append(receipt)
    return result

def handles_verify(watcher, name, code, event=None):
    """Suppress only the same serialized observation, never all uses of a code.

    An old rejected/spent/unknown row remains immutable. A fresh native whisper
    has its own observation ID and original proof; this does not reset a claim.
    Older addon rows may match only their exact GUID/proof/time observation.
    """
    if not isinstance(event, dict):
        return False
    observed_name = event.get("target") or name
    for original in watcher.state.d.get("intake242", {}).values():
        body = original.get("body", {})
        if (body.get("type") != "verify" or body.get("source") != event.get("type")
                or codes.normalize_character(str(body.get("character") or body.get("name") or "")) != codes.normalize_character(observed_name)
                or body.get("code") != code):
            continue
        observation = event.get("observationId")
        if observation is not None:
            if isinstance(observation, str) and re.fullmatch(r"[0-9a-f]{32}", observation) and body.get("observationId") == observation:
                return True
            continue
        # Equality can identify the same old missing-proof observation too; it
        # never turns an absent/invalid proof into membership authority.
        if (not body.get("observationId") and type(event.get("ts")) is int and event["ts"] > 0
                and body.get("guid") == event.get("guid")
                and body.get("nativeMembership") == event.get("nativeMembership") and body.get("observedAt") == event["ts"]):
            return True
    return False

def verification_results(watcher, response):
    rows = response.get("verificationResults") if isinstance(response, dict) else None
    result = []
    at = int(time.time())
    for r in rows if isinstance(rows, list) else []:
        if not isinstance(r, dict) or not codes.is_guid(r.get("guid")) or not isinstance(r.get("character"), str) or r.get("status") not in ("verified", "pending-role"):
            continue
        observed, expires = r.get("observedAt"), r.get("expiresAt")
        if type(observed) is not int or type(expires) is not int or not observed <= at+5 or not at < expires <= observed+300:
            continue
        row = {k:r.get(k) or "" for k in ("guid","character","status","discordRole","observedAt","expiresAt")}
        message = "|".join(str(x) for x in ("verification242",row["guid"],codes.normalize_character(row["character"]),row["status"],row["discordRole"],observed,expires))
        row["mac"] = hmac.new(watcher.secret.encode(),message.encode(),hashlib.sha256).hexdigest()[:32]
        result.append(row)
    return result
