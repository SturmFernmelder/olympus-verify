-- Guild roster display, editable reminders and explicit guarded promotion clicks.
-- Lists are watcher snapshots, not live Discord authority. Olympus Guild's optional public
-- bridge supplies display hints only; it can never mark a character verified here.
local API = OlympusVerifyAPI
if type(API) ~= "table" or type(API.Roster) ~= "table" then return end
local G = {}
OlympusVerifyGuild = G
local MAX_MEMBERS, LIST_AGE, MAX_ROWS = 1000, 3600, 60
local NAV_GUTTER, SCREEN_MARGIN = 48, 8
local STATUS_WIDTH, NAME_WIDTH = 100, 112
local CHECK_VETERAN = "Check Veteran"
local ACTION_MIN_WIDTH, ACTION_PADDING = 104, 20
local REMINDER = [[Hi! Olympus shows this character as unverified. To avoid guild removal, join Asmongold's official Discord at discord.gg/Asmongold. Open #olympus-verify (not #verified), click "Get my code" and whisper me "!verify YOURCODE". Reply GOT IT to acknowledge.]]
local FOLLOWUP = [[Reminder: Olympus shows you as unverified. Verify within 1 hour or face guild removal. Open Asmongold's official Discord (discord.gg/Asmongold), go to #olympus-verify (not #verified), click "Get my code" and whisper me "!verify YOURCODE". Reply GOT IT.]]
local PREJOIN = [[Hi! I couldn't see you on the guild roster when I got your earlier whisper. In #olympus-verify (discord.gg/Asmongold), check My status. If unlinked, click Get my code and whisper me !verify YOURCODE from this character. Reply GOT IT.]]
local DraftReminder, SubmissionDetail, pendingIndex
local LABEL = { verified = "Verified", unverified = "Not verified", pending = "Verifying", unknown = "Unknown", stale = "Stale list" }
local COLOR = { verified = "|cff8ac69a", unverified = "|cffe57572", pending = "|cffe8be65", unknown = "|cff9ea3ad", stale = "|cffe8be65" }
local nativeNames, nativeGuids, nativeAliases, nativeAt, loadedIdentity, changedGuild = {}, {}, {}, nil, nil, false
local sourceIndex, historyIndex, nativeRankScheme
local completeForReminder
local hosts, bridgeEnabled = {}, false -- session-only opt-in, never SavedVariables
-- Round 5 item 2 (13 Nov 2026): set when combat skipped a layout change; PLAYER_REGEN_ENABLED applies it at once.
local layoutPending = false

local function Text(v, limit)
  if type(issecretvalue) == "function" then
    local ok, secret = pcall(issecretvalue, v)
    if not ok or secret then return nil end
  end
  if type(v) ~= "string" or v == "" or #v > (limit or 100) or v:find("[%c|]") then return nil end
  return v
end
local function Key(v) local s = Text(v); return s and string.lower(s) end
local function DiscordText(value)
  if type(issecretvalue)=="function" then local ok,secret=pcall(issecretvalue,value);if not ok or secret then return nil end end
  if type(value)~="string" or value=="" or #value>256 then return nil end
  return (value:gsub("%c"," "):gsub("|","||"))
end
-- The watcher uses the existing shared character-name codec (plain name, no realm).
-- Resolve that alias only inside this client's unique current guild roster; never use it for green/GUID proof.
local function WatcherKey(v)
  local s = Text(v)
  local normalize = OlympusHmac and OlympusHmac.normalizeCharacter
  return s and type(normalize) == "function" and normalize(s) or nil
end
local function Preview()
  return OlympusVerifyUI and OlympusVerifyUI.preview ~= nil
    or OlympusVerifyPreview and OlympusVerifyPreview.State and OlympusVerifyPreview.State() ~= nil
end
local function Combat() return InCombatLockdown and InCombatLockdown() end
local function Gamepad()
  local style = C_InputInterfaceStyle and C_InputInterfaceStyle.GetCurrentStyle
  local pad = Enum and Enum.InputDeviceInterfaceType and Enum.InputDeviceInterfaceType.Gamepad
  if style and pad then local ok, value = pcall(style); return not ok or value == pad end
  return false
end
local function Identity()
  if not IsInGuild or not IsInGuild() or not GetGuildInfo then return nil end
  local guild, _, _, realm = GetGuildInfo("player")
  guild, realm = Text(guild), Text(realm) or (GetRealmName and Text(GetRealmName()))
  local observer
  if not realm and API.Roster.CurrentScope then guild, realm, observer = API.Roster.CurrentScope() end
  return guild and realm and guild .. "\n" .. realm or nil, observer
end
local function Fresh(at, now)
  return type(at) == "number" and at == math.floor(at) and at > 0 and now >= at and now - at <= LIST_AGE
end
local function Scan()
  local names, guids, aliases, count = {}, {}, {}, GetNumGuildMembers and GetNumGuildMembers() or 0
  nativeRankScheme,completeForReminder = nil,false
  if type(count) ~= "number" or count ~= math.floor(count) or count < 0 or count > MAX_MEMBERS then nativeNames, nativeGuids, nativeAliases, nativeAt = {}, {}, {}, nil; return end
  -- Observe the complete table once with this cached roster, never once per row.
  local ranks = OlympusVerifyNativeRanks
  if ranks and type(ranks.Observe)=="function" and type(ranks.Scheme)=="function" then nativeRankScheme = ranks.Scheme(ranks.Observe()) end
  local complete=count>0
  for i = 1, count do
    local name, rankName, rankIndex, _, _, _, _, _, online, _, _, _, _, _, _, _, guid = GetGuildRosterInfo(i)
    name, guid = Text(name), Text(guid, 40)
    if name then
      local m = { name = name, guid = guid, rankName = Text(rankName), rankIndex = rankIndex, online = online and true or false, onlineConfirmed = online == true }
      local nk = Key(name)
      if not guid or not guid:match("^Player%-%d+%-%x+$") or names[nk]~=nil or guids[guid]~=nil then complete=false end
      if names[nk] ~= nil then names[nk] = false else names[nk] = m end
      if guid then if guids[guid] ~= nil then guids[guid] = false else guids[guid] = m end end
      local alias = WatcherKey(name)
      if alias then if aliases[alias] ~= nil then aliases[alias] = false else aliases[alias] = m end end
    else complete=false end
  end
  completeForReminder=complete and GetNumGuildMembers()==count
  nativeNames, nativeGuids, nativeAliases, nativeAt = names, guids, aliases, time()
end
local function Live(name, guid)
  local nk = Key(name)
  if not nk then return nil end
  local hit
  if guid then hit = nativeGuids[guid] else hit = nativeNames[nk] end
  if not hit or nativeNames[nk] == false or Key(hit.name) ~= nk or guid and hit.guid ~= guid then return nil end
  return hit
end
local function Index(v, u, z, now)
  if sourceIndex and sourceIndex.v == v and sourceIndex.u == u and sourceIndex.z == z and now >= sourceIndex.at and now - sourceIndex.at < 5 then return sourceIndex end
  local ix = { v = v, u = u, z = z, at = now, guids = {}, names = {}, unverified = {}, unverifiedGuids = {}, review = {}, reviewNames = {},
    ambiguous = #v.members + #u.members + (z and #z.members or 0) > MAX_MEMBERS }
  for i = 1, math.min(#v.members, MAX_MEMBERS) do
    local r = v.members[i]
    if type(r) == "table" then
      local rg, rn = Text(r.guid, 40), WatcherKey(r.name)
      if rg then if ix.guids[rg] ~= nil then ix.guids[rg] = false else ix.guids[rg] = r end end
      if rn then ix.names[rn] = true end
    end
  end
  for i = 1, math.min(#u.members, MAX_MEMBERS) do
    local r = u.members[i]
    local rn = type(r) == "table" and WatcherKey(r.name)
    local rg = type(r) == "table" and Text(r.guid,40)
    if rg then if ix.unverifiedGuids[rg]~=nil then ix.unverifiedGuids[rg]=false else ix.unverifiedGuids[rg]=r end end
    if rn then if ix.unverified[rn] ~= nil then ix.unverified[rn] = false else ix.unverified[rn] = r end end
  end
  for i = 1, math.min(z and #z.members or 0, MAX_MEMBERS) do
    local r = z.members[i]
    local rg = type(r) == "table" and Text(r.guid, 40)
    local rn = type(r) == "table" and WatcherKey(r.name)
    if rn then ix.reviewNames[rn]=true end
    if rg then if ix.review[rg] ~= nil then ix.review[rg] = false else ix.review[rg] = r end end
  end
  sourceIndex = ix
  return ix
end

local function Dated(at)
  return date("%d %b %H:%M", at)
end
local function OriginalTime(at, now)
  return type(at) == "number" and at == math.floor(at) and at > 0 and at <= now
end
local function ArraySize(rows)
  if type(rows) ~= "table" or getmetatable(rows) ~= nil then return nil end
  local n = 0
  for k in next, rows do
    n = n + 1
    if n > MAX_MEMBERS or type(k) ~= "number" or k ~= math.floor(k) or k < 1 or k > MAX_MEMBERS then return nil end
  end
  for i = 1, n do if rawget(rows, i) == nil then return nil end end
  return n
end
-- An expired strict list may explain a past link, never establish a current one.
-- Do not return this source to DisplaySource(), the green path or reminder logic.
local function HistoricalIndex(now)
  local q = OlympusVerifyLists
  local v = type(q) == "table" and q.verified
  local u = type(q) == "table" and q.unverified
  local z = type(q) == "table" and q.version == 2 and q.unknown
  local guild = GetGuildInfo and Text(GetGuildInfo("player"), 128)
  local realm = GetRealmName and Text(GetRealmName(), 128)
  if not realm and API.Roster.CurrentScope then guild, realm = API.Roster.CurrentScope() end
  local fetched, snapshot = type(v) == "table" and v.fetchedAt, type(v) == "table" and v.snapshotAt
  local uf, us = type(u) == "table" and u.fetchedAt, type(u) == "table" and u.snapshotAt
  local vm, um = type(v) == "table" and v.members, type(u) == "table" and u.members
  local zm, zf, zs = type(z) == "table" and z.members, type(z) == "table" and z.fetchedAt, type(z) == "table" and z.snapshotAt
  local version, sourceGuild, sourceRealm = type(q) == "table" and q.version, type(q) == "table" and q.guild, type(q) == "table" and q.realm
  local old = historyIndex
  if old and old.q == q and old.v == v and old.u == u and old.vm == vm and old.um == um
    and old.fetched == fetched and old.snapshot == snapshot and old.uf == uf and old.us == us
    and old.z == z and old.zm == zm and old.zf == zf and old.zs == zs
    and old.version == version and old.sourceGuild == sourceGuild and old.sourceRealm == sourceRealm
    and old.guild == guild and old.realm == realm and now >= old.at and now - old.at < 5 then return old end
  local ix = { q=q, v=v, u=u, vm=vm, um=um, fetched=fetched, snapshot=snapshot, uf=uf, us=us,
    z=z, zm=zm, zf=zf, zs=zs, version=version, sourceGuild=sourceGuild, sourceRealm=sourceRealm,
    guild=guild, realm=realm, at=now, guids={}, names={}, unverified={} }
  historyIndex = ix
  if type(q) ~= "table" or (version ~= 1 and version ~= 2) or not guild or not realm or q.guild ~= guild or q.realm ~= realm then
    ix.unknown = true; ix.reason = "No dated Watcher list matches this native guild and realm."; return ix
  end
  local vn, un = ArraySize(vm), ArraySize(um)
  local zn = 0
  if version == 2 then zn = ArraySize(zm) end
  if not vn or not un or not zn or vn + un + zn > MAX_MEMBERS or fetched ~= uf or snapshot ~= us
    or version == 2 and (zf ~= fetched or zs ~= snapshot) then
    ix.unknown = true; ix.reason = "The dated Watcher lists are incomplete or their original dates disagree."; return ix
  end
  if not OriginalTime(fetched, now) or not OriginalTime(snapshot, fetched) then
    ix.reason = "The Watcher list has a missing, invalid or future original date. No past link is claimed."; return ix
  end
  local seen = {}
  local lists = { {vm, "verified"}, {um, "unverified"} }
  if version == 2 then lists[#lists + 1] = {zm, "unknown"} end
  for _, list in ipairs(lists) do
    for _, row in ipairs(list[1]) do
      local name = type(row) == "table" and Text(row.name)
      local guid = type(row) == "table" and Text(row.guid, 40)
      local nk = name and WatcherKey(name)
      if not nk or getmetatable(row) ~= nil or not guid or not guid:match("^Player%-%d+%-%x+$") or seen[guid]
        or list[2] == "verified" and row.status ~= "member" or list[2] == "unverified" and type(row.pending) ~= "boolean"
        or list[2] == "unknown" and row.reason ~= "linked_before_cutoff" and row.reason ~= "link_review" then
        ix.unknown = true; ix.reason = "The dated Watcher lists contain ambiguous or unsupported character rows. No past link is claimed."; return ix
      end
      seen[guid] = true
      if list[2] == "verified" then ix.guids[guid] = row; ix.names[nk] = true
      elseif list[2] == "unverified" then
        if ix.unverified[nk] ~= nil then ix.unverified[nk] = false else ix.unverified[nk] = row end
      end
    end
  end
  ix.valid = true
  return ix
end
local function StaleResult(m, now, fallback)
  local ix = HistoricalIndex(now)
  if not ix.valid then return { status=ix.unknown and "unknown" or "stale", reason=ix.reason or fallback } end
  local nk = WatcherKey(m.name)
  local matched, unverified = ix.guids[m.guid], nk and ix.unverified[nk]
  if unverified == false or matched and unverified then
    return { status="unknown", reason="The dated verification lists disagree for this native character. No past or current link is claimed." }
  end
  local why = now - ix.fetched > LIST_AGE and "The loaded Watcher fetch and its server roster snapshot are over one hour old."
    or "The server roster snapshot is over one hour old even though the Watcher fetched the list more recently."
  why = why .. " List fetched " .. Dated(ix.fetched) .. "; roster observed " .. Dated(ix.snapshot)
    .. ". Open the WoW guild roster and let offline rows load. Click Sync once. When the desktop viewer shows a newer roster, /reload to see it here."
  if matched then
    return { status="stale", statusDetail="linked_dated", label="Linked (dated)", historicalLinked=true,
      reason="This exact native GUID was linked in the dated Watcher list; current verification and Discord access are unconfirmed. " .. why,
      at=ix.fetched, snapshotAt=ix.snapshot, guid=m.guid, name=m.name }
  end
  return { status="stale", reason=why, at=ix.fetched, snapshotAt=ix.snapshot }
end

-- Only exact GUID matches are green. A name-only legacy link remains explicitly unknown;
-- a new character reusing a linked name must not inherit that character's verification.
local function Verification(name, guid)
  local now = time()
  local identity, observer = Identity()
  -- Login and Guild events may precede the core's first complete snapshot.
  if not loadedIdentity and observer and not changedGuild then loadedIdentity = identity end
  if not identity or changedGuild or not loadedIdentity or identity ~= loadedIdentity then
    return { status = "unknown", reason = "Guild changed or snapshot scope is unknown. Reload with the current watcher's list." }
  end
  if not nativeAt or now < nativeAt or now - nativeAt > 5 then
    local ok = pcall(Scan)
    if not ok then nativeNames, nativeGuids, nativeAliases, nativeAt, nativeRankScheme = {}, {}, {}, nil, nil end
  end
  if not nativeAt then return { status = "unknown", reason = "The current native guild roster could not be read." } end
  local m = Live(Text(name), Text(guid, 40))
  if not m then return { status = "unknown", reason = "No unique matching character in the current native guild roster." } end
  local q, displayError, displayStale = API.Roster.DisplaySource()
  if displayError then
    if displayStale then return StaleResult(m, now, displayError) end
    return { status = "unknown", reason = displayError }
  end
  local v, u = q and q.verified, q and q.unverified
  local z = q == OlympusVerifyLists and q and q.version == 2 and q.unknown or nil
  if type(v) ~= "table" or type(u) ~= "table" or type(v.members) ~= "table" or type(u.members) ~= "table" then
    return { status = "unknown", reason = "No complete Watcher list is loaded. On Fern open the full guild roster and click Sync. Check Verified members in the desktop viewer before your next /reload." }
  end
  if q == OlympusVerifyLists and q.version == 2 and (type(z) ~= "table" or type(z.members) ~= "table") then
    return { status="unknown", reason="The Watcher review list is incomplete. Check that the desktop Watcher is running, click Sync with Fern's full guild roster loaded, then look for the updated list in the viewer." }
  end
  if not Fresh(v.fetchedAt, now) or not Fresh(u.fetchedAt, now) or not Fresh(u.snapshotAt, now) then
    if q == OlympusVerifyLists then return StaleResult(m, now) end
    return { status = "stale", reason = "The loaded Watcher fetch or server roster date is expired, missing or in the future. Sync, let the Watcher refresh its display file, then reload. This is not proof of being unverified." }
  end
  local ix, nk = Index(v, u, z, now), WatcherKey(m.name)
  local matched, unverified = m.guid and ix.guids[m.guid], nk and ix.unverified[nk]
  local review = m.guid and ix.review[m.guid]
  if ix.ambiguous or matched == false or unverified == false or review == false or matched and (unverified or review) or review and unverified then
    return { status = "unknown", reason = "The loaded verification lists are ambiguous or disagree. Refresh them before contacting anyone.", at=v.fetchedAt, snapshotAt=v.snapshotAt }
  end
  if matched and matched.status == "member" then
    return { status = "verified", reason = "Exact live GUID matched the watcher's linked-member list; this is a dated display snapshot, not current Discord role authority.", at = v.fetchedAt, snapshotAt = v.snapshotAt, guid = m.guid, name = m.name,
      verifiedAt=q==OlympusVerifyLists and OriginalTime(matched.verifiedAt,v.fetchedAt) and matched.verifiedAt or nil,
      discordUsername=DiscordText(matched.username),discordDisplayName=DiscordText(matched.displayName) }
  end
  if review then
    if review.reason == "linked_before_cutoff" then
      return { status="unknown", statusDetail="prior_record", label="Linked (prior record)", historicalLinked=true,
        reason="The server has an earlier link for this exact native GUID, but it predates the current launch proof requirement. Current verification and Discord access need review; this is not an unverified-member finding.",
        at=z.fetchedAt, snapshotAt=z.snapshotAt, guid=m.guid, name=m.name }
    end
    return { status="unknown", statusDetail="link_review", label="Link needs review",
      reason="The server could not confirm a current link for this native roster entry. Its account or identity checks need review; check Discord /verify-status.",
      at=z.fetchedAt, snapshotAt=z.snapshotAt, guid=m.guid, name=m.name }
  end
  if matched or nk and ix.names[nk] or not m.guid then
    return { status = "unknown", reason = "Only a name/old account state matched, or the native GUID is unavailable. No current GUID verification is claimed.", at=v.fetchedAt, snapshotAt=v.snapshotAt }
  end
  if unverified then
    if q == OlympusVerifyLists and Text(unverified.guid, 40) ~= m.guid then
      return { status = "unknown", reason = "The Watcher display row does not match the current native GUID. No reminder is offered.", at=v.fetchedAt, snapshotAt=v.snapshotAt }
    end
    if nativeAliases[nk] ~= m or Text(unverified.name):find("-", 2, true) and Key(unverified.name) ~= Key(m.name) then
      return { status = "unknown", reason = "The watcher's plain-name alias is ambiguous in the native guild roster or its explicit realm differs. No reminder is offered.", at=v.fetchedAt, snapshotAt=v.snapshotAt }
    end
    return { status = unverified.pending and "pending" or "unverified", reason = unverified.pending and "The watcher reports a verification already in progress." or "The current watcher's unverified list names this unique native character.", at = u.fetchedAt, snapshotAt=u.snapshotAt, guid = m.guid, name = m.name, online = m.online }
  end
  return { status = "unknown", reason = "This character is absent from the loaded watcher lists. Absence is not proof of being unverified.", at=v.fetchedAt, snapshotAt=v.snapshotAt }
end
function G.Verification(name, guid)
  local result = Verification(name, guid)
  if (result.status=="unverified" or result.status=="pending") and type(OlympusVerifyLists)=="table" and OlympusVerifyLists.version==2 then
    SubmissionDetail(result)
  end
  result.statusDetail = result.statusDetail or result.status
  return result
end
API.Roster.Verification = G.Verification

function G.OpenWhisper(name, guid)
  if Preview() then return false, "Preview is on; no reminder can be opened." end
  if Combat() or Gamepad() then return false, "Open the reminder out of combat using mouse and keyboard." end
  -- Re-read the current native roster and the dated lists at the click, never trust a recycled row.
  local ok = pcall(Scan)
  if not ok then return false, "The current native roster could not be read." end
  sourceIndex, pendingIndex = nil,nil
  local r = G.Verification(name, guid)
  if r.status=="pending" then return false,r.reason end
  if r.status ~= "unverified" or not r.online then return false, "Only an online character currently shown as not verified can receive this editable reminder." end
  local body,draft=DraftReminder(r.name,r.guid)
  if not body then return false,draft end
  local util = ChatFrameUtil
  local choose = util and util.ChooseBoxForSend or ChatEdit_ChooseBoxForSend
  local open = util and util.OpenChat or ChatFrame_OpenChat
  if type(choose) ~= "function" or type(open) ~= "function" then
    return false, "This client cannot open an addressed editable whisper. Use the game's whisper UI for " .. r.name .. "."
  end
  local edit = choose()
  if not edit or not edit.GetText or edit:GetText() ~= "" then return false, "Finish or close your existing chat draft before opening a reminder." end
  -- Direct native recipient setters preserve Forever's multiword names without slash parsing.
  if type(edit.SetTellTarget) ~= "function" or type(edit.SetChatType) ~= "function" or type(edit.GetTellTarget) ~= "function" then
    return false, "This chat layout has no exact-name whisper editor. Use the game's whisper UI for " .. r.name .. "."
  end
  edit:SetTellTarget(r.name); edit:SetChatType("WHISPER"); open("", edit.chatFrame)
  local active = util and util.GetActiveWindow or ChatEdit_GetActiveWindow
  if type(active) ~= "function" or active() ~= edit or edit:GetTellTarget() ~= r.name
    or not edit.GetChatType or edit:GetChatType() ~= "WHISPER" then
    return false, "The game's whisper editor or target changed. No reminder was inserted."
  end
  edit:SetText(body)
  if draft then draft() end
  if edit.HighlightText then edit:HighlightText() end
  return true -- deliberately no SendChatMessage / Enter / queued send
end
API.Roster.OpenWhisper = G.OpenWhisper

-- These are local observations of one officer's attended reminder. A chat API
-- return is not an outgoing echo, and an outgoing echo is not a member reply.
local WINDOW = 3600
local REMINDER_LIMIT, REMINDER_COOLDOWN, ECHO_WINDOW = 2000, 86400, 60
local reminderBook,remindersByGuid
local reminderRevision=0
local outgoing,drafts={},{}
local lastReport,lastBook,historyCheckAt
local function SentCount(group)
  local latest=group and group[#group]
  return latest and latest.sentCount or 0
end

-- WoW can omit the local realm in whispers. Preserve distinct explicit realms.
local function SameWhisperRecipient(a,b,realm)
  if not Text(a) or not Text(b) or not realm then return false end
  local function parts(value)
    local base,server=value:match("^([^%-]+)%-(.+)$")
    return WatcherKey(base or value),(server or realm):lower():gsub("%s","")
  end
  local an,ar=parts(a);local bn,br=parts(b)
  return an==bn and ar==br
end

local function ReminderOfficer(historical)
  if changedGuild or Preview() or not OlympusVerifyConfig or OlympusVerifyConfig.membershipOnly~=true
    or not API.Roster.CurrentScope or not API.Roster.IsEnrolledPrimeGM or not API.Name or not API.Name.Mine then return end
  local guild,realm=API.Roster.CurrentScope()
  local nativeGuild,_,rank,nativeRealm=GetGuildInfo("player")
  local actor=Text(UnitGUID("player"),40)
  local name=Text(API.Name.Mine())
  -- An original history entry can still receive a reply after its source
  -- expired. Only the exact enrolled actor in the original PRIME guild can
  -- access it. This path can never authorize another outgoing reminder.
  if historical and not realm and guild=="OLYMPUS PRIME" and GetRealmName()=="" then
    local book=OlympusVerifyDB and OlympusVerifyDB.initiateReminderHistory
    if type(book)=="table" and book.actor==actor and book.scope=="OLYMPUS PRIME\nCAMWOW US2 Realm 3 PvE"
      and (nativeRealm==nil or nativeRealm=="" or nativeRealm=="CAMWOW US2 Realm 3 PvE") then realm="CAMWOW US2 Realm 3 PvE" end
  end
  if not actor or not name or WatcherKey(name)~="fern melder" or not IsInGuild() or guild~=nativeGuild
    or not API.Roster.IsEnrolledPrimeGM(guild,realm,rank,actor) then return end
  local scope=guild.."\n"..realm
  if historical then
    if nativeRealm and nativeRealm~="" and nativeRealm~=realm then return end
  elseif Identity()~=scope then return end
  return actor,scope,name,realm
end

local function ReminderStore(actor,scope,create)
  if type(OlympusVerifyDB)~="table" then return end
  local book=OlympusVerifyDB.initiateReminderHistory
  if book==nil and create then
    book={version=1,actor=actor,scope=scope,attempts={}}
    OlympusVerifyDB.initiateReminderHistory=book
  end
  if type(book)~="table" or book.version~=1 or book.actor~=actor or book.scope~=scope or type(book.attempts)~="table" then return end
  if book==reminderBook and remindersByGuid then return book end
  local index,n={},0
  for key in pairs(book.attempts) do
    n=n+1
    if n>REMINDER_LIMIT or type(key)~="number" or key<1 or key>REMINDER_LIMIT or key~=math.floor(key) then return end
  end
  for i=1,n do
    local row=book.attempts[i]
    if type(row)~="table" or not Text(row.guid,40) or not row.guid:match("^Player%-%d+%-%x+$") or not Text(row.name)
      or not Text(row.officer) or WatcherKey(row.officer)~="fern melder" or not OriginalTime(row.at,9007199254740991)
      or row.sentAt~=nil and (not OriginalTime(row.sentAt,9007199254740991) or row.sentAt<row.at or row.sentAt-row.at>ECHO_WINDOW)
      or row.failedAt~=nil and (row.sentAt or not OriginalTime(row.failedAt,9007199254740991) or row.failedAt<row.at)
      or row.acknowledgedAt~=nil and (not row.sentAt or not OriginalTime(row.acknowledgedAt,9007199254740991)
        or row.acknowledgedAt<row.sentAt or row.acknowledgedAt-row.sentAt>REMINDER_COOLDOWN) then return end
    local group=index[row.guid] or {}
    -- Preserve v1 history. Earlier reminders never included an hour warning.
    local prior=SentCount(group)
    local count=row.sentCount or prior+(row.sentAt and 1 or 0)
    if type(count)~="number" or count~=math.floor(count) or count<prior+(row.sentAt and 1 or 0) or count>9007199254740991
      or row.deadline and (not row.sentAt or count<2 or row.deadline~=row.sentAt+WINDOW)
      or row.membershipChanged~=nil and row.membershipChanged~=true
      or row.observedAt~=nil and (not row.sentAt or not OriginalTime(row.observedAt,9007199254740991) or row.observedAt<row.sentAt)
      or row.verifiedAt~=nil and (not row.observedAt or not OriginalTime(row.verifiedAt,row.observedAt))
      or row.codeAt and (not row.sentAt or not OriginalTime(row.codeAt,9007199254740991)
        or row.codeAt<row.sentAt or row.codeAt-row.sentAt>REMINDER_COOLDOWN)
      or row.repliedAt and (not row.sentAt or not OriginalTime(row.repliedAt,9007199254740991)
        or row.repliedAt<row.sentAt or row.repliedAt-row.sentAt>REMINDER_COOLDOWN) then return end
    row.sentCount=count
    row.repliedAt=row.repliedAt or row.acknowledgedAt
    group[#group+1]=row
    index[row.guid]=group
  end
  reminderBook,remindersByGuid=book,index
  reminderRevision=reminderRevision+1
  return book
end

-- A GUID survives a departure. Keep the lifetime count and evidence, but an old
-- membership must never supply the warning or the removal for a new one.
local function RetireMembership(group)
  for i=#group,1,-1 do
    local row=group[i]
    if row.membershipChanged then break end
    row.membershipChanged=true
    reminderRevision=reminderRevision+1
    local key=WatcherKey(row.name)
    if key then outgoing[key],drafts[key]=nil,nil end
  end
end
local function PriorSend(group)
  for i=group and #group or 0,1,-1 do
    if group[i].membershipChanged or group[i].observedAt then break end
    if group[i].sentAt then return true end
  end
  return false
end
function G.ReminderMembershipChange(name)
  local key=WatcherKey(name)
  if not key then return end
  outgoing[key],drafts[key]=nil,nil
  local actor,scope=ReminderOfficer(true)
  if not actor or not ReminderStore(actor,scope,false) then return end
  for _,group in pairs(remindersByGuid) do
    if WatcherKey(group[#group].name)==key then RetireMembership(group) end
  end
end
function G.ReminderMembershipEvidence(realm,roster,at,events)
  local actor,scope,_,currentRealm=ReminderOfficer(true)
  if not actor or currentRealm~=realm or not ReminderStore(actor,scope,false) then return end
  local changes={}
  for _,e in ipairs(events or {}) do
    if e.kind=="join" or e.kind=="quit" or e.kind=="remove" then
      local key=WatcherKey(e.target)
      -- Guild journal times are approximate. An overlapping event can only
      -- withhold a review, never establish an invitation, send or deadline.
      if key and type(e.untilAt)=="number" then changes[key]=math.max(changes[key] or 0,e.untilAt) end
    end
  end
  for guid,group in pairs(remindersByGuid) do
    local last=group[#group]
    if not last.membershipChanged and ((roster and at>=last.at and not roster[guid])
      or (changes[WatcherKey(last.name)] or 0)>=last.at) then RetireMembership(group) end
  end
end

-- Only the current server-backed link supplies a verification timestamp.
-- A legacy display can establish observed verification, never its exact time.
local function RecordVerification(book)
  local q=OlympusVerifyLists
  if not q or q==lastReport and book==lastBook or q.version~=2 or API.Roster.DisplaySource()~=q then return end
  if not ArraySize(q.verified.members) or not ArraySize(q.unverified.members) or not ArraySize(q.unknown.members) then return end
  if not nativeAt or time()-nativeAt>5 then Scan() end
  if not completeForReminder then return end
  for _,member in ipairs(q.verified.members) do
    local group=remindersByGuid[member.guid]
    local native=nativeGuids[member.guid]
    if group and native then
      local current=G.Verification(native.name,member.guid)
      if current.status=="verified" then
        for _,row in ipairs(group) do
          if not row.membershipChanged and row.sentAt and current.at>=row.sentAt and (not row.observedAt
            or not row.verifiedAt and current.verifiedAt and current.verifiedAt<=row.observedAt) then
            row.observedAt=row.observedAt or current.at
            row.verifiedAt=current.verifiedAt
            reminderRevision=reminderRevision+1
          end
        end
      end
    end
  end
  lastReport,lastBook=q,book
end

function G.ReminderHistory(guid,sinceRevision)
  local ok,actor,scope=pcall(ReminderOfficer,true)
  if not ok or not actor then return {},"The enrolled PRIME officer's local reminder history is unavailable." end
  local book=ReminderStore(actor,scope,false)
  if not book then
    if type(OlympusVerifyDB)~="table" or OlympusVerifyDB.initiateReminderHistory~=nil then return {},"The saved reminder history could not be read." end
    if sinceRevision==0 then return nil,nil,0 end
    return {},nil,0
  end
  pcall(RecordVerification,book)
  if sinceRevision==reminderRevision then return nil,nil,reminderRevision end
  local rows=guid and remindersByGuid[guid] or nil
  if not guid then rows=book.attempts end
  local result={}
  for i,row in ipairs(rows or {}) do
    result[i]={guid=row.guid,name=row.name,officer=row.officer,at=row.at,sentAt=row.sentAt,failedAt=row.failedAt,acknowledgedAt=row.acknowledgedAt,
      repliedAt=row.repliedAt,sentCount=row.sentCount,deadline=row.deadline,verifiedAt=row.verifiedAt,observedAt=row.observedAt,codeAt=row.codeAt,
      membershipChanged=row.membershipChanged}
  end
  return result,nil,reminderRevision
end

-- Keep local submissions distinct from both the loaded list and promotion
-- authority. A new event needs Sync. An entry loaded from disk has already
-- crossed the save boundary, but the Watcher may still have no answer.
local pendingRevision, sessionRequests = 0,setmetatable({},{__mode="k"})
function G.SubmissionChanged(row)
  if row then sessionRequests[row]=true end
  pendingIndex=nil
  pendingRevision=pendingRevision+1
end
function API.Roster.PendingRevision()
  if pendingIndex and (time()<pendingIndex.at or time()>=pendingIndex.untilAt) then G.SubmissionChanged() end
  return pendingRevision
end
local function Submitted(db,snapshotAt,realm,now,blockedNames)
  local held={}
  local function target(guid,name)
    if blockedNames then
      -- The legacy removal list is keyed by character name. A missing or
      -- recycled native GUID must not let that list bypass a pending request.
      local base=Text(name,128)
      local key=base and WatcherKey(base:match("^[^%-]+"))
      if key and key~="" then blockedNames[key]=true end
    end
    if not guid then
      local key=WatcherKey(name)
      local hit=key and nativeAliases[key]
      if hit and SameWhisperRecipient(name,hit.name,realm) then guid=hit.guid end
    end
    if not guid then return end
    held[guid]=held[guid] or {pending={}}
    return held[guid]
  end
  for _,e in ipairs(db and db.events or {}) do
    if type(e)=="table" and (e.type=="whisper" or e.type=="mail") and e.ok==true and type(e.ts)=="number" and e.ts>=snapshotAt then
      local group=target(e.guid,e.target or e.name)
      if group then group.recent=true;group.unsaved=group.unsaved or sessionRequests[e] end
    end
  end
  local intake=db and db.intake242
  if intake~=nil then
    if type(intake)~="table" or type(intake.entries)~="table" then held.invalid=true;return held end
    for id,r in pairs(intake.entries) do
      if type(r)=="table" and r.type=="verify" and r.status=="pending"
        and (r.locallyValid==true or r.nativeMembership~=nil or r.source=="self-addon243" or r.source=="addon-bridge242") then
        local group=target(r.guid,r.character)
        if group then
          group.pending[id]=r
          if OriginalTime(r.observedAt,now) then
            if not group.latest or r.observedAt>group.latest.observedAt then
              group.latest,group.latestId,group.tied=r,id,false
            elseif r.observedAt==group.latest.observedAt then group.tied=true end
          end
          group.unsaved=group.unsaved or sessionRequests[r]
          if OriginalTime(r.observedAt,now) and snapshotAt-r.observedAt<86400 then group.recent=true end
        end
      end
    end
    -- Never let an older refusal obscure a later accepted or unconfirmed
    -- request. Only examine terminal history for characters with a hold.
    local function conflicts(receipt,id,r)
      return receipt~=nil and (type(receipt)~="table" or receipt.status~="rejected" or receipt.id~=id
        or receipt.guid~=r.guid or not OriginalTime(receipt.observedAt,snapshotAt-1))
    end
    for id,r in pairs(intake.entries) do
      if type(r)=="table" and r.type=="verify" and r.guid and held[r.guid] and r.status~="pending" then
        local group=held[r.guid]
        if group.latest and OriginalTime(r.observedAt,now) and r.observedAt>=group.latest.observedAt then
          group.laterTerminal=true
          -- Only a later, matched pair of rejections on the same character
          -- can explain why a pre-join whisper still needs fresh verification.
          -- Missing, contradictory and equally timed results remain on hold.
          local receipt=r.serverReceipt
          local ack=type(intake.acknowledgements)=="table" and intake.acknowledgements[id]
          if r.observedAt==group.latest.observedAt or r.id~=id or r.source~="whisper"
            or r.character~=group.latest.character or r.guild~=group.latest.guild or r.realm~=group.latest.realm
            or type(receipt)~="table" or type(ack)~="table" or conflicts(receipt,id,r) or conflicts(ack,id,r)
            or receipt.character~=r.character or ack.character~=r.character
            or receipt.observedAt~=ack.observedAt or receipt.observedAt<r.observedAt
            or not Text(receipt.mac,32) or #receipt.mac~=32 or receipt.mac~=ack.mac then
            group.ambiguousTerminal=true
          end
        end
        if r.status~="rejected" or not OriginalTime(r.observedAt,now) or r.observedAt>=snapshotAt
          or conflicts(r.serverReceipt,id,r) or type(intake.acknowledgements)~="table" or conflicts(intake.acknowledgements[id],id,r)
          or type(r.nativeMembership)~="table" or r.nativeMembership.member~=false then
          held[r.guid].conflict=true
        end
      end
    end
  end
  return held
end

-- A retained request is always a veto on removing someone as unverified,
-- even when a new, attended reminder can be offered after joining.
function G.SubmissionHolds(snapshotAt)
  local q=OlympusVerifyLists
  local flags={names={}}
  for key in pairs(Submitted(OlympusVerifyDB,snapshotAt or 0,type(q)=="table" and q.realm,time(),flags.names)) do flags[key]=true end
  return flags
end

local function BeforeJoining(group,member,q,now)
  if group.conflict or now-q.verified.snapshotAt>=600 or not completeForReminder
    or not member or not nativeRankScheme or member.rankIndex~=nativeRankScheme.initiate
    or not OlympusVerifyLive242 or not OlympusVerifyLive242.PriorNegativeWhisper then return false end
  local actor,_,officer=ReminderOfficer()
  if not actor then return false end
  local count=0
  for id,row in pairs(group.pending) do
    count=count+1
    if count>16 or not OriginalTime(row.observedAt,q.verified.snapshotAt-86400)
      or row.serverReceipt~=nil or not OlympusVerifyLive242.PriorNegativeWhisper(id,row,member,officer,q) then return false end
  end
  return count>0
end

-- One bounded index per list/session change. Rebuild independently for
-- attended actions. A local signal can never turn an unverified row green.
SubmissionDetail=function(result)
  local db,q,now=OlympusVerifyDB,OlympusVerifyLists,time()
  if not db or not sourceIndex or sourceIndex.u~=q.unverified then return end
  local at=result.snapshotAt
  API.Roster.PendingRevision()
  if not pendingIndex or pendingIndex.source~=q or pendingIndex.native~=nativeGuids or pendingIndex.snapshot~=at
    or pendingIndex.intake~=db.intake242 or pendingIndex.events~=db.events then
    pendingIndex={source=q,native=nativeGuids,snapshot=at,intake=db.intake242,events=db.events,at=now,untilAt=at+(now-at<600 and 600 or 3601),
      held=Submitted(db,at,q.realm,now)}
  end
  local held=pendingIndex.held
  local group=held[result.guid]
  local function mark(code,reason)
    result.status,result.label=API.Roster.VerificationDetail(code)
    result.statusDetail,result.reason=code,reason
  end
  if held.invalid then return mark("verification_review","The local verification queue could not be read. Check the Watcher before contacting anyone.") end
  if group and group.unsaved then
    return mark("local_pending","A new request is on this client. Click Sync when safe, then check the Watcher. Do not ask for another code.")
  end
  local notices=db.primeInitiateNotices
  local recent=type(notices)=="table" and notices.actor==UnitGUID("player") and type(notices.whispers)=="table" and notices.whispers[result.guid]
  local recentWhisper=OriginalTime(recent,now) and now-recent<=3600
  -- A server pending flag can coexist with a locally indeterminate write.
  -- Show exactly what the officer can do. An older hold does not describe
  -- a newer whisper, and an uncorrelated flag is never evidence of export.
  if group and group.latest and not group.tied and OlympusVerifyLive242 and OlympusVerifyLive242.WhisperReview then
    if group.review==nil then
      group.review=OlympusVerifyLive242.WhisperReview(group.latestId,group.latest,now) or false
    end
    if group.review and group.laterTerminal then
      local negative=sourceIndex.unverifiedGuids[result.guid]
      if group.review=="whisper_held" and not group.ambiguousTerminal and not group.recent and not recentWhisper
        and result.status=="unverified" and negative and negative.pending==false and not sourceIndex.reviewNames[WatcherKey(result.name)] then
        if group.prejoin==nil then group.prejoin=BeforeJoining(group,nativeGuids[result.guid],q,now) end
        if group.prejoin then
          -- Unlike prejoin_request this remains pending. Never reopen a
          -- reminder, authorize removal or decide a promotion from a hold.
          return mark("prejoin_held","Earlier whispers did not confirm guild membership. Ask the member to check My status in #olympus-verify. If still unlinked, use Get my code and whisper a new code from this character.")
        end
      end
      return mark("refresh_verification","A separate request has a result. Load the latest Watcher list at login or /reload. Check My status in #olympus-verify if the character is still missing.")
    end
    if group.review=="whisper_unknown" then
      return mark(group.review,"The Watcher has no confirmed result for this whisper. Check My status in #olympus-verify and review the original in Officer Recovery. Do not resend.")
    elseif group.review=="whisper_held" then
      return mark(group.review,"The server held this original request. Check My status in #olympus-verify and ask an officer to review it. Sync will not retry it.")
    end
  end
  if result.status=="pending" then
    if not group then return mark("server_pending","Discord reports a pending verification. No matching local whisper is waiting here. Ask the member to check My status in #olympus-verify.") end
    return
  end
  if group and group.recent or recentWhisper then
    return mark("awaiting_verification","A request was saved. Check the Watcher and load its updated list at login or /reload. If still missing, check My status in #olympus-verify.")
  end
  if not group then return end
  local negative=sourceIndex.unverifiedGuids[result.guid]
  if now-at>=600 then
    return mark("refresh_verification","Open the full guild roster and click Sync. Load the refreshed Watcher list before checking this earlier request.")
  end
  -- Mail has no native sender GUID. An expired observation can explain a
  -- hold on the unique matching name, never authorize a retry or a guild action.
  local mail=group.latest
  if mail and mail.source=="mail" and not mail.guid and mail.locallyValid==true
    and not group.tied and not group.laterTerminal and not group.conflict
    and next(group.pending)==group.latestId and not next(group.pending,group.latestId)
    and mail.id==group.latestId and mail.serverReceipt==nil and mail.observedAt<=at-86400
    and result.status=="unverified" and negative and negative.pending==false
    and not sourceIndex.reviewNames[WatcherKey(result.name)] then
    return mark("expired_mail","The old mail proof has expired. Check My status in #olympus-verify. If still unlinked with no request pending, use Get my code and whisper the new code from this character.")
  end
  if group.prejoin==nil then group.prejoin=BeforeJoining(group,nativeGuids[result.guid],q,now) end
  if group.prejoin and negative and negative.pending==false and not sourceIndex.reviewNames[WatcherKey(result.name)] then
    return mark("prejoin_request","The earlier whisper did not confirm guild membership. Check My status in #olympus-verify. If unlinked, use Get my code and whisper the new code from this character now.")
  end
  return mark("verification_review","An older request has no confirmed outcome. Check My status in #olympus-verify and ask an officer to review the original request. Do not resend it.")
end

-- Comparing the two sources on a click prevents a recycled row, a newly
-- entered code or an incomplete offline roster from contacting another player.
local function ReminderTarget(name,guid,rescan,expired)
  if not Text(guid,40) or not guid:match("^Player%-%d+%-%x+$") or not Text(name) then return nil,"Select an identifiable native guild character." end
  local lockdown
  if type(InCombatLockdown)=="function" then lockdown=InCombatLockdown() end
  local idle=lockdown==false or lockdown==nil and type(UnitAffectingCombat)=="function" and UnitAffectingCombat("player")==false
  if not idle or Gamepad() then return nil,"Use the reminder out of combat with mouse and keyboard." end
  local actor,scope,officer,realm=ReminderOfficer()
  if not actor then return nil,"A current enrolled PRIME officer is required." end
  if rescan then Scan();sourceIndex=nil;pendingIndex=nil end
  local verified=G.Verification(name,guid)
  local member=Live(name,guid)
  local nativeOfficer=nativeGuids[actor]
  if not API.Roster.VisibilityCurrent or not API.Roster.VisibilityCurrent() then return nil,"Enable Show Offline Members and let the full guild roster populate." end
  if not completeForReminder or not nativeOfficer or nativeOfficer.rankIndex~=0 or WatcherKey(nativeOfficer.name)~=WatcherKey(officer)
    or not member or (not expired and not member.onlineConfirmed) or not nativeRankScheme
    or member.rankIndex~=nativeRankScheme.initiate or member.rankName~=nativeRankScheme.names[nativeRankScheme.initiate+1] then
    return nil,"Only an online Initiate in the complete current guild roster can be reminded."
  end
  local now=time()
  local q=API.Roster.DisplaySource()
  if verified.status=="pending" then return nil,verified.reason end
  if verified.status~="unverified" or verified.guid~=guid or q~=OlympusVerifyLists or not q or q.version~=2
    or not OriginalTime(verified.snapshotAt,now) or now-verified.snapshotAt>=600 then
    return nil,"The reminder needs a current unverified Watcher result from the last ten minutes."
  end
  local key=WatcherKey(member.name)
  local negative=sourceIndex and sourceIndex.unverified[key]
  if not negative or negative.pending~=false or negative.guid~=guid or sourceIndex.unverifiedGuids[guid]~=negative or sourceIndex.reviewNames[key]
    or rescan and (not ArraySize(q.verified.members) or not ArraySize(q.unverified.members) or not ArraySize(q.unknown.members)) then
    return nil,"An exact, unambiguous unverified Watcher result is required."
  end
  local db=OlympusVerifyDB
  if expired and (expired.invalid or expired[guid]) then return end
  local book=ReminderStore(actor,scope,false)
  if not db or db.initiateReminderHistory~=nil and not book then return nil,"The local reminder history is unavailable." end
  if rescan and book and db.guildJournal and db.guildJournal.realm==realm then
    G.ReminderMembershipEvidence(realm,nil,nil,db.guildJournal.events)
  end
  local group=book and remindersByGuid[guid]
  local last=group and group[#group]
  if expired then
    if not last or last.membershipChanged or not last.deadline or last.deadline>=now or last.observedAt or last.codeAt
      or now-last.sentAt>=REMINDER_COOLDOWN
      or verified.snapshotAt<=last.deadline or verified.at<verified.snapshotAt or now-verified.at>=600 then return end
    return last.deadline
  end
  if last and not last.failedAt and now-last.at<REMINDER_COOLDOWN then return nil,"A reminder was already attempted for this character in the last 24 hours." end
  return {member=member,actor=actor,scope=scope,officer=officer,realm=realm,count=SentCount(group),followup=PriorSend(group),
    prejoin=verified.statusDetail=="prejoin_request"},nil
end

-- A separate, named officer review only. Do not weaken the normal
-- inactivity policy or enable removals from elapsed time alone.
function G.ExpiredReminderReview()
  local actor,scope,_,realm=ReminderOfficer()
  if not actor then return nil,"Use the enrolled PRIME guild master with a current roster." end
  local book=ReminderStore(actor,scope,false)
  if not book then return {} end
  local q=API.Roster.DisplaySource()
  local now=time()
  if not q or q~=OlympusVerifyLists or q.version~=2 or now-q.verified.snapshotAt>=600 then
    return nil,"Sync a complete roster after the hour ends. Load the updated Watcher list to review."
  end
  if not ArraySize(q.verified.members) or not ArraySize(q.unverified.members) or not ArraySize(q.unknown.members) then
    return nil,"Refresh the full Watcher list before reviewing warnings."
  end
  local found={}
  Scan();sourceIndex=nil
  if not completeForReminder or not API.Roster.VisibilityCurrent() then return nil,"Load the complete native guild roster first." end
  local journal=OlympusVerifyDB.guildJournal
  G.ReminderMembershipEvidence(realm,nativeGuids,now,journal and journal.realm==realm and journal.events or nil)
  RecordVerification(book)
  local held=Submitted(OlympusVerifyDB,q.verified.snapshotAt,realm,now)
  for guid,group in pairs(remindersByGuid) do
    local row=group[#group]
    if row.deadline and now>row.deadline and now-row.sentAt<REMINDER_COOLDOWN
      and not row.membershipChanged and not row.observedAt and not row.codeAt then
      local deadline=ReminderTarget(row.name,guid,false,held)
      if deadline then found[guid]={name=row.name,deadline=deadline} end
    end
  end
  return found
end
API.Roster.ExpiredReminderReview=G.ExpiredReminderReview

function G.ReminderEligibility(name,guid)
  local ok,subject,why=pcall(ReminderTarget,name,guid,false)
  if not ok then return false,"The native reminder controls are unavailable." end
  return subject~=nil,why,subject and subject.followup and subject.count or 0
end

local function BeginAttempt(subject,now)
  local guid=subject.member.guid
  local book=ReminderStore(subject.actor,subject.scope,true)
  if not book then return false,"The reminder history could not record this attempt." end
  if #book.attempts==REMINDER_LIMIT then
    local discard
    for i,old in ipairs(book.attempts) do
      local group=remindersByGuid[old.guid]
      if group[#group]~=old or old.failedAt or now-old.at>=REMINDER_COOLDOWN then discard=i;break end
    end
    if not discard then return false,"Reminder history is full of recent attempts. Try again after the 24-hour cooldown." end
    local old=table.remove(book.attempts,discard)
    local group=remindersByGuid[old.guid]
    for i,item in ipairs(group) do if item==old then table.remove(group,i);break end end
    if #group==0 then remindersByGuid[old.guid]=nil end
  end
  local row={name=subject.member.name,guid=guid,officer=subject.officer,at=now,sentCount=subject.count}
  book.attempts[#book.attempts+1]=row
  local group=remindersByGuid[guid] or {};group[#group+1]=row;remindersByGuid[guid]=group
  reminderRevision=reminderRevision+1
  return row,book
end

-- A draft isn't an attempt. Only attribute the unchanged message if WoW
-- confirms its exact recipient and text shortly after an eligible draft.
local function ReminderText(subject)
  return subject.followup and FOLLOWUP or subject.prejoin and PREJOIN or REMINDER
end

DraftReminder=function(name,guid)
  local ok,subject,why=pcall(ReminderTarget,name,guid,true)
  if not ok then return nil,"The native reminder controls are unavailable." end
  if not subject then
    -- Keep the generic editor for other guilds and ranks. A tracked
    -- Initiate must also pass the cooldown when using the native Guild tab.
    local member=Live(name,guid)
    if member and member.rankIndex==9 and ReminderOfficer(true) then return nil,why end
    return REMINDER
  end
  local now=time()
  local body=ReminderText(subject)
  return body,function()
    for key,item in pairs(drafts) do if item.at>now or now-item.at>ECHO_WINDOW then drafts[key]=nil end end
    local key=WatcherKey(name)
    outgoing[key]=nil
    drafts[key]={subject=subject,body=body,at=now}
  end
end

function G.SendInitiateReminder(name,guid)
  local ok,subject,why=pcall(ReminderTarget,name,guid,true)
  if not ok or not subject then return false,why or "The native reminder controls are unavailable." end
  local send=C_ChatInfo and C_ChatInfo.SendChatMessage or SendChatMessage
  if type(send)~="function" then return false,"This client cannot send an addressed whisper." end
  local now=time()
  local row,book=BeginAttempt(subject,now)
  if not row then return false,book end
  for key,entry in pairs(outgoing) do if entry.row.at>now or now-entry.row.at>ECHO_WINDOW then outgoing[key]=nil end end
  local key=WatcherKey(row.name)
  local body=ReminderText(subject)
  drafts[key]=nil
  outgoing[key]={row=row,book=book,body=body}
  -- Claim before invoking the client. An exception can follow an actual
  -- dispatch, so never invoke a fallback sender or retry automatically.
  local called,result=pcall(send,body,"WHISPER",nil,row.name)
  if called and result==false and not row.sentAt then
    row.failedAt=now;outgoing[key]=nil
    reminderRevision=reminderRevision+1
    return false,"WoW refused the reminder. The failed attempt was recorded."
  end
  return true,row.sentAt and "WoW echoed the outgoing reminder." or "Reminder attempted. Waiting for WoW's outgoing whisper confirmation."
end

local function RecordReminderChat(event,message,name,guid)
  local echo=event=="CHAT_MSG_WHISPER_INFORM"
  -- A normal reply can contain a WoW item link. Do not display or store its contents.
  if type(issecretvalue)=="function" and issecretvalue(message) then return end
  local msg=type(message)=="string" and #message>0 and #message<=255 and message
  if not msg or echo and msg~=REMINDER and msg~=FOLLOWUP and msg~=PREJOIN or not Text(name) then return end
  local actor,scope,_,realm=ReminderOfficer(true)
  if not actor then return end
  local book=ReminderStore(actor,scope,false)
  local now=time()
  if echo then
    local key=WatcherKey(name)
    local claim,draft=outgoing[key],drafts[key]
    local row=claim and claim.book==book and claim.body==msg and claim.row
    if not claim and draft and draft.body==msg and draft.subject.actor==actor and draft.subject.scope==scope then
      row={name=draft.subject.member.name,guid=draft.subject.member.guid,at=draft.at}
    end
    if not row or row.membershipChanged or row.sentAt or row.failedAt or not OriginalTime(row.at,now) or now-row.at>ECHO_WINDOW
      or not SameWhisperRecipient(name,row.name,realm) then return end
    if guid~=nil and guid~="" and Text(guid,40)~=actor and Text(guid,40)~=row.guid then return end
    if guid~=row.guid then
      Scan()
      local native=Live(row.name,row.guid)
      if not completeForReminder or not native or nativeAliases[key]~=native then return end
    end
    if not claim then
      drafts[key]=nil
      local subject=ReminderTarget(row.name,row.guid,true)
      if not subject or subject.count~=draft.subject.count or ReminderText(subject)~=msg then return end
      row=BeginAttempt(subject,now)
      if not row then return end
    end
    row.sentAt=now;outgoing[key]=nil
    row.sentCount=row.sentCount+1
    if msg==FOLLOWUP then row.deadline=now+WINDOW end
  else
    local id=Text(guid,40)
    local group=book and id and remindersByGuid[id];local row=group and group[#group]
    if not row or row.membershipChanged or not row.sentAt or not OriginalTime(row.sentAt,now) or now-row.sentAt>REMINDER_COOLDOWN then return end
    if not SameWhisperRecipient(name,row.name,realm) then return end
    -- Keep timing only. Never persist reply text or the member's code here.
    local ack=msg=="GOT IT" and not row.acknowledgedAt
    local code=msg:lower():match("^%s*!verify%s+") and not row.codeAt
    if row.repliedAt and not ack and not code then return end
    row.repliedAt=row.repliedAt or now
    if ack then row.acknowledgedAt=now end
    if code then row.codeAt=now end
  end
  reminderRevision=reminderRevision+1
end
API.Roster.SendInitiateReminder,API.Roster.ReminderEligibility,API.Roster.ReminderHistory=G.SendInitiateReminder,G.ReminderEligibility,G.ReminderHistory

-- Read-only session opt-in. Source inspected: dnl-gentile/olympus-addon 1.2.3,
-- f60f18814f2426a5c21f97e207611871a06366b4, Olympus/Bridge.lua (MIT).
-- API v1 exports council names, NOT a census or guild-member snapshot. Do not read ns/OlympusDB.
function G.OlympusSnapshot()
  if not bridgeEnabled then return nil, "Optional Olympus Guild bridge is off (/olv olympus on)." end
  local bridge = rawget(_G, "OlympusBridge")
  if type(bridge) ~= "table" or rawget(bridge, "API_VERSION") ~= 1 or type(rawget(bridge, "GetCouncil")) ~= "function" then
    return nil, "Olympus Guild public bridge v1 is unavailable. No private census is read."
  end
  local ok, names, realm = pcall(bridge.GetCouncil)
  if not ok or type(names) ~= "table" or #names > 64 then return nil, "Olympus Guild bridge returned an unsupported snapshot." end
  local out = { source = "Olympus Guild public bridge v1", authority = "display-only", observedAt = time(), realm = Text(realm, 200), council = {}, censusAvailable = false }
  for i = 1, #names do local name = Text(names[i], 80); if not name then return nil, "Olympus Guild bridge names are unreadable." end; out.council[i] = name end
  return out
end
local function Say(s) if DEFAULT_CHAT_FRAME then DEFAULT_CHAT_FRAME:AddMessage("|cffc9a86cOlympus Verify:|r " .. s) end end
function G.OlympusCommand(arg)
  if arg == "off" then bridgeEnabled = false; Say("Optional Olympus Guild bridge off."); return end
  if arg == "on" then bridgeEnabled = true end
  local s, why = G.OlympusSnapshot()
  if not s then Say(why); return end
  Say(string.format("Optional local bridge: %d public council names, realm %s. Display hints only; no census API and no Discord verification authority.", #s.council, s.realm or "not supplied"))
end

local function Tooltip(button, r)
  if not GameTooltip then return end
  GameTooltip:SetOwner(button, "ANCHOR_RIGHT")
  GameTooltip:SetText(r.status == "unverified" and "Whisper Unverified" or "Olympus Discord verification")
  GameTooltip:AddLine(r.reason, 0.9, 0.86, 0.75, true)
  if r.at then GameTooltip:AddLine("Server list queried " .. date("%d %b %H:%M", r.at), 0.7, 0.7, 0.7) end
  if r.snapshotAt then GameTooltip:AddLine("Server roster observed " .. date("%d %b %H:%M", r.snapshotAt), 0.7, 0.7, 0.7) end
  if r.discordUsername then GameTooltip:AddLine("Discord username: "..r.discordUsername,0.8,0.85,1,true) end
  if r.discordDisplayName then GameTooltip:AddLine("Discord display name: "..r.discordDisplayName,0.8,0.85,1,true) end
  local promotion=button.promote and button.promote.detail
  if promotion then GameTooltip:AddLine("Promotion: "..promotion.reason,0.8,0.8,0.7,true) end
  if r.status == "unverified" then GameTooltip:AddLine("Online: click to open an editable whisper. Nothing is sent until you press Enter.", 0.9, 0.8, 0.5, true) end
  GameTooltip:Show()
end
-- CommunitiesFrame.xml owns this exact popup (frameLevel 1000); the addon's column must yield to it.
local function MemberDetailsShown(frame)
  local detail = frame.GuildMemberDetailFrame
  return detail and type(detail.IsShown) == "function" and detail:IsShown()
    and (not detail.IsVisible or detail:IsVisible())
end
local function GuildListShown(host)
  local list = host and host.MemberList
  return host and host:IsShown() and (not host.IsVisible or host:IsVisible()) and (not host.GetAlpha or host:GetAlpha()>0)
    and not MemberDetailsShown(host) and list and type(list.IsShown)=="function" and list:IsShown()
    and (not list.IsVisible or list:IsVisible()) and list.expandedDisplay==true and type(list.GetSelectedClubId)=="function"
    and C_Club and type(C_Club.GetGuildClubId)=="function" and list:GetSelectedClubId()==C_Club.GetGuildClubId()
end
local function LayerColumn(h)
  local f = h.frame
  h.column:SetFrameStrata((f.GetFrameStrata and f:GetFrameStrata()) or "MEDIUM")
  local level = f.GetFrameLevel and f:GetFrameLevel()
  if type(level) == "number" then h.column:SetFrameLevel(level) end
end
-- Secure promotion children cannot be relaid out or hidden by insecure paint in combat.
local function HideAll() if Combat() then layoutPending = true; return end;for _, h in ipairs(hosts) do if h.column then h.column:Hide() end; if h.fallback then h.fallback:Hide() end end end
local function RowCurrent(button)
  local row,list,host=button.nativeRow,button.memberList,button.nativeHost
  if not button:IsShown() or button.IsVisible and not button:IsVisible() or not Text(button.rowGuid,40)
    or not button.rowGuid:match("^Player%-%d+%-%x+$")
    or not row or not row:IsShown() or row.IsVisible and not row:IsVisible()
    or not GuildListShown(host) or list~=host.MemberList then return false end
  local ok,member=pcall(row.GetMemberInfo,row)
  return ok and type(member)=="table" and Text(member.name)==button.rowName and Text(member.guid,40)==button.rowGuid
end
local function PromotionInput(name,guid,result)
  local id=Text(guid,40)
  local member=id and Live(Text(name),id) -- A name-only native row cannot bind an action or a selected read.
  return {guid=member and member.guid,name=member and member.name,rankIndex=member and member.rankIndex,rank=member and member.rankName,status=result.status,
    nativeMember=member and nativeRankScheme and member.rankIndex==nativeRankScheme.member
      and member.rankName==nativeRankScheme.names[nativeRankScheme.member+1] or false,
    nativeVeteran=member and nativeRankScheme and member.rankIndex==nativeRankScheme.veteran
      and member.rankName==nativeRankScheme.names[nativeRankScheme.veteran+1] or false,
    verification=result,historicalLinked=result.historicalLinked}
end
local function PromotionState(rows)
  local model=OlympusVerifyRosterModel
  if type(model)~="table" or type(model.Promotions)~="function" then return {},{byGuid={}} end
  local ok,ready,details=pcall(model.Promotions,rows,OlympusLaunch229,time())
  if not ok or type(ready)~="table" or type(details)~="table" then return {},{byGuid={}} end
  return ready,details
end
-- This only withholds a new read from a row with unresolved native history. It
-- cannot clear history or make a promotion eligible; the launch dispatcher owns
-- all action admission and the selected read remains a separate reload workflow.
local function CheckCustodyClear(launch,id,current,nativeSlot,nativeName)
  if type(launch)~="table" or type(launch.AttemptHeld)~="function" then return false end
  local ok,held=pcall(launch.AttemptHeld,id,current,nativeSlot,nativeName)
  return ok and held==false -- Shared journal/save-conflict admission, never a second authority policy.
end
local function PromotionControl(input,result,ready,detail,bound,current)
  local launch=OlympusLaunch229
  -- A current exact native Veteran is already at the highest supported target.
  -- This factual display neither settles history nor admits another command.
  if input.nativeVeteran then return "Veteran",false,nil end
  if ready and bound then return "Promote",true,"promote" end
  if input.nativeMember then
    if bound and detail and detail.state=="guild_veteran" then return "Via roster",false,nil end
    if bound and detail and detail.state=="check" and result.status=="verified" and current and current.identity
      and current.identity.primeInitiates and type(launch.Select)=="function" and CheckCustodyClear(launch,input.guid,current,input.rankIndex,input.name) then
      return CHECK_VETERAN,true,"check"
    end
    if bound and detail and detail.state=="recheck" and type(launch.Select)=="function" and type(launch.PromotionStatus)=="function" then
      local ok,status=pcall(launch.PromotionStatus,input.guid,current,input.rankIndex)
      if ok and status=="recheck" then return "Check next",true,"check" end
    end
    return "Member",false,nil -- Exact observed scheme; unresolved history never enables a repeat.
  end
  if not bound then return "Unavailable",false,nil end
  if detail and detail.state=="recheck" and type(launch.Select)=="function" then return "Check next",true,"check" end
  if detail and detail.label=="Target rank observed (history retained)" then return "Observed",false,nil end
  if detail and detail.state=="checking" then return "Checking",false,nil end
  if detail and (detail.state=="pending" or detail.state=="held")
    or input.guid and not CheckCustodyClear(launch,input.guid,current,input.rankIndex,input.name) then return "Held",false,nil end
  if result.status=="verified" and not result.historicalLinked and input.rankIndex==9
    and Text(input.guid,40) and type(launch.Select)=="function"
    and (not detail or detail.state=="check" or detail.state=="expired" or detail.state=="no_recommendation" or detail.state=="unavailable") then
    return "Check",true,"check"
  end
  return "—",false,nil
end
local function PromotionTooltip(button)
  if not GameTooltip then return end
  GameTooltip:SetOwner(button,"ANCHOR_RIGHT")
  GameTooltip:SetText(button.mode=="check" and "Check this native GUID" or "Guild promotion status")
  local detail=button.detail
  GameTooltip:AddLine(detail and detail.reason or "No current supported recommendation is available.",0.9,0.86,0.75,true)
  if button.mode=="check" then
    GameTooltip:AddLine("Check requests this character's current eligibility and reloads to export the native roster. Wait for the Watcher, then Sync and reload again to load its dated result. Check never promotes; a later Promote click is separate.",0.8,0.8,0.7,true)
  elseif button.mode=="promote" then
    GameTooltip:AddLine("One click requests one native rank step. Another step needs a new click and observed native confirmation; unknown attempts stay held.",0.8,0.8,0.7,true)
  elseif detail and detail.state=="guild_veteran" then
    GameTooltip:AddLine("The current Knight check qualifies this character for Veteran. Use the named rank in WoW.",0.8,0.8,0.7,true)
  else
    GameTooltip:AddLine((button:GetText()=="Member" or button:GetText()=="Veteran") and "The current native rank is "..button:GetText()..". This rank observation does not confirm an earlier attempt. Any history or source issue above remains recorded; no repeat is enabled."
      or button:GetText()=="Checking" and "This check is still waiting for the Watcher. The latest available result loads at login or reload. The desktop viewer shows Watcher updates in between."
      or button:GetText()=="Held" and "The reason above says what is blocking promotion. If an earlier attempt is still unresolved, review its history and the member's current rank in the game's guild window. This view cannot clear or repeat that attempt. For other holds, follow the step named above."
      or "No promotion is enabled. Complete normal verification first, or inspect the current native rank and source reason.",0.8,0.8,0.7,true)
  end
  GameTooltip:Show()
end
local function SizeAction(button, width)
  button:SetWidth(width)
  local label = button:GetFontString()
  label:SetWidth(width - ACTION_PADDING)
  label:SetWordWrap(false)
end

local function VeteranCheckButton(parent, host)
  local b=CreateFrame("Button",nil,parent,"UIPanelButtonTemplate")
  b:SetText("Check all for Veteran")
  local label=b:GetFontString()
  local textWidth=label.GetUnboundedStringWidth and label:GetUnboundedStringWidth() or label:GetStringWidth()
  SizeAction(b,math.max(150,math.ceil(textWidth)+ACTION_PADDING))
  b:SetHeight(22)
  b:SetScript("OnClick",function(self)
    if not self:IsVisible() or Combat() or Gamepad() or Preview() or not GuildListShown(host) then return end
    local launch=OlympusLaunch229
    if not launch or type(launch.CheckAllVeterans)~="function" then Say("Reload the current Olympus Verify addon to check Veteran eligibility."); return end
    local _,message=launch.CheckAllVeterans()
    if message then Say(message) end
  end)
  b:SetScript("OnEnter",function(self)
    if not GameTooltip then return end
    GameTooltip:SetOwner(self,"ANCHOR_RIGHT"); GameTooltip:SetText("Check all for Veteran")
    GameTooltip:AddLine("Sync checks current Members, including offline Members, and eligible next steps. Use this button for a manual refresh. Open Promotions in /olv to review loaded results. Each rank change requires your click.",1,1,1,true)
    GameTooltip:Show()
  end)
  b:SetScript("OnLeave",function() if GameTooltip then GameTooltip:Hide() end end)
  return b
end

local function NewButton(parent, actionWidth)
  local b = CreateFrame("Button", nil, parent)
  b:SetSize(STATUS_WIDTH, 20)
  local text = b:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
  text:SetAllPoints(b); text:SetJustifyH("LEFT"); text:SetWordWrap(false); b.text = text
  b:SetScript("OnEnter", function(self) if self.result then Tooltip(self, self.result) end end)
  b:SetScript("OnLeave", function() if GameTooltip then GameTooltip:Hide() end end)
  b:SetScript("OnClick", function(self)
    if not self.result then return end
    if not RowCurrent(self) then Say("The native guild row or view changed. Read the refreshed row before clicking again.");return end
    local called, ok, why = pcall(G.OpenWhisper, self.result.name, self.result.guid)
    if not called then Say("The current native whisper editor could not be opened.") elseif not ok then Say(why) end
  end)
  b.promote=CreateFrame("Button",nil,b,"UIPanelButtonTemplate,SecureActionButtonTemplate")
  SizeAction(b.promote,actionWidth)
  b.promote:SetHeight(20);b.promote:SetPoint("LEFT",b,"RIGHT",6,0);b.promote:SetText("Promote");b.promote:SetEnabled(false);b.promote:Show()
  if b.promote.SetMotionScriptsWhileDisabled then b.promote:SetMotionScriptsWhileDisabled(true) end
  b.promote:SetScript("OnEnter",PromotionTooltip);b.promote:SetScript("OnLeave",function()if GameTooltip then GameTooltip:Hide() end end)
  local launch=OlympusLaunch229
  if type(launch)=="table" and type(launch.BindPromotionButton)=="function" then b.promote.bound=launch.BindPromotionButton(b.promote,function(self)
    self.guildRecheck=nil
    if Combat() or Gamepad() or Preview() or not RowCurrent(b) then Say("The current native guild row is unavailable; no promotion was requested.");return end
    nativeAt,sourceIndex=nil,nil -- Click-time identity/rank lookup, never a recycled paint result.
    local result=G.Verification(b.rowName,b.rowGuid)
    local input=PromotionInput(b.rowName,b.rowGuid,result)
    local ready,details=PromotionState({input})
    local _,_,mode=PromotionControl(input,result,ready[b.rowGuid],details.byGuid and details.byGuid[b.rowGuid],self.bound,details.current)
    if mode=="check" then self.guildRecheck={guid=b.rowGuid,name=b.rowName};return end
    if mode~="promote" then
      local detail=details.byGuid and details.byGuid[b.rowGuid]
      Say(detail and detail.reason or "The current source does not admit this native GUID; no promotion was requested.");return
    end
    -- The shared PreClick reserves the unknown attempt before the secure native command.
    return b.rowGuid
  end,function(self,attempt,mouseButton,down)
    local check=self.guildRecheck;self.guildRecheck=nil
    if Combat() then return end -- Secure children must not be changed while locked.
    self:SetEnabled(false)
    if not attempt and check and mouseButton=="LeftButton" and down~=true and not Gamepad() and not Preview()
      and IsShiftKeyDown and not IsShiftKeyDown() and IsControlKeyDown and not IsControlKeyDown()
      and IsAltKeyDown and not IsAltKeyDown() and RowCurrent(b) and b.rowGuid==check.guid and b.rowName==check.name then
      local result=G.Verification(b.rowName,b.rowGuid)
      local input=PromotionInput(b.rowName,b.rowGuid,result)
      local ready,details=PromotionState({input})
      local _,_,mode=PromotionControl(input,result,ready[b.rowGuid],details.byGuid and details.byGuid[b.rowGuid],self.bound,details.current)
      if mode=="check" then launch.Select(check.guid) end
    end
  end) end
  b.username=b:CreateFontString(nil,"OVERLAY","GameFontHighlightSmall")
  b.username:SetWidth(NAME_WIDTH);b.username:SetPoint("LEFT",b.promote,"RIGHT",8,0);b.username:SetJustifyH("LEFT");b.username:SetWordWrap(false)
  b.displayName=b:CreateFontString(nil,"OVERLAY","GameFontHighlightSmall")
  b.displayName:SetWidth(NAME_WIDTH);b.displayName:SetPoint("LEFT",b.username,"RIGHT",8,0);b.displayName:SetJustifyH("LEFT");b.displayName:SetWordWrap(false)
  return b
end
-- Round 5 item 2 (13 Nov 2026): the column parents secure promotion buttons, so it is protected. As with the
-- officer windows (CL2-003), a secure state handler registered out of combat hides it on [combat], which covers
-- lockdown arriving before PLAYER_REGEN_DISABLED. Without that mechanism nothing in this file shows, hides,
-- re-anchors, resizes or re-parents the column or its buttons in combat; the skipped layout waits for
-- PLAYER_REGEN_ENABLED. Registration is retried out of combat until the launch module is loaded.
local function GuardColumn(h)
  local launch = OlympusLaunch229
  if h.secureHide or Combat() or type(launch) ~= "table" or type(launch.SecureCombatHide) ~= "function" then return end
  local ok, secure = pcall(launch.SecureCombatHide, h.column)
  h.secureHide = ok and secure == true
end

local function SizeColumn(h)
  -- Measure the longest action with the current UI font. The name columns keep
  -- their own space; the existing compact fallback handles a narrow window.
  local width = math.max(ACTION_MIN_WIDTH, math.ceil(h.actionMeasure:GetStringWidth()) + ACTION_PADDING)
  if width ~= h.actionWidth then
    h.actionWidth = width
    h.actionHeader:SetWidth(width)
    h.column:SetWidth(8 + STATUS_WIDTH + 6 + width + 8 + NAME_WIDTH + 8 + NAME_WIDTH + 8)
    for _, row in ipairs(h.rows) do SizeAction(row.promote, width) end
  end
  return h.column:GetWidth()
end

local function Discover()
  if Combat() or Gamepad() then if Combat() then layoutPending = true end; return end
  local known = {}; for _, h in ipairs(hosts) do known[h.frame] = true; if h.column and h.secureAttempted ~= OlympusLaunch229 then h.secureAttempted = OlympusLaunch229; GuardColumn(h) end end
  for _, f in ipairs({ CommunitiesFrame or false, GuildFrame or false, ClassicUIForeverGuildPanel or false }) do
    if f and not known[f] and type(f.IsShown) == "function" then
      local h = { frame = f, rows = {} }; hosts[#hosts + 1] = h; known[f] = true
      -- Separate addon-owned column: native widths, row handlers, sorting and notes stay intact.
      h.column = CreateFrame("Frame", nil, UIParent, BackdropTemplateMixin and "BackdropTemplate" or nil)
      LayerColumn(h)
      local fill = h.column:CreateTexture(nil, "BACKGROUND")
      fill:SetAllPoints(h.column); fill:SetColorTexture(0.04, 0.045, 0.06, 1)
      if h.column.SetBackdrop then
        h.column:SetBackdrop({ bgFile = "Interface\\Buttons\\WHITE8X8", edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border",
          tile = false, edgeSize = 24, insets = { left = 6, right = 6, top = 6, bottom = 6 } })
        if h.column.SetBackdropColor then h.column:SetBackdropColor(0.04, 0.045, 0.06, 1) end
      end
      local bulk=VeteranCheckButton(h.column, f)
      bulk:SetPoint("TOPLEFT", h.column, "TOPLEFT", 8, -7)
      h.header = h.column:CreateFontString(nil, "OVERLAY", "GameFontNormalSmall")
      h.header:SetPoint("TOPLEFT", bulk, "BOTTOMLEFT", 0, -4); h.header:SetWidth(STATUS_WIDTH)
      h.header:SetJustifyH("LEFT"); h.header:SetText("Discord\nverification")
      local previous=h.header
      for _,spec in ipairs({{"Promotion",ACTION_MIN_WIDTH,6},{"Discord\nusername",NAME_WIDTH,8},{"Discord\ndisplay name",NAME_WIDTH,8}}) do
        local header=h.column:CreateFontString(nil,"OVERLAY","GameFontNormalSmall")
        header:SetWidth(spec[2]);header:SetPoint("LEFT",previous,"RIGHT",spec[3],0);header:SetJustifyH("LEFT");header:SetText(spec[1]);previous=header
        if spec[1]=="Promotion" then h.actionHeader=header end
      end
      h.actionMeasure=h.column:CreateFontString(nil,"OVERLAY","GameFontNormal")
      h.actionMeasure:SetText(CHECK_VETERAN)
      h.actionMeasure:Hide()
      h.fallback = CreateFrame("Button", nil, f, "UIPanelButtonTemplate")
      h.fallback:SetFrameLevel(f:GetFrameLevel()+12)
      h.fallback:SetSize(116, 22); h.fallback:SetPoint("TOPRIGHT", f, "TOPRIGHT", -44, -28); h.fallback:SetText("Verify members")
      h.fallback:SetScript("OnClick", function() if not Combat() and not Preview() and OlympusVerifyRoster then OlympusVerifyRoster.Show() end end)
      h.compactBulk=VeteranCheckButton(h.fallback,f)
      if f.HookScript then f:HookScript("OnHide", function() if not Combat() then h.column:Hide(); h.fallback:Hide() else layoutPending = true end end) end
      local detail = f.GuildMemberDetailFrame
      if detail and detail.HookScript then
        detail:HookScript("OnShow", function() if not Combat() then h.column:Hide(); h.fallback:Hide() else layoutPending = true end end)
      end
      h.column:Hide(); h.fallback:Hide()
      h.secureAttempted = OlympusLaunch229; GuardColumn(h)
    end
  end
end
local function Paint()
  if Combat() or Gamepad() or Preview() then HideAll(); return end
  for _, h in ipairs(hosts) do
    local f, list, used = h.frame, h.frame.MemberList, 0
    if GuildListShown(f) then
      local guildList = list.ScrollBox and type(list.ScrollBox.ForEachFrame) == "function"
      if guildList then
        -- ScrollBox can end inside the Guild window's navigation controls. Dock beyond the WHOLE window,
        -- leaving a fixed navigation gutter, and compare screen edges in UIParent coordinates.
        local right = f.GetRight and f:GetRight()
        local edge = UIParent.GetRight and UIParent:GetRight()
        local scale = f.GetEffectiveScale and f:GetEffectiveScale()
        local uiScale = UIParent.GetEffectiveScale and UIParent:GetEffectiveScale()
        guildList = type(right) == "number" and type(edge) == "number" and type(scale) == "number" and scale > 0
          and type(uiScale) == "number" and uiScale > 0
          and right * scale / uiScale + NAV_GUTTER + SizeColumn(h) + SCREEN_MARGIN <= edge
      end
      if guildList then
        h.fallback:Hide(); LayerColumn(h); h.column:ClearAllPoints()
        h.column:SetPoint("TOPLEFT", f, "TOPRIGHT", NAV_GUTTER, 0)
        h.column:SetPoint("BOTTOMLEFT", f, "BOTTOMRIGHT", NAV_GUTTER, 0); h.column:Show()
        local painted,inputs={},{}
        list.ScrollBox:ForEachFrame(function(row)
          if used >= MAX_ROWS or not row:IsShown() or type(row.GetMemberInfo) ~= "function" or row.isInvitation then return end
          local m = row:GetMemberInfo()
          if type(m) ~= "table" or not Text(m.name) then return end
          used = used + 1
          local b = h.rows[used]
          if not b then b = NewButton(h.column,h.actionWidth); h.rows[used] = b end
          local r = G.Verification(m.name, m.guid)
          b.result, b.nativeRow, b.rowName, b.rowGuid = r, row, Text(m.name), Text(m.guid, 40)
          if not b.rowGuid or r.guid~=b.rowGuid then r.discordUsername,r.discordDisplayName=nil,nil end
          b.memberList,b.nativeHost = list,f
          local label=r.statusDetail=="prejoin_held" and "Pre-join hold" or r.label or LABEL[r.status]
          b.text:SetText((COLOR[r.status] or COLOR.unknown) .. label .. "|r")
          b.username:SetText(r.discordUsername and (r.discordUsername:sub(1,1)=="@" and r.discordUsername or "@"..r.discordUsername) or "—")
          b.displayName:SetText(r.discordDisplayName or "—")
          b:ClearAllPoints(); b:SetPoint("LEFT", h.column, "LEFT", 8, 0); b:SetPoint("TOP", row, "TOP", 0, 0)
          b:SetHeight(row:GetHeight());b.promote:SetHeight(row:GetHeight());b.username:SetHeight(row:GetHeight());b.displayName:SetHeight(row:GetHeight());b:Show()
          painted[#painted+1]=b;inputs[#inputs+1]=PromotionInput(m.name,m.guid,r)
        end)
        local ready,details=PromotionState(inputs)
        for i,b in ipairs(painted) do
          b.promote.detail=details.byGuid and details.byGuid[b.rowGuid]
          local text,enabled,mode=PromotionControl(inputs[i],b.result,ready[b.rowGuid],b.promote.detail,b.promote.bound,details.current)
          b.promote.mode=mode;b.promote:SetText(text);b.promote:SetEnabled(enabled)
        end
      else
        h.column:Hide()
        local beside=f:GetWidth()>=44+h.fallback:GetWidth()+4+h.compactBulk:GetWidth()+8
        if h.compactBeside~=beside then
          h.compactBeside=beside
          h.compactBulk:ClearAllPoints()
          if beside then h.compactBulk:SetPoint("RIGHT",h.fallback,"LEFT",-4,0)
          else h.compactBulk:SetPoint("TOPRIGHT",h.fallback,"BOTTOMRIGHT",0,-2) end
        end
        h.fallback:Show()
      end
    else h.column:Hide(); h.fallback:Hide() end
    for i = used + 1, #h.rows do
      local b=h.rows[i];b.result=nil;b.rowName=nil;b.rowGuid=nil;b.username:SetText("");b.displayName:SetText("");b.promote.detail=nil;b.promote.mode=nil;b.promote:SetEnabled(false);b:Hide()
    end
  end
end

local events, elapsed, discoveryElapsed = CreateFrame("Frame"), 0, 0
events:RegisterEvent("PLAYER_LOGIN"); events:RegisterEvent("ADDON_LOADED"); events:RegisterEvent("GUILD_ROSTER_UPDATE")
events:RegisterEvent("PLAYER_GUILD_UPDATE"); events:RegisterEvent("PLAYER_REGEN_ENABLED"); events:RegisterEvent("PLAYER_REGEN_DISABLED")
events:RegisterEvent("CHAT_MSG_WHISPER");events:RegisterEvent("CHAT_MSG_WHISPER_INFORM")
events:SetScript("OnEvent", function(_, event, unit,...)
  if event=="CHAT_MSG_WHISPER" or event=="CHAT_MSG_WHISPER_INFORM" then
    pcall(RecordReminderChat,event,unit,select(1,...),select(11,...))
    return
  end
  if event == "PLAYER_LOGIN" then
    loadedIdentity = Identity()
    historyCheckAt=0
  elseif event == "PLAYER_GUILD_UPDATE" then
    -- The event also names other units; they cannot invalidate this player's guild scope.
    if unit ~= nil and unit ~= "player" then return end
    if loadedIdentity and Identity() ~= loadedIdentity then changedGuild = true end
  elseif event == "GUILD_ROSTER_UPDATE" then
    nativeAt, sourceIndex, historyIndex = nil, nil, nil
    if not loadedIdentity and not changedGuild then loadedIdentity = Identity() end
  end
  if event == "PLAYER_REGEN_DISABLED" then HideAll(); return end
  pcall(Discover)
  -- Round 5 item 2: the layout combat skipped is applied once, as soon as lockdown has ended.
  if event == "PLAYER_REGEN_ENABLED" and layoutPending and not Combat() and #hosts > 0 then
    layoutPending = false
    local ok = pcall(Paint); if not ok then HideAll() end
  end
end)
events:SetScript("OnUpdate", function(_, dt)
  elapsed, discoveryElapsed = elapsed + dt, discoveryElapsed + dt
  if elapsed < 0.25 then return end; elapsed = 0
  if discoveryElapsed >= 2 then
    discoveryElapsed = 0; pcall(Discover)
    local history=OlympusVerifyDB and OlympusVerifyDB.initiateReminderHistory
    if history and OlympusVerifyLists and OlympusVerifyLists~=lastReport and historyCheckAt and time()>=historyCheckAt then
      -- Loading the world can precede the first complete native roster.
      historyCheckAt=time()+30
      pcall(G.ReminderHistory)
    end
  end
  if #hosts == 0 then return end
  local ok = pcall(Paint); if not ok then HideAll() end -- unreadable/unsupported client data never invents a status
end)

local function wrapGuildSlash(previous)
  return function(msg, ...)
    local arg = type(msg) == "string" and msg:match("^%s*olympus%s*(.-)%s*$")
    if arg then if Preview() then Say("Leave preview before reading an optional bridge."); return end; return G.OlympusCommand(arg) end
    return previous(msg, ...)
  end
end
local slashRegistry = OlympusVerifySlash234
if type(slashRegistry) == "table" and type(slashRegistry.Extend) == "function" then
  slashRegistry.Extend("OLYMPUSVERIFY", "guild", wrapGuildSlash)
elseif type(SlashCmdList) == "table" and type(SlashCmdList.OLYMPUSVERIFY) == "function" then
  SlashCmdList.OLYMPUSVERIFY = wrapGuildSlash(SlashCmdList.OLYMPUSVERIFY)
end
