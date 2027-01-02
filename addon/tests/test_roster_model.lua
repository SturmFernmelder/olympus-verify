-- The actual read-only model consumes the actual launch validator. All native
-- APIs, identities and signing material here are synthetic; Config.lua is not loaded.
-- Moved to officer-operations-v234 (Stage 2 addon280, 13 Nov 2026): f.page is a
-- signed v234 discovery page (advisory); fixture(true) also loads a sealed
-- selected Directive read for Alpha (f.sp, f.selRow), the only readiness source.
local D = assert(loadfile("directive_fixture280.lua"))()
local passed, failed = 0, 0
local function check(label, yes)
  if yes then passed = passed + 1; print("PASS " .. label)
  else failed = failed + 1; print("FAIL " .. label) end
end
local function fixture(selected)
  local e = setmetatable({}, { __index = _G }); e._G = e
  setfenv(assert(loadfile("wow_mock.lua")), e)()
  local f = { e = e, nativeReads = 0, effects = 0, currentReads = 0 }
  e.NOW = 1900000000
  e.issecretvalue = function() return false end
  e.OlympusVerifyConfig = { secret = "synthetic-model-only", membershipOnly = true }
  e.GetGuildInfo = function() return "OLYMPUS PRIME", "High Council", 1 end
  e.GetRealmName = function() return "Native Realm" end
  e.UnitGUID = function() return "Player-1-0000AAAA" end
  local function effect() f.effects = f.effects + 1; error("read model must not act") end
  e.GuildPromote, e.GuildInvite, e.GuildUninvite, e.ReloadUI = effect, effect, effect, effect
  e.C_GuildInfo = { SetGuildRankOrder = effect, GuildRoster = effect }
  e.GetGuildRosterInfo = function() f.nativeReads = f.nativeReads + 1; error("model does not rescan native APIs") end
  e.OlympusVerifyAPI = { Sync = effect }
  setfenv(assert(loadfile("../OlympusVerify/Libs/OlympusHmac.lua")), e)("OlympusVerify")
  f.rows = {
    { name = "Alpha", guid = "Player-1-0000B001", rank = "Initiate", rankIndex = 9, status = "verified" },
    { name = "Beta", guid = "Player-1-0000B002", rank = "Initiate", rankIndex = 9, status = "verified" },
    { name = "Unknown", guid = "Player-1-0000B003", rank = "Initiate", rankIndex = 9, status = "unknown" },
    { name = "Member", guid = "Player-1-0000B004", rank = "Member", rankIndex = 7, status = "verified" },
    { name = "Knight", guid = "Player-1-0000B005", rank = "Knight", rankIndex = 7, status = "verified" },
  }
  D.ranks(e)
  f.recommendation = { name = "Alpha", guid = f.rows[1].guid, currentSlot = 9, targetSlot = 7,
    targetName = "Member", reason = "verified-initiate" }
  f.scope = D.scope(e, "OLYMPUS PRIME", "Native Realm")
  f.page = D.stamp(e, { fetchedAt = e.NOW, expiresAt = e.NOW + 60,
    status = "ready", snapshotId = 1, snapshotAt = e.NOW, memberCount = 5,
    guild = "OLYMPUS PRIME", canonicalGuild = "OLYMPUS PRIME", realm = "Native Realm",
    scopeHash = f.scope,
    entitlements = { offset = 0, total = 5 }, scan = { id = string.rep("a", 32), startedAt = e.NOW, expiresAt = e.NOW + 600 },
    promotions = { f.recommendation }, invites = {}, riskBuffer = {}, held = {},
    actions = { automatic = false, roleGrants = false, removals = false, requiresNativeRecheck = true } })
  e.OlympusLaunchQueue = { version = 3, scanComplete = true, pages = { f.page } }
  e.OlympusVerifyDB = {}
  D.signDiscovery(e, e.OlympusLaunchQueue, "Player-1-0000AAAA", f.scope)
  if selected then
    local data, page = D.publish(e, { guild = "OLYMPUS PRIME", realm = "Native Realm", actor = "Player-1-0000AAAA", scopeHash = f.scope,
      specs = { { guid = f.rows[1].guid, name = "Alpha", start = 9, final = 7 } }, snapshotId = 2, snapshotAt = e.NOW, ttl = 60, total = 5 })
    f.sel, f.sp, f.selRow = data, page, page.promotions[1]
  end
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")), e)("OlympusVerify")
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyRosterModel.lua")), e)("OlympusVerify")
  f.q, f.m = e.OlympusLaunch229, e.OlympusVerifyRosterModel
  local current = f.q.Current
  f.q.Current = function() f.currentReads = f.currentReads + 1; return current() end
  f.q.HardwarePromote = effect
  f.read = function() return f.m.Promotions(f.rows, f.q, e.NOW) end
  return f
end

do
  local f = fixture(true); local ready, d = f.read()
  check("only exact current native Initiate intersects the original supported recommendation", ready[f.rows[1].guid] == true and ready[f.rows[2].guid] == nil)
  check("known verified potential is distinct from loaded recommendations and action readiness", d.nativeInitiates == 3 and d.knownVerifiedInitiates == 2 and d.recommendations == 1 and d.ready == 1 and d.held == 0 and d.knownVerifiedNotReady == 1)
  check("each row has the same diagnostic object through all lookup forms", d.byRow[f.rows[1]] == d.byGuid[f.rows[1].guid] and d.byIndex[1] == d.byRow[f.rows[1]])
  check("read model calls existing Current once and no hardware, sync or native rescan", f.currentReads == 1 and f.effects == 0 and f.nativeReads == 0)
  f.rows[1].status = "unknown"; ready, d = f.read()
  check("display classification cannot create or invalidate an existing original recommendation", ready[f.rows[1].guid] and d.knownVerifiedInitiates == 1)
  -- A loaded selected read supersedes the discovery control, so rows outside it
  -- read as held; the no-recommendation reasons are checked on discovery alone.
  f = fixture(); ready, d = f.read()
  check("verified without recommendation has an explicit reason instead of an opaque zero", d.byGuid[f.rows[2].guid].state == "no_recommendation" and d.ready == 0 and d.byGuid[f.rows[2].guid].reason:find("Click Sync", 1, true))
  check("Member without a source recommendation remains unknown for Veteran rather than wrong-rank", d.byGuid[f.rows[4].guid].state == "no_recommendation")
  check("a discovery recommendation alone is advisory and asks for a selected check", next(ready) == nil and d.recommendations == 1 and d.byGuid[f.rows[1].guid].label == "Check selected GUID")
end

do
  local f=fixture(true)
  local row=f.rows[1]
  local id=row.guid
  for _,case in ipairs({
    {"local_pending","pending","Sync while idle","click Sync once"},
    {"awaiting_verification","pending","Wait for the Watcher","/reload"},
    {"refresh_verification","pending","Refresh with Sync","click Sync once"},
    {"verification_review","pending","Review original request","My status"},
    {"pending","pending","Verification in progress","My status"},
    {"whisper_unknown","pending","Check Officer Recovery","Do not resend"},
    {"whisper_held","pending","Review held request","Sync will not retry"},
    {"server_pending","pending","Check Discord status","My status"},
    {"expired_mail","pending","Check My status","Get my code"},
    {"prejoin_held","pending","Check My status","Get my code"},
    {"prejoin_request","unverified","Get a fresh code","Get my code"},
  }) do
    row.status,row.statusDetail=case[2],case[1]
    local ready,d=f.read()
    local info=d.byGuid[id]
    check(case[1].." explains the request and cannot use an older positive recommendation",
      not ready[id] and d.ready==0 and info.verificationHold and info.state=="held"
      and info.label==case[3] and info.reason:find(case[4],1,true))
  end
  f.sp.promotions={}
  f.sp.held={{guid=id,name=row.name,reason="unverified-initiate"}}
  row.statusDetail=nil
  local ready,d=f.read()
  check("a current unverified hold on its own is not called a pre-join whisper",
    d.byGuid[id].label=="Verification required" and not ready[id] and d.sourceHeld==1)
  row.verification={status=row.status,statusDetail="prejoin_request"}
  ready,d=f.read()
  check("native Guild input links the prior nonmember whisper to the right action without another Sync",
    d.byGuid[id].label=="Get a fresh code" and d.byGuid[id].reason:find("My status",1,true)
    and not d.byGuid[id].reason:find("Sync",1,true) and not ready[id])
  f.sel.completed=false; f.sel.stoppedReason="selection-admission-expired"
  ready,d=f.read()
  check("a stopped batch does not conceal the current post-join verification instruction",
    d.byGuid[id].label=="Get a fresh code" and not ready[id])
  row.verification=nil
  ready,d=f.read()
  check("stopped checks surface their cause without directing an unverified Initiate to an unavailable Check control",
    d.byGuid[id].label=="Check expired" and d.byGuid[id].state=="held"
    and d.byGuid[id].reason:find("My status",1,true) and not ready[id])
  f.sel.stoppedReason="unverified-initiate"
  ready,d=f.read()
  check("a stopped check with an explicit unverified row gives verification instructions",
    d.byGuid[id].label=="Verification required" and d.byGuid[id].reason:find("Get my code",1,true)
    and not ready[id])
  f.sel.stoppedReason="PRIVATE_CANARY"
  ready,d=f.read()
  check("unknown stop codes never reach the promotion label or reason",
    d.byGuid[id].label=="Review eligibility" and not d.byGuid[id].reason:find("PRIVATE_CANARY",1,true)
    and not ready[id] and f.effects==0)
end

do
  local f=fixture(true)
  local row=f.rows[1]
  f.e.OlympusLaunchSelected=nil -- an outstanding rank check, not a whisper
  row.status="unverified"
  local ready,d=f.read()
  local info=d.byGuid[row.guid]
  check("a pending promotion read never implies that an unverified Initiate is verifying",
    d.current.selection.state=="pending" and info.label=="Verification required" and info.reason:find("Get my code",1,true)
    and info.reason:find("promotion eligibility",1,true) and not ready[row.guid] and info.verificationHold)
  row.status="verified"
  ready,d=f.read()
  check("a verified Initiate keeps the pending promotion read",d.byGuid[row.guid].label=="Awaiting Watcher result" and not ready[row.guid])
  row.status,row.statusDetail="pending","local_pending"
  ready,d=f.read()
  check("an actual new whisper outranks the pending promotion read",d.byGuid[row.guid].label=="Sync while idle" and not ready[row.guid] and f.effects==0)
end

do
  local f = fixture()
  local ready, d = f.m.Promotions(f.rows, nil, f.e.NOW)
  check("missing projection retains potential counts without manufacturing readiness", d.nativeInitiates == 3 and d.knownVerifiedInitiates == 2 and d.ready == 0 and next(ready) == nil and d.state == "unavailable")
  check("legacy queues are explicitly unsupported as promotion authority", d.legacyUnsupported and d.reason:find("Legacy invite queues", 1, true))
  f.e.OlympusLaunchQueue.version = 1; ready, d = f.read()
  check("actual Current refuses a legacy queue and the model retains its diagnostic", d.ready == 0 and d.byGuid[f.rows[1].guid].state == "unavailable" and d.reason:find("open the guild roster", 1, true))
  f = fixture(); f.q.Current = function() error("synthetic private error") end
  ready, d = f.read()
  check("failed Current is held with fixed guidance rather than raw error material", d.ready == 0 and d.reason:find("could not be checked", 1, true) and not d.reason:find("private", 1, true))
  f = fixture(); f.q.HardwarePromote = nil; ready, d = f.read()
  check("missing hardware action never enables a promotion button or calls Current", next(ready) == nil and d.ready == 0 and d.state == "unavailable" and d.reason:find("Restore the official officer addon files", 1, true) and f.currentReads == 0 and f.effects == 0)
  f = fixture(); f.q.HardwarePromote = true; ready, d = f.read()
  check("a non-function hardware action is equally unavailable", next(ready) == nil and d.byGuid[f.rows[1].guid].state == "unavailable" and f.effects == 0)
end

do
  local f = fixture(true); f.e.NOW = f.e.NOW + 60
  local ready, d = f.read()
  check("exact source-page expiry preserves recommendation but blocks readiness", not ready[f.rows[1].guid] and d.recommendations == 1 and d.held == 1 and d.byGuid[f.rows[1].guid].state == "expired")
  check("fresh verified labels never renew action expiry", d.knownVerifiedInitiates == 2 and d.byGuid[f.rows[1].guid].state == "expired" and d.ready == 0)
  f = fixture(true); f.e.NOW = f.e.NOW + 600; ready, d = f.read()
  check("original scan expiry is separately explained", d.byGuid[f.rows[1].guid].label == "Original scan expired" and d.ready == 0)
  f = fixture(); f.e.OlympusLaunchQueue.stoppedReason = "operator-stopped"; ready, d = f.read()
  check("stopped projection keeps counts and permits only a separate read, never promotion", d.knownVerifiedInitiates == 2 and d.recommendations == 1 and d.ready == 0 and next(ready)==nil and d.state == "held" and d.byGuid[f.rows[1].guid].state == "check" and f.effects==0)
  f = fixture(true); f.e.OlympusLaunchQueue.scanComplete = false; ready, d = f.read()
  check("partial discovery is disclosed without discarding a fresh individually validated page", d.partial and d.ready == 1 and ready[f.rows[1].guid] and d.reason:find("Discovery is partial", 1, true))
end

do
  local f = fixture(true); local id = f.rows[1].guid
  local pending = { attempts = 1, failed = true, original = "retained" }; f.q.pending[id] = pending
  local ready, d = f.read()
  check("unknown observation window requires officer review and blocks another promotion", d.ready == 0 and d.byGuid[id].state == "held")
  pending.observeUntil=f.e.NOW+1
  ready,d=f.read()
  check("active observation still waits for WoW without arming another command",not ready[id] and d.byGuid[id].state=="pending")
  f.e.NOW=f.e.NOW+1
  ready,d=f.read()
  check("at the observation deadline an unknown remains held for review",not ready[id] and d.byGuid[id].state=="held")
  check("reads never clear or replace pending original custody", f.q.pending[id] == pending and pending.attempts == 1 and pending.failed == true and pending.original == "retained" and f.effects == 0)
  f = fixture(true); f.rows[1].rankIndex = 8; ready, d = f.read()
  check("native rank change defeats an older Initiate recommendation", d.ready == 0 and d.byGuid[id].state == "wrong_rank" and f.selRow.currentSlot == 9 and f.recommendation.currentSlot == 9)
  f = fixture(true); f.rows[#f.rows + 1] = { name = "Duplicate", guid = id, rankIndex = 9, status = "verified" }; ready, d = f.read()
  check("duplicate native GUID defeats exact-target eligibility", not ready[id] and d.duplicateGuids == 1 and d.byGuid[id].state == "duplicate_guid" and d.byRow[f.rows[1]].state == "duplicate_guid")
  f = fixture(true); f.rows[1].guid = nil; ready, d = f.read()
  check("missing native GUID never borrows a same-name recommendation", d.ready == 0 and d.byIndex[1].state == "missing_guid" and d.byRow[f.rows[1]].state == "missing_guid")
  f = fixture(true); f.rows[1].rankIndex = nil; ready, d = f.read()
  check("unreadable native rank is unknown rather than an inferred Initiate", d.ready == 0 and d.byIndex[1].state == "unavailable" and d.byIndex[1].label == "Native rank unavailable")
end

do
  local f = fixture(true); local current = f.q.Current()
  f.q.Current = function() return current end
  current.freshness[f.rows[1].guid].expiresAt = f.e.NOW + 600
  local ready, d = f.read()
  check("edited freshness cannot extend the original source-page window", d.ready == 0 and d.byGuid[f.rows[1].guid].state == "unavailable" and f.sp.expiresAt == f.e.NOW + 60)
  f = fixture(true); current = f.q.Current(); f.q.Current = function() return current end
  current.freshness[f.rows[1].guid].offset = 20; ready, d = f.read()
  check("freshness from another page cannot authorize the target", d.ready == 0 and d.byGuid[f.rows[1].guid].state == "unavailable")
  f = fixture(true); current = f.q.Current(); f.q.Current = function() return current end
  local copied = {}; for k, v in pairs(f.selRow) do copied[k] = v end
  current.promotions[1] = copied
  ready, d = f.read()
  check("a copied recommendation cannot replace its original page row", d.ready == 0 and d.byGuid[f.rows[1].guid].state == "unavailable")
end

do
  local f = fixture(); f.rows[1].historicalLinked = true
  local ready, d = f.read()
  check("historical display flags do not inflate known-verified potential", d.knownVerifiedInitiates == 1)
  f = fixture(); f.rows[1].verification = { status = "stale" }; ready, d = f.read()
  check("conflicting base classification cannot inflate current verified potential", d.knownVerifiedInitiates == 1)
  f = fixture(); f.rows[8] = f.rows[1]; ready, d = f.read()
  check("a sparse native list is unknown, never a silently truncated ready list", next(ready) == nil and d.inputUnavailable == true)
  f = fixture(); ready, d = f.m.Promotions(f.rows, f.q, 0/0)
  check("an unreadable clock cannot manufacture current readiness", d.ready == 0 and d.state == "unavailable" and f.currentReads == 0)
end

do
  local f = fixture(); f.page.promotions = {}
  local ready, d = f.read()
  check("zero actionable recommendations still explains two known verified Initiates", d.queueAvailable and d.nativeInitiates == 3 and d.knownVerifiedInitiates == 2 and d.recommendations == 0 and d.ready == 0 and d.state == "no_recommendation" and d.knownVerifiedNotReady == 2)
  for _, row in ipairs(f.rows) do if row.rankIndex == 9 then row.rankIndex = 8 end end -- Alt: not an Initiate
  ready, d = f.read()
  check("no native Initiates is distinguished from a missing recommendation", d.nativeInitiates == 0 and d.knownVerifiedInitiates == 0 and d.reason:find("No native Initiates", 1, true))
  f = fixture(); local original = f.page
  local nextPage = {}; for key, value in pairs(original) do nextPage[key] = value end
  original.entitlements = { offset = 0, total = 40 }
  nextPage.fetchedAt, nextPage.expiresAt = f.e.NOW + 1, f.e.NOW + 61
  nextPage.entitlements = { offset = 20, total = 40 }
  nextPage.promotions = { { name = "Beta", guid = f.rows[2].guid, currentSlot = 9, targetSlot = 7, targetName = "Member", reason = "verified-initiate" } }
  f.e.OlympusLaunchQueue.pages[2] = nextPage; f.e.NOW = f.e.NOW + 60
  -- v233 acted on the fresh later discovery page; v234 acts on Beta's own selected read.
  D.publish(f.e, { guild = "OLYMPUS PRIME", realm = "Native Realm", actor = "Player-1-0000AAAA", scopeHash = f.scope,
    specs = { { guid = f.rows[2].guid, name = "Beta", start = 9, final = 7 } }, snapshotId = 3, snapshotAt = f.e.NOW, ttl = 60, total = 40 })
  ready, d = f.read()
  check("fresh selected Beta stays ready while expired advisory Alpha offers only a separate read Check", not ready[f.rows[1].guid] and ready[f.rows[2].guid] and d.ready == 1 and d.recommendations == 2 and d.stalePages == 1 and d.byGuid[f.rows[1].guid].state == "check")
  check("stale-page summary explicitly keeps historical source rows advisory", d.reason:find("1 stale source page(s) are advisory only", 1, true))
end

do
  local f = fixture(); f.page.promotions = {}; f.page.status = "partial"
  f.page.held = {
    { name = "Alpha", guid = f.rows[1].guid, reason = "discord-entitlement-unknown" },
    { name = "Beta", guid = f.rows[2].guid, reason = "synthetic private reason | malicious markup" },
  }
  f.page.riskBuffer = { { name = "Unknown", guid = f.rows[3].guid, currentSlot = 9, reviewOnly = true, reason = "unverified-initiate" } }
  local ready, d = f.read()
  check("zero promotions exposes source holds and risk review without converting either to eligibility", next(ready) == nil and d.ready == 0 and d.recommendations == 0 and d.sourceHeld == 2 and d.riskReview == 1 and d.held == 0 and d.knownVerifiedInitiates == 2)
  check("safe reason counts retain known codes and aggregate arbitrary held reason text as other", d.heldReasonCounts["discord-entitlement-unknown"] == 1 and d.heldReasonCounts.other == 1 and d.riskReasonCounts["unverified-initiate"] == 1 and not d.reason:find("private", 1, true) and not d.byGuid[f.rows[2].guid].reason:find("private", 1, true))
  check("per-row held explanation names the source entitlement gap rather than implying verified status is enough", d.byGuid[f.rows[1].guid].state == "held" and d.byGuid[f.rows[1].guid].reason:find("Knight rank in Discord", 1, true))
  check("risk buffer remains review only and never suggests promotion or removal authority", d.byGuid[f.rows[3].guid].state == "no_recommendation" and d.byGuid[f.rows[3].guid].label == "Source risk review only" and d.byGuid[f.rows[3].guid].reason:find("not a promotion recommendation or permission to remove", 1, true))
  check("completed discovery with partial source pages is disclosed separately", d.scanComplete and not d.partial and d.pageStatusCounts.partial == 1 and d.pageStatusCounts.ready == 0 and d.reason:find("completed discovery does not clear source holds", 1, true))
  f = fixture(); local current = f.q.Current(); f.q.Current = function() return current end
  current.held = { [2] = { name = "Beta", guid = f.rows[2].guid, reason = "verification-unknown" } }
  ready, d = f.read()
  check("malformed source hold diagnostics do not silently permit action", next(ready) == nil and d.state == "unavailable" and d.reason:find("diagnostics are unavailable or malformed", 1, true))
end

do
  for _,kind in ipairs({"missing-page","string-slot","missing-slot"}) do
    local f=fixture(true);local current=f.q.Current();f.q.Current=function()return current end
    local id=f.rows[1].guid
    if kind=="missing-page" then current.freshness[id].page=nil
    elseif kind=="string-slot" then f.selRow.currentSlot="9"
    else f.selRow.currentSlot=nil end
    local ok,ready=pcall(f.read)
    check("malformed recommendation "..kind.." is safely withheld without a historical default or comparison error",ok and not ready[id] and f.effects==0)
  end
  local f=fixture(true);f.rows[1].rank="Alt"
  local ready,d=f.read()
  check("a current slot with a conflicting native label cannot become ready",not ready[f.rows[1].guid] and d.byGuid[f.rows[1].guid].label=="Native rank label unconfirmed" and f.effects==0)
end
do
  local f=fixture(true);local c=f.e.OlympusVerifyNativeRankConstants.profiles[2]
  f.sp.rankProfile,f.sp.rankSchemeDigest,f.sp.rankNames=c.profile,c.digest,{unpack(c.names)}
  f.selRow.targetSlot=8
  f.selRow.intent.rankProfile,f.selRow.intent.rankSchemeDigest,f.selRow.intent.finalSlot=c.profile,c.digest,8
  f.rows[4].rankIndex,f.rows[4].rank=6,"Veteran"
  local ready,d=f.read()
  check("Steward Initiate readiness uses Member8 and records its exact profile for the roster button",ready[f.rows[1].guid] and d.byGuid[f.rows[1].guid].targetSlot==8
    and d.byGuid[f.rows[1].guid].rankProfile==c.profile and d.byGuid[f.rows[1].guid].rankSchemeDigest==c.digest)
  check("Steward Veteran6 is outside that profile's supported promotion source ranks",not ready[f.rows[4].guid] and d.byGuid[f.rows[4].guid].state=="wrong_rank" and f.effects==0)
end
do
  for _,profileIndex in ipairs({1,2,3}) do
    for _,kind in ipairs({"unknown-receipt","missing-receipt-hold"}) do
      local f=fixture(true);local id=f.rows[1].guid
      local c=f.e.OlympusVerifyNativeRankConstants.profiles[profileIndex]
      local memberSlot=profileIndex==1 and 7 or 8
      f.sp.rankProfile,f.sp.rankSchemeDigest,f.sp.rankNames=c.profile,c.digest,{unpack(c.names)}
      f.selRow.targetSlot=memberSlot
      f.selRow.intent.rankProfile,f.selRow.intent.rankSchemeDigest,f.selRow.intent.finalSlot=c.profile,c.digest,memberSlot
      local old={state="unknown",target=memberSlot,original="retained"}
      local hold={version=1,origin="operator-history-hold",reason="staff-review-missing-receipt",guid=id,
        commandAttempted=false,historicalOutcomeSettled=false}
      if kind=="unknown-receipt" then f.e.OlympusVerifyDB.launchPromotionAttempts={[id]=old}
      else f.e.OlympusVerifyDB.launchPromotionSaveHolds={[id]=hold} end
      local ready,d=f.read()
      check("Initiate stays held before a separately observed native promotion "..c.profile.." "..kind,
        not ready[id] and d.byGuid[id].state=="held" and d.byGuid[id].label=="Review rank history")
      f.rows[1].rankIndex,f.rows[1].rank=memberSlot,"Member"
      ready,d=f.read()
      check("current Member display retains unresolved history without another promotion "..c.profile.." "..kind,
        not ready[id] and d.byGuid[id].state=="held" and d.byGuid[id].label=="Member (history retained)"
        and d.byGuid[id].reason:find("has not been cleared or treated as completed",1,true) and f.q.PromotionStatus(id,f.q.Current(),memberSlot)=="pending")
      check("Member display preserves the exact original history objects and never acts "..c.profile.." "..kind,
        (kind=="unknown-receipt" and f.e.OlympusVerifyDB.launchPromotionAttempts[id]==old and old.state=="unknown" and old.original=="retained"
          or kind=="missing-receipt-hold" and f.e.OlympusVerifyDB.launchPromotionSaveHolds[id]==hold
            and hold.commandAttempted==false and hold.historicalOutcomeSettled==false
            and (f.e.OlympusVerifyDB.launchPromotionAttempts==nil or f.e.OlympusVerifyDB.launchPromotionAttempts[id]==nil))
        and f.effects==0 and f.nativeReads==0)
      f.rows[1].rank="Knight"
      ready,d=f.read()
      check("conflicting native Member slot label never claims Member or enables action "..c.profile.." "..kind,
        not ready[id] and d.byGuid[id].state=="held" and d.byGuid[id].label~="Member (history retained)" and f.effects==0)
    end
  end
  local f=fixture(true);local id=f.rows[1].guid;local c=f.e.OlympusVerifyNativeRankConstants.profiles[2]
  f.sp.rankProfile,f.sp.rankSchemeDigest,f.sp.rankNames=c.profile,c.digest,{unpack(c.names)}
  f.selRow.targetSlot=6;f.selRow.targetName="Veteran";f.selRow.reason="knight-veteran"
  f.selRow.intent.rankProfile,f.selRow.intent.rankSchemeDigest,f.selRow.intent.finalSlot=c.profile,c.digest,6
  f.rows[1].rankIndex,f.rows[1].rank=7,"Alt"
  local old={state="unknown",target=6,original="unfinished-knight"};f.e.OlympusVerifyDB.launchPromotionAttempts={[id]=old}
  local ready,d=f.read()
  check("unfinished promotion at native Alt remains held for review and cannot be presented as Member",
    not ready[id] and d.byGuid[id].state=="held" and d.byGuid[id].label=="Review rank history"
    and f.e.OlympusVerifyDB.launchPromotionAttempts[id]==old and old.state=="unknown" and f.effects==0)
  f=fixture(true);id=f.rows[1].guid;f.rows[1].rankIndex,f.rows[1].rank=7,"Member";f.q.promotionBlocked=true
  ready,d=f.read()
  check("current Member history label still explains the client API block without clearing it",
    not ready[id] and d.byGuid[id].state=="held" and d.byGuid[id].label=="Member (history retained)"
    and d.byGuid[id].reason:find("client reported a blocked promotion API",1,true) and f.q.promotionBlocked==true and f.effects==0)
end
do
  for _,profileIndex in ipairs({1,2,3}) do
    for _,kind in ipairs({"unknown-receipt","missing-receipt-hold","blocked","custody-conflict"}) do
      local f=fixture(true);local id=f.rows[1].guid;local c=f.e.OlympusVerifyNativeRankConstants.profiles[profileIndex]
      local veteranSlot=profileIndex==2 and 6 or 5
      f.sp.rankProfile,f.sp.rankSchemeDigest,f.sp.rankNames=c.profile,c.digest,{unpack(c.names)}
      f.selRow.targetSlot,f.selRow.targetName,f.selRow.reason=veteranSlot,"Veteran","knight-veteran"
      f.selRow.intent.rankProfile,f.selRow.intent.rankSchemeDigest,f.selRow.intent.finalSlot=c.profile,c.digest,veteranSlot
      f.selRow.intent.reason="knight-veteran"
      local old={state="unknown",target=veteranSlot,original="retained-veteran"}
      local hold={version=1,origin="operator-history-hold",reason="staff-review-missing-receipt",guid=id,
        commandAttempted=false,historicalOutcomeSettled=false}
      if kind=="missing-receipt-hold" then f.e.OlympusVerifyDB.launchPromotionSaveHolds={[id]=hold}
      else f.e.OlympusVerifyDB.launchPromotionAttempts={[id]=old} end
      if kind=="blocked" then f.q.promotionBlocked=true end
      if kind=="custody-conflict" then f.e.OlympusVerifyDB.launchPromotionCustodyConflict=false end
      f.rows[1].rankIndex,f.rows[1].rank=veteranSlot,"Veteran"
      local ready,d=f.read()
      check("exact current Veteran is factual while original history stays held "..c.profile.." "..kind,
        not ready[id] and d.byGuid[id].state=="held" and d.byGuid[id].label=="Veteran (history retained)"
        and f.q.AttemptHeld(id,f.q.Current(),veteranSlot)==true)
      check("Veteran display preserves history and grants no action "..c.profile.." "..kind,
        (kind=="missing-receipt-hold" and f.e.OlympusVerifyDB.launchPromotionSaveHolds[id]==hold
          and hold.commandAttempted==false and hold.historicalOutcomeSettled==false
          or kind~="missing-receipt-hold" and f.e.OlympusVerifyDB.launchPromotionAttempts[id]==old
            and old.state=="unknown" and old.original=="retained-veteran") and f.effects==0 and f.nativeReads==0)
      f.rows[1].rank="Knight";ready,d=f.read()
      check("conflicting Veteran slot label cannot claim attained Veteran "..c.profile.." "..kind,
        not ready[id] and d.byGuid[id].label~="Veteran (history retained)" and f.effects==0)
    end
  end
end

do
  local f = fixture(true)
  for index = #f.rows + 1, 1000 do
    f.rows[index] = { name = "Synthetic " .. index, guid = string.format("Player-1-%08X", index + 10000), rankIndex = 7, status = "verified" }
  end
  local ready, d = f.read()
  check("one-thousand-member diagnostics use one existing projection read and no extra native reads", d.ready == 1 and d.nativeInitiates == 3 and #d.byIndex == 1000 and f.currentReads == 1 and f.nativeReads == 0 and f.effects == 0)
  check("readiness neither changes original source expiry nor rewrites input native ranks", f.sp.expiresAt == f.e.NOW + 60 and f.page.expiresAt == f.e.NOW + 60 and f.rows[1].rankIndex == 9 and ready[f.rows[1].guid])
end

print(string.format("Roster model: %d passed, %d failed", passed, failed))
if failed > 0 then os.exit(1) end
