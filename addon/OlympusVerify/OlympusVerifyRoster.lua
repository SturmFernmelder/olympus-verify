--[[ OlympusVerify — roster window (0.6.4).

  Every member of the guild in one list: whether they have linked Discord, their Discord username and, when it is
  different, their display name, with rank, level and when they were last seen. Filter by typing (character or Discord
  name), by status, rank and class, or online only; click a column heading to sort by it, again to reverse.

  Where the data comes from: the client's current native guild roster and the loaded Watcher verification lists.
  Watcher query/roster clocks are shown separately; repainting this window does not load a newer file or renew evidence.

  Reads OlympusVerifyAPI.Roster. The officer can send a tracked reminder to one selected online Initiate.
  Promotion buttons use the existing dated launch queue and recheck one exact GUID per hardware click. Nothing here
  invites, removes or changes verification. Open it with
  /olv members [search], or the Members button on the officer panel. Loads after OlympusVerify.lua (TOC order). Only
  client-shipped textures and fonts, in the palette the panel uses (see OlympusVerifyUI.lua). ]]

local API = OlympusVerifyAPI
if type(API) ~= "table" or type(API.Roster) ~= "table" then return end
local R = API.Roster

OlympusVerifyRoster = OlympusVerifyRoster or {}
local W = OlympusVerifyRoster

local GOLD, GREY, WHITE, GREEN, YELLOW, RED = "|cffc9a86c", "|cff9ea3ad", "|cffe8ddc5", "|cff8ac69a", "|cffe8be65", "|cffe57572"
local C = {
  bg = { 0.034, 0.066, 0.080 }, band = { 0.064, 0.119, 0.137 }, tile = { 0.094, 0.163, 0.180 },
  gold = { 0.788, 0.659, 0.424 }, text = { 0.910, 0.867, 0.773 }, muted = { 0.620, 0.639, 0.678 },
}
local WHITE8 = "Interface\\Buttons\\WHITE8X8"
local BACKDROP_TEMPLATE = (BackdropTemplateMixin and "BackdropTemplate") or nil
local PANEL_BACKDROP = { bgFile = WHITE8, edgeFile = "Interface\\DialogFrame\\UI-DialogBox-Border", tile = false, edgeSize = 24, insets = { left = 6, right = 6, top = 6, bottom = 6 } }
local CHIP_BACKDROP = { bgFile = WHITE8, edgeFile = WHITE8, edgeSize = 1 }

local WIDTH, PAD, ROWS, ROW_H = 1200, 18, OlympusVerifyWorkspace and OlympusVerifyWorkspace.visibleRows or 14, 22
local INNER = WIDTH - 2 * PAD
local FILTER_Y, COLS_Y = -66, -166
local ROWS_Y = COLS_Y - 20
local HEIGHT = -ROWS_Y + ROWS * ROW_H + 234

-- Columns: key (sort), heading, x, width. The character column is class-coloured.
local COLS = {
  { key = "name", text = "Character", x = OlympusVerifyWorkspace and 30 or 10, w = OlympusVerifyWorkspace and 142 or 162 },
  { key = "level", text = "Lvl", x = 178, w = 34 },
  { key = "class", text = "Class", x = 218, w = 70 },
  { key = "rank", text = "Rank", x = 294, w = 100 },
  { key = "status", text = "Verification", x = 400, w = 156 },
  { key = "discord", text = "Discord", x = 562, w = 120 },
  { key = "display", text = "Display name", x = 688, w = 120 },
  { key = "seen", text = "Last seen", x = 814, w = 60 },
  { key = "sourceAge", text = "Roster age", x = 880, w = 76 },
  { key = "action", text = "Promotion", x = 962, w = 180 },
}
local STATUS_TEXT = {
  verified = GREEN .. "verified|r",
  pending = YELLOW .. "verifying|r",
  unverified = RED .. "not verified|r",
  unknown = GREY .. "unknown|r",
  stale = YELLOW .. "stale list|r",
}
local STATUS_FILTERS = {
  { "all", "All verification states" }, { "verified", "Verified" },
  { "unverified", "Not verified" }, { "pending", "Pending or held" },
  { "unknown", "All unknown / review" }, { "stale", "All stale" },
  { "prior_record", "Linked (prior record)", true }, { "link_review", "Link needs review", true },
  { "linked_dated", "Linked (dated)", true },
}
local PRESENCE_FILTERS = { "Online and offline", "Online only", "Offline only" }
local ACTION_FILTERS = {
  { "all", "All readiness states" }, { "ready", "Ready to promote (signed)" },
  { "not_ready", "Not actionable" }, { "known_verified_initiate", "Verified native Initiates" },
  { "no_recommendation", "No signed recommendation" }, { "expired", "Expired recommendation" },
  { "pending", "Promotion awaiting readback" }, { "held", "Queue held" },
  { "unavailable", "Queue unavailable" }, { "duplicate_guid", "Ambiguous native GUID" },
  { "missing_guid", "Native GUID unavailable" }, { "wrong_rank", "Other native rank" },
  { "recommended", "Dated or current recommendations" },
  { "checking", "Awaiting eligibility result" }, { "check", "Eligibility check needed" },
  { "guild_veteran", "Veteran via Guild" },
}
local NEXT_STEP = {
  verified="For a rank change, select the character and read Promotion. For current Discord access, the member can use My status in #olympus-verify.",
  whisper_unknown="Review the original whisper in Officer Recovery. Ask the member to check My status in #olympus-verify. Do not resend it.",
  expired_mail="The old mail proof has expired. Check My status in #olympus-verify. If still unlinked with no request pending, use Get my code and whisper the new code from this character.",
  prejoin_held="Ask the member to check My status in #olympus-verify. If still unlinked, use Get my code and whisper the new code from this character.",
  whisper_held="Check My status in #olympus-verify and ask an officer to review the original. Sync will not retry a held request.",
  server_pending="Ask the member to check My status in #olympus-verify. There is no matching local whisper to export.",
  pending="Keep the original code. On Fern open /olv status. If an export is pending, click Sync once while idle. The member can follow progress with My status in Discord.",
  unverified="The member can open #olympus-verify, click Get my code, and follow the whisper instructions from this character. Select an online Initiate to send a reminder.",
  prior_record="Ask the member to open My status in #olympus-verify. Have an officer review the earlier link and original proof before taking a guild action.",
  link_review="Ask the member to open My status in #olympus-verify. Have an officer check the account and character in Officer Recovery before sending another reminder.",
  linked_dated="On Fern, open the WoW guild roster and let offline rows load. Click Sync once while idle. Check Verified members in the desktop viewer, then /reload to see the updated handle here.",
  stale="Open the WoW guild roster, let offline rows load, then click Sync once while idle. When the desktop viewer shows the updated list, /reload to open it in WoW.",
  unknown="Open the WoW guild roster and find this exact character. Sync a complete roster, then check Verified members in the desktop viewer. If still missing, check My status in Discord before sending a reminder.",
}
local ACTION_ORDER = { ready=1, guild_veteran=1, pending=2, expired=3, no_recommendation=4, held=5,
  unavailable=6, duplicate_guid=7, missing_guid=8, wrong_rank=9 }
local selected, menu, detailText, queueSummary, snapshotText, sortText, actionFilterBtn, copyBox
local historyBox, reminderLog

local frame, search, statusBtn, rankBtn, classBtn, onlineBtn, initiateBtn, readyBtn, nextBtn, actionInfo, summary, footer, rows, headers
local offset = 0
local view = { text = "", status = 1, rank = 0, class = 0, online = false, sort = "name", desc = false, initiates = false, presence = 1, action = 1 }
view.multi={}
local Desk={preset="roster", mode="policy", views={}, picked={}}
view.columns={}
local cache = { list = {}, info = nil }
local diagnostics = { byGuid = {}, byRow = {}, reason = "Promotion recommendations not loaded." }

-- ASCII "..." cut on a character boundary, as the panel does.
local function trunc(s, n)
  s = tostring(s or "")
  if #s <= n then return s end
  local cut = n - 3
  while cut > 0 do
    local b = string.byte(s, cut + 1)
    if not b or b < 128 or b >= 192 then break end
    cut = cut - 1
  end
  local last = string.byte(s, cut)
  if last and last >= 192 then cut = cut - 1 end
  return string.sub(s, 1, cut) .. "..."
end

local function seenText(m)
  if m.online then return GREEN .. "online|r" end
  local d = m.days
  if not d then return GREY .. "?|r" end
  if d < 1 then return math.floor(d * 24 + 0.5) .. "h" end
  return math.floor(d) .. "d"
end

local function classColor(file)
  local c = file and RAID_CLASS_COLORS and RAID_CLASS_COLORS[file]
  if not c then return WHITE end
  if c.colorStr then return "|c" .. c.colorStr end
  return string.format("|cff%02x%02x%02x", math.floor((c.r or 1) * 255), math.floor((c.g or 1) * 255), math.floor((c.b or 1) * 255))
end

local function className(file)
  local names = LOCALIZED_CLASS_NAMES_MALE
  return (names and file and names[file]) or (file and (string.sub(file, 1, 1) .. string.lower(string.sub(file, 2)))) or "?"
end

local function Fill(parent, layer, rgb, a, sub)
  local t = parent:CreateTexture(nil, layer, nil, sub)
  if t.SetColorTexture then t:SetColorTexture(rgb[1], rgb[2], rgb[3], a) else t:SetTexture(WHITE8) end
  return t
end

local function Label(parent, template, text, x, y, w, justify)
  local fs = parent:CreateFontString(nil, "OVERLAY", template)
  fs:SetPoint("TOPLEFT", parent, "TOPLEFT", x, y)
  if w then fs:SetWidth(w) end
  fs:SetJustifyH(justify or "LEFT")
  if fs.SetWordWrap then fs:SetWordWrap(false) end
  fs:SetText(text or "")
  return fs
end

local function Tip(owner, title, lines)
  if not GameTooltip then return end
  GameTooltip:SetOwner(owner, "ANCHOR_RIGHT")
  GameTooltip:SetText(title or "", C.gold[1], C.gold[2], C.gold[3])
  for _, l in ipairs(lines or {}) do GameTooltip:AddLine(l, C.text[1], C.text[2], C.text[3], true) end
  GameTooltip:Show()
end
local function HideTip() if GameTooltip then GameTooltip:Hide() end end

local function Button(parent, text, w, h, onClick, tipTitle, tipText, secure)
  local template=secure and (BACKDROP_TEMPLATE and BACKDROP_TEMPLATE..",SecureActionButtonTemplate" or "SecureActionButtonTemplate") or BACKDROP_TEMPLATE
  local b = CreateFrame("Button", nil, parent, template)
  b:SetSize(w, h)
  if b.SetBackdrop then
    b:SetBackdrop(CHIP_BACKDROP)
    if b.SetBackdropColor then
      if secure then b:SetBackdropColor(.12,.32,.30,1)
      else b:SetBackdropColor(C.tile[1], C.tile[2], C.tile[3], 1) end
    end
    if b.SetBackdropBorderColor then b:SetBackdropBorderColor(.32,.44,.45,1) end
  end
  if b.SetHighlightTexture then
    b:SetHighlightTexture(WHITE8)
    local hover=b:GetHighlightTexture()
    if hover and hover.SetVertexColor then hover:SetVertexColor(.21,.54,.56,.22) end
  end
  local fs = b:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
  fs:SetPoint("CENTER", b, "CENTER", 0, 0)
  if fs.SetWidth then fs:SetWidth(w - 8) end
  fs:SetText(text)
  if b.SetFontString then b:SetFontString(fs) end
  b.label = fs
  -- SecureActionButtonTemplate owns OnClick; replacing it loses the native macro execution.
  if not secure then b:SetScript("OnClick", onClick) end
  if tipTitle then
    b:SetScript("OnEnter", function(self) Tip(self, tipTitle, { tipText }) end)
    b:SetScript("OnLeave", HideTip)
  end
  return b
end

-- The label is the button's own font string (SetFontString), so setting it directly is the whole job.
local function SetButtonText(b, text) if b.label then b.label:SetText(text) end end

local function Clean(value)
  return tostring(value or ""):gsub("|c%x%x%x%x%x%x%x%x", ""):gsub("|r", ""):gsub("[%c]", " ")
end
local function Stamp(value)
  return type(value)=="number" and date("%d %b %H:%M:%S", value) or "unavailable"
end
local function Age(value)
  if type(value)~="number" or value<=0 then return "?" end
  local age=time()-value
  if age<0 then return "future" end
  if age<60 then return tostring(math.floor(age)).."s" end
  if age<3600 then return tostring(math.floor(age/60)).."m" end
  return string.format("%.1fh", age/3600)
end
local function CloseMenu() if menu then menu:Hide(); menu.owner=nil end; if Desk.columnMenu then Desk.columnMenu:Hide() end end
local function OpenMenu(owner, title, options, current, choose,category)
  if menu and menu:IsShown() and menu.owner==owner then CloseMenu(); return end
  if not menu then
    menu=CreateFrame("Frame", "OlympusVerifyRosterMenu", frame, BACKDROP_TEMPLATE)
    menu:SetFrameStrata("TOOLTIP"); menu:EnableMouse(true)
    if menu.SetClampedToScreen then menu:SetClampedToScreen(true) end
    if menu.SetBackdrop then menu:SetBackdrop(PANEL_BACKDROP); menu:SetBackdropColor(C.bg[1],C.bg[2],C.bg[3],1) end
    menu.title=Label(menu,"GameFontNormalSmall","",12,-10,300)
    menu.items={}
    for i=1,18 do
      local item=Button(menu,"",316,23,function(self)
        local option=self.option
        if not option or not menu.choose then return end
        local fn=menu.choose;if menu.category then view.multi[menu.category]=nil end
        CloseMenu(); fn(option.value)
      end)
      item:SetPoint("TOPLEFT",menu,"TOPLEFT",8,-29-(i-1)*23)
      local tick=CreateFrame("CheckButton",nil,item,"UICheckButtonTemplate")
      tick:SetSize(22,22);tick:SetPoint("RIGHT",item,"RIGHT",-4,0)
      tick:SetScript("OnClick",function()
        local category=menu.category
        if not category or not item.option then return end
        local all=menu.items[1].option.value
        local selected=view.multi[category] or {}
        if view[category]~=all then selected[view[category]]=true end
        local value=item.option.value
        if value==all then selected={} else selected[value]=not selected[value] or nil end
        local n,only=0,nil
        for k in pairs(selected) do n=n+1;only=k end
        view.multi[category]=n>1 and selected or nil
        menu.choose(n==1 and only or all)
        for _,entry in ipairs(menu.items) do
          if entry.option then
            local v=entry.option.value
            entry.tick:SetChecked(n>0 and selected[v]==true or n==0 and v==all)
          end
        end
      end)
      item.tick=tick
      item:Hide(); menu.items[i]=item
    end
    if type(UISpecialFrames)=="table" then table.insert(UISpecialFrames,"OlympusVerifyRosterMenu") end
  end
  menu:ClearAllPoints(); menu:SetPoint("TOPLEFT",owner,"BOTTOMLEFT",0,-2)
  menu.owner,menu.choose,menu.category=owner,choose,category
  menu.title:SetText(title); menu:SetSize(332,37+math.min(#options,18)*23)
  for i,item in ipairs(menu.items) do
    local option=options[i]; item.option=option
    if option then
      local set=category and view.multi[category]
      local active=set and set[option.value] or not set and option.value==current
      SetButtonText(item,(active and GOLD or WHITE)..option.label.."|r"); item:Show()
      if category then item.tick:SetChecked(active==true);item.tick:Show() else item.tick:Hide() end
    else item:Hide() end
  end
  if OlympusVerifyWorkspace then OlympusVerifyWorkspace.ShowMenu(menu) else menu:Show() end
  W.menu=menu
end
local function ActionFor(m)
  return diagnostics.byRow and diagnostics.byRow[m]
    or diagnostics.byGuid and m.guid and diagnostics.byGuid[m.guid]
    or { state="unavailable", label="Queue unavailable", reason=diagnostics.reason }
end

-- ---------------------------------------------------------------- data
local function EvidenceStamp()
  if type(R.DisplaySource)~="function" then return nil,nil,nil,nil,nil end
  local ok,q,why,stale=pcall(R.DisplaySource)
  if not ok then return nil,"Display source could not be checked",true,nil,nil end
  local verified=type(q)=="table" and q.verified
  return q,why,stale,type(verified)=="table" and verified.fetchedAt,type(verified)=="table" and verified.snapshotAt
end
-- A whisper can arrive while the desk is open without any roster event
-- or new Watcher file. Invalidate the cached rows on a local intake change.
function Desk.pendingRevision()
  if type(R.PendingRevision)=="function" then return R.PendingRevision() end
end
-- Dated Discord observations are for display only. In particular an existing
-- Veteran may also be Knight+ without that having caused their promotion.
function Desk.indexStanding()
  cache.standing=nil
  local s=OlympusKnightStanding
  if type(s)~="table" or s.version~=1 or type(s.rows)~="table" or #s.rows>1000 then return end
  local index,count={},0
  for i,row in pairs(s.rows) do
    count=count+1
    if count>1000 or type(i)~="number" or i<1 or i%1~=0 or i>#s.rows or type(row)~="table"
      or type(row.guid)~="string" or not row.guid:match("^Player%-%d+%-%x+$") or index[row.guid]
      or type(row.name)~="string" or row.name=="" or type(row.observedAt)~="number" or row.observedAt%1~=0
      or type(row.expiresAt)~="number" or row.expiresAt%1~=0
      or (row.status~="knight" and row.status~="non-knight" and row.status~="not-in-discord-server")
      or (row.rank~="Member" and row.rank~="Veteran" and row.rank~="Initiate") then return end
    index[row.guid]=row
  end
  if count==#s.rows then cache.standing={file=s,byGuid=index} end
end
function Desk.currentStanding(now)
  local s,q=OlympusKnightStanding,cache.source
  if not cache.standing or cache.standing.file~=s or type(q)~="table" or cache.error or cache.stale
    or type(s.revision)~="string" or #s.revision~=32 or not s.revision:match("^[0-9a-f]+$") or s.revision~=q.revision
    or q.guild~=s.guild or q.realm~=s.realm or s.snapshotAt~=cache.snapshot
    or type(s.snapshotAt)~="number" or s.snapshotAt%1~=0 or s.snapshotAt>now or s.snapshotAt+600<=now
    or not R.CurrentScope or not R.IsEnrolledPrimeGM then return end
  local ok,matched=pcall(function()
    local name,_,slot=GetGuildInfo("player")
    local actor=UnitGUID("player")
    if type(issecretvalue)=="function" and (issecretvalue(name) or issecretvalue(slot) or issecretvalue(actor)) then return false end
    local guild,realm=R.CurrentScope()
    return name==guild and slot==0 and guild==s.guild and realm==s.realm and actor==s.actorGuid
      and R.IsEnrolledPrimeGM(guild,realm,slot,actor)
  end)
  if ok and matched then return cache.standing.byGuid end
end
function Desk.standingFor(m,index,now)
  local row=index and index[m.guid]
  if not row or m.status~="verified" or m.historicalLinked or m.snapshotAt~=cache.snapshot
    or row.name~=m.name and row.name~=m.full or row.rank~=m.rank
    or row.observedAt<cache.snapshot or row.observedAt>now or row.expiresAt<=now
    or row.status=="knight" and now>=row.observedAt+300 then return end
  return row
end
function Desk.standingText(m)
  local row=m.knightStanding
  if not row then return end
  local current=row.status=="knight" and "Knight+" or row.status=="non-knight" and "Below Knight" or "Outside Asmongold Discord"
  local info=m.rank=="Veteran" and "Current standing only. Original promotion reason unknown."
    or "Only a fresh promotion check can authorize a rank change."
  return current.." on Discord · checked "..Age(row.observedAt).." ago. "..info
end
local function Reload()
  Desk.indexStanding()
  Desk.inactiveRows=nil
  local list, info = R.Members()
  -- The native Guild column and this fallback window share the same GUID/freshness rules.
  -- Older standalone installations without the optional module retain their existing display.
  if R.Verification and info and list and list[1] and list[1].statusReason == nil then
    info.verified, info.pending, info.unverified, info.unknown, info.stale = 0, 0, 0, 0, 0
    for _, m in ipairs(list or {}) do
      local ok, r = pcall(R.Verification, m.full, m.guid)
      m.verification = ok and type(r) == "table" and r or { status = "unknown", reason = "The current native roster could not be read." }
      m.status = m.verification.status
      m.statusDetail = m.verification.statusDetail or m.status
      m.statusReason, m.statusLabel = m.verification.reason, m.verification.label
      m.statusAt, m.snapshotAt = m.verification.at, m.verification.snapshotAt
      m.historicalLinked = m.verification.historicalLinked
      -- Preserve the actual native GUID even when a display classification is unknown.
      m.guid = m.guid or m.verification.guid
      info[m.status] = (info[m.status] or 0) + 1
      if m.status ~= "verified" then m.discord, m.display, m.discordId = nil, nil, nil end
    end
  end
  cache.list, cache.info = list or {}, info
  cache.paint=nil
  cache.loadedAt,cache.snapshotAt=nil,nil
  cache.hasHandle=false
  for _,m in ipairs(cache.list) do
    if m.discord and m.discord~="" then cache.hasHandle=true end
    if type(m.statusAt)=="number" and (not cache.loadedAt or m.statusAt<cache.loadedAt) then cache.loadedAt=m.statusAt end
    if type(m.snapshotAt)=="number" and (not cache.snapshotAt or m.snapshotAt<cache.snapshotAt) then cache.snapshotAt=m.snapshotAt end
  end
  cache.source,cache.error,cache.stale,cache.fetched,cache.snapshot=EvidenceStamp()
  cache.pendingRevision=Desk.pendingRevision()
end

local function Say(text)
  if DEFAULT_CHAT_FRAME then DEFAULT_CHAT_FRAME:AddMessage("Olympus Verify: " .. text) end
end

-- Display candidacy is an intersection with the existing launch projection, never a verification-label lookup.
-- The shared secure dispatcher independently rechecks the full native roster at the click.
local function PromotionCandidates()
  local model=OlympusVerifyRosterModel
  if model and type(model.Promotions)=="function" then
    local candidates, result=model.Promotions(cache.list, OlympusLaunch229, time())
    diagnostics=result
    return candidates, result.reason
  end
  diagnostics={byGuid={},byRow={},nativeInitiates=0,knownVerifiedInitiates=0,recommendations=0,ready=0,
    reason="Promotion diagnostics unavailable; no action is enabled."}
  return {},diagnostics.reason
end

local function Eligible(m, candidates)
  if type(m.guid)~="string" or candidates[m.guid]~=true then return false end
  local action=ActionFor(m)
  local scheme=OlympusVerifyNativeRanks and OlympusVerifyNativeRanks.Profile(action.rankProfile,action.rankSchemeDigest)
  if type(issecretvalue)=="function" then
    local ok,secret=pcall(issecretvalue,m.rank);if not ok or secret then return false end
    ok,secret=pcall(issecretvalue,m.rankIndex);if not ok or secret then return false end
  end
  return action.state=="ready" and scheme
    and type(m.rankIndex)=="number" and m.rankIndex==math.floor(m.rankIndex)
    and m.rankIndex>scheme.veteran and m.rankIndex<=scheme.initiate and m.rank==scheme.names[m.rankIndex+1] or false
end

local function CurrentRank()
  if type(view.rank)=="string" then return view.rank end
  local ranks = cache.info and cache.info.ranks or {}
  local r = ranks[view.rank]
  return r and r.rank or nil
end
local function CurrentClass()
  if type(view.class)=="string" then return view.class end
  local classes = cache.info and cache.info.classes or {}
  return classes[view.class]
end

local function readablePlayerGuid(value)
  local ok,valid=pcall(function()
    return not (type(issecretvalue)=="function" and issecretvalue(value)) and type(value)=="string"
      and #value<=40 and value:match("^Player%-%d+%-%x+$")~=nil
  end)
  return ok and valid==true
end
local function OnlineInitiates()
  return view.initiates and view.presence==2
end

local function Column(col)
  if col.key=="display" and OnlineInitiates() then return "reminder","Last reminder" end
  return col.key,col.text
end

local function ReminderResult(entry)
  if entry.observedAt then return "Verified",entry.verifiedAt or entry.observedAt end
  if entry.acknowledgedAt then return "Acknowledged",entry.acknowledgedAt end
  if entry.repliedAt then return "Replied",entry.repliedAt end
  if entry.failedAt then return "Failed",entry.failedAt end
  if entry.sentAt then return "Sent",entry.sentAt end
  return "Attempted",entry.at
end
local function ReminderWindow(entry)
  local deadline=entry.deadline
  if entry.observedAt then
    if not entry.verifiedAt then return "Verified (time unknown)" end
    local result=not deadline and "Verified" or entry.verifiedAt<entry.sentAt and "Verified before warning"
      or entry.verifiedAt<=deadline and "Verified in time" or "Verified after deadline"
    return result.." "..date("%d %b %H:%M",entry.verifiedAt)
  end
  if entry.membershipChanged then return "Membership changed, prior reminder retired" end
  if not deadline then return entry.sentAt and "No deadline" or "No confirmed send" end
  local label=entry.codeAt and "Verification attempted" or time()>=entry.sentAt+86400 and "Review expired"
    or time()<=deadline and "Open" or "Time up, check status"
  return label.." · due "..date("%d %b %H:%M",deadline)
end
local function IsSelected(m)
  return selected and m and m.guid==selected.guid and m.full==selected.full
end

-- The roster and the history dialog share one indexed snapshot. The core
-- rechecks the officer's scope before reusing a previously read revision.
local function ReadReminders()
  local events,reason,revision
  if R.ReminderHistory then
    events,reason,revision=R.ReminderHistory(nil,reminderLog and reminderLog.revision)
    if not events and not reason and reminderLog and revision==reminderLog.revision then return reminderLog end
  else reason="Reminder history is unavailable." end
  reminderLog={events=events or {},latest={},reason=reason,revision=revision}
  for _,entry in ipairs(reminderLog.events) do reminderLog.latest[entry.guid]=entry end
  return reminderLog
end
local function Visible(log)
  if cache.pendingRevision~=Desk.pendingRevision() then Reload() end
  if OnlineInitiates() and view.columns and view.columns.reminder and not log then log=ReadReminders() end
  if Desk.preset=="inactive" and OlympusVerifyWorkspace then
    local inactive=OlympusVerifyInactiveDesk
    Desk.inactiveOwner=nil
    if Desk.scopeChanged then
      Desk.inactiveRows,Desk.inactiveReason={},"The guild or officer changed. Choose Inactive again to review the current roster."
    elseif inactive and inactive.CandidatesForDesk then
      Desk.inactiveRows,Desk.inactiveReason,Desk.inactiveOwner=inactive.CandidatesForDesk(Desk.mode)
    else Desk.inactiveRows,Desk.inactiveReason=nil,"The native inactivity source is unavailable." end
    Desk.inactiveRows=Desk.inactiveRows or {}
  end
  local list = R.Filter(cache.list, {
    text = view.text,
    status = not STATUS_FILTERS[view.status][3] and STATUS_FILTERS[view.status][1] or nil,
    statusDetail = STATUS_FILTERS[view.status][3] and STATUS_FILTERS[view.status][1] or nil,
    rank = CurrentRank(),
    class = CurrentClass(),
    online = view.online or view.presence == 2, offline = view.presence == 3,
  })
  local candidates, why = PromotionCandidates()
  local filtered = {}
  local multi=view.multi
  local at=time()
  local standing=Desk.currentStanding(at)
  for _, m in ipairs(list) do
    local action=ActionFor(m)
    m.knightStanding=Desk.standingFor(m,standing,at)
    m.veteranOffer=m.status=="verified" and action.targetName=="Veteran"
      and (action.state=="guild_veteran" or Eligible(m,candidates))
    local function readiness(k)
      local kind=ACTION_FILTERS[k][1]
      return kind=="all" or kind=="ready" and Eligible(m,candidates)
      or kind=="not_ready" and not Eligible(m,candidates)
      or kind=="recommended" and action.historical==true
      or kind=="known_verified_initiate" and m.rankIndex==9 and m.status=="verified" and not m.historicalLinked
      or kind==action.state
    end
    local matches=readiness(view.action or 1)
    if multi.action then
      matches=false;for k in pairs(multi.action) do if readiness(k) then matches=true;break end end
    end
    if matches and multi.status then
      matches=false;for k in pairs(multi.status) do
        local s=STATUS_FILTERS[k]
        if (s[3] and m.statusDetail or m.status)==s[1] then matches=true;break end
      end
    end
    local promotionRow=Desk.preset~="promotions" or action.historical or action.state=="ready" or action.state=="guild_veteran"
      or action.state=="check" or action.state=="checking" or action.state=="recheck" or action.state=="pending"
      or m.rankIndex==9 and (m.status=="verified" and not m.historicalLinked or action.verificationHold)
    local readyInitiate=Desk.shortcut~="ready" or m.rankIndex==9 and m.status=="verified"
      and not m.historicalLinked and Eligible(m,candidates)
    if Desk.shortcut=="veteran" then
      promotionRow=m.veteranOffer or m.knightStanding and m.knightStanding.status=="knight"
    end
    if promotionRow and readyInitiate and (not view.initiates or m.rankIndex == 9) and matches
      and (not multi.rank or multi.rank[m.rank]) and (not multi.class or multi.class[m.class])
      and (not view.inactiveDays or m.online==false and type(m.days)=="number" and m.days>=view.inactiveDays)
      and (not Desk.inactiveRows or Desk.inactiveRows[m.guid] and Desk.inactiveRows[m.guid].name==m.full)
      and Desk.matches(m,log) then
      filtered[#filtered + 1] = m
    end
  end
  local reminders
  if OnlineInitiates() then
    reminders=(log or ReadReminders()).latest
  elseif view.sort=="reminder" then
    view.sort,view.desc="name",false
  end
  if not reminders and view.secondary=="reminder" then view.secondary=nil end
  if view.sort=="action" or view.sort=="reminder" or view.secondary=="action" or view.secondary=="reminder" then
    for _,m in ipairs(filtered) do
      local r=reminders and reminders[m.guid]
      m.reminderSort=r and select(2,ReminderResult(r))
      if Desk.shortcut=="veteran" then
        m.actionSort=m.veteranOffer and 1 or m.rank=="Veteran" and 3 or 2
      else m.actionSort=ACTION_ORDER[ActionFor(m).state] or 99 end
    end
  end
  return R.Sort(filtered,view.sort,view.desc,view.secondary,view.secondaryDesc),candidates,why,reminders
end

local LAST_SEEN={"Online","Offline <1 day","Offline 1-6 days","Offline 7-13 days","Offline 14-29 days","Offline 30+ days","Unknown"}
local SOURCE_AGE={"Under 10 minutes","10-59 minutes","1+ hours","Unknown"}
function Desk.value(key,m,log)
  if key=="rank" then return tostring(m.rankIndex),m.rank end
  if key=="class" then return m.class or "",className(m.class) end
  if key=="status" then return m.statusDetail or m.status or "",m.statusLabel or m.status end
  if key=="level" then return tostring(m.level or ""),tostring(m.level or "") end
  if key=="action" then
    if Desk.preset=="inactive" then return "removal","Eligible for removal review" end
    -- A held group includes many different causes. Do not name the whole
    -- group after the first visible character's particular instruction.
    local a=ActionFor(m);return a.state,a.state=="held" and "On hold" or a.label
  end
  if key=="seen" then
    local d=m.days
    local i=m.online and 1 or type(d)~="number" and 7 or d<1 and 2 or d<7 and 3 or d<14 and 4 or d<30 and 5 or 6
    return tostring(i),LAST_SEEN[i]
  end
  if key=="sourceAge" then
    local age=type(m.snapshotAt)=="number" and time()-m.snapshotAt
    local i=(not age or age<0) and 4 or age<600 and 1 or age<3600 and 2 or 3
    return tostring(i),SOURCE_AGE[i]
  end
  if key=="reminder" then
    local r=log and log.latest[m.guid]
    local result=r and ReminderResult(r) or "None"
    return result,result
  end
  local value=m[key]
  return value or "",value and (key=="discord" and "@"..value or value) or "(blank)"
end
function Desk.matches(m,log)
  for key,choices in pairs(view.columns or {}) do
    if not choices[Desk.value(key,m,log)] then return false end
  end
  return true
end
function Desk.clearPicked()
  Desk.picked={}
  Desk.checkedOnly=false
end
-- A header replaces the older shortcut predicate for the same dimension.
-- Verification and native rank both participate in the verified-Initiates shortcut.
function Desk.editColumn(key)
  if key=="rank" then view.rank,view.initiates,view.multi.rank=0,false,nil
  elseif key=="class" then view.class,view.multi.class=0,nil
  elseif key=="status" then view.status,view.multi.status=1,nil
  elseif key=="seen" then view.presence,view.online,view.inactiveDays=1,false,nil
  elseif key=="action" then view.action,view.multi.action=1,nil end
  if key=="rank" or key=="status" then
    if view.action==4 then view.action=1 end
    if view.multi.action then view.multi.action[4]=nil;if not next(view.multi.action) then view.multi.action=nil end end
  end
  if not OnlineInitiates() then view.columns.reminder=nil end
  Desk.clearPicked()
end
function Desk.scope()
  if Desk.preset=="inactive" and OlympusVerifyWorkspace then
    local owner=Desk.inactiveOwner
    if owner then
      return table.concat({owner.guild,owner.realm,owner.actor,tostring(owner.rank),owner.observer or ""},"\031")
    end
    return nil
  end
  if not R.CurrentScope or not UnitGUID then return nil end
  local ok,scope=pcall(function()
    local guild,realm=R.CurrentScope()
    local guid=UnitGUID("player")
    if type(guild)=="string" and guild~="" and type(realm)=="string" and realm~="" and readablePlayerGuid(guid) then
      return guild.."\031"..realm.."\031"..guid
    end
  end)
  return ok and scope or nil
end
function Desk.target(m,candidates)
  if not m or not readablePlayerGuid(m.guid) or type(m.full)~="string" or m.full=="" then return end
  if Desk.preset=="inactive" then
    local row=Desk.inactiveRows and Desk.inactiveRows[m.guid]
    return row and row.name==m.full
  end
  return Eligible(m,candidates)
end
function Desk.pick(m)
  local scope=Desk.scope()
  if not scope or not cache.paint or InCombatLockdown()~=false then return end
  if Desk.selectedScope~=scope then Desk.clearPicked();Desk.selectedScope=scope;return end
  if not Desk.target(m,cache.paint.candidates) then return end
  Desk.picked[m.guid]=not Desk.picked[m.guid] and {name=m.full,slot=m.rankIndex} or nil
  -- Unchecking the last row means nobody. Only an explicit reset restores the whole filtered list.
  Desk.checkedOnly=true
  W.Refresh()
end
function Desk.filterKey()
  local pieces={}
  for _,key in ipairs({"text","status","rank","class","presence","action","initiates","inactiveDays","online"}) do
    local v=tostring(view[key]);pieces[#pieces+1]=#v..":"..v
  end
  for _,sets in ipairs({view.multi,view.columns}) do
    local values={}
    for key,choices in pairs(sets or {}) do for v in pairs(choices) do
      local value=tostring(v);values[#values+1]=key..":"..#value..":"..value
    end end
    table.sort(values);pieces[#pieces+1]=table.concat(values,"|")
  end
  return table.concat(pieces,"\030")
end
-- Retain the exact displayed names, ranks and ordering until the officer opens
-- their review. A changed filter or expired selection cannot silently widen it.
function Desk.queues(list,candidates,scope,filter)
  local lanes={Member={},Veteran={},guildVeterans=0,Remove={},checked=0,eligible=false,scope=scope,filter=filter,mode=Desk.mode,preset=Desk.preset}
  local previous=Desk.selectedScope==scope and Desk.picked or {}
  Desk.selectedScope,Desk.picked=scope,{}
  if not scope then return lanes end
  local launch=OlympusLaunch229
  for _,m in ipairs(list) do
    if Desk.preset~="inactive" and ActionFor(m).state=="guild_veteran" then
      lanes.guildVeterans=lanes.guildVeterans+1
    end
    if (Desk.preset=="inactive" or candidates[m.guid]) and Desk.target(m,candidates) then
      lanes.eligible=true
      local picked=previous[m.guid]
      local named=picked and picked.name==m.full and picked.slot==m.rankIndex
      if named then Desk.picked[m.guid]=picked;lanes.checked=lanes.checked+1 end
      local lane
      if Desk.preset=="inactive" then lane="Remove"
      elseif launch and type(launch.PromotionLane)=="function" then
        local action=ActionFor(m)
        local scheme=OlympusVerifyNativeRanks.Profile(action.rankProfile,action.rankSchemeDigest)
        lane=launch.PromotionLane(m.rankIndex,action.targetName,scheme)
      end
      if lane and (named or not Desk.checkedOnly and lane~="Remove") then
        local rows=lanes[lane]
        rows[#rows+1]={guid=m.guid,name=m.full,slot=m.rankIndex,
          deadline=lane=="Remove" and Desk.inactiveRows[m.guid].deadline or nil}
      end
    end
  end
  return lanes
end
function Desk.review(lane)
  if InCombatLockdown()~=false or not frame or not frame:IsShown() then return end
  local before=Desk.paintedQueues
  if not before or not before[lane] or #before[lane]==0 then return end
  Reload();W.Refresh()
  local fresh=Desk.paintedQueues
  local chosen=fresh[lane]
  local same=fresh.scope==before.scope and fresh.filter==before.filter and fresh.preset==before.preset
    and fresh.mode==before.mode and #chosen==#before[lane]
  for i,m in ipairs(chosen) do
    local old=before[lane][i]
    if not old or old.guid~=m.guid or old.name~=m.name or old.slot~=m.slot or old.deadline~=m.deadline then same=false;break end
  end
  if not same then Say("The roster or selection changed. Check the updated list and click again.");return end
  local fn
  if lane=="Remove" then fn=OlympusVerifyInactiveDesk and OlympusVerifyInactiveDesk.ReviewDeskSelection
  else fn=OlympusLaunch229 and OlympusLaunch229.ReviewDeskPromotions end
  if type(fn)~="function" then Say("The named action review is unavailable.");return end
  local ok,why
  if lane=="Remove" then ok,why=fn(chosen,Desk.mode,Desk.inactiveOwner)
  else ok,why=fn(chosen,lane) end
  if not ok then Say(why or "The review could not validate the selected members.") end
end

local function PromotionTarget(guid)
  if Desk.preset=="inactive" then return end
  -- Rebuild the filtered view at the hardware boundary: recycled/hidden/stale rows cannot supply a target.
  local list, candidates, why = Visible()
  for _, m in ipairs(list) do
    if (not guid or m.guid == guid) and Eligible(m, candidates) then
      return m.guid
    end
  end
  Say(why or "No fresh promotion is ready in this filtered view.")
end
local function BindPromotion(button,resolver)
  local launch=OlympusLaunch229
  if type(launch)=="table" and type(launch.BindPromotionButton)=="function" then
    launch.BindPromotionButton(button,resolver,function() Reload();W.Refresh() end)
  else button:SetEnabled(false) end
end

-- ---------------------------------------------------------------- drawing
local function DetailLines(m)
  local action=ActionFor(m)
  return {
    string.format("%s | Level %s %s | Native rank %s (slot %s) | %s", Clean(m.full or m.name),tostring(m.level),className(m.class),Clean(m.rank),tostring(m.rankIndex),m.online and "online" or "offline"),
    "Verification: "..Clean(m.statusLabel or m.status).." ["..Clean(m.statusDetail or m.status).."]",
    Clean(m.statusReason or m.verification and m.verification.reason or "No current verification evidence is available."),
    "Server list queried: "..Stamp(m.statusAt).." ("..Age(m.statusAt).."); native roster observed: "..Stamp(m.snapshotAt).." ("..Age(m.snapshotAt)..")",
    "Native GUID: "..Clean(m.guid or "unavailable")..(m.discord and " | Known Discord: @"..Clean(m.discord) or " | No current Discord name supplied"),
    Desk.standingText(m) or ("Promotion readiness: "..Clean(action.label or action.state)..". "..Clean(action.reason or diagnostics.reason)),
    action.historical and ("Dated discovery target: "..Clean(action.historicalTargetName)..". This historical row does not renew action freshness.") or "No supported promotion was recorded in the dated discovery for this GUID.",
    action.verificationHold and "Promotion needs a separate current eligibility check after verification."
      or "Next step: "..(NEXT_STEP[m.statusDetail] or NEXT_STEP[m.status] or NEXT_STEP.unknown),
  }
end
local function ShowDetail(m, visible, log)
  if not detailText then return end
  if W.noteButton then
    local previous=W.noteButton.member
    W.noteButton.member=visible and m or nil
    W.noteButton:SetEnabled(W.noteButton.member~=nil)
    if GameTooltip and GameTooltip.IsOwned and GameTooltip:IsOwned(W.noteButton) then
      if previous==W.noteButton.member and previous then W.noteButton:GetScript("OnEnter")(W.noteButton)
      else HideTip() end
    end
  end
  if W.reminderButton then
    local allowed,reason,prior
    if visible and m and m.status=="pending" then
      reason="Verification unresolved. No reminder will be sent."
    elseif visible and m and m.guid and R.ReminderEligibility and R.SendInitiateReminder then
      allowed,reason,prior=R.ReminderEligibility(m.full,m.guid)
    end
    W.reminderButton.target=allowed and m or nil
    SetButtonText(W.reminderButton,allowed and prior and prior>0 and "Send 1-hour warning" or "Whisper reminder")
    W.reminderButton:SetEnabled(allowed==true)
    local entry=m and log and log.latest[m.guid]
    local last=(log and log.reason) or "No tracked reminder."
    if entry then
      local result,at=ReminderResult(entry)
      last=(entry.sentCount or (entry.sentAt and 1 or 0)).." sent · "..result.." "..date("%d %b %H:%M",at).."\n"..ReminderWindow(entry)
    end
    W.reminderDetail:SetText(m and (last.."\n"..(allowed and ("Ready to whisper "..Clean(m.name)..".") or reason or "Select a visible online Initiate.")) or "Select an online Initiate to check reminder eligibility.")
  end
  if not m then detailText:SetText(GREY.."Select a character to view their verification, promotion eligibility and reminder history.|r"); return end
  if OlympusVerifyWorkspace and not W.showSources then
    local action=ActionFor(m)
    local identity=Clean(m.full or m.name)..(m.discord and ("   @"..Clean(m.discord)) or "")
    local facts=Clean(m.rank).."   ·   "..className(m.class).."   ·   "..seenText(m)
    local lines={GOLD..identity.."|r",facts,
      "Verification: "..Clean(m.statusLabel or m.status), "Promotion: "..Clean(action.label or action.state)}
    if Desk.preset=="inactive" then
      lines[4]="Removal: "..(visible and "eligible for named review." or "outside this filter.")
      lines[#lines+1]="Tick eligible rows and choose Review removals. Each removal has a separate named button."
    elseif action.state=="guild_veteran" then
      lines[#lines+1]=Clean(action.reason)
    elseif not action.verificationHold then
      lines[#lines+1]=NEXT_STEP[m.statusDetail] or NEXT_STEP[m.status] or NEXT_STEP.unknown
    end
    if Desk.preset~="inactive" and m.knightStanding then lines[#lines+1]=Desk.standingText(m) end
    if m.status=="verified" and not m.discord then lines[#lines+1]="Discord handle unavailable. Sync loads the latest available Watcher file." end
    if Desk.preset~="inactive" and action.reason and (m.rankIndex==9 or action.state=="ready" or action.state=="pending") then
      lines[#lines+1]=Clean(action.reason)
    end
    detailText:SetText(table.concat(lines,"\n"));return
  end
  local lines=DetailLines(m)
  local journal=OlympusVerifyGuildJournal
  local first=journal and m.guid and journal.FirstSeen(m.guid)
  if first then lines[#lines+1]="First seen on this officer's roster: "..Stamp(first)..". Guild activity lists joins recorded by WoW." end
  local joined=journal and journal.LatestJoin(m.full)
  if joined then lines[#lines+1]="Latest native join under this exact name: approximately "..Stamp(joined) end
  detailText:SetText(WHITE..table.concat(lines,"\n").."|r")
end
local function RowTip(r)
  local m=r.member
  if not m then return end
  local lines=DetailLines(m)
  lines[#lines+1]="Select this row to keep these details visible."
  if OnlineInitiates() then lines[#lines+1]="Select a character to see their reminder history and whisper eligibility."
  elseif m.status=="unverified" and m.online then lines[#lines+1]="Click the verification cell to open one editable reminder; it does not send it." end
  Tip(r,m.full or m.name,lines)
end
local function CopyTable()
  CloseMenu()
  local list=Visible()
  local lines={"Character\tLevel\tClass\tNative rank\tVerification\tDetail code\tReason\tKnown Discord\tList queried\tRoster observed\tReadiness\tReadiness reason"}
  local bytes,included=#lines[1],0
  for _,m in ipairs(list) do
    local a=ActionFor(m)
    local values={m.full or m.name,m.level,className(m.class),m.rank,m.statusLabel or m.status,m.statusDetail or m.status,
      m.statusReason or m.verification and m.verification.reason,m.discord,Stamp(m.statusAt),Stamp(m.snapshotAt),a.label,a.reason}
    local cells={};for i=1,12 do cells[i]=Clean(values[i]) end
    local line=table.concat(cells,"\t")
    if bytes+#line+1>524288 then break end
    lines[#lines+1]=line;bytes=bytes+#line+1;included=included+1
  end
  if not copyBox then
    local f=CreateFrame("Frame","OlympusVerifyRosterCopy",frame,BACKDROP_TEMPLATE)
    f:SetSize(900,300);f:SetPoint("CENTER",frame,"CENTER",0,0);f:SetFrameStrata("FULLSCREEN_DIALOG")
    if f.SetBackdrop then f:SetBackdrop(PANEL_BACKDROP);f:SetBackdropColor(C.bg[1],C.bg[2],C.bg[3],1) end
    f.title=Label(f,"GameFontNormalSmall","",18,-18,850)
    local box=CreateFrame("EditBox",nil,f,BACKDROP_TEMPLATE)
    box:SetSize(854,218);box:SetPoint("TOPLEFT",f,"TOPLEFT",22,-48);box:SetMultiLine(true);box:SetAutoFocus(false)
    box:SetMaxLetters(524288);box:SetFontObject(ChatFontNormal or GameFontHighlightSmall)
    box:SetScript("OnEscapePressed",function() f:Hide() end)
    f.input=box
    local close=CreateFrame("Button",nil,f,"UIPanelCloseButton");close:SetPoint("TOPRIGHT",f,"TOPRIGHT",-4,-4)
    close:SetScript("OnClick",function() f:Hide() end)
    if type(UISpecialFrames)=="table" then table.insert(UISpecialFrames,"OlympusVerifyRosterCopy") end
    copyBox=f;W.copyBox=f
  end
  copyBox.title:SetText(string.format("Table: %d of %d filtered rows%s. Ctrl+A, Ctrl+C to copy; Escape closes.",included,#list,included<#list and " (size limit)" or ""))
  copyBox.input:SetText(table.concat(lines,"\n"));copyBox:Show();copyBox.input:SetFocus();copyBox.input:HighlightText()
end
local function RefreshHistory(log)
  if not historyBox or not historyBox:IsShown() then return end
  log=log or ReadReminders()
  local query=string.lower(historyBox.search:GetText() or "")
  if historyBox.log~=log or historyBox.query~=query then
    local matches={}
    for i=#log.events,1,-1 do
      local event=log.events[i]
      if string.find(string.lower(event.name),query,1,true) then matches[#matches+1]=event end
    end
    historyBox.log,historyBox.query,historyBox.matches=log,query,matches
    historyBox.drawnPage=nil
  end
  local matches=historyBox.matches
  local pages=math.max(1,math.ceil(#matches/10))
  local page=math.min(historyBox.page,pages)
  if historyBox.drawnPage==page and historyBox.drawnAt==time() then return end
  historyBox.drawnAt=time()
  historyBox.drawnPage=page
  historyBox.page=page
  for i,row in ipairs(historyBox.rows) do
    local event=matches[(page-1)*10+i]
    if event then
      row[1]:SetText(Clean(event.name))
      row[2]:SetText(Clean(event.officer))
      row[3]:SetText(date("%Y-%m-%d %H:%M:%S",event.at))
      row[4]:SetText(event.sentAt and date("%Y-%m-%d %H:%M:%S",event.sentAt) or (event.failedAt and "Failed" or "Unconfirmed"))
      row[5]:SetText(event.acknowledgedAt and date("%Y-%m-%d %H:%M:%S",event.acknowledgedAt) or "—")
      local reply=event.repliedAt or event.acknowledgedAt
      row[6]:SetText(string.format("%d sent to date   ·   %s   ·   %s",event.sentCount or (event.sentAt and 1 or 0),
        reply and ("First reply "..date("%Y-%m-%d %H:%M:%S",reply)) or "No reply recorded",ReminderWindow(event)))
    else for _,cell in ipairs(row) do cell:SetText("") end end
  end
  historyBox.count:SetText(log.reason or string.format("%d recorded attempts  /  Page %d of %d",#matches,page,pages))
  historyBox.prev:SetEnabled(page>1)
  historyBox.next:SetEnabled(page<pages)
end
local function OpenHistory()
  CloseMenu()
  if not historyBox then
    local f=CreateFrame("Frame","OlympusVerifyWhisperHistory",frame,BACKDROP_TEMPLATE)
    f:SetSize(820,520)
    f:SetPoint("CENTER",frame,"CENTER",0,0)
    f:SetFrameStrata("FULLSCREEN_DIALOG")
    f:EnableMouse(true)
    if f.SetBackdrop then f:SetBackdrop(PANEL_BACKDROP);f:SetBackdropColor(C.bg[1],C.bg[2],C.bg[3],1) end
    Label(f,"GameFontNormal","Whisper history",20,-18,720)
    Label(f,"GameFontDisableSmall","Local times. Sent = WoW echo. First reply within 24h. Acknowledged = GOT IT. No read receipts or automatic removals.",20,-44,778)
    if OlympusVerifyWorkspace then
      f.review=Button(f,"Review overdue warnings",211,24,function()
        if InCombatLockdown()~=false then return end
        f:Hide();Desk.scopeChanged=nil;W.Show(nil,"reminded")
      end,"Review overdue warnings","Review Initiates who are still unverified on a fresh roster after a confirmed one-hour warning. No automatic removals.")
      f.review:SetPoint("TOPRIGHT",f,"TOPRIGHT",-28,-69)
    end
    Label(f,"GameFontHighlightSmall","Find character",20,-77,110)
    local searchBox=CreateFrame("EditBox",nil,f,BACKDROP_TEMPLATE)
    searchBox:SetSize(392,24)
    searchBox:SetPoint("TOPLEFT",f,"TOPLEFT",126,-69)
    if searchBox.SetBackdrop then searchBox:SetBackdrop(CHIP_BACKDROP);searchBox:SetBackdropColor(0.04,0.045,0.06,1) end
    searchBox:SetFontObject(ChatFontNormal or GameFontHighlightSmall)
    searchBox:SetTextInsets(8,8,0,0)
    searchBox:SetMaxLetters(100)
    searchBox:SetAutoFocus(false)
    searchBox:SetScript("OnEscapePressed",function() f:Hide() end)
    searchBox:SetScript("OnEnterPressed",function(self) self:ClearFocus() end)
    searchBox:SetScript("OnTextChanged",function() f.page=1;RefreshHistory() end)
    f.search=searchBox
    local titles={"Character","Officer","Attempt","Sent","Acknowledged"}
    local xs={20,205,363,515,663}
    local widths={179,152,146,142,143}
    f.rows={}
    for j,title in ipairs(titles) do Label(f,"GameFontNormalSmall",title,xs[j],-104,widths[j]) end
    for i=1,10 do
      f.rows[i]={}
      local y=-128-(i-1)*34
      for j,x in ipairs(xs) do f.rows[i][j]=Label(f,"GameFontHighlightSmall","",x,y,widths[j]) end
      f.rows[i][6]=Label(f,"GameFontDisableSmall","",20,y-14,778)
    end
    f.count=Label(f,"GameFontDisableSmall","",20,-480,440)
    f.prev=Button(f,"Previous",95,24,function() f.page=math.max(1,f.page-1);RefreshHistory() end)
    f.prev:SetPoint("BOTTOMRIGHT",f,"BOTTOMRIGHT",-120,22)
    f.next=Button(f,"Next",88,24,function() f.page=f.page+1;RefreshHistory() end)
    f.next:SetPoint("LEFT",f.prev,"RIGHT",6,0)
    local close=CreateFrame("Button",nil,f,"UIPanelCloseButton")
    close:SetPoint("TOPRIGHT",f,"TOPRIGHT",-4,-4)
    close:SetScript("OnClick",function() f:Hide() end)
    f:SetScript("OnHide",function() f.log,f.query,f.matches,f.drawnPage=nil,nil,nil,nil end)
    if type(UISpecialFrames)=="table" then table.insert(UISpecialFrames,"OlympusVerifyWhisperHistory") end
    historyBox=f;W.historyBox=f
  end
  historyBox.page=1
  historyBox.search:SetText("")
  historyBox:Show()
  RefreshHistory()
end
local function SourceLines()
  return { diagnostics.reason or "No supported last-loaded projection is available.",
    string.format("Loaded pages: %d; expired pages: %d; source holds: %d; risk-review rows: %d",diagnostics.pageCount or 0,diagnostics.stalePages or 0,diagnostics.sourceHeld or 0,diagnostics.riskReview or 0),
    "Refresh view rereads native rows and evidence already loaded into this session. It cannot observe the Watcher's current process or read a changed disk file.",
    "Linked (prior record): earlier exact link needs current-proof review. Linked (dated): exact link in expired evidence. Link needs review: server account/identity checks were unconfirmed; no specific failed check is exposed.",
    "Potential Initiates and signed action readiness are separate. Original expiry, native and pending-attempt guards remain." }
end

function W.Refresh(scrolling)
  if not frame or not frame:IsShown() or InCombatLockdown and InCombatLockdown() then return end
  local q,err,stale,fetched,snapshot=EvidenceStamp()
  if q~=cache.source or err~=cache.error or stale~=cache.stale or fetched~=cache.fetched or snapshot~=cache.snapshot
    or cache.pendingRevision~=Desk.pendingRevision() then Reload() end
  local now=time()
  local list,candidates,why,reminders,log
  -- Wheel and slider movement only change the visible slice. Every action and each new
  -- clock second gets fresh eligibility; a native reload also invalidates the projection.
  local last=scrolling==true and cache.paint
  if last and last.at==now then
    list,candidates,why,reminders,log=last.list,last.candidates,last.why,last.reminders,last.log
  else
    if OnlineInitiates() or selected or historyBox and historyBox:IsShown() then log=ReadReminders() end
    list,candidates,why,reminders=Visible(log)
    cache.paint={at=now,list=list,candidates=candidates,why=why,reminders=reminders,log=log}
  end
  local info = cache.info or {}
  local checked=0
  if W.memberQueue then
    local scope=Desk.scope()
    local baseline=Desk.preset=="inactive" and "inactiveScopeBaseline" or "scopeBaseline"
    if Desk[baseline] and scope and Desk[baseline]~=scope then
      Desk.mode="policy";Desk.clearPicked();Desk.inactiveRows=nil
      if Desk.preset=="inactive" then
        Desk.scopeChanged=true;Desk[baseline]=scope;return W.Refresh()
      end
    end
    if scope then Desk[baseline]=scope end
    local signature=Desk.filterKey()
    if signature~=Desk.lastFilter then Desk.clearPicked();Desk.lastFilter=signature end
    local lanes=cache.paint.lanes
    if not lanes or lanes.scope~=scope or lanes.filter~=signature or lanes.mode~=Desk.mode or lanes.preset~=Desk.preset then
      lanes=Desk.queues(list,candidates,scope,signature)
      cache.paint.lanes=lanes
    end
    checked=lanes.checked
    Desk.paintedQueues=lanes
    local inactive=Desk.preset=="inactive"
    W.memberQueue:SetShown(not inactive);W.veteranQueue:SetShown(not inactive);W.removalQueue:SetShown(inactive)
    SetButtonText(W.memberQueue,"Promote to Member ("..#lanes.Member..")")
    local viaGuild=#lanes.Veteran==0 and lanes.guildVeterans>0
    SetButtonText(W.veteranQueue,viaGuild and ("Veteran via Guild ("..lanes.guildVeterans..")") or ("Promote to Veteran ("..#lanes.Veteran..")"))
    SetButtonText(W.removalQueue,(Desk.mode=="reminded" and "Review overdue (" or "Remove inactive (")..#lanes.Remove..")")
    W.memberQueue:SetEnabled(#lanes.Member>0);W.veteranQueue:SetEnabled(#lanes.Veteran>0 or viaGuild)
    W.removalQueue:SetEnabled(#lanes.Remove>0)
    W.clearSelection:SetEnabled(Desk.checkedOnly)
    SetButtonText(W.clearSelection,inactive and "Clear selection" or "Use all shown")
    W.selectEligible:SetEnabled(lanes.eligible)
    W.modeButton:SetShown(Desk.preset=="inactive")
    W.checkAllVeteransButton:SetShown(Desk.preset~="inactive")
    SetButtonText(W.checkAllVeteransButton,(Desk.shortcut=="veteran" and GOLD or WHITE).."Veteran review|r")
    SetButtonText(W.readyInitiatesButton,(Desk.shortcut=="ready" and GOLD or WHITE).."Ready Initiates|r")
    SetButtonText(W.inactiveInitiatesButton,(Desk.shortcut=="week" and GOLD or WHITE).."Inactive Initiates (7d+)|r")
    SetButtonText(W.modeButton,Desk.mode=="reminded" and "1-hour warnings v" or Desk.mode=="initiate7" and "Initiates 7d+ v" or "Level policy v")
  end
  local selectedShown=false
  local maxOffset = math.max(0, #list - ROWS)
  if offset > maxOffset then offset = maxOffset end
  if offset < 0 then offset = 0 end
  if W.scroll then
    W.settingScroll=true
    W.scroll:SetMinMaxValues(0,math.max(1,maxOffset));W.scroll:SetValue(offset)
    W.scroll:SetShown(maxOffset>0)
    W.settingScroll=false
  end
  for i = 1, ROWS do
    local r, m = rows[i], list[offset + i]
    if m then
      r.member = m
      if r.pick then
        r.pick:SetEnabled(Desk.selectedScope~=nil and Desk.target(m,candidates) or false)
        r.pick:SetChecked(Desk.picked[m.guid]~=nil)
      end
      local highlighted=IsSelected(m) and true or false
      r.selection:SetShown(highlighted)
      if highlighted then selectedShown=true end
      r.cells.name:SetText(classColor(m.class) .. trunc(m.name, 26) .. "|r")
      r.cells.level:SetText(WHITE .. tostring(m.level or "") .. "|r")
      r.cells.rank:SetText(WHITE .. trunc(m.rank, 16) .. "|r")
      r.cells.class:SetText(classColor(m.class)..trunc(className(m.class),11).."|r")
      local color = m.historicalLinked == true and YELLOW or m.status == "verified" and GREEN or m.status == "unverified" and RED
        or (m.status == "stale" or m.status == "pending") and YELLOW or GREY
      r.cells.status:SetText(m.statusLabel and (color .. m.statusLabel .. "|r") or STATUS_TEXT[m.status] or m.status)
      if r.remind then r.remind.member = m; r.remind:SetShown(not reminders and m.status == "unverified" and m.online) end
      r.cells.discord:SetText(m.discord and (WHITE .. trunc("@" .. m.discord, 20) .. "|r") or (m.status == "verified" and (GREY .. "linked|r") or ""))
      if reminders then
        local entry=reminders[m.guid]
        local last=log.reason and "Unavailable" or "—"
        if entry then
          local status,at=ReminderResult(entry)
          if status=="Acknowledged" then status="Ack" elseif status=="Attempted" then status="Tried" end
          last=(entry.sentCount and (entry.sentCount.." · ") or "")..status.." "..date("%d %b %H:%M",at)
        end
        r.cells.display:SetText(last)
      else r.cells.display:SetText(m.display and (WHITE .. trunc(m.display, 18) .. "|r") or "") end
      r.cells.seen:SetText(seenText(m))
      r.cells.sourceAge:SetText(GREY..Age(m.snapshotAt).."|r")
      local action=ActionFor(m)
      local check=action.state=="recheck" and diagnostics.current and diagnostics.current.identity and diagnostics.current.identity.primeInitiates
      if m.knightStanding and m.knightStanding.status=="knight" then
        r.cells.status:SetText(GREEN.."Verified · Knight+|r")
      end
      r.cells.action:SetText((check or Eligible(m,candidates)) and "" or (action.state=="guild_veteran" and GOLD or GREY)..trunc(action.label or action.state,28).."|r")
      if m.knightStanding and not check and not Eligible(m,candidates) and not m.veteranOffer then
        local value=m.knightStanding.status
        if m.rank=="Veteran" then
          r.cells.action:SetText(value=="knight" and GOLD.."Veteran · Knight+|r" or GREY.."Already Veteran|r")
        elseif action.state=="check" or action.state=="checking" then
          r.cells.action:SetText(value=="knight" and GOLD.."Knight+ · awaiting check|r"
            or value=="non-knight" and GREY.."Below Knight|r" or GREY.."Outside Discord|r")
        end
      end
      if Desk.preset=="inactive" then
        local evidence=Desk.inactiveRows and Desk.inactiveRows[m.guid]
        r.cells.action:SetText(evidence and evidence.deadline and ("Due "..date("%d %b %H:%M",evidence.deadline)) or evidence and evidence.days and evidence.need and
          string.format("%dd offline / %dd required",evidence.days,evidence.need) or "Eligible for review")
      end
      r.check:SetShown(Desk.preset~="inactive" and check==true)
      if check then SetButtonText(r.check,"Recheck next step") end
      r.promote.member = m
      SetButtonText(r.promote,action.targetName and ("Promote to "..(action.nextRank or action.targetName)) or "Promote")
      r.promote:SetShown(Desk.preset~="inactive" and Eligible(m, candidates))
      r:Show()
    else
      r.member = nil
      if r.remind then r.remind.member = nil; r.remind:Hide() end
      r.promote.member = nil; r.promote:Hide(); r.check:Hide()
      r:Hide()
    end
  end
  for _, hdr in ipairs(headers) do
    local key,title=Column(hdr.col)
    if key=="action" and Desk.preset=="inactive" then title="Removal" end
    if hdr.filter then SetButtonText(hdr.filter,view.columns and view.columns[key] and GOLD.."*".."|r" or "v") end
    local arrow = (view.sort == key) and (view.desc and " v" or " ^") or ""
    SetButtonText(hdr, (view.sort == key and GOLD or GREY) .. title .. arrow .. "|r")
  end
  local shown=#list
  summary:SetText(string.format("%s%d members|r  %s%d verified|r  %s%d not verified|r  %s%d pending/held|r  %s%d review/unknown|r  %s%d stale|r",
    WHITE,info.total or 0,GREEN,info.verified or 0,RED,info.unverified or 0,YELLOW,info.pending or 0,GREY,info.unknown or 0,YELLOW,info.stale or 0))
  local loadedAt,snapshotAt=cache.loadedAt,cache.snapshotAt
  local sync=OlympusVerifyAutoSync and OlympusVerifyAutoSync.Status and OlympusVerifyAutoSync.Status()
  if OlympusVerifyWorkspace and OlympusVerifyWorkspace.UpdateSyncGuidance then OlympusVerifyWorkspace.UpdateSyncGuidance(sync) end
  snapshotText:SetText(GREY.."Local Sync request: "..Stamp(sync and sync.lastRequestedAt).." | Loaded server query: "..Stamp(loadedAt).." ("..Age(loadedAt)..") | Server roster: "..Stamp(snapshotAt).." ("..Age(snapshotAt)..")|r")
  local namesHint
  if not info.hasNames or (info.verified or 0)>0 and not cache.hasHandle then
    namesHint="Discord handles unavailable. Use Sync to load the latest list. If handles stay missing, check the Watcher is running and up to date."
  elseif W.showSources then
    namesHint="Refresh view uses the roster and file already loaded. Sync loads the latest available Watcher file."
  end
  footer:SetText(GREY..string.format("%d of %d members%s",shown,info.total or 0,
    #list>ROWS and string.format("   ·   Rows %d–%d",offset+1,math.min(#list,offset+ROWS)) or "")
    ..(namesHint and ("   ·   "..namesHint) or "").."|r")
  SetButtonText(statusBtn,STATUS_FILTERS[view.status][2].." v")
  SetButtonText(rankBtn,(CurrentRank() or "All ranks").." v")
  SetButtonText(classBtn,(CurrentClass() and className(CurrentClass()) or "All classes").." v")
  SetButtonText(onlineBtn,PRESENCE_FILTERS[view.presence or 1].." v")
  SetButtonText(W.onlineInitiatesButton,(OnlineInitiates() and GOLD or WHITE).."Online Initiates|r")
  SetButtonText(actionFilterBtn,ACTION_FILTERS[view.action or 1][2].." v")
  for field,set in pairs(view.multi) do
    local button=({status=statusBtn,rank=rankBtn,class=classBtn,presence=onlineBtn,action=actionFilterBtn})[field]
    local n=0;for _ in pairs(set) do n=n+1 end
    if button then SetButtonText(button,n.." selected · "..field.." v") end
  end
  SetButtonText(initiateBtn,(view.initiates and GOLD or WHITE).."Initiates|r")
  SetButtonText(readyBtn,(view.initiates and view.status==2 and view.action==4 and GOLD or WHITE).."Verified Initiates|r")
  local readyCount=0
  for _,m in ipairs(list) do if Eligible(m,candidates) then readyCount=readyCount+1 end end
  local actionTitle=not diagnostics.queueAvailable and "Promote: unavailable"
    or readyCount>0 and string.format("Promote next (%d)",readyCount)
    or (diagnostics.ready or 0)>0 and "Ready outside filters"
    or diagnostics.state=="guild_veteran" and "Veteran via Guild"
    or diagnostics.state=="pending" and "Promote: awaiting read"
    or diagnostics.state=="held" and "Promote: held"
    or diagnostics.state=="expired" and "Promote: stale"
    or "Promote: none ready"
  SetButtonText(nextBtn,actionTitle);nextBtn:SetEnabled(readyCount>0)
  local loaded=diagnostics.queueAvailable and tostring(diagnostics.recommendations or 0) or "unavailable"
  local sweep=diagnostics.backgroundChecks
  local progress=sweep and string.format("Auto-check %d/%d | %d waiting | %d held or expired | Requested %s",sweep.checked,sweep.total,sweep.pending,sweep.held,Stamp(sweep.observedAt))
    or "Auto-check waits for a complete roster export"
  queueSummary:SetText(WHITE..progress.."\n"..string.format("Native Initiates: %d | Verified Initiates: %d potential | Signed recommendations: %s | Actionable: %d total / %d shown | Source holds: %d | Risk review: %d",
    diagnostics.nativeInitiates or 0,diagnostics.knownVerifiedInitiates or 0,loaded,diagnostics.ready or 0,readyCount,diagnostics.sourceHeld or 0,diagnostics.riskReview or 0).."|r")
  local explanation=diagnostics.reason or why or "No signed recommendation is available."
  if shown==0 then
    local empty=view.action==2 and "No actionable signed promotions match these filters. "
      or view.initiates and view.status==2 and view.action==4 and "No current verified Initiates match these filters. A saved whisper can still be pending. Clear filters to see the native rank and verification state. "
      or "No members match these filters. "
    explanation=empty..explanation
  end
  actionInfo:SetText(GREY..explanation.."|r")
  W.sourceExplanation=explanation
  if W.emptyMessage then
    W.emptyMessage:SetShown(shown==0)
    W.emptyMessage:SetText(info.total==0 and "The guild roster is empty or still loading."
      or "No characters match these filters.")
  end
  local sortLabel=view.sort
  for _,col in ipairs(COLS) do local key,title=Column(col);if key==view.sort then sortLabel=title end end
  local hint="; equal values use character name. Blank values stay last."
  if view.sort=="discord" or view.sort=="display" then
    local known=0;for _,m in ipairs(list) do if m[view.sort] and m[view.sort]~="" then known=known+1 end end
    if known==0 then hint="; no current names in this view, so rows tie by character name." end
  elseif view.sort=="sourceAge" then
    local first,same=nil,true
    for _,m in ipairs(list) do if first==nil then first=m.snapshotAt elseif first~=m.snapshotAt then same=false end end
    if same then hint="; this view shares one original observation time, so rows tie by character name." end
  end
  sortText:SetText(GREY.."Sorted by "..sortLabel..(view.desc and " descending" or " ascending")..(view.secondary and (" then "..view.secondary..(view.secondaryDesc and " descending" or " ascending")) or "")..hint.."|r")
  if W.sortButton then SetButtonText(W.sortButton,"Sort: "..sortLabel..(view.desc and " (desc)" or " (asc)")) end
  if W.sourceButton then
    SetButtonText(W.sourceButton,W.showSources and "Hide source details" or "Source details")
    if not W.showSources then
      snapshotText:SetText(GREY.."Discord list: "..(loadedAt and (Age(loadedAt).." ago") or "unavailable")
        .."   ·   Roster observation: "..(snapshotAt and (Age(snapshotAt).." ago") or "unavailable").."|r")
      local waiting=diagnostics.verifiedAwaitingResult or 0
      local manual=Desk.paintedQueues and Desk.paintedQueues.guildVeterans or 0
      queueSummary:SetText(string.format("%s%d ready to promote|r%s   ·   %d verified Initiates%s   ·   %d shown",
        readyCount>0 and GREEN or GREY,readyCount,manual>0 and ("   ·   "..manual.." Veteran via Guild") or "",diagnostics.knownVerifiedInitiates or 0,
        waiting>0 and string.format("   ·   %d awaiting Watcher results",waiting) or "",shown))
    end
    actionInfo:SetShown(W.showSources==true); W.sourceTip:SetShown(W.showSources==true)
    sortText:SetShown(W.showSources==true)
  end
  local match
  if selected then for _,m in ipairs(cache.list) do
    if IsSelected(m) then match=m;break end
  end end
  ShowDetail(match,selectedShown,log)
  RefreshHistory(log)
  if W.memberQueue then
    local normal=Desk.preset~="inactive"
    initiateBtn:Hide();readyBtn:Hide();W.onlineInitiatesButton:SetShown(normal)
    W.inactiveFilter:Hide();W.removeInactive:Hide()
    if Desk.preset=="inactive" then
      queueSummary:SetText(Desk.inactiveReason or (#list.." eligible for removal review"))
      if #list==0 then
        local empty=Desk.inactiveReason or (Desk.shortcut=="reminded" and "No overdue Initiates confirmed unverified on a post-deadline roster." or Desk.shortcut=="week" and "No eligible Initiates offline for seven full days match this view." or "No eligible inactive members match these filters.")
        W.emptyMessage:SetText(empty)
      end
      W.sourceExplanation=Desk.inactiveReason or Desk.mode=="reminded" and "Use Sync after the deadline and reload the Watcher list. Check replies in Whisper history first. Select names to review, then click Remove for each."
        or "WoW's complete native roster supplies the days offline. The Removal column shows the selected policy threshold. Members with a protected note are excluded."
      actionInfo:SetText(GREY..W.sourceExplanation.."|r")
    elseif Desk.shortcut=="veteran" then
      local offers,pending,existing=0,0,0
      for _,m in ipairs(list) do
        if m.veteranOffer then offers=offers+1 elseif m.rank=="Veteran" then existing=existing+1 else pending=pending+1 end
      end
      queueSummary:SetText(offers.." ready for review   ·   "..pending.." Knight+ awaiting eligibility   ·   "..existing.." current Veterans with Knight+")
      if #list==0 then
        W.emptyMessage:SetText(diagnostics.rankAction or "No current matches. Checks run automatically. Load the next Watcher list at login or reload. Sync if the roster is over 10 minutes old.")
      end
    elseif Desk.shortcut=="ready" and #list==0 then
      local empty=diagnostics.rankAction or not diagnostics.queueAvailable and "Promotion checks are unavailable. Open the guild roster, let offline members load, then click Sync while idle."
        or "No verified Initiates are ready in this view. Open View > Promotions to see pending checks and each member's next step."
      W.emptyMessage:SetText(empty)
    end
    nextBtn:Hide()
    local active={}
    for _,col in ipairs(COLS) do local key,title=Column(col);if view.columns and view.columns[key] then active[#active+1]=title end end
    local summaryText=next(active) and "Filtered columns: "..table.concat(active,", ") or "All column values shown"
    local scopeText=Desk.checkedOnly and (checked.." checked") or normal and "Promotions use eligible rows shown" or "Check the names to remove"
    W.filterSummary:SetText(summaryText.."   ·   "..#list.." rows   ·   Sorted by "..sortLabel..(view.desc and " (descending)" or " (ascending)").."   ·   "..scopeText)
  elseif W.inactiveFilter then
    if view.inactiveDays then
      SetButtonText(W.inactiveFilter,"Offline "..view.inactiveDays.."+ days v");W.inactiveFilter:Show()
      W.removeInactive:Show();W.removeInactive:SetEnabled(selectedShown and match and match.online==false and readablePlayerGuid(match.guid) or false)
    else
      W.inactiveFilter:Hide();W.removeInactive:Hide()
    end
  end
  W.diagnostics,W.summary,W.queueSummary,W.snapshotText,W.actionInfo,W.detailText,W.sortText=diagnostics,summary,queueSummary,snapshotText,actionInfo,detailText,sortText

end

local function Wheel(_, delta)
  offset = offset - (tonumber(delta) or 0) * 3
  W.Refresh(true)
end

-- ---------------------------------------------------------------- building
local Layout = { WIDTH=WIDTH, HEIGHT=HEIGHT, PAD=PAD, INNER=INNER, FILTER_Y=FILTER_Y, COLS_Y=COLS_Y, ROWS_Y=ROWS_Y, ROW_H=ROW_H, ROWS=ROWS }
-- Native notes are fetched only for the hovered selection. A roster index is a hint:
-- names and GUIDs must still match, and officer notes require the current game permission.
local function nativeNotes(member)
  if not member or not readablePlayerGuid(member.guid) or type(member.nativeIndex)~="number"
    or not IsInGuild or not IsInGuild() or (InCombatLockdown and InCombatLockdown()) then return end
  local function readable(value)
    if not issecretvalue then return true end
    local ok,secret=pcall(issecretvalue,value)
    return ok and secret==false
  end
  local function noteText(value)
    if not readable(value) or type(value)~="string" then return "Unavailable" end
    if value=="" then return "None" end
    return (value:gsub("|","||"):gsub("[%c]"," "))
  end
  local name,_,_,_,_,_,note,officerNote,_,_,_,_,_,_,_,_,id=GetGuildRosterInfo(member.nativeIndex)
  if not readablePlayerGuid(id) or id~=member.guid or not readable(name) or name~=member.full then return end
  local lines={"Guild note: "..noteText(note)}
  local can=(C_GuildInfo and C_GuildInfo.CanViewOfficerNote) or CanViewOfficerNote
  if type(can)=="function" then
    local ok,allowed=pcall(can)
    if ok and readable(allowed) and allowed==true then lines[#lines+1]="Officer note: "..noteText(officerNote) end
  end
  return lines
end
-- A column menu pages the full native roster, including values currently filtered
-- out. Personal names/handles, search terms and reviewed members stay in this UI session.
local function preferenceValue(key,value)
  if type(value)~="string" or #value>48 then return false end
  if key=="class" then return ({WARRIOR=true,MAGE=true,ROGUE=true,DRUID=true,PRIEST=true,PALADIN=true,SHAMAN=true,
    HUNTER=true,WARLOCK=true,DEATHKNIGHT=true,MONK=true,DEMONHUNTER=true,EVOKER=true})[value]==true end
  if key=="rank" or key=="level" or key=="seen" or key=="sourceAge" then
    local n=tonumber(value);local max=({rank=9,level=255,seen=7,sourceAge=4})[key]
    return n and n>=0 and n<=max and tostring(math.floor(n))==value
  end
  if key=="status" or key=="action" then
    if value=="removal" then return key=="action" end
    if key=="status" and R.VerificationDetail and R.VerificationDetail(value) then return true end
    for _,v in ipairs(key=="status" and STATUS_FILTERS or ACTION_FILTERS) do if v[1]==value then return true end end
  end
end
local function savedSort(key)
  for _,col in ipairs(COLS) do if key==col.key then return key end end
end
function Desk.preferences(raw)
  local pref={columns={}}
  if type(raw)~="table" then return pref end
  pref.sort,pref.desc=savedSort(raw.sort),raw.desc==true
  pref.secondary,pref.secondaryDesc=savedSort(raw.secondary),raw.secondaryDesc==true
  if type(raw.columns)=="table" then
    for _,col in ipairs(COLS) do
      local choices=raw.columns[col.key]
      if type(choices)=="table" then
        local cleaned={}
        for v,enabled in pairs(choices) do if enabled==true and preferenceValue(col.key,v) then cleaned[v]=true end end
        if next(cleaned) then pref.columns[col.key]=cleaned end
      end
    end
  end
  return pref
end
function Desk.save()
  if Desk.shortcut or not OlympusVerifyWorkspace or type(OlympusVerifyDB)~="table" then return end
  if type(OlympusVerifyDB.deskFilters313)~="table" then OlympusVerifyDB.deskFilters313={} end
  OlympusVerifyDB.deskFilters313[Desk.preset]=Desk.preferences(view)
end
function Desk.load()
  local saved=OlympusVerifyDB and OlympusVerifyDB.deskFilters313
  if type(saved)=="table" and type(saved[Desk.preset])=="table" then
    local pref=Desk.preferences(saved[Desk.preset]);view.columns=pref.columns
    if pref.sort then view.sort,view.desc=pref.sort,pref.desc end
    view.secondary,view.secondaryDesc=pref.secondary,pref.secondaryDesc
  end
end
function Desk.sort(key,desc)
  view.sort,view.desc=key,desc
  if view.secondary==key then view.secondary=nil end
  Desk.save();offset=0;W.Refresh()
end
function Desk.column(owner,col)
  if InCombatLockdown()~=false then return end
  local key,title=Column(col)
  if key=="action" and Desk.preset=="inactive" then title="Removal" end
  local panel=Desk.columnMenu
  if panel and panel:IsShown() and panel.key==key then panel:Hide();return end
  CloseMenu()
  if not panel then
    panel=CreateFrame("Frame",nil,frame,BACKDROP_TEMPLATE)
    panel:SetFrameStrata("TOOLTIP");panel:SetClampedToScreen(true);panel:EnableMouse(true)
    panel:SetSize(300,316)
    if panel.SetBackdrop then panel:SetBackdrop(PANEL_BACKDROP);panel:SetBackdropColor(C.bg[1],C.bg[2],C.bg[3],1) end
    panel.title=Label(panel,"GameFontNormal","",12,-10,252)
    local close=Button(panel,"X",24,20,function() panel:Hide() end);close:SetPoint("TOPRIGHT",-7,-5)
    for n,desc in ipairs({false,true}) do
      local b=Button(panel,desc and "Sort descending" or "Sort ascending",134,22,function()
        Desk.sort(panel.key,desc);panel:Hide()
      end)
      b:SetPoint("TOPLEFT",12+(n-1)*140,-34)
      if n==1 then panel.ascending=b else panel.descending=b end
    end
    panel.search=CreateFrame("EditBox",nil,panel,"InputBoxTemplate");panel.search:SetAutoFocus(false);panel.search:SetSize(172,23)
    panel.search:SetPoint("TOPLEFT",16,-66);panel.search:SetMaxLetters(80)
    panel.search:SetScript("OnTextChanged",function() panel.page=1;if panel.paint then panel.paint() end end)
    panel.search:SetScript("OnEscapePressed",function(self) self:ClearFocus();panel:Hide() end)
    panel.search:SetScript("OnEnterPressed",function(self)
      local only=panel.items[1]
      if only and only.option and not panel.items[2].option then only:Click() end
      self:ClearFocus()
    end)
    local clear=Button(panel,"All values",84,22,function()
      Desk.editColumn(panel.key);view.columns[panel.key]=nil;Desk.save();offset=0;W.Refresh();panel.paint()
    end,"Clear this column","Show all values of this column and keep other filters.")
    clear:SetPoint("LEFT",panel.search,"RIGHT",9,0);panel.clear=clear
    panel.items={}
    for i=1,9 do
      local item=CreateFrame("CheckButton",nil,panel,"UICheckButtonTemplate")
      item:SetSize(24,22);item:SetPoint("TOPLEFT",12,-95-(i-1)*21)
      local label=Button(panel,"",239,20,function() item:GetScript("OnClick")(item) end)
      label:SetPoint("LEFT",item,"RIGHT",2,0);item.caption=label
      item:SetScript("OnClick",function(self)
        if not self.option or InCombatLockdown()~=false then return end
        Desk.editColumn(panel.key)
        local choices=view.columns[panel.key] or {}
        local value=self.option.value
        choices[value]=not choices[value] or nil
        view.columns[panel.key]=next(choices) and choices or nil
        Desk.save();offset=0;W.Refresh();panel.paint()
      end)
      panel.items[i]=item
    end
    panel.previous=Button(panel,"Previous",76,22,function() panel.page=math.max(1,panel.page-1);panel.paint() end)
    panel.previous:SetPoint("BOTTOMLEFT",12,10)
    panel.next=Button(panel,"Next",70,22,function() panel.page=panel.page+1;panel.paint() end)
    panel.next:SetPoint("BOTTOMRIGHT",-12,10)
    panel.count=Label(panel,"GameFontHighlightSmall","",94,-291,112,"CENTER")
    panel:SetScript("OnHide",function() panel.search:ClearFocus();panel.options={};for _,item in ipairs(panel.items) do item.option=nil end end)
    panel.paint=function()
      local found,needle={},string.lower(panel.search:GetText() or "")
      for _,opt in ipairs(panel.options or {}) do if string.find(string.lower(opt.label),needle,1,true) then found[#found+1]=opt end end
      local pages=math.max(1,math.ceil(#found/#panel.items))
      panel.page=math.max(1,math.min(pages,panel.page or 1));local choices=view.columns[panel.key]
      for i,item in ipairs(panel.items) do
        local opt=found[(panel.page-1)*#panel.items+i];item.option=opt
        item:SetShown(opt~=nil);item.caption:SetShown(opt~=nil)
        if opt then
          item:SetChecked(choices~=nil and choices[opt.value]==true)
          SetButtonText(item.caption,trunc(opt.label,37).." ("..opt.n..")")
        end
      end
      local selectedCount=0;for _ in pairs(choices or {}) do selectedCount=selectedCount+1 end
      panel.title:SetText(panel.caption.." · "..(selectedCount==0 and "All values shown" or selectedCount.." chosen"))
      panel.clear:SetEnabled(choices~=nil)
      panel.count:SetText(#found==0 and "No values" or panel.page.." / "..pages)
      panel.previous:SetEnabled(panel.page>1);panel.next:SetEnabled(panel.page<pages)
    end
    Desk.columnMenu=panel
  end
  panel.key,panel.page,panel.options=key,1,{}
  local found={};local log=key=="reminder" and ReadReminders()
  for _,m in ipairs(cache.list) do
    local value,label=Desk.value(key,m,log)
    if type(value)=="string" then
      if not found[value] then
        found[value]={value=value,label=Clean(label or value),n=0}
        panel.options[#panel.options+1]=found[value]
      end
      found[value].n=found[value].n+1
    end
  end
  for value in pairs(view.columns[key] or {}) do
    if not found[value] then panel.options[#panel.options+1]={value=value,label=Clean(value),n=0} end
  end
  table.sort(panel.options,function(a,b)
    if (key=="rank" or key=="level" or key=="seen" or key=="sourceAge") and tonumber(a.value) and tonumber(b.value) and tonumber(a.value)~=tonumber(b.value) then return tonumber(a.value)<tonumber(b.value) end
    if a.label==b.label then return a.value<b.value end
    return a.label<b.label
  end)
  panel.caption=title;panel.search:SetText("");panel:ClearAllPoints()
  panel:SetPoint("TOPLEFT",owner,"BOTTOMLEFT",0,-1);panel.paint()
  OlympusVerifyWorkspace.ShowMenu(panel)
  panel.search:SetFocus()
end
function Layout.AddDeskControls(copy)
  if not OlympusVerifyWorkspace then return end
  local sort=Button(frame,"Sort",178,24,function(button)
    local options={}
    for _,col in ipairs(COLS) do
      local key,title=Column(col)
      options[#options+1]={value=key,label=title}
    end
    OpenMenu(button,"Sort by · select again to reverse",options,view.sort,function(key)
      if view.sort==key then view.desc=not view.desc else view.sort,view.desc=key,false end
      if view.secondary==key then view.secondary=nil end
      offset=0;Desk.save();W.Refresh()
    end)
  end,"Sort members","Choose a column. Select it again to reverse the order; Shift-click a column heading to break ties.")
  sort:SetPoint("LEFT",copy,"RIGHT",6,0)
  W.sortButton=sort;sort:Hide()
  local source=Button(frame,"Source details",150,24,function()
    W.showSources=not W.showSources
    W.Refresh()
  end,"Source details","Show original verification and eligibility times, full reasons and the exact selected character.")
  source:SetPoint("LEFT",copy,"RIGHT",6,0)
  W.sourceButton=source
  source:SetScript("OnEnter",function(self) Tip(self,"Source details",SourceLines()) end)
  local notes=Button(frame,"Notes",72,24)
  notes:SetPoint("LEFT",W.reminderButton,"RIGHT",6,0)
  local function showNotes(self)
    local ok,lines=pcall(nativeNotes,self.member)
    Tip(self,"Guild notes",ok and lines or {"The selected native character is unavailable."})
  end
  notes:SetScript("OnEnter",showNotes);notes:SetScript("OnClick",showNotes);notes:SetScript("OnLeave",HideTip)
  W.noteButton=notes
  W.emptyMessage=Label(frame,"GameFontHighlight","",PAD,ROWS_Y-40,INNER,"CENTER")
  W.filterSummary=Label(frame,"GameFontHighlightSmall","",PAD,FILTER_Y-59,INNER)
  local tray=CreateFrame("Frame",nil,frame);tray:SetPoint("TOPLEFT",frame,"TOPLEFT",PAD,FILTER_Y-32);tray:SetSize(INNER,24)
  W.readyInitiatesButton=Button(tray,"Ready Initiates",126,24,function() W.ShowReadyInitiates() end,
    "Verified Initiates ready to promote","Show all current verified Initiates with an actionable promotion. Review the names and click each promotion yourself.")
  W.readyInitiatesButton:SetPoint("LEFT",0,0)
  W.inactiveInitiatesButton=Button(tray,"Inactive Initiates (7d+)",160,24,function() W.ShowInactiveInitiates() end,
    "Initiates eligible for removal","Show native PRIME Initiates offline for seven full days or longer who pass removal checks, including protected notes. Select and review names before any removal.")
  W.inactiveInitiatesButton:SetPoint("LEFT",W.readyInitiatesButton,"RIGHT",6,0)
  W.selectEligible=Button(tray,"Select all eligible",134,24,function()
    if InCombatLockdown()~=false then return end
    Reload();local current,candidates=Visible();Desk.clearPicked();Desk.selectedScope=Desk.scope()
    if not Desk.selectedScope then W.Refresh();return end
    for _,m in ipairs(current) do if Desk.target(m,candidates) then Desk.picked[m.guid]={name=m.full,slot=m.rankIndex} end end
    Desk.checkedOnly=true
    W.Refresh()
  end,"Select eligible filtered members","Select eligible names from all pages of this view. Review the named set before taking any guild action.")
  W.selectEligible:SetPoint("LEFT",W.inactiveInitiatesButton,"RIGHT",16,0)
  W.clearSelection=Button(tray,"Clear selection",110,24,function() Desk.clearPicked();W.Refresh() end)
  W.clearSelection:SetPoint("LEFT",W.selectEligible,"RIGHT",6,0)
  W.memberQueue=Button(tray,"Promote to Member",170,24,function() Desk.review("Member") end,
    "Promote to Member","Review ready names in this filtered list, or tick specific rows first. Click the named promotion button once per person for one rank toward Member.")
  W.memberQueue:SetPoint("LEFT",W.clearSelection,"RIGHT",6,0)
  W.veteranQueue=Button(tray,"Promote to Veteran",170,24,function()
    local lanes=Desk.paintedQueues
    if not lanes or InCombatLockdown()~=false then return end
    if #lanes.Veteran>0 then Desk.review("Veteran");return end
    if lanes.guildVeterans==0 then return end
    -- Instructions only. Never fall through to a promotion on a changed row.
    CloseMenu();Desk.clearPicked();selected=nil;offset=0
    view.action,view.multi.action,view.columns.action=1,nil,{guild_veteran=true}
    local review=OlympusLaunch229 and OlympusLaunch229.promotionConfirm
    if review and review:IsShown() then review:Hide() end
    Reload();W.Refresh()
    local first=rows[1] and rows[1].member
    if first and ActionFor(first).state=="guild_veteran" then
      selected={guid=first.guid,full=first.full};W.Refresh()
      Say(first.name..": "..ActionFor(first).reason)
    else Say("The Veteran check changed. Review the current rows before assigning a rank.") end
  end,"Veteran","Veteran via Guild shows eligible Members who need the WoW rank list. Choose Veteran directly. The promotion queue only includes characters one rank below Veteran.")
  W.veteranQueue:SetPoint("LEFT",W.memberQueue,"RIGHT",6,0)
  W.removalQueue=Button(tray,"Remove inactive",170,24,function() Desk.review("Remove") end,
    "Review checked members","Check individual names or select all eligible filtered rows. Review them, then click the named Remove button once per person.")
  W.removalQueue:SetPoint("LEFT",W.clearSelection,"RIGHT",6,0)
  W.modeButton=Button(tray,"Level policy v",145,24,function(self)
    local options={{value="policy",label="Level-based inactivity policy"},{value="initiate7",label="PRIME Initiates offline 7+ days"},
      {value="reminded",label="Overdue one-hour warnings"}}
    OpenMenu(self,"Removal policy",options,Desk.mode or "policy",function(value)
      if value=="reminded" then Desk.scopeChanged=nil;W.Show(nil,"reminded");return end
      if Desk.shortcut=="reminded" or Desk.shortcut=="week" and value~="initiate7" then W.ShowInactive() end
      Desk.mode=value;Desk.inactiveRows=nil;Desk.clearPicked();offset=0;W.Refresh()
    end)
  end,"Removal policy","Choose level-based limits, seven days offline or overdue one-hour warnings. Protected ranks and hold notes stay excluded.")
  W.modeButton:SetPoint("LEFT",W.removalQueue,"RIGHT",6,0);W.modeButton:Hide()
  W.checkAllVeteransButton=Button(tray,"Veteran review",150,24,function()
    if Desk.shortcut=="veteran" then W.ShowRoster() else W.Show(nil,nil,"veteran") end
  end,"Veteran review","Checks run automatically. Ready recommendations come first. Promote Initiates to Member first. For Members, choose Veteran in Guild. Current Veterans with Knight+ are listed last. Click again to return to Members.")
  W.checkAllVeteransButton:SetPoint("LEFT",W.veteranQueue,"RIGHT",8,0)


  local scroll=CreateFrame("Slider",nil,frame)
  scroll:SetPoint("TOPRIGHT",frame,"TOPRIGHT",-10,ROWS_Y)
  scroll:SetSize(8,ROWS*ROW_H)
  scroll:SetOrientation("VERTICAL");scroll:SetValueStep(1)
  if scroll.SetObeyStepOnDrag then scroll:SetObeyStepOnDrag(true) end
  Fill(scroll,"BACKGROUND",C.band,1):SetAllPoints(scroll)
  scroll:SetThumbTexture(WHITE8)
  local thumb=scroll:GetThumbTexture()
  if thumb then thumb:SetSize(8,25);thumb:SetVertexColor(.38,.58,.59) end
  scroll:SetScript("OnValueChanged",function(_,value)
    if W.settingScroll then return end
    offset=math.floor(value+.5);W.Refresh(true)
  end)
  W.scroll=scroll
end

local function Build()
  frame = CreateFrame("Frame", "OlympusVerifyRosterFrame", OlympusVerifyWorkspace and OlympusVerifyWorkspace.Parent() or UIParent, BACKDROP_TEMPLATE)
  frame:SetSize(Layout.WIDTH, Layout.HEIGHT)
  local sw=UIParent and UIParent.GetWidth and UIParent:GetWidth()
  local sh=UIParent and UIParent.GetHeight and UIParent:GetHeight()
  if type(sw)=="number" and type(sh)=="number" and sw>0 and sh>0 then frame:SetScale(math.min(1,(sw-24)/Layout.WIDTH,(sh-24)/Layout.HEIGHT)) end
  if frame.SetFrameStrata then frame:SetFrameStrata("DIALOG") end
  if frame.SetToplevel then frame:SetToplevel(true) end
  if frame.SetClampedToScreen then frame:SetClampedToScreen(true) end
  if frame.SetBackdrop then
    frame:SetBackdrop(PANEL_BACKDROP)
    if frame.SetBackdropColor then frame:SetBackdropColor(C.bg[1], C.bg[2], C.bg[3], 0.97) end
    if frame.SetBackdropBorderColor then frame:SetBackdropBorderColor(C.gold[1], C.gold[2], C.gold[3], 1) end
  end
  frame:EnableMouse(true)
  if OlympusVerifyWorkspace then
    if frame.SetBackdrop then frame:SetBackdrop(nil) end
  else
    local pos = OlympusVerifyDB and OlympusVerifyDB.rosterWindow
    if type(pos) == "table" and pos.point then frame:SetPoint(pos.point, UIParent, pos.point, pos.x or 0, pos.y or 0)
    else frame:SetPoint("CENTER", UIParent, "CENTER", 0, 20) end
    frame:SetMovable(true);frame:RegisterForDrag("LeftButton")
    frame:SetScript("OnDragStart", frame.StartMoving)
    frame:SetScript("OnDragStop", function(self)
      self:StopMovingOrSizing()
      local point, _, _, x, y = self:GetPoint()
      if OlympusVerifyDB and point then OlympusVerifyDB.rosterWindow = { point = point, x = x, y = y } end
    end)
  end
  frame:Hide()
  if type(UISpecialFrames) == "table" then table.insert(UISpecialFrames, "OlympusVerifyRosterFrame") end

  local band = Fill(frame, "BORDER", C.band, 0.96, -1)
  band:SetPoint("TOPLEFT", frame, "TOPLEFT", 10, -10)
  band:SetPoint("BOTTOMRIGHT", frame, "TOPRIGHT", -10, -50)
  W.pageTitle=Label(frame, "GameFontNormalLarge", GOLD .. "Guild members|r", Layout.PAD, -17, 170)
  summary = Label(frame, "GameFontHighlightSmall", "", Layout.PAD + 176, -22, Layout.INNER - 176 - 40)
  local close = CreateFrame("Button", nil, frame, "UIPanelCloseButton")
  close:SetPoint("TOPRIGHT", frame, "TOPRIGHT", -5, -5)
  close:SetScript("OnClick", function() W.Hide() end)
  if OlympusVerifyWorkspace then close:Hide() end

  -- filters: search, then four toggles that cycle through their values
  search = CreateFrame("EditBox", "OlympusVerifyRosterSearch", frame, BACKDROP_TEMPLATE)
  search:SetSize(232, 24)
  search:SetPoint("TOPLEFT", frame, "TOPLEFT", Layout.PAD, Layout.FILTER_Y)
  if search.SetBackdrop then
    search:SetBackdrop(CHIP_BACKDROP)
    if search.SetBackdropColor then search:SetBackdropColor(0.04, 0.045, 0.06, 1) end
    if search.SetBackdropBorderColor then search:SetBackdropBorderColor(C.gold[1], C.gold[2], C.gold[3], 0.55) end
  end
  if search.SetFontObject then search:SetFontObject(ChatFontNormal or GameFontHighlightSmall) end
  if search.SetTextInsets then search:SetTextInsets(8, 8, 0, 0) end
  if search.SetAutoFocus then search:SetAutoFocus(false) end
  if search.SetMaxLetters then search:SetMaxLetters(40) end
  search:SetScript("OnEscapePressed", function(self) self:ClearFocus() end)
  search:SetScript("OnEnterPressed", function(self) self:ClearFocus() end)
  search:SetScript("OnTextChanged", function(self)
    view.text = self:GetText() or ""
    if search.hint then if view.text == "" then search.hint:Show() else search.hint:Hide() end end
    offset = 0
    W.Refresh()
  end)
  search:SetScript("OnEnter", function(self) Tip(self, "Search", { "Part of a character name, a Discord username or a display name. Any case." }) end)
  search:SetScript("OnLeave", HideTip)
  -- A placeholder, shown while the box is empty. It belongs to the box itself: on the window it sat below the box's
  -- backdrop (a child frame draws over its parent's font strings whatever their layer) and never showed.
  local hint = search:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
  hint:SetPoint("LEFT", search, "LEFT", 9, 0)
  hint:SetWidth(214)
  hint:SetJustifyH("LEFT")
  if hint.SetWordWrap then hint:SetWordWrap(false) end
  hint:SetText("Search character or Discord name")
  search.hint = hint
  statusBtn=Button(frame,"All verification states v",192,24,function(self)
    local options={}
    for i,item in ipairs(STATUS_FILTERS) do
      local count=0;for _,m in ipairs(cache.list) do
        if item[1]=="all" or item[3] and m.statusDetail==item[1] or not item[3] and m.status==item[1] then count=count+1 end
      end
      options[#options+1]={value=i,label=item[2].." ("..count..")"}
    end
    OpenMenu(self,"Verification state",options,view.status,function(value) view.status=value;offset=0;W.Refresh() end,"status")
  end,"Verification filter","Choose a specific state. Prior records, review cases and dated links remain distinct from current verified records.")
  statusBtn:SetPoint("LEFT",search,"RIGHT",8,0)
  rankBtn=Button(frame,"All ranks v",158,24,function(self)
    local options={{value=0,label="All ranks"}}
    for i,r in ipairs(cache.info and cache.info.ranks or {}) do options[#options+1]={value=r.rank,label=Clean(r.rank).." (slot "..tostring(r.rankIndex)..")"} end
    OpenMenu(self,"Native rank",options,view.rank,function(value) view.rank=value;view.initiates=false;offset=0;W.Refresh() end,"rank")
  end,"Rank","Choose a native guild rank directly.")
  rankBtn:SetPoint("LEFT",statusBtn,"RIGHT",6,0)
  classBtn=Button(frame,"All classes v",140,24,function(self)
    local options={{value=0,label="All classes"}}
    for i,c in ipairs(cache.info and cache.info.classes or {}) do options[#options+1]={value=c,label=className(c)} end
    OpenMenu(self,"Class",options,view.class,function(value) view.class=value;offset=0;W.Refresh() end,"class")
  end,"Class","Choose a class directly.")
  classBtn:SetPoint("LEFT",rankBtn,"RIGHT",6,0)
  onlineBtn=Button(frame,"Online and offline v",158,24,function(self)
    local options={};for i,label in ipairs(PRESENCE_FILTERS) do options[#options+1]={value=i,label=label} end
    OpenMenu(self,"Presence",options,view.presence,function(value) view.presence=value;view.online=false;offset=0;W.Refresh() end,"presence")
  end,"Presence","Choose all, online only or offline only.")
  onlineBtn:SetPoint("LEFT",classBtn,"RIGHT",6,0)
  W.onlineInitiatesButton=Button(frame,"Online Initiates",122,24,function()
    if Desk.preset=="promotions" then W.ShowRoster() end
    CloseMenu()
    selected=nil
    view.multi={};view.columns={};view.inactiveDays=nil;Desk.clearPicked()
    view.initiates,view.rank,view.class,view.online,view.presence,view.status,view.action,view.text=true,0,0,false,2,1,1,""
    search:SetText("")
    offset=0
    Reload()
    W.Refresh()
  end,"Online Initiates","Show every online native Initiate. Select one character to check whether they can receive a verification reminder.")
  W.onlineInitiatesButton:SetPoint("LEFT",onlineBtn,"RIGHT",6,0)
  W.historyButton=Button(frame,"Whisper history",120,24,OpenHistory,"Whisper history","Search local reminder counts, replies and verification times. Review overdue one-hour warnings.")
  W.historyButton:SetPoint("LEFT",W.onlineInitiatesButton,"RIGHT",6,0)
  actionFilterBtn=Button(frame,"All readiness states v",220,24,function(self)
    local options={};for i,item in ipairs(ACTION_FILTERS) do options[#options+1]={value=i,label=item[2]} end
    OpenMenu(self,"Promotion readiness",options,view.action,function(value) view.action=value;offset=0;W.Refresh() end,"action")
  end,"Readiness","Filter signed action readiness separately from display verification.")
  actionFilterBtn:SetPoint("TOPLEFT",frame,"TOPLEFT",Layout.PAD,Layout.FILTER_Y-64)

  initiateBtn = Button(frame, "Initiates", 106, 24, function()
    CloseMenu();view.multi.rank=nil;view.initiates = not view.initiates; view.rank = 0; offset = 0; W.Refresh()
  end, "Initiates", "Show native rank-slot 9 Initiates. Other search, status and online filters still apply.")
  initiateBtn:SetPoint("TOPLEFT", frame, "TOPLEFT", Layout.PAD, Layout.FILTER_Y - 32)
  readyBtn = Button(frame, "Verified Initiates", 150, 24, function()
    CloseMenu();view.multi.rank=nil;view.multi.status=nil;view.multi.action=nil;view.inactiveDays=nil;view.initiates = true; view.rank = 0; view.status = 2; view.action = 4; offset = 0; W.Refresh()
  end, "Verified Initiates", "Show native slot-9 Initiates whose current loaded base status is verified, including those without a signed promotion recommendation. These are potential candidates; promotion readiness is separate. Other search, class and presence filters still apply.")
  readyBtn:SetPoint("LEFT", initiateBtn, "RIGHT", 6, 0)
  nextBtn = Button(frame, "Promote next (0)", 150, 24, nil,
    "Promote next", "Attempt exactly one ready target in the current filtered, sorted order. No background or bulk promotion; native checks run again at the click.",true)
  BindPromotion(nextBtn,function() return PromotionTarget() end)
  nextBtn:SetPoint("LEFT", readyBtn, "RIGHT", 6, 0)
  local clear = Button(frame, "Clear filters", 108, 24, function()
    Desk.clearPicked();view.columns={}
    if Desk.preset=="promotions" then
      CloseMenu();view.multi={};view.text="";view.status,view.rank,view.class,view.presence,view.action,view.initiates=1,0,0,1,1,false
      view.online=false;search:SetText("");offset=0;Desk.save();W.Refresh();return
    end
    if Desk.preset=="inactive" and OlympusVerifyWorkspace then
      CloseMenu();view.multi={};view.text="";view.status,view.class,view.rank,view.action,view.presence=1,0,0,1,3
      view.initiates=false;search:SetText("");offset=0;Desk.save();W.Refresh();return
    end
    CloseMenu();view.multi={};view.inactiveDays=nil;view.secondary=nil
    view.status, view.rank, view.class, view.online, view.initiates, view.text, view.presence, view.action = 1, 0, 0, false, false, "", 1, 1
    search:SetText(""); offset = 0; Desk.save();W.Refresh()
  end, "Clear filters", "Show everyone again; keep the chosen sort order.")
  clear:SetPoint("LEFT", nextBtn, "RIGHT", 6, 0)
  actionInfo=Label(frame,"GameFontDisableSmall","",Layout.PAD+230,Layout.FILTER_Y-69,Layout.INNER-230)
  actionInfo:SetWordWrap(true);actionInfo:SetHeight(26)
  snapshotText=Label(frame,"GameFontDisableSmall","",Layout.PAD,-49,Layout.INNER)
  queueSummary=Label(frame,"GameFontHighlightSmall","",Layout.PAD,Layout.COLS_Y-Layout.ROWS*Layout.ROW_H-26,Layout.INNER)
  queueSummary:SetWordWrap(true);queueSummary:SetHeight(30)
  sortText=Label(frame,"GameFontDisableSmall","",Layout.PAD,Layout.COLS_Y-Layout.ROWS*Layout.ROW_H-62,Layout.INNER)
  local detailY=Layout.COLS_Y-Layout.ROWS*Layout.ROW_H-81
  detailText=Label(frame,"GameFontHighlightSmall","",Layout.PAD,detailY,Layout.INNER-266)
  detailText:SetWordWrap(true);detailText:SetHeight(128)
  W.reminderButton=Button(frame,"Whisper reminder",170,24,function(self,button,down)
    if button~="LeftButton" or down or not self.target or not frame:IsShown() or not self:IsEnabled()
      or IsShiftKeyDown and IsShiftKeyDown() or IsAltKeyDown and IsAltKeyDown() or IsControlKeyDown and IsControlKeyDown() then return end
    if cache.pendingRevision~=Desk.pendingRevision() then W.Refresh();return end
    local m=self.target
    if not selected or selected.guid~=m.guid or selected.full~=m.full then return end
    local _,message=R.SendInitiateReminder(m.full,m.guid)
    if message then Say(message) end
    W.Refresh()
  end,"Whisper verification reminder","Whisper one online Initiate. After a confirmed first reminder, the next whisper warns of removal in one hour. A WoW echo starts the clock.")
  W.reminderButton:RegisterForClicks("LeftButtonUp")
  W.reminderButton:SetPoint("TOPLEFT",frame,"TOPLEFT",Layout.PAD+Layout.INNER-253,detailY)
  W.reminderButton:SetEnabled(false)
  W.reminderDetail=Label(frame,"GameFontHighlightSmall","",Layout.PAD+Layout.INNER-253,detailY-31,250)
  W.reminderDetail:SetJustifyV("TOP")
  W.reminderDetail:SetWordWrap(true)
  W.reminderDetail:SetHeight(90)
  local refresh=Button(frame,"Refresh view",108,24,function() CloseMenu();Reload();W.Refresh() end,"Refresh view","Reread native rows and the evidence already loaded in this session. This does not run Sync, reload, fetch a disk file or grant verification.")
  refresh:SetPoint("LEFT",clear,"RIGHT",6,0)
  local copy=Button(frame,"Copy table",104,24,CopyTable,"Copy filtered table","Open a read-only tab-separated copy of the current filtered/sorted rows. No codes, request bodies or account IDs are exported.")
  copy:SetPoint("LEFT",refresh,"RIGHT",6,0)
  W.inactiveFilter=Button(frame,"Offline 7+ days v",216,24,function(self)
    local options={}
    for _,days in ipairs({1,3,7,14,30,60,90}) do options[#options+1]={value=days,label="Offline at least "..days.." days"} end
    OpenMenu(self,"Days offline",options,view.inactiveDays,function(days) view.inactiveDays=days;selected=nil;offset=0;W.Refresh() end)
  end,"Inactivity","Filter by the native offline duration.")
  W.inactiveFilter:SetPoint("LEFT",copy,"RIGHT",6,0);W.inactiveFilter:Hide()
  W.removeInactive=Button(frame,"Review removal",176,24,function() W.ReviewRemoval() end,
    "Review one removal","Check the selected character's native identity, inactivity and officer protections. Review the prepared guild command and press Enter yourself to send it.")
  W.removeInactive:SetPoint("LEFT",W.inactiveFilter,"RIGHT",6,0);W.removeInactive:Hide()
  W.refreshButton,W.copyButton=refresh,copy
  Layout.AddDeskControls(copy)
  if OlympusVerifyWorkspace then
    -- Value filters live in their own column headers. Keep the older controls for
    -- standalone integrations, while the shared desk uses the space for navigation.
    for _,b in ipairs({statusBtn,rankBtn,classBtn,onlineBtn,actionFilterBtn}) do b:Hide() end
    W.onlineInitiatesButton:ClearAllPoints();W.onlineInitiatesButton:SetPoint("LEFT",search,"RIGHT",10,0)
    clear:ClearAllPoints();clear:SetPoint("LEFT",W.historyButton,"RIGHT",6,0)
    -- Refresh, Copy and Source details follow Clear on this compact toolbar.
  end
  local sourceTip=CreateFrame("Frame",nil,frame)
  sourceTip:SetSize(Layout.INNER-230,24);sourceTip:SetPoint("TOPLEFT",frame,"TOPLEFT",Layout.PAD+230,Layout.FILTER_Y-64);sourceTip:EnableMouse(true)
  if OlympusVerifyWorkspace then
    actionInfo:ClearAllPoints();actionInfo:SetPoint("TOPLEFT",frame,"TOPLEFT",Layout.PAD,Layout.FILTER_Y-77)
    actionInfo:SetWidth(Layout.INNER);actionInfo:SetHeight(21)
    sourceTip:ClearAllPoints();sourceTip:SetPoint("TOPLEFT",actionInfo,"TOPLEFT");sourceTip:SetSize(Layout.INNER,21)
  end
  sourceTip:SetScript("OnEnter",function(self)
    if Desk.preset=="inactive" and OlympusVerifyWorkspace then
      Tip(self,"Native removal checks",{W.sourceExplanation or "Open the guild roster and let offline members load."});return
    end
    local lines=SourceLines();lines[1]=W.sourceExplanation or lines[1]
    Tip(self,"Last loaded recommendation source",lines)
  end)
  sourceTip:SetScript("OnLeave",HideTip)
  W.sourceTip=sourceTip

  -- column headings: click to sort, again to reverse
  local cols = Fill(frame, "BORDER", C.band, 0.96, -1)
  cols:SetPoint("TOPLEFT", frame, "TOPLEFT", Layout.PAD, Layout.COLS_Y)
  cols:SetSize(Layout.INNER, 18)
  headers = {}
  for _, col in ipairs(COLS) do
    local hdr = CreateFrame("Button", nil, frame)
    hdr:SetSize(col.w, 18)
    hdr:SetPoint("TOPLEFT", frame, "TOPLEFT", Layout.PAD + col.x, Layout.COLS_Y)
    local fs = hdr:CreateFontString(nil, "OVERLAY", "GameFontDisableSmall")
    fs:SetPoint("LEFT", hdr, "LEFT", 0, 0)
    fs:SetWidth(col.w)
    fs:SetJustifyH("LEFT")
    fs:SetText(GREY .. col.text .. "|r")
    if hdr.SetFontString then hdr:SetFontString(fs) end
    hdr.label = fs
    hdr.col = col
    hdr:SetScript("OnClick", function()
      local key=Column(col)
      if IsShiftKeyDown and IsShiftKeyDown() and view.sort~=key then
        if view.secondary==key then view.secondaryDesc=not view.secondaryDesc else view.secondary,view.secondaryDesc=key,false end
      else
        if view.sort == key then view.desc = not view.desc else view.sort = key; view.desc = false end
        if view.secondary==key then view.secondary=nil end
      end
      offset=0;CloseMenu();Desk.save();W.Refresh()
    end)
    hdr:SetScript("OnEnter",function(self)
      local key,title=Column(col)
      Tip(self,"Sort by "..title,{"Click to sort, click again to reverse. Shift-click another column to break ties. Blank values stay last; equal values use character name.",
        key=="reminder" and "Latest outcome for this character’s most recent reminder. Open Whisper history for exact send and acknowledgment times." or
        (key=="discord" or key=="display") and "Names are shown only when current loaded evidence supplies them." or ""})
    end)
    hdr:SetScript("OnLeave",HideTip)
    if OlympusVerifyWorkspace then
      local filter=Button(hdr,"v",17,17,function(self) Desk.column(self,col) end,"Filter "..col.text,"Choose values, search this column, or change its sort order.")
      filter:SetPoint("RIGHT",hdr,"RIGHT",0,0);hdr.filter=filter
      fs:SetWidth(col.w-18)
    end
    headers[#headers + 1] = hdr
  end

  rows = {}
  for i = 1, Layout.ROWS do
    local r = CreateFrame("Frame", nil, frame)
    r:SetSize(Layout.INNER - 6, Layout.ROW_H)
    r:SetPoint("TOPLEFT", frame, "TOPLEFT", Layout.PAD, Layout.ROWS_Y - (i - 1) * Layout.ROW_H)
    if i % 2 == 0 then
      local z = Fill(r, "BACKGROUND", { 1, 1, 1 }, 0.035)
      z:SetAllPoints(r)
    end
    local hoverTex = Fill(r, "BORDER", C.gold, 0.09)
    hoverTex:SetAllPoints(r)
    hoverTex:Hide()
    r.selection=Fill(r,"ARTWORK",C.gold,0.15)
    r.selection:SetAllPoints(r)
    r.selection:Hide()
    r.cells = {}
    for _, col in ipairs(COLS) do
      local fs = r:CreateFontString(nil, "OVERLAY", "GameFontHighlightSmall")
      fs:SetPoint("LEFT", r, "LEFT", col.x, 0)
      fs:SetWidth(col.w)
      fs:SetJustifyH("LEFT")
      if fs.SetWordWrap then fs:SetWordWrap(false) end
      r.cells[col.key] = fs
    end
    if OlympusVerifyWorkspace then
      r.pick=CreateFrame("CheckButton",nil,r,"UICheckButtonTemplate")
      r.pick:SetSize(22,22);r.pick:SetPoint("LEFT",r,"LEFT",3,0)
      r.pick:SetScript("OnClick",function() if r.member then Desk.pick(r.member) end end)
    end
    if r.EnableMouse then r:EnableMouse(true) end
    if R.OpenWhisper then
      local b = CreateFrame("Button", nil, r)
      b:SetSize(156, Layout.ROW_H); b:SetPoint("LEFT", r, "LEFT", 400, 0)
      b:SetScript("OnClick", function(self)
        if cache.pendingRevision~=Desk.pendingRevision() then W.Refresh();return end
        local m = self.member
        if not m then return end
        local called, ok, why = pcall(R.OpenWhisper, m.full, m.guid)
        if (not called or not ok) and DEFAULT_CHAT_FRAME then DEFAULT_CHAT_FRAME:AddMessage("Olympus Verify: " .. (called and tostring(why) or "The current native whisper editor could not be opened.")) end
      end)
      b:SetScript("OnEnter", function() RowTip(r) end); b:SetScript("OnLeave", HideTip)
      b:Hide(); r.remind = b
    end
    r.promote = Button(r, "Promote", 160, Layout.ROW_H - 2, nil,
      "Native promotion", "One hardware promotion to the displayed Member or Veteran target for this exact GUID. The signed queue, freshness, native rank and permission are rechecked; no automatic retry.",true)
    BindPromotion(r.promote,function(self)
      local m = self.member
      if m and type(m.guid) == "string" and self:IsShown() then return PromotionTarget(m.guid) end
    end)
    r.promote:SetPoint("LEFT", r, "LEFT", 962, 0)
    r.promote:Hide()
    r.check=Button(r,"Check Veteran eligibility",160,Layout.ROW_H-2,function()
      local row=r.member
      if not row or not r.check:IsShown() then return end
      local launch=OlympusLaunch229
      if launch and type(launch.Select)=="function" then launch.Select(row.guid) end
    end,"Check this character","Request current Knight eligibility for the selected native character.")
    r.check:SetPoint("LEFT",r,"LEFT",962,0);r.check:Hide()
    if r.EnableMouseWheel then r:EnableMouseWheel(true) end
    r:SetScript("OnMouseWheel", Wheel)
    r:SetScript("OnMouseUp",function(self,button)
      if button=="LeftButton" and self.member then
        local guild,realm
        if view.inactiveDays and R.CurrentScope then guild,realm=R.CurrentScope() end
        selected={guid=self.member.guid,full=self.member.full,guild=guild,realm=realm}
        CloseMenu();W.Refresh()
      end
    end)
    r:SetScript("OnEnter", function(self) hoverTex:Show(); RowTip(self) end)
    r:SetScript("OnLeave", function() hoverTex:Hide(); HideTip() end)
    r:Hide()
    rows[i] = r
  end
  frame:EnableMouseWheel(true)
  frame:SetScript("OnMouseWheel", Wheel)
  local repaint=0
  frame:SetScript("OnUpdate",function(_,elapsed)
    repaint=repaint+(tonumber(elapsed) or 0)
    if repaint>=5 then
      repaint=0
      if (InCombatLockdown and InCombatLockdown()) or (W.activity and W.activity:IsShown()) then return end
      if W.nativeDirty and time()-(W.lastNativeRead or 0)>=5 then W.nativeDirty=false;W.lastNativeRead=time();Reload() end
      W.Refresh()
    end
  end)
  frame:SetScript("OnHide",function()
    CloseMenu();Desk.clearPicked();Desk.paintedQueues=nil
    if copyBox then copyBox:Hide() end
    if historyBox then historyBox:Hide() end
    reminderLog=nil
  end)
  footer = Label(frame, "GameFontDisableSmall", "", Layout.PAD, -(Layout.HEIGHT - 26), Layout.INNER)
  W.footer=footer
  W.frame = frame
  if OlympusVerifyWorkspace then OlympusVerifyWorkspace.Attach("roster",frame) end
  W.search = search
  W.rows, W.headers = rows, headers
  W.initiateButton, W.readyButton, W.nextButton = initiateBtn, readyBtn, nextBtn
  W.statusButton, W.rankButton, W.classButton, W.onlineButton, W.clearButton = statusBtn, rankBtn, classBtn, onlineBtn, clear
  W.actionFilterButton=actionFilterBtn
  -- CL2-003 (13 Nov 2026): this frame parents secure promotion buttons, so it
  -- cannot be hidden by addon code once combat lockdown starts. The launch
  -- module closes it with W.Hide at PLAYER_REGEN_DISABLED and registers the
  -- secure combat backstop; without that module the event fallback below runs.
  local launch=OlympusLaunch229
  W.combatGuarded=type(launch)=="table" and type(launch.CloseInCombat)=="function" and launch.CloseInCombat(frame,W.Hide)==true
end

function W.ShowRoster()
  W.Show()
end
function W.ShowInactive()
  if InCombatLockdown and InCombatLockdown()==false then
    Desk.scopeChanged=nil
    W.Show(nil,true)
  end
end
function W.ReviewRemoval()
  if not view.inactiveDays or not selected or not frame or not frame:IsShown() then return false end
  local can=(C_GuildInfo and C_GuildInfo.CanGuildRemove) or CanGuildRemove
  local ok,allowed=pcall(can)
  if not ok or allowed~=true or not InCombatLockdown or InCombatLockdown()~=false
    or not IsInGuild or IsInGuild()~=true or (OlympusVerifyUI and OlympusVerifyUI.preview)
    or not API.Candidates then Say("Current native removal permission or the roster is unavailable.");return false end
  local target=selected
  local found,actor=pcall(UnitGUID,"player")
  if not found or not readablePlayerGuid(actor) or not readablePlayerGuid(target.guid) or actor==target.guid then
    Say("A readable, distinct native player GUID is required for the officer and selected character.");return false
  end
  local guild,realm=R.CurrentScope()
  if not target.guild or not target.realm or guild~=target.guild or realm~=target.realm then
    Say("The selected guild changed or its realm is unavailable. Select the character again.");return false end
  Reload()
  local visible=false
  for _,m in ipairs(Visible()) do if m.full==target.full and m.guid==target.guid then visible=true end end
  local permitted=visible and API.Candidates(1000,true) or {}
  local candidate
  for _,m in ipairs(permitted) do
    if m.guid==target.guid and m.full==target.full and type(m.days)=="number" and m.days>=view.inactiveDays then
      if candidate then Say("Ambiguous inactive member.");return false end
      candidate=m
    end
  end
  if not candidate or not target.full
    or target.full=="" or target.full:find("[%c|;/\\]") or target.full:match("^%s") or target.full:match("%s$") then
    Say("This character no longer meets the guild inactivity policy and identity checks.");return false end
  local read,unchanged=pcall(function()
    local native={GetGuildRosterInfo(candidate.index)}
    local g,r=R.CurrentScope()
    return readablePlayerGuid(native[17]) and native[1]==target.full and native[17]==target.guid and native[9]==false
      and UnitGUID("player")==actor
      and g==guild and r==realm and can()==true
  end)
  if not read or unchanged~=true then
    Say("The selected native row changed or its offline state is unknown.");return false end
  local desk = OlympusVerifyInactiveDesk
  if desk and desk.ReviewOne and desk.ReviewOne(target.full,target.guid) then return true end
  Say("Open Inactive to review this character's current removal eligibility.")
  return false
end
function W.ShowActivity()
  if not frame or not frame:IsShown() then W.ShowRoster() end
  if not frame or not frame:IsShown() or InCombatLockdown and InCombatLockdown() then return end
  local journal=OlympusVerifyGuildJournal
  if not journal then Say("The local guild journal is unavailable.");return end
  if not W.activity then
    local box=CreateFrame("Frame",nil,frame,BACKDROP_TEMPLATE)
    W.activity=box;box:SetAllPoints(frame);box:EnableMouse(true);box:SetFrameLevel((frame:GetFrameLevel() or 1)+10)
    if box.SetBackdrop then box:SetBackdrop(PANEL_BACKDROP);box:SetBackdropColor(C.bg[1],C.bg[2],C.bg[3],1) end
    Label(box,"GameFontNormalLarge","Guild activity",20,-20,300)
    box.help=Label(box,"GameFontHighlightSmall","",20,-51,Layout.INNER-24)
    box.search=CreateFrame("EditBox",nil,box,"InputBoxTemplate");box.search:SetAutoFocus(false);box.search:SetSize(310,26)
    box.search:SetPoint("TOPLEFT",box,"TOPLEFT",24,-87);box.search:SetMaxLetters(80)
    Label(box,"GameFontDisableSmall","Filter by character or officer",347,-93,280)
    local listTop,footerRoom,rowHeight=128,55,24
    box.rows={}
    box.empty=Label(box,"GameFontHighlight","",22,-134,Layout.INNER-28)
    local function eventRow(index)
      local row=CreateFrame("Frame",nil,box)
      row:SetPoint("TOPLEFT",box,"TOPLEFT",18,-listTop-(index-1)*rowHeight)
      row:SetPoint("TOPRIGHT",box,"TOPRIGHT",-18,-listTop-(index-1)*rowHeight)
      row:SetHeight(rowHeight)
      if index%2==0 then Fill(row,"BACKGROUND",C.band,.72):SetAllPoints(row) end
      row.text=row:CreateFontString(nil,"OVERLAY","GameFontHighlight")
      row.text:SetPoint("LEFT",row,"LEFT",7,0);row.text:SetPoint("RIGHT",row,"RIGHT",-7,0)
      row.text:SetHeight(rowHeight);row.text:SetJustifyH("LEFT");row.text:SetWordWrap(false)
      row:EnableMouse(true)
      row:SetScript("OnEnter",function(self) if self.event then Tip(self,"Guild activity",{self.event}) end end)
      row:SetScript("OnLeave",HideTip)
      box.rows[index]=row
      return row
    end
    local function paint()
      local lines=journal.Read(box.search:GetText() or "")
      local height=box:GetHeight()
      if not height or height<=0 then height=frame:GetHeight() end
      local perPage=math.max(1,math.floor((height-listTop-footerRoom)/rowHeight))
      local pages=math.max(1,math.ceil(#lines/perPage));box.page=math.max(1,math.min(box.page or 1,pages))
      local first=(box.page-1)*perPage+1
      local count=math.min(perPage,#lines-first+1)
      for i=1,count do
        local row=box.rows[i] or eventRow(i)
        row.event=lines[first+i-1];row.text:SetText(row.event);row:Show()
      end
      for i=count+1,#box.rows do box.rows[i].event=nil;box.rows[i]:Hide() end
      box.empty:SetShown(count==0)
      if count==0 then box.empty:SetText(box.search:GetText()~="" and "No guild events match this search." or "No native guild events recorded.") end
      box.prev:SetEnabled(box.page>1);box.nextPage:SetEnabled(box.page<pages)
      local source=box.supported and "Native guild log · approximate event times" or "Native log unavailable · showing saved events"
      box.help:SetText(string.format("%s · %d events · Page %d of %d",source,#lines,box.page,pages))
    end
    box.paint=paint
    box.search:SetScript("OnTextChanged",function() box.page=1;paint() end)
    local back=Button(box,"Back to roster",110,24,function() W.ReturnToRoster() end);back:SetPoint("TOPRIGHT",box,"TOPRIGHT",-14,-15)
    local prev=Button(box,"Previous",100,24,function() box.page=box.page-1;paint() end);prev:SetPoint("BOTTOMLEFT",box,"BOTTOMLEFT",22,18)
    local nextPage=Button(box,"Next",100,24,function() box.page=box.page+1;paint() end);nextPage:SetPoint("LEFT",prev,"RIGHT",8,0)
    box.back,box.prev,box.nextPage=back,prev,nextPage
    box:SetScript("OnSizeChanged",function(self) if self:IsVisible() then paint() end end)
    box:SetScript("OnHide",function() box.search:ClearFocus();HideTip() end)
    journal.OnChanged=function() if box:IsVisible() then paint() end end
  end
  journal.ObserveRoster();W.activity.supported=journal.Request()
  W.activity:Show();W.activity.paint()
  if OlympusVerifyWorkspace then OlympusVerifyWorkspace.Highlight("activity") end
end

-- ---------------------------------------------------------------- public
function W.Show(text,inactive,promotions)
  if InCombatLockdown and InCombatLockdown() then Say("Leave combat before opening the promotion roster.");return end
  if not frame then Build() end
  if OlympusVerifyWorkspace and not OlympusVerifyWorkspace.Activate("roster") then return end
  if W.activity then W.activity:Hide() end
  local preset=inactive and "inactive" or promotions and "promotions" or "roster"
  local shortcut=inactive=="reminded" and "reminded" or inactive=="week" and "week" or promotions=="ready" and "ready" or promotions=="veteran" and "veteran" or nil
  if not Desk.initialized or preset~=Desk.preset or shortcut~=Desk.shortcut or shortcut then
    if Desk.initialized and not Desk.shortcut then
      local old={};for key,value in pairs(view) do old[key]=value end
      Desk.views[Desk.preset]=old
      if Desk.preset=="inactive" then Desk.generalMode=Desk.mode end
    end
    Desk.preset,Desk.shortcut=preset,shortcut
    if inactive then Desk.mode=shortcut=="reminded" and "reminded" or shortcut=="week" and "initiate7" or Desk.generalMode or "policy" end
    Desk.clearPicked();Desk.inactiveRows=nil;Desk.lastFilter=nil
    CloseMenu();selected=nil;offset=0
    local prior=not shortcut and Desk.views[preset]
    for key in pairs(view) do view[key]=nil end
    if prior then for key,value in pairs(prior) do view[key]=value end
    else
      view.text,view.rank,view.class,view.online,view.multi,view.columns="",0,0,false,{},{}
      view.status,view.action,view.presence,view.initiates=1,1,1,false
      view.sort,view.desc="name",false
      if inactive then
        view.presence,view.sort,view.desc=shortcut=="reminded" and 1 or 3,"seen",true
        if not OlympusVerifyWorkspace then view.inactiveDays=7 end
      elseif promotions then
        view.sort="action"
      end
      if shortcut=="ready" then view.initiates,view.status,view.action=true,2,2 end
      if not shortcut then Desk.load() end
    end
    Desk.initialized=true;search:SetText(view.text or "")
  end
  local title=shortcut=="veteran" and "Veteran review" or shortcut=="reminded" and "Overdue verification warnings" or shortcut=="ready" and "Verified Initiates ready to promote" or shortcut=="week" and "Inactive Initiates eligible for removal (7+ days)"
    or inactive and "Inactive members" or promotions and "Promotions" or "Guild members"
  W.pageTitle:SetText(GOLD..title.."|r")
  if OlympusVerifyWorkspace then OlympusVerifyWorkspace.Highlight(preset) end
  W.nativeDirty=false;W.lastNativeRead=time()
  Reload()
  if type(text) == "string" and text ~= "" then
    view.text = text
    if search.SetText then search:SetText(text) end
    if search.hint then search.hint:Hide() end
  end
  offset = 0
  frame:Show()
  W.Refresh()
end

function W.ShowPromotions(readyOnly)
  W.Show(nil,nil,readyOnly and "ready" or "general")
end
function W.ReturnToRoster()
  W.Show(nil,Desk.shortcut=="reminded" and "reminded" or Desk.shortcut=="week" and "week" or Desk.preset=="inactive",Desk.shortcut=="ready" and "ready" or Desk.shortcut=="veteran" and "veteran" or Desk.preset=="promotions")
end
function W.ShowReadyInitiates() W.ShowPromotions(true) end
function W.ShowInactiveInitiates()
  if InCombatLockdown()~=false then return end
  Desk.scopeChanged=nil
  W.Show(nil,"week")
end

function W.Hide()
  if InCombatLockdown and InCombatLockdown() then
    -- Round 5 item 1 (13 Nov 2026): the X, Toggle and the combat closer never hide this protected frame in
    -- lockdown. Without the secure handler the launch module closes it once when combat ends.
    local launch=OlympusLaunch229
    if frame and type(launch)=="table" and type(launch.DeferCombatClose)=="function" then pcall(launch.DeferCombatClose,frame) end
    return
  end
  if frame then frame:Hide() end
  CloseMenu();if copyBox then copyBox:Hide() end;if historyBox then historyBox:Hide() end
  HideTip()
end

function W.Toggle()
  if frame and frame:IsShown() then W.Hide() else W.Show() end
end

-- The roster changes under the window (people log in and out, join, leave): re-read it when the client says so,
-- at most every few seconds, and only while the window is open.
local watcher = CreateFrame("Frame")
watcher:RegisterEvent("GUILD_ROSTER_UPDATE")
watcher:RegisterEvent("PLAYER_REGEN_DISABLED")
watcher:SetScript("OnEvent", function(_, event)
  -- W.Hide refuses once lockdown has begun, so this makes no forbidden call.
  if event == "PLAYER_REGEN_DISABLED" then if frame and frame:IsShown() and not W.combatGuarded then W.Hide() end return end
  if not frame or not frame:IsShown() then return end
  if W.activity and W.activity:IsShown() then return end
  local t = time()
  if t - (W.lastNativeRead or 0) < 5 then W.nativeDirty=true; return end
  W.lastNativeRead=t;W.nativeDirty=false
  Reload()
  W.Refresh()
end)

-- For the tests: what the window would show right now.
W.RequestSelected=function()
  Reload()
  local id=selected and selected.guid
  if type(id)~="string" then Say("Select one native character row before requesting a current read.");return false end
  local count=0;for _,row in ipairs(cache.list) do if row.guid==id then count=count+1 end end
  local launch=OlympusLaunch229
  if count~=1 or type(launch)~="table" or type(launch.Select)~="function" then Say("The selected native GUID is missing or ambiguous; no read requested.");return false end
  return launch.Select(id)
end
W.RequestVerifiedInitiates=function()
  Reload()
  local shown=Visible()
  local targets,seen,eligible={},{},0
  for _,row in ipairs(shown) do
    if row.rankIndex==9 and row.status=="verified" and not row.historicalLinked then
      local ok,valid=pcall(function()
        if type(issecretvalue)=="function" and issecretvalue(row.guid) then return false end
        return type(row.guid)=="string" and #row.guid<=40 and row.guid:match("^Player%-%d+%-%x+$")~=nil
      end)
      if not ok or not valid or seen[row.guid] then Say("A verified Initiate GUID is missing or ambiguous; no check requested.");return false end
      seen[row.guid]=true;eligible=eligible+1
      if #targets<20 then targets[#targets+1]=row.guid end
    end
  end
  if #targets<1 then Say("No verified Initiates match these filters in the loaded roster. Clear filters and search the character to see their native rank and verification state. A saved whisper is pending until Discord confirms the link and the new list loads.");return false end
  local launch=OlympusLaunch229
  if type(launch)~="table" or type(launch.SelectMany)~="function" then Say("The bounded Initiate checker is unavailable; no check requested.");return false end
  Say("Rechecking "..#targets.." shown verified Initiate(s). "..(eligible-#targets).." additional shown Initiate(s) are outside this selection. Automatic roster checks cover the full list. Promotions require individual officer clicks.")
  offset=0;W.Refresh()
  return launch.SelectMany(targets)
end
W.Visible = function() Reload(); return Visible() end
W.view = view
W.grid = Desk
