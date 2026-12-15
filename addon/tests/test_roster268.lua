-- Real roster window, core display and launch hardware dispatcher; only the native client APIs are synthetic.
-- Run with the focused Lupa runner as roster268. Never loads Config.lua or client SavedVariables.
-- Fixture moved to officer-operations-v234 (Stage 2 addon280, 13 Nov 2026):
-- the 12 November ranks (Member 7, Alt 8, Initiate 9; Veteran 5), a signed v234
-- discovery page that stays advisory, and f.selectInitiates/f.publish for the
-- sealed selected Directive reads that alone make a row ready to promote.
local D = assert(loadfile("directive_fixture280.lua"))()
local passed, failed = 0, 0
local function check(label, yes)
  if yes then passed = passed + 1; print("PASS " .. label)
  else failed = failed + 1; print("FAIL " .. label) end
end
local function plain(s) return (tostring(s or ""):gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", "")) end
local function fixture(size, officerName)
  local e = setmetatable({}, { __index = _G }); e._G = e
  setfenv(assert(loadfile("wow_mock.lua")), e)()
  local f = { e = e, promotions = {}, attempts = 0, directCalls = 0, reads = 0, removals = 0, invites = 0, reloads = 0 }
  e.OlympusVerifyConfig = { secret = "synthetic-roster268-only", membershipOnly = true, uiAutoShow = false }
  e.GetGuildInfo = function() return "OLYMPUS PRIME", "High Council", 1, "Native Realm" end
  e.GetRealmName = function() return "Native Realm" end
  e.UnitGUID = function() return "Player-1-0000AAAA" end
  e.GetGuildRosterShowOffline = function() return true end
  e.CanGuildPromote = function() return f.permission ~= false end
  e.InCombatLockdown = function() return f.combat == true end
  e.issecretvalue = function() return false end
  e.ROSTER = {
    { name = officerName or "Officer", guid = "Player-1-0000AAAA", rank = "High Council", rankIndex = 1, level = 60, online = true },
    { name = "Zulu", guid = "Player-1-0000B001", rank = "Initiate", rankIndex = 9, level = 10, away = 3 },
    { name = "Alpha", guid = "Player-1-0000B002", rank = "Initiate", rankIndex = 9, level = 20, online = true },
    { name = "NameOnly", guid = "Player-1-0000B003", rank = "Initiate", rankIndex = 9, level = 1, away = 10 },
    { name = "Pending", guid = "Player-1-0000B004", rank = "Initiate", rankIndex = 9, level = 12, online = true },
    { name = "Unlinked", guid = "Player-1-0000B005", rank = "Initiate", rankIndex = 9, level = 8, away = 1 },
    { name = "Member", guid = "Player-1-0000B006", rank = "Member", rankIndex = 7, level = 40, online = true },
    { name = "Knight", guid = "Player-1-0000B007", rank = "Member", rankIndex = 7, level = 50, away = 2 },
  }
  for i = #e.ROSTER + 1, size or #e.ROSTER do
    e.ROSTER[i] = { name = string.format("Synthetic%04d", i), guid = string.format("Player-1-%08X", i),
      rank = "Member", rankIndex = 7, level = 60, online = false, away = 2 }
  end
  local native = e.GetGuildRosterInfo
  e.GetGuildRosterInfo = function(i) f.reads = f.reads + 1; return native(i) end
  e.C_GuildInfo.IsGuildRankAssignmentAllowed = function() return true end
  e.C_GuildInfo.SetGuildRankOrder = function() error("restricted rank setter must not be called by the addon") end
  e.C_GuildInfo.Promote = function() f.directCalls=f.directCalls+1;error("protected Lua promotion must not be called") end
  e.GuildPromote=e.C_GuildInfo.Promote
  e.SECURE_MACRO_EXECUTE = function(text)
    local name=text:match("^/gpromote ([^\r\n]+)$")
    assert(name,"one native promotion command required")
    f.attempts=f.attempts+1
    local found
    for i,row in ipairs(e.ROSTER) do if e.GetGuildRosterInfo(i)==name then if found then error("ambiguous native target") end;found=row end end
    if not found then error("unknown native name") end
    local order=found.rankIndex
    f.promotions[#f.promotions + 1] = { guid = found.guid, order = order, nativeName = name }
    if f.unknown then error("synthetic unknown native outcome") end
    if not f.noAck then found.rankIndex=order-1 end -- the client label follows the slot (D.ranks)
  end
  e.C_GuildInfo.Invite = function() f.invites = f.invites + 1 end
  e.C_GuildInfo.Uninvite = function() f.removals = f.removals + 1 end
  e.ReloadUI = function() f.reloads = f.reloads + 1 end
  e.OlympusQueue = { version = 1, generatedAt = e.NOW, entries = {} }
  e.OlympusVerifyLists = { version = 1, guild = "OLYMPUS PRIME", realm = "Native Realm",
    verified = { fetchedAt = e.NOW, snapshotAt = e.NOW, members = {} },
    unverified = { fetchedAt = e.NOW, snapshotAt = e.NOW, members = {} } }
  for _, i in ipairs({ 2, 3, 4 }) do
    local row = e.ROSTER[i]
    table.insert(e.OlympusVerifyLists.verified.members, { name = row.name, guid = row.guid, status = "member",
      username = row.name == "Alpha" and "alpha_discord" or string.lower(row.name), displayName = row.name .. " display" })
  end
  for _, i in ipairs({ 5, 6 }) do
    local row = e.ROSTER[i]
    table.insert(e.OlympusVerifyLists.unverified.members, { name = row.name, guid = row.guid, pending = i == 5 })
  end
  local function load(name)
    local override=name=="OlympusVerifyRoster.lua" and rawget(_G,"ROSTER_UI_SOURCE")
    local chunk=override and assert(loadstring(override)) or assert(loadfile("../OlympusVerify/"..name))
    setfenv(chunk,e)("OlympusVerify",{})
  end
  load("Libs/OlympusHmac.lua"); f.names = D.ranks(e); load("OlympusVerify.lua"); load("OlympusVerifyAutoSync.lua"); load("OlympusVerifyGuild.lua"); load("OlympusVerifyRosterModel.lua"); load("OlympusVerifyRoster.lua")
  local h = e.OlympusHmac
  f.actor, f.scope = "Player-1-0000AAAA", D.scope(e, "OLYMPUS PRIME", "Native Realm")
  f.page = D.stamp(e, { status = "ready", fetchedAt = e.NOW, expiresAt = e.NOW + 60,
    snapshotAt = e.NOW - 10, snapshotId = 12, guild = "OLYMPUS PRIME", realm = "Native Realm", canonicalGuild = "OLYMPUS PRIME",
    scopeHash = f.scope,
    scan = { id = string.rep("a", 32), startedAt = e.NOW, expiresAt = e.NOW + 590 },
    entitlements = { offset = 0, total = 3 }, invites = {}, riskBuffer = {}, held = {},
    promotions = {
      { name = "Zulu", guid = "Player-1-0000B001", currentSlot = 9, targetSlot = 7, targetName = "Member", reason = "verified-initiate" },
      { name = "Alpha", guid = "Player-1-0000B002", currentSlot = 9, targetSlot = 7, targetName = "Member", reason = "verified-initiate" },
      { name = "Knight", guid = "Player-1-0000B007", currentSlot = 7, targetSlot = 5, targetName = "Veteran", reason = "knight-veteran" },
    }, actions = { automatic = false, roleGrants = false, removals = false, requiresNativeRecheck = true } })
  e.OlympusLaunchQueue = { version = 3, scanComplete = true, pages = { f.page } }
  e.OlympusVerifyDB = e.OlympusVerifyDB or {}
  f.discovery = D.signDiscovery(e, e.OlympusLaunchQueue, f.actor, f.scope)
  load("OlympusVerifyLaunch229.lua")
  f.q, f.w = e.OlympusLaunch229, e.OlympusVerifyRoster
  local event = e.OlympusVerifyFrame:GetScript("OnEvent")
  event(e.OlympusVerifyFrame, "ADDON_LOADED", "OlympusVerify")
  for _, frame in ipairs(e.FRAMES) do
    if frame ~= e.OlympusVerifyFrame and frame._events and frame._events.PLAYER_LOGIN then
      frame:GetScript("OnEvent")(frame, "PLAYER_LOGIN")
    end
  end
  f.emit = function(eventName)
    for _, frame in ipairs(e.FRAMES) do
      if frame._events and frame._events[eventName] and frame:GetScript("OnEvent") then
        frame:GetScript("OnEvent")(frame, eventName)
      end
    end
  end
  f.emit("GUILD_ROSTER_UPDATE")
  f.w.Show()
  f.forceClick=function(button,mouseButton,down)
    mouseButton=mouseButton or "LeftButton"
    local pre=button:GetScript("PreClick");if pre then pre(button,mouseButton,down==true) end
    local click=button:GetScript("OnClick");if click then click(button,mouseButton,down==true) end
    local post=button:GetScript("PostClick");if post then post(button,mouseButton,down==true) end
  end
  f.search = function(text) f.w.search:SetText(text); f.w.search:GetScript("OnTextChanged")(f.w.search) end
  f.names = function()
    local out = {}; for _, m in ipairs(f.w.Visible()) do out[#out + 1] = m.name end
    return table.concat(out, ",")
  end
  f.choose = function(button,value)
    if not (f.w.menu and f.w.menu:IsShown() and f.w.menu.owner==button) then button:Click() end
    for _,item in ipairs(f.w.menu.items) do if item.option and item.option.value==value then item:Click();return end end
    error("missing actual dropdown option: "..tostring(value))
  end
  -- A completed selected Directive read. o.control is the v4 control the
  -- window's own Check wrote (Q.Select); otherwise one is signed here exactly as
  -- Q.SelectMany would for those GUIDs. o.specs are the sealed promotion rows.
  f.publish = function(o)
    -- Loading a newly written Watcher projection starts a new UI session.
    if e.OlympusVerifyAutoSync.Status().requested then load("OlympusVerifyAutoSync.lua") end
    local data, page = D.publish(e, { guild = "OLYMPUS PRIME", realm = "Native Realm", actor = f.actor, scopeHash = f.scope, control = o.control,
      specs = o.specs, held = o.held, snapshotId = o.snapshotId or 12, snapshotAt = o.snapshotAt or e.NOW - 10, ttl = o.ttl,
      total = o.total or #e.ROSTER, context = o.context })
    f.sel, f.sp = data, page
    return data, page
  end
  -- The two verified Initiates with a supported recommendation, checked as the
  -- batch button's SelectMany would; the Knight needs its own selected read.
  f.selectInitiates = function()
    local data, page = f.publish({ specs = { { guid = "Player-1-0000B001", name = "Zulu", start = 9, final = 7 },
      { guid = "Player-1-0000B002", name = "Alpha", start = 9, final = 7 } } })
    f.w.Refresh()
    return data, page
  end
  f.sort = function(key)
    for _, hdr in ipairs(f.w.headers) do if hdr.col.key == key then hdr:Click(); return end end
    error("missing actual sort heading")
  end
  return f
end

if rawget(_G,"ROSTER_FIXTURE_ONLY") then return fixture end
local function ready(size) local f = fixture(size); f.selectInitiates(); return f end

do
  local f = ready()
  check("opening roster is read-only", #f.promotions == 0 and f.invites == 0 and f.removals == 0 and f.reloads == 0)
  f.search("ALPHA_DISCORD"); check("search uses current Discord username without case sensitivity", f.names() == "Alpha")
  f.search("Zulu display"); check("search includes display name", f.names() == "Zulu")
  f.w.clearButton:Click(); f.w.initiateButton:Click()
  check("Initiates shortcut excludes all other native ranks", f.names() == "Alpha,NameOnly,Pending,Unlinked,Zulu")
  f.choose(f.w.onlineButton,2); check("online filter composes with Initiates", f.names() == "Alpha,Pending")
  f.w.clearButton:Click(); f.choose(f.w.statusButton,2)
  check("verified filter is a display classification", f.names() == "Alpha,NameOnly,Zulu")
  f.choose(f.w.statusButton,3); check("not verified filter does not conflate unknown or pending", f.names() == "Unlinked")
  f.choose(f.w.statusButton,4); check("pending filter remains separate", f.names() == "Pending")
  f.choose(f.w.statusButton,5); check("unknown filter remains separate", f.names() == "Knight,Member,Officer")
  f.w.clearButton:Click(); f.w.initiateButton:Click(); f.sort("level")
  check("level sort ascending", f.names() == "NameOnly,Unlinked,Zulu,Pending,Alpha")
  f.sort("level"); check("level sort reverses deterministically", f.names() == "Alpha,Pending,Zulu,Unlinked,NameOnly")
  f.w.clearButton:Click(); f.sort("rank")
  check("rank sort respects native rank slot and deterministic name ties", f.names() == "Officer,Knight,Member,Alpha,NameOnly,Pending,Unlinked,Zulu")
  f.sort("seen"); check("last online sorts online first then offline age", f.names() == "Alpha,Member,Officer,Pending,Unlinked,Knight,Zulu,NameOnly")
  f.sort("name"); check("name sort returns deterministic alphabetic order", f.names() == "Alpha,Knight,Member,NameOnly,Officer,Pending,Unlinked,Zulu")
  f.choose(f.w.actionFilterButton, 2)
  -- v233 made every discovery row ready; v234 readiness needs the selected read,
  -- and one read is either an Initiate check or one exact GUID (the Knight below).
  check("Ready intersects the selected Initiate check with supported recommendations, not all verified labels", f.names() == "Alpha,Zulu")
  check("ready view and filtering have made no promotion", #f.promotions == 0 and f.attempts == 0)
  f.w.nextButton:Click()
  check("next click makes exactly one secure native GUID promotion in visible sort order", #f.promotions == 1 and f.attempts == 1 and f.directCalls==0
    and f.promotions[1].guid == "Player-1-0000B002" and f.promotions[1].order == 9)
  check("refresh removes the clicked Alpha step from Ready view", f.names() == "Zulu")
  f.w.rows[1].promote:Click()
  check("another separate row click requests the remaining Initiate",#f.promotions==2 and f.attempts==2 and f.promotions[2].guid=="Player-1-0000B001")
  f.w.clearButton:Click()
  for _, row in ipairs(f.w.rows) do if row.member and row.member.name == "Knight" then row:GetScript("OnMouseUp")(row, "LeftButton") end end
  f.w.Refresh(); f.w.RequestSelected()
  f.publish({ control = f.e.OlympusVerifyDB.launchControl, snapshotId = 13, specs = { { guid = "Player-1-0000B007", name = "Knight", start = 7, final = 5 } } })
  f.w.Refresh();f.choose(f.w.actionFilterButton,16)
  check("a non-adjacent Veteran recommendation offers instructions and no one-step command",f.names()=="Knight"
    and not f.w.nextButton:IsEnabled() and not f.w.rows[1].promote:IsShown())
  f.e.ROSTER[8].rankIndex=6;f.emit("GUILD_ROSTER_UPDATE");f.w.Show()
  f.publish({snapshotId=14,specs={{guid="Player-1-0000B007",name="Knight",start=6,final=5}}})
  f.w.Refresh(); f.choose(f.w.actionFilterButton, 2)
  check("a separate selected Knight read makes only the Knight ready", f.names() == "Knight" and f.reloads == 1 and #f.promotions == 2)
  f.w.rows[1].promote:Click()
  check("row click makes exactly one Knight Veteran request", #f.promotions == 3 and f.attempts == 3 and f.promotions[3].guid == "Player-1-0000B007" and f.promotions[3].order==6)
  check("completion disables next rather than starting unattended work", not f.w.nextButton:IsEnabled() and f.names() == "")
end

do
  local f = ready(); f.choose(f.w.actionFilterButton, 2); f.search("zulu"); f.w.nextButton:Click()
  check("next respects the current search instead of the first global candidate", #f.promotions == 1 and f.promotions[1].guid == "Player-1-0000B001")
  f = ready(); f.choose(f.w.actionFilterButton, 2); f.sort("name"); f.w.nextButton:Click()
  check("next respects reversed visible name order", #f.promotions == 1 and f.promotions[1].guid == "Player-1-0000B001")
end

for _, kind in ipairs({ "expiry", "scan expiry", "stop", "preview", "scope", "name reuse", "duplicate GUID", "native rank" }) do
  local f = ready(); f.choose(f.w.actionFilterButton, 2)
  f.choose(f.w.rankButton,"Initiate") -- These mutations target the two native Initiate rows.
  local old = f.w.rows[1].promote
  if kind == "expiry" then f.e.NOW = f.sp.expiresAt
  elseif kind == "scan expiry" then f.e.NOW = f.sp.scan.expiresAt
  elseif kind == "stop" then f.e.OlympusVerifyDB.launchControl = { action = "stop", id = "loaded" }
  elseif kind == "preview" then f.e.OlympusVerifyUI = { preview = {} }
  elseif kind == "scope" then f.sp.realm = "Wrong Realm"
  elseif kind == "name reuse" then f.e.ROSTER[2].guid, f.e.ROSTER[3].guid = "Player-1-0000C001", "Player-1-0000C002"; f.w.Show()
  elseif kind == "duplicate GUID" then f.e.ROSTER[2].guid = f.e.ROSTER[3].guid; f.w.Show()
  elseif kind == "native rank" then f.e.ROSTER[2].rankIndex, f.e.ROSTER[3].rankIndex = 8, 8; f.w.Show() end
  old:Click()
  check(kind .. " cannot make a recycled row promote", #f.promotions == 0)
end

for _, kind in ipairs({ "permission", "combat", "native roster age", "unknown outcome", "unconfirmed outcome" }) do
  local f = ready(); f.choose(f.w.actionFilterButton, 2)
  if kind == "permission" then f.permission = false
  elseif kind == "combat" then f.combat = true
  elseif kind == "native roster age" then f.e.NOW = f.e.NOW + 16
  elseif kind == "unknown outcome" then f.unknown = true
  elseif kind == "unconfirmed outcome" then f.noAck = true end
  f.w.nextButton:Click()
  local expected = (kind == "unknown outcome" or kind == "unconfirmed outcome") and 1 or 0
  check(kind .. " retains original native action discipline", #f.promotions == expected and f.attempts == expected and f.directCalls==0)
  if expected == 1 then
    f.search("Alpha"); f.w.nextButton:Click()
    check(kind .. " has no automatic or same-generation retry", #f.promotions == 1 and f.attempts == 1)
  end
end

do
  local f = fixture(); f.e.OlympusLaunchQueue = nil; f.choose(f.w.actionFilterButton, 2)
  check("fresh verified display cannot manufacture an absent signed promotion", f.names() == "" and not f.w.nextButton:IsEnabled())
  f = fixture(); f.e.OlympusVerifyLists.verified.snapshotAt, f.e.OlympusVerifyLists.unverified.snapshotAt = f.e.NOW - 3601, f.e.NOW - 3601
  f.w.Show(); f.choose(f.w.statusButton,6)
  local dated
  for _, row in ipairs(f.w.rows) do if row:IsShown() and row.member and row.member.name == "Alpha" then dated = row end end
  check("stale verification is a separate dated display, never green", dated and dated.member.status == "stale"
    and plain(dated.cells.status:GetText()) == "Linked (dated)")
  if dated then
    dated:GetScript("OnEnter")(dated)
    check("dated tooltip retains current classifier reason", #(f.e.GameTooltip._lines or {}) > 0)
  end
end

do
  local f = fixture()
  local lists = f.e.OlympusVerifyLists
  lists.version = 2
  lists.unknown = { fetchedAt = f.e.NOW, snapshotAt = f.e.NOW,
    members = { { name = "Alpha", guid = "Player-1-0000B002", reason = "linked_before_cutoff" } } }
  for i, row in ipairs(lists.verified.members) do
    if row.guid == "Player-1-0000B002" then table.remove(lists.verified.members, i); break end
  end
  f.w.Show()
  local historical
  for _, row in ipairs(f.w.rows) do if row.member and row.member.guid == "Player-1-0000B002" then historical = row end end
  check("earlier exact-GUID link remains unknown with its historical label", historical and historical.member.status == "unknown"
    and historical.member.historicalLinked == true and plain(historical.cells.status:GetText()) == historical.member.statusLabel)
  if historical then
    check("historical unknown label is amber and fits its status cell", historical.cells.status:GetText():sub(1, 10) == "|cffe8be65"
      and historical.cells.status:GetStringWidth() <= historical.cells.status:GetWidth())
    historical:GetScript("OnEnter")(historical)
    local fullReason = false
    for _, line in ipairs(f.e.GameTooltip._lines or {}) do if line == historical.member.statusReason then fullReason = true end end
    check("historical tooltip keeps the complete source reason", fullReason and historical.member.statusAt == f.e.NOW
      and historical.member.snapshotAt == f.e.NOW)
  end
end

do
  local f=fixture();local e=f.e;local c=e.OlympusVerifyNativeRankConstants.profiles[2]
  e.GuildControlGetRankName=function(i)return c.names[i]end
  e.GetGuildInfo=function()return "OLYMPUS PRIME","High Council",2,"Native Realm" end
  e.ROSTER[1].rankIndex=2
  local native=e.GetGuildRosterInfo
  e.GetGuildRosterInfo=function(i)
    local values={native(i)};if values[1] then values[2]=c.names[values[3]+1] end
    return unpack(values,1,17)
  end
  f.publish({specs={{guid="Player-1-0000B002",name="Alpha",start=9,final=8}}})
  f.sp.rankProfile,f.sp.rankSchemeDigest,f.sp.rankNames=c.profile,c.digest,{unpack(c.names)}
  local intent=f.sp.promotions[1].intent;intent.rankProfile,intent.rankSchemeDigest=c.profile,c.digest
  f.emit("GUILD_ROSTER_UPDATE");f.w.clearButton:Click();f.choose(f.w.actionFilterButton,2)
  local shown
  for _,row in ipairs(f.w.rows) do if row.member and row.member.name=="Alpha" then shown=row end end
  check("Steward selected Initiate appears in Ready with its exact Member8 target and visible row button",f.names()=="Alpha" and shown and shown.promote:IsShown() and plain(shown.promote.label:GetText()):find("Member",1,true))
  if shown then shown.promote:Click() end
  f.emit("GUILD_ROSTER_UPDATE");f.w.Refresh()
  local history=e.OlympusVerifyDB.launchPromotionAttempts["Player-1-0000B002"]
  check("Steward roster row button requests one native step to Member8 and records only its own confirmed receipt",f.attempts==1 and f.directCalls==0 and e.ROSTER[3].rankIndex==8
    and history and history.rankProfile==c.profile and history.target==8 and history.state=="confirmed" and history.completed)
end

do
  local f = fixture(1000); f.reads = 0
  f.w.clearButton:Click(); local frames = #f.e.FRAMES
  for _ = 1, 20 do f.search("Synthetic"); f.search(""); f.sort("level"); f.sort("level") end
  check("1000-member search/sort reuses one cached native list", f.reads == 0)
  check("1000-member filter/sort creates no frames or action calls", #f.e.FRAMES == frames and f.attempts == 0 and #f.promotions == 0)
  check("1000-member view retains14 recycled rows with evidence panel", #f.w.rows == 14 and #f.w.Visible() == 1000)
  local inside, separated, aligned, edge = true, true, true, 0
  for _, hdr in ipairs(f.w.headers) do
    inside = inside and hdr._point[4] + hdr:GetWidth() <= f.w.frame:GetWidth() - 18
    separated = separated and hdr._point[4] >= edge
    edge = hdr._point[4] + hdr:GetWidth()
    local cell = f.w.rows[1].cells[hdr.col.key]
    aligned = aligned and cell._point[4] + 18 == hdr._point[4] and cell:GetWidth() == hdr:GetWidth()
  end
  check("all columns including row action remain inside the panel padding", inside)
  check("widened status and adjacent columns have no overlap", separated and aligned)
end

print(string.format("%d passed, %d failed", passed, failed))
if failed > 0 then error("roster268 failed") end
