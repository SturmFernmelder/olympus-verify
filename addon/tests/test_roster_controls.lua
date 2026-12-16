-- Actual addon controls, not a second filter/promotion implementation.
ROSTER_FIXTURE_ONLY = true
local fixture = assert(loadfile("test_roster268.lua"))()
ROSTER_FIXTURE_ONLY = nil
-- v234 (Stage 2 addon280, 13 Nov 2026): rows become ready only through the
-- fixture's sealed selected read (selectInitiates); discovery stays advisory.
local function ready() local f=fixture();f.selectInitiates();return f end
local passed, failed = 0, 0
local function check(label, value)
  if value then passed=passed+1; print("PASS "..label) else failed=failed+1;print("FAIL "..label) end
end
local function plain(s) return tostring(s or ""):gsub("|c%x%x%x%x%x%x%x%x",""):gsub("|r","") end
local function reviewFixture()
  local f=fixture();local q=f.e.OlympusVerifyLists
  q.version=2;q.unknown={fetchedAt=f.e.NOW,snapshotAt=f.e.NOW,members={}}
  for i=#q.verified.members,1,-1 do
    local row=q.verified.members[i]
    if row.name=="Alpha" or row.name=="Zulu" then
      q.unknown.members[#q.unknown.members+1]={name=row.name,guid=row.guid,reason=row.name=="Alpha" and "linked_before_cutoff" or "link_review"}
      table.remove(q.verified.members,i)
    end
  end
  f.e.ROSTER[1].class="PRIEST";f.e.ROSTER[3].class="PRIEST"
  f.w.Show();return f
end
do
  local f=reviewFixture();local before=f.names()
  f.w.statusButton:Click()
  check("status click opens choices without changing selection",f.w.menu:IsShown() and f.names()==before)
  local count=0;for _,item in ipairs(f.w.menu.items) do if item.option then count=count+1 end end
  check("all nine status choices are directly selectable",count==9)
  f.choose(f.w.statusButton,7)
  check("prior-record dropdown isolates exact historical state",f.names()=="Alpha")
  f.choose(f.w.statusButton,8)
  check("review dropdown isolates server account/identity review",f.names()=="Zulu")
  local row=f.w.rows[1];row:GetScript("OnMouseUp")(row,"LeftButton")
  local detail=plain(f.w.detailText:GetText())
  check("selected details retain exact safe reason and original clocks",detail:find("link_review",1,true) and detail:find("account or identity",1,true) and detail:find("Server list queried:",1,true) and detail:find("Native GUID:",1,true))
  check("review details give explicit next step without invented account cause",detail:find("Next step:",1,true) and detail:find("My status",1,true) and detail:find("Officer Recovery",1,true))
  check("review filters and selection never promote or send",f.attempts==0 and #f.promotions==0 and f.invites==0 and f.removals==0 and f.reloads==0)
  f.w.clearButton:Click();f.choose(f.w.onlineButton,3)
  local allOffline=true;for _,m in ipairs(f.w.Visible()) do if m.online then allOffline=false end end
  check("offline dropdown excludes online rows",allOffline and #f.w.Visible()==4)
  f.choose(f.w.rankButton,"Initiate")
  check("rank dropdown selects native rank by stable value",f.w.view.rank=="Initiate" and #f.w.Visible()==3)
  f.w.clearButton:Click();f.choose(f.w.classButton,"PRIEST")
  local classes=true;for _,m in ipairs(f.w.Visible()) do if m.class~="PRIEST" then classes=false end end
  check("class dropdown selects class directly",classes and #f.w.Visible()==2 and f.w.view.class=="PRIEST")
end
do
  local f=fixture();f.e.OlympusLaunchQueue=nil;f.w.Show()
  check("zero signed actions exposes known native Initiates separately",plain(f.w.queueSummary:GetText()):find("Native Initiates: 5",1,true) and plain(f.w.queueSummary:GetText()):find("Actionable: 0",1,true))
  check("missing projection is unavailable rather than a false zero-recommendation count",plain(f.w.queueSummary:GetText()):find("Signed recommendations: unavailable",1,true) and plain(f.w.nextButton.label:GetText())=="Promote: unavailable")
  check("zero signed actions gives actionable reason",plain(f.w.actionInfo:GetText())~="" and not f.w.nextButton:IsEnabled())
  f.choose(f.w.actionFilterButton,4)
  check("verified native Initiates are discoverable without granting actions",f.names()=="Alpha,NameOnly,Zulu" and not f.w.nextButton:IsEnabled())
  f.w.clearButton:Click();f.w.copyButton:Click()
  local copied=f.w.copyBox.input:GetText()
  check("copy table opens native read-only copy input",f.w.copyBox:IsShown() and copied:find("Character\tLevel\tClass",1,true))
  check("copy includes source reasons and known usernames",copied:find("Readiness reason",1,true) and copied:find("alpha_discord",1,true))
  check("copy omits request/account authority fields",not copied:find("discordId",1,true) and not copied:find("nativeMembership",1,true) and not copied:find("mac=",1,true))
  check("export has no native or verification effects",f.attempts==0 and #f.promotions==0 and f.reloads==0)
  f.w.Hide();check("hiding roster closes menus and copy overlay",not f.w.copyBox:IsShown() and not f.w.menu:IsShown())
end
do
  local f=ready();f.sort("action")
  check("readiness heading now sorts ready targets first",f.names():match("^Alpha,Zulu")~=nil)
  f.sort("action");check("readiness heading reverses actual state order",f.names():sub(1,6)~="Alpha,")
  f.sort("class");f.sort("sourceAge")
  check("class and source-age headings are actual sortable columns",f.w.view.sort=="sourceAge")
  f.w.refreshButton:Click()
  check("refresh view is read-only and never reloads",f.reloads==0 and f.attempts==0 and #f.promotions==0)
  check("snapshot header separates local request from loaded source clocks",plain(f.w.snapshotText:GetText()):find("Local Sync request:",1,true) and plain(f.w.snapshotText:GetText()):find("Loaded server query:",1,true) and plain(f.w.snapshotText:GetText()):find("Server roster:",1,true))
  local strings=true;for _,header in ipairs(f.w.headers) do
    local enter=header:GetScript("OnEnter");if enter then enter(header) end
    for _,line in ipairs(f.e.GameTooltip._lines or {}) do if type(line)~="string" then strings=false end end
  end
  check("every header tooltip supplies strings to native UI",strings)
end
do
  local f=fixture();f.q.HardwarePromote=nil;f.w.Refresh()
  local ok=pcall(function() f.w.nextButton:Click() end)
  check("missing dispatcher cannot enable an action or throw",ok and not f.w.nextButton:IsEnabled() and f.attempts==0)
end
do
  local f=fixture();f.e.NOW=f.e.NOW+3601
  f.w.Refresh()
  local alpha
  for _,row in ipairs(f.w.rows) do if row.member and row.member.name=="Alpha" then alpha=row.member end end
  check("paint reclassifies expired evidence without helper reload",alpha and alpha.status=="stale" and alpha.statusDetail=="linked_dated")
  check("expiry clears current Discord names and known verified counts",alpha and alpha.discord==nil and plain(f.w.queueSummary:GetText()):find("Verified Initiates: 0",1,true))
  check("expiry reclassification never reloads or changes rank",f.reloads==0 and f.attempts==0 and #f.promotions==0)
  f=fixture();f.e.NOW=f.e.NOW+3601
  f.w.frame:GetScript("OnUpdate")(f.w.frame,5)
  local stale=false;for _,row in ipairs(f.w.rows) do if row.member and row.member.name=="Alpha" then stale=row.member.status=="stale" end end
  check("visible frame tick automatically expires loaded evidence",stale and f.reloads==0)
end
do
  local f=fixture();f.e.OlympusLaunchQueue=nil;f.w.Show()
  check("quick filter is named for verified Initiates rather than promotion readiness",plain(f.w.readyButton.label:GetText())=="Verified Initiates")
  f.w.readyButton:Click()
  check("quick filter shows all current verified native Initiates without a signed queue",f.names()=="Alpha,NameOnly,Zulu" and f.w.view.initiates and f.w.view.status==2 and f.w.view.action==4)
  check("potential and actionable counts stay explicitly separate",plain(f.w.queueSummary:GetText()):find("Verified Initiates: 3 potential",1,true) and plain(f.w.queueSummary:GetText()):find("Actionable: 0 total / 0 shown",1,true))
  local hidden=true;for _,row in ipairs(f.w.rows) do if row.member and row.promote:IsShown() then hidden=false end end
  check("verified-potential rows do not gain promotion controls from display status",hidden and not f.w.nextButton:IsEnabled())
  f.w.readyButton:Click()
  check("repeated quick-filter clicks are idempotent and read only",f.names()=="Alpha,NameOnly,Zulu" and f.attempts==0 and #f.promotions==0 and f.invites==0 and f.removals==0 and f.reloads==0)
  f.choose(f.w.actionFilterButton,2)
  check("signed-ready dropdown stays distinct from the potential shortcut",plain(f.w.actionFilterButton.label:GetText())=="Ready to promote (signed) v" and f.names()=="" and not f.w.nextButton:IsEnabled())
  check("empty signed-ready view states the source gap instead of hiding the reason",plain(f.w.actionInfo:GetText()):find("No actionable signed promotions match these filters.",1,true) and plain(f.w.actionInfo:GetText()):find("No dated launch projection",1,true))
end

do
  local f=fixture();f.w.readyButton:Click()
  check("potential shortcut includes verified Initiates lacking a signed recommendation",f.names()=="Alpha,NameOnly,Zulu")
  local potential
  for _,row in ipairs(f.w.rows) do if row.member and row.member.name=="NameOnly" then potential=row end end
  check("unsigned verified Initiate keeps its no-recommendation explanation",potential and not potential.promote:IsShown() and plain(potential.cells.action:GetText()):find("No loaded recommendation",1,true))
  f.selectInitiates()
  f.w.nextButton:Click()
  check("potential shortcut still dispatches exactly one signed native target per click",f.attempts==1 and #f.promotions==1 and f.promotions[1].guid=="Player-1-0000B002" and f.names()=="NameOnly,Zulu")
  f=ready();f.e.NOW=f.sp.expiresAt;f.w.readyButton:Click()
  check("expired signed pages do not hide still-current verified potential",f.names()=="Alpha,NameOnly,Zulu" and not f.w.nextButton:IsEnabled() and plain(f.w.actionInfo:GetText()):find("expired",1,true))
  f.choose(f.w.actionFilterButton,2)
  check("expired signed-ready view remains empty with the original expiry reason",f.names()=="" and plain(f.w.actionInfo:GetText()):find("No actionable signed promotions",1,true) and plain(f.w.actionInfo:GetText()):find("expired",1,true) and f.attempts==0)
end

do
  local f=reviewFixture();f.w.readyButton:Click()
  check("verified shortcut excludes historical links and account-review rows",f.names()=="NameOnly" and not f.w.nextButton:IsEnabled())
  f=fixture();f.e.NOW=f.e.NOW+3601;f.w.readyButton:Click()
  check("expired display evidence never becomes verified potential",f.names()=="" and plain(f.w.queueSummary:GetText()):find("Verified Initiates: 0 potential",1,true) and not f.w.nextButton:IsEnabled())
  check("empty verified shortcut explains the current filter and source state",plain(f.w.actionInfo:GetText()):find("No current verified Initiates match these filters.",1,true) and plain(f.w.actionInfo:GetText()):find("expired",1,true) and f.reloads==0 and f.attempts==0)
end
do
  -- Retired: "checks all three ... including unsigned candidates" and "clears
  -- display filters" -- CL2-108 (Codex residual, accepted in Claude's rank280-addon
  -- review) made the button check only the first twenty shown rows and keep the view.
  local f=fixture();local requested
  f.q.SelectMany=function(ids) requested=ids;return true end
  f.w.RequestVerifiedInitiates()
  local seen={};for _,id in ipairs(requested or {}) do seen[id]=true end
  check("batch button checks every shown verified Initiate including unsigned candidates",requested and #requested==3 and seen["Player-1-0000B001"] and seen["Player-1-0000B002"] and seen["Player-1-0000B003"])
  requested=nil;f.search("Zulu");f.choose(f.w.onlineButton,3);f.w.RequestVerifiedInitiates()
  check("batch button checks only the shown rows, keeps the officer's filters and never directly promotes",requested and #requested==1 and requested[1]=="Player-1-0000B001"
    and f.names()=="Zulu" and f.attempts==0 and #f.promotions==0 and f.removals==0 and f.invites==0)
  f=reviewFixture();requested=nil;f.q.SelectMany=function(ids) requested=ids;return true end
  f.w.RequestVerifiedInitiates()
  check("batch button excludes prior-record and review identities",requested and #requested==1 and requested[1]=="Player-1-0000B003")
  f=fixture();requested=nil;f.q.SelectMany=function(ids) requested=ids;return true end
  f.e.NOW=f.e.NOW+3601;f.w.RequestVerifiedInitiates()
  check("stale display cannot request an Initiate batch",requested==nil and f.reloads==0 and f.attempts==0)
end

do
  local f=ready();f.search("Alpha")
  local b=f.w.nextButton
  check("roster promotion inherits the client-owned secure OnClick",b._template:find("SecureActionButtonTemplate",1,true) and b:GetScript("OnClick")==b._secureHandler)
  check("painting a ready button leaves its native command unarmed",not b:GetAttribute("type1") and not b:GetAttribute("macrotext1") and f.attempts==0)
  f.forceClick(b,"RightButton")
  f.forceClick(b,"LeftButton",true)
  f.e.IsShiftKeyDown=function()return true end;f.forceClick(b);f.e.IsShiftKeyDown=function()return false end
  check("wrong click edge, mouse button and modifiers cannot reserve or execute",f.attempts==0 and not next(f.e.OlympusVerifyDB.launchPromotionAttempts or {}) and not b:GetAttribute("type1"))
  b:Click()
  local receipt=f.e.OlympusVerifyDB.launchPromotionAttempts["Player-1-0000B002"]
  check("one allowed hardware click executes exactly one native command and retains unknown custody",f.attempts==1 and #f.promotions==1 and f.directCalls==0 and receipt and receipt.state=="unknown" and #receipt.steps==1)
  check("PostClick disarms both action type and exact command",not b:GetAttribute("type1") and not b:GetAttribute("macrotext1"))
  b:GetScript("OnClick")(b,"LeftButton",false)
  check("the now-unarmed secure handler cannot replay the previous target",f.attempts==1 and #receipt.steps==1)
  f.emit("GUILD_ROSTER_UPDATE")
  check("separate complete native readback confirms the observed Alt step",receipt.state=="confirmed" and not receipt.completed and receipt.observedSlot==8 and f.e.ROSTER[3].rankIndex==8 and f.attempts==1)
end

do
  local f=ready();f.search("Alpha");local row=f.w.rows[1]
  check("row promotion uses its own secure template handler",row.promote._template:find("SecureActionButtonTemplate",1,true) and row.promote:GetScript("OnClick")==row.promote._secureHandler)
  f.e.NOW=f.sp.expiresAt;f.forceClick(row.promote)
  check("expiry between paint and a forced old row click leaves no command or reservation",f.attempts==0 and not next(f.e.OlympusVerifyDB.launchPromotionAttempts or {}) and not row.promote:GetAttribute("type1") and not row.promote:GetAttribute("macrotext1"))
end
do
  local f=ready();f.w.Show();f.search("Nothing");f.w.view.presence=3;f.w.view.class="MAGE"
  f.w.ShowReadyInitiates()
  check("ready alert opens the signed native Initiates view and clears stale filters",f.w.view.initiates and f.w.view.action==2 and f.w.view.text==""
    and f.w.view.presence==1 and f.w.view.class==0 and #f.w.Visible()>0 and f.attempts==0 and f.reloads==0)
end
do
  local f=fixture()
  local w,r=f.w,f.e.OlympusVerifyAPI.Roster
  local target=f.e.ROSTER[6]
  target.online=true
  local attempts={}
  local calls=0
  local function recorded(guid)
    local out={}
    for _,a in ipairs(attempts) do if not guid or a.guid==guid then out[#out+1]=a end end
    return out
  end
  r.ReminderHistory=recorded
  r.ReminderEligibility=function(_,guid)
    return guid==target.guid and #recorded(guid)==0,"No current eligible reminder."
  end
  r.SendInitiateReminder=function(full,guid)
    calls=calls+1
    check("dispatch uses the selected exact native name and GUID",full==f.e.GetGuildRosterInfo(6) and guid==target.guid)
    attempts[#attempts+1]={name=full,guid=guid,at=f.e.NOW,officer="Officer"}
    return true,"Attempt recorded."
  end
  w.readyButton:Click()
  f.search("Zulu")
  f.choose(w.onlineButton,3)
  w.onlineInitiatesButton:Click()
  check("online preset clears conflicting filters and shows verified, pending and unverified native Initiates",f.names()=="Alpha,Pending,Unlinked" and w.view.text=="" and w.view.status==1 and w.view.action==1)
  local function selectRow(name)
    for _,row in ipairs(w.rows) do
      if row.member and row.member.name==name then row:GetScript("OnMouseUp")(row,"LeftButton");return row end
    end
    error("missing visible row "..name)
  end
  selectRow("Alpha")
  check("selecting verified Initiate cannot enable a reminder",not w.reminderButton:IsEnabled())
  selectRow("Pending")
  check("selecting a pending Initiate cannot enable a reminder",not w.reminderButton:IsEnabled())
  local row=selectRow("Unlinked")
  check("eligible selection enables just the dedicated reminder control",w.reminderButton:IsEnabled() and not row.remind:IsShown() and calls==0)
  f.search("Pending")
  f.forceClick(w.reminderButton)
  check("filtered-out selection cannot be whispered by a retained button",not w.reminderButton:IsEnabled() and calls==0)
  w.onlineInitiatesButton:Click()
  selectRow("Unlinked")
  f.forceClick(w.reminderButton,"RightButton")
  f.forceClick(w.reminderButton,"LeftButton",true)
  f.e.IsShiftKeyDown=function() return true end
  f.forceClick(w.reminderButton)
  f.e.IsShiftKeyDown=function() return false end
  w.Refresh()
  check("right, modified and down clicks plus a repaint send nothing",calls==0)
  w.reminderButton:Click()
  f.forceClick(w.reminderButton)
  check("single click records one attempt and disables repeat",calls==1 and not w.reminderButton:IsEnabled() and plain(w.reminderDetail:GetText()):find("Attempted",1,true))
  check("attempt remains distinct from a sent whisper in online list",plain(row.cells.display:GetText()):find("Tried",1,true))
  attempts[1].sentAt=f.e.NOW+1
  w.Refresh()
  check("outgoing confirmation alone updates list to Sent",plain(row.cells.display:GetText()):find("Sent",1,true) and not plain(w.reminderDetail:GetText()):find("Acknowledged",1,true))
  attempts[1].acknowledgedAt=f.e.NOW+3
  w.Refresh()
  check("an explicit receipt replaces Sent with acknowledgment status",plain(w.reminderDetail:GetText()):find("Acknowledged",1,true) and plain(row.cells.display:GetText()):find("Ack",1,true))
  f.sort("display")
  check("last reminder sorts tracked recipients before blank cells",w.view.sort=="reminder" and f.names()=="Unlinked,Alpha,Pending")
  attempts[1].sentCount=2
  attempts[1].repliedAt=f.e.NOW+2
  attempts[1].deadline=attempts[1].sentAt+3600
  attempts[1].observedAt=attempts[1].deadline+75
  attempts[1].verifiedAt=attempts[1].deadline
  w.historyButton:Click()
  local line=w.historyBox.rows[1][6]
  check("history tracks confirmations, any reply, and verification at the exact deadline",line:GetText():find("2 sent",1,true)
    and line:GetText():find("First reply",1,true) and line:GetText():find("Verified in time",1,true))
  attempts[1].verifiedAt=attempts[1].deadline+1;w.Refresh()
  check("late link distinguished from timely verification",line:GetText():find("Verified after deadline",1,true))
  attempts[1].verifiedAt=nil;w.Refresh()
  check("older Watcher link preserves unknown verification time",line:GetText():find("time unknown",1,true))
  w.historyBox:Hide()
  target.online=false
  w.refreshButton:Click()
  check("online view drops members who went offline without erasing their prior reminder",f.names()=="Alpha,Pending" and not w.reminderButton:IsEnabled() and #recorded(target.guid)==1)
  for i=1,11 do
    attempts[#attempts+1]={at=f.e.NOW+10+i,failedAt=f.e.NOW+10+i,name="Former"..i,guid="Player-1-X"..i,officer="Officer"}
  end
  w.historyButton:Click()
  local h=w.historyBox
  check("history includes departed characters with failed attempts",h:IsShown() and h.rows[1][1]:GetText()=="Former11" and h.rows[1][4]:GetText()=="Failed" and h.rows[1][5]:GetText()=="—")
  h.next:Click()
  check("prior history accessible via pages",h.page==2 and h.rows[2][1]:GetText()==attempts[1].name and not h.next:IsEnabled())
  h.search:SetText("UnLiNk")
  h.search:GetScript("OnTextChanged")(h.search)
  check("history search finds offline recipient, original sender, attempt, send and acknowledgment times",h.page==1 and h.rows[1][1]:GetText()==attempts[1].name and h.rows[1][2]:GetText()=="Officer"
    and h.rows[1][3]:GetText()==f.e.date("%Y-%m-%d %H:%M:%S",attempts[1].at) and h.rows[1][4]:GetText()==f.e.date("%Y-%m-%d %H:%M:%S",attempts[1].sentAt)
    and h.rows[1][5]:GetText()==f.e.date("%Y-%m-%d %H:%M:%S",attempts[1].acknowledgedAt) and h.rows[2][1]:GetText()=="")
  w.Hide()
  check("dismissal closes history without another whisper, rank change, or reload",not h:IsShown() and calls==1 and f.attempts==0 and f.reloads==0)
end
do
  local f=reviewFixture()
  f.w.onlineInitiatesButton:Click()
  check("a prior linked record remains visible in the online cohort",f.w.rows[1].member.name=="Alpha" and f.w.rows[1].member.status=="unknown" and f.w.rows[1].member.statusDetail=="prior_record")
  f.e.NOW=f.e.NOW+3601
  f.w.Refresh()
  check("expired verification leaves the native online Initiates in view",f.names()=="Alpha,Pending" and not f.w.reminderButton:IsEnabled())
end
do
  local f=fixture(1000,"Fern Melder")
  local e,w=f.e,f.w
  local realm="CAMWOW US2 Realm 3 PvE"
  local hash=e.OlympusHmac.sha256hex
  e.OlympusHmac.sha256hex=function(value)
    if value=="prime-guild-master|1|"..f.actor then return "d0988804294170b3414fcaf60ea77658d3b511bbd0c1ccf4286b04e47d935a16" end
    return hash(value)
  end
  e.ROSTER[1].name,e.ROSTER[1].rankIndex="Fern Melder",0
  e.GetGuildInfo=function() return "OLYMPUS PRIME","Guild Master",0,realm end
  e.GetRealmName=function() return realm end
  for i=2,#e.ROSTER do e.ROSTER[i].rankIndex,e.ROSTER[i].online=9,true end
  local attempts={}
  for i=1,2000 do
    local m=e.ROSTER[(i-1)%1000+1]
    local at=e.NOW-3000+i
    attempts[i]={at=at,sentAt=at,name=m.name,guid=m.guid,officer="Fern Melder"}
  end
  attempts[1003].acknowledgedAt=e.NOW
  e.OlympusVerifyDB.initiateReminderHistory={version=1,scope="OLYMPUS PRIME\n"..realm,actor=f.actor,attempts=attempts}
  local r=e.OlympusVerifyAPI.Roster
  local read=r.ReminderHistory
  local probes,copies,copied=0,0,0
  r.ReminderHistory=function(...)
    probes=probes+1
    local records,reason,revision=read(...)
    if records and #records>0 then copies=copies+1;copied=copied+#records end
    return records,reason,revision
  end
  w.onlineInitiatesButton:Click()
  w.historyButton:Click()
  local h=w.historyBox
  check("1,000-member view and history dialog share one authorized 2,000-attempt snapshot",h.count:GetText():find("2000 recorded attempts",1,true) and copies==1 and copied==2000 and #w.Visible()==999)
  local firstMatches=h.matches
  local started=os.clock()
  for _=1,12 do w.frame:GetScript("OnUpdate")(w.frame,5) end
  print(string.format("1,000 guild members / 2,000 reminders: 12 visible repaints in %.3fs; %d ledger copies total",os.clock()-started,copies))
  check("one minute of visible repaints performs no further full ledger copies or history searches",probes>=12 and copies==1 and copied==2000 and firstMatches==h.matches)
  f.sort("display")
  local alpha,unlinked
  for i,m in ipairs(w.Visible()) do
    if m.name=="Alpha" then alpha=i elseif m.name=="Unlinked" then unlinked=i end
  end
  check("a later acknowledgment sorts after a more recent attempt in ascending event-time order",alpha and unlinked and alpha>unlinked)
  local acknowledged=attempts[#attempts]
  for _,handler in ipairs(e.FRAMES) do
    if handler._events and handler._events.CHAT_MSG_WHISPER_INFORM and handler._events.CHAT_MSG_WHISPER then
      handler:GetScript("OnEvent")(handler,"CHAT_MSG_WHISPER","GOT IT",unpack({[1]=acknowledged.name,[11]=acknowledged.guid},1,11))
    end
  end
  w.Refresh()
  check("a real matching reply invalidates the shared ledger exactly once and updates history immediately",copies==2 and acknowledged.acknowledgedAt==e.NOW and h.rows[1][5]:GetText()==e.date("%Y-%m-%d %H:%M:%S",e.NOW))
  local row=w.rows[1]
  row:GetScript("OnMouseUp")(row,"LeftButton")
  e.GetGuildInfo=function() return "Other guild","Guild Master",0,realm end
  w.Refresh()
  check("lost officer scope clears the last known ledger, row dates and detail copy",h.count:GetText():find("unavailable",1,true) and h.rows[1][1]:GetText()=="" and plain(w.reminderDetail:GetText()):find("unavailable",1,true)
    and w.rows[1].cells.display:GetText()=="Unavailable" and not w.reminderButton:IsEnabled())
  w.Hide()
  local before=probes
  for _=1,12 do w.frame:GetScript("OnUpdate")(w.frame,5);f.emit("GUILD_ROSTER_UPDATE") end
  check("closed panel releases the history and performs no reminder reads or sends",not h.log and not h.matches and probes==before and f.attempts==0 and f.reloads==0)
end
do
  local f=fixture();local w,e=f.w,f.e
  w.statusButton:Click()
  w.menu.items[2].tick:Click();w.menu.items[4].tick:Click()
  check("checkbox states combine within verification and keep the menu open",w.menu:IsShown() and f.names()=="Alpha,NameOnly,Pending,Zulu")
  f.choose(w.rankButton,"Initiate");f.choose(w.onlineButton,2)
  check("checkbox union intersects other filters",f.names()=="Alpha,Pending")
  w.clearButton:Click();f.sort("rank")
  e.IsShiftKeyDown=function()return true end;f.sort("level")
  check("shift-click adds an independent secondary sort",w.view.sort=="rank" and w.view.secondary=="level"
    and f.names()=="Officer,Member,Knight,NameOnly,Unlinked,Zulu,Pending,Alpha")
  e.IsShiftKeyDown=function()return false end
  w.ShowInactive()
  check("inactivity list starts with seven offline days",f.names()=="NameOnly" and w.inactiveFilter:IsShown())
  f.choose(w.inactiveFilter,3)
  check("inactivity duration is inclusive and excludes online members",f.names()=="NameOnly,Zulu")
  local r=w.rows[1];r:GetScript("OnMouseUp")(r,"LeftButton")
  e.CanGuildRemove=function() return true end
  local opened
  e.ChatFrame_OpenChat=function(text)opened=text end
  local reviewed
  e.OlympusVerifyInactiveDesk={ReviewOne=function(name,guid) reviewed={name,guid}; return true end}
  check("single eligible current GUID opens its exact in-addon review without sending",w.ReviewRemoval()
    and reviewed[1]=="NameOnly-Forever" and reviewed[2]==e.ROSTER[4].guid and not opened and f.removals==0)
  opened=nil
  local officerGuid=e.UnitGUID
  e.UnitGUID=function() return "" end
  check("an unreadable officer GUID cannot prepare a removal",not w.ReviewRemoval() and not opened)
  e.UnitGUID=officerGuid
  e.CanGuildRemove=function()return false end
  check("missing removal permission never opens a command",not w.ReviewRemoval() and not opened)
  e.CanGuildRemove=function()return true end;e.ROSTER[4].onote="hold";opened=nil
  check("new hold note wins over old selection",not w.ReviewRemoval() and not opened)
  e.ROSTER[4].onote="";e.ROSTER[4].guid="Player-1-0000CFFF"
  check("same visible name with a different GUID cannot inherit the removal",not w.ReviewRemoval() and not opened)
  w.ShowRoster()
  check("Roster restores the officer's original sort when exiting inactivity",not w.view.inactiveDays and w.view.sort=="rank" and w.view.secondary=="level")
  check("using the inactivity view makes zero guild or Discord changes",f.removals==0 and f.invites==0 and f.attempts==0)
end
do
  local f=fixture();local e=f.e
  local function loadPart(name) setfenv(assert(loadfile("../OlympusVerify/"..name..".lua")),e)("OlympusVerify") end
  loadPart("OlympusVerifyGuildJournal")
  local j=e.OlympusVerifyGuildJournal
  e.OlympusVerifyAPI.ExportRoster();j.ObserveRoster()
  local id=e.ROSTER[3].guid
  check("first-seen is recorded from the current roster without inventing a join",j.FirstSeen(id)==e.NOW and j.LatestJoin(e.ROSTER[3].name)==nil)
  local sample={{"invite","Officer","Alpha",""},{"join","Alpha",nil,nil},{"promote","Officer","Alpha","Member"},{"remove",nil,"Former",nil}}
  e.QueryGuildEventLog=function()end;e.GetNumGuildEvents=function()return #sample end
  e.GetGuildEventInfo=function(i)local v=sample[i];return v[1],v[2],v[3],v[4],0,0,1,2 end
  j.Request();f.emit("GUILD_EVENT_LOG_UPDATE")
  local lines=table.concat(j.Read("Alpha")," / ")
  check("guild log attributes native actor and keeps join independent",#j.Read("Alpha")==3 and lines:find("Officer invited Alpha",1,true)
    and lines:find("Officer promoted Alpha",1,true) and lines:find("Alpha joined",1,true) and j.LatestJoin("Alpha") and not j.LatestJoin("Alpha-Elsewhere"))
  check("absent actor stays unknown on a recorded removal",#j.Read("Former")==1 and j.Read("Former")[1]:find("officer unknown",1,true))
  e.NOW=e.NOW+120;j.Request();f.emit("GUILD_EVENT_LOG_UPDATE")
  check("repeated native log with coarse elapsed age keeps original events",#j.Read("")==4)
  e.GetGuildInfo=function()return "Other Guild","Guild Master",0 end
  check("another guild cannot read the local PRIME journal",#j.Read("")==0 and j.FirstSeen(id)==nil)
end
do
  local f=fixture();local e=f.e
  f.w.Hide();e.OlympusVerifyRoster=nil
  for _,module in ipairs({"OlympusVerifyWorkspace","OlympusVerifyUI","OlympusVerifyGuildJournal","OlympusVerifyInactiveDesk","OlympusVerifyRoster"}) do
    setfenv(assert(loadfile("../OlympusVerify/"..module..".lua")),e)("OlympusVerify")
  end
  local w,ui,s=e.OlympusVerifyRoster,e.OlympusVerifyUI,e.OlympusVerifyWorkspace
  ui.Show();w.Show()
  check("both officer pages share one shell with only the selected page visible",
    ui.panel._parent==s.shell and w.frame._parent==s.shell and not ui.panel:IsShown() and w.frame:IsShown())
  local syncs=0;e.OlympusVerifyAPI.Sync=function() syncs=syncs+1 end
  check("roster offers the shared Sync and retires duplicate action buttons",s.IsShown() and s.pages.roster.syncButton and not w.selectButton and not w.batchButton and not w.importButton)
  s.pages.roster.syncButton:Click()
  check("common roster Sync calls exactly one officer hardware transition",syncs==1 and f.attempts==0)
  ui.Alert()
  check("background officer alerts preserve an open working roster",s.active=="roster" and w.frame:IsShown() and not ui.panel:IsShown())
  local events={}
  for i=1,55 do events[i]={"invite",i%2==0 and "Officer Amber" or "Officer Blue",string.format("Recruit %03d",i),""} end
  e.QueryGuildEventLog=function() end;e.GetNumGuildEvents=function() return #events end
  e.GetGuildEventInfo=function(i) local v=events[i];return v[1],v[2],v[3],v[4],0,0,0,i%24 end
  w.Show("Alpha");w.ShowActivity();f.emit("GUILD_EVENT_LOG_UPDATE")
  local a=w.activity;local current=e.OlympusVerifyGuildJournal.Read("")
  check("guild activity view opens inside the roster shell",a._parent==w.frame and a:IsShown())
  local function shownEvents()
    local lines={}
    for _,r in ipairs(a.rows) do if r:IsShown() then lines[#lines+1]=r.text:GetText() end end
    return lines
  end
  local shown=shownEvents()
  local firstPage=#shown;local firstRow=a.rows[1]
  check("the first page gives each native event a visible independent row",#current==55 and firstPage>14 and
    shown[1]==current[1] and shown[firstPage]==current[firstPage] and a.rows[2].text~=firstRow.text and firstRow.text:GetHeight()>0 and
    a.rows[2]._point[5]<firstRow._point[5] and not a.prev:IsEnabled() and a.nextPage:IsEnabled())
  a.nextPage:Click()
  check("next page reuses the same rows beginning at the next actual event",a.rows[1]==firstRow and shownEvents()[1]==current[firstPage+1])
  a.nextPage:Click()
  shown=shownEvents()
  check("the short last page hides unused rows and disables Next",shown[#shown]==current[55] and #shown==55-2*firstPage and not a.nextPage:IsEnabled())
  a.prev:Click()
  check("previous page restores its first event",shownEvents()[1]==current[firstPage+1])
  a:SetHeight(390);a:GetScript("OnSizeChanged")(a)
  check("page capacity adapts when the content area becomes shorter",#shownEvents()<firstPage and #shownEvents()>1)
  a.search:SetText("Officer Amber");a.search:GetScript("OnTextChanged")(a.search)
  local matched=e.OlympusVerifyGuildJournal.Read("Officer Amber")
  shown=shownEvents()
  check("actor search resets to the first page and renders the matching original descriptions",a.page==1 and #matched==27 and shown[1]==matched[1] and shown[#shown]==matched[#shown])
  a.search:SetText("Recruit 054");a.search:GetScript("OnTextChanged")(a.search)
  check("character search retains the recorded officer and action",#shownEvents()==1 and shownEvents()[1]:find("Officer Amber invited Recruit 054",1,true))
  a.search:SetText("absent fixture");a.search:GetScript("OnTextChanged")(a.search)
  check("empty search has a visible explanation and no stale event rows",#shownEvents()==0 and a.empty:IsShown() and not a.nextPage:IsEnabled())
  a.back:Click()
  check("back returns to Members, retaining its search and removing the overlay",w.frame:IsShown() and s.section=="roster" and w.view.text=="Alpha" and not a:IsShown())
  e.InCombatLockdown=function()return true end;ui.Show()
  check("switching pages cannot hide a protected roster in combat",s.active=="roster" and w.frame:IsShown())
  e.InCombatLockdown=function()return false end;ui.Show()
  check("return to Operations hides the roster and preserves a single visible page",s.active=="operations" and ui.panel:IsShown() and not w.frame:IsShown())
  s.Close(); ui.Toggle()
  check("default desk opens Members, reusing the same header and single Sync button",
    s.chrome:IsShown() and s.section=="roster" and w.frame:IsShown() and ui.panel.syncButton==w.frame.syncButton)
  w.headers[2].filter:Click();w.grid.columnMenu.ascending:Click()
  check("column ascending sort is visible in the table summary",not w.sortButton:IsShown()
    and plain(w.filterSummary:GetText()):find("(ascending)",1,true))
  w.headers[2]:Click()
  check("sort control indicates reversed direction with plain ASCII",plain(w.filterSummary:GetText()):find("(descending)",1,true))
  w.Show("Alpha")
  s.tabs.promotions:Click()
  local includesVerified=false
  for _,m in ipairs(w.Visible()) do if m.name=="Alpha" and m.status=="verified" then includesVerified=true end end
  check("Promotions displays verified Initiates across the general promotion view without issuing a write or a Sync",
    s.section=="promotions" and includesVerified and not w.view.initiates and f.attempts==0 and syncs==1)
  s.tabs.roster:Click()
  check("returning to Members restores search and sort",w.view.text=="Alpha" and w.view.sort=="level")
  local alpha=w.rows[1]
  alpha:GetScript("OnMouseUp")(alpha,"LeftButton")
  e.ROSTER[3].note="Public sample";e.ROSTER[3].onote="Officer sample"
  e.CanViewOfficerNote=function()return false end
  w.noteButton:Click()
  local tip=table.concat(e.GameTooltip._lines," ")
  check("local notes use the selected native member and redact the officer note without permission",
    tip:find("Public sample",1,true) and not tip:find("Officer sample",1,true))
  e.CanViewOfficerNote=function()return true end
  w.noteButton:Click()
  check("native permission exposes the selected officer note",table.concat(e.GameTooltip._lines," "):find("Officer sample",1,true))
  e.ROSTER[3].onote=""
  w.noteButton:Click()
  check("a readable empty officer note is known empty",table.concat(e.GameTooltip._lines," "):find("Officer note: None",1,true))
  e.ROSTER[3].onote="restricted fixture"
  local oldSecret=e.issecretvalue
  e.issecretvalue=function(value) return value=="restricted fixture" end
  w.noteButton:Click()
  tip=table.concat(e.GameTooltip._lines," ")
  check("a restricted note is unavailable while the public note remains readable",tip:find("Officer note: Unavailable",1,true) and tip:find("Public sample",1,true) and not tip:find("restricted fixture",1,true))
  e.issecretvalue=function(value) if value=="restricted fixture" then error("unreadable") end;return false end
  w.noteButton:Click()
  check("a failed per-note read preserves the public note",table.concat(e.GameTooltip._lines," "):find("Public sample",1,true))
  e.issecretvalue=oldSecret
  e.CanViewOfficerNote=function() error("unavailable") end
  w.noteButton:Click()
  tip=table.concat(e.GameTooltip._lines," ")
  check("a failed permission check preserves the public note and hides private data",tip:find("Public sample",1,true) and not tip:find("Officer note",1,true))
  local id=e.ROSTER[3].guid;e.ROSTER[3].guid="Player-1-0000C0DE"
  w.noteButton:Click()
  check("a reused row index cannot display either note",not table.concat(e.GameTooltip._lines," "):find("sample",1,true))
  e.ROSTER[3].guid=id;e.ROSTER[3].level=53
  f.emit("GUILD_ROSTER_UPDATE");f.emit("GUILD_ROSTER_UPDATE")
  check("burst of native updates queues one trailing read",w.nativeDirty and w.rows[1].member.level~=53)
  e.NOW=e.NOW+5;w.frame:GetScript("OnUpdate")(w.frame,5)
  check("trailing native update reaches the desk without another event or Sync",not w.nativeDirty and w.rows[1].member.level==53 and syncs==1)
  s.tabs.inactive:Click()
  check("Inactive opens the same table under an explicit removal preset without Sync",s.section=="inactive" and s.active=="roster"
    and w.frame:IsShown() and w.removalQueue:IsVisible() and not w.memberQueue:IsVisible() and not w.veteranQueue:IsVisible()
    and not w.nextButton:IsShown() and syncs==1)
  w.Hide()
  check("closing the inactive table also closes its chrome",not s.IsShown() and not s.chrome:IsShown() and f.removals==0)
  ui.Toggle()
  local bar=s.viewButton._parent
  local starts,stops=0,0
  local combat=false; e.InCombatLockdown=function() return combat end
  s.shell.StartMoving=function() assert(not combat);starts=starts+1 end
  s.shell.StopMovingOrSizing=function() assert(not combat);stops=stops+1 end
  bar:GetScript("OnDragStart")(bar)
  combat=true
  local onEvent=s.shell:GetScript("OnEvent")
  onEvent(s.shell,"PLAYER_REGEN_DISABLED");bar:GetScript("OnDragStop")(bar);s.chrome:Hide()
  check("a combat interruption never moves a protected desk",starts==1 and stops==0)
  combat=false;onEvent(s.shell,"PLAYER_REGEN_ENABLED");onEvent(s.shell,"PLAYER_REGEN_ENABLED")
  check("combat end releases an interrupted drag exactly once while chrome is hidden",stops==1 and e.OlympusVerifyDB.deskPosition)
  s.chrome:Show();bar:GetScript("OnDragStart")(bar);s.Close()
  check("closing during a normal drag releases it without mouseup",starts==2 and stops==2)
end
do
  local f=reviewFixture()
  local e,w=f.e,f.w
  local target=e.ROSTER[6]
  target.online=true
  w.Show(target.name)
  local row=w.rows[1]
  check("a current negative starts as an online editable reminder",
    row.member.guid==target.guid and row.member.status=="unverified" and row.remind:IsShown())
  local event={type="whisper",ok=true,guid=target.guid,ts=e.NOW}
  table.insert(e.OlympusVerifyDB.events,event)
  e.OlympusVerifyGuild.SubmissionChanged(event)
  w.frame:GetScript("OnUpdate")(w.frame,5)
  check("a real local intake signal updates both columns with the same Watcher list",
    row.member.guid==target.guid and row.member.statusDetail=="local_pending"
    and plain(row.cells.status:GetText())=="Sync needed" and plain(row.cells.action:GetText())=="Sync while idle"
    and not row.remind:IsShown() and not row.promote:IsShown() and f.reloads==0 and f.attempts==0)
  check("pending detail filters survive restoring the desk with only known keys",
    w.grid.preferences({columns={status={local_pending=true}}}).columns.status.local_pending
    and not w.grid.preferences({columns={status={PRIVATE_CANARY=true}}}).columns.status)
end
do
  local f=fixture();local e=f.e
  f.w.Hide();e.OlympusVerifyRoster=nil
  for _,module in ipairs({"OlympusVerifyWorkspace","OlympusVerifyUI","OlympusVerifyInactiveDesk","OlympusVerifyRoster"}) do
    setfenv(assert(loadfile("../OlympusVerify/"..module..".lua")),e)("OlympusVerify")
  end
  local w,r=e.OlympusVerifyRoster,e.OlympusVerifyAPI.Roster
  local member=e.ROSTER[6]
  member.online=true
  local read,revision,reads,calls=r.Members,0,0,0
  -- Keep the native roster and the Watcher file unchanged. Only a local
  -- intake revision can invalidate this already painted officer selection.
  local states={
    {"pending","local_pending","Sync needed","Saved in WoW."},
    {"pending","awaiting_verification","Awaiting result","A response is still pending."},
    {"pending","verification_review","Check Discord","The response is unconfirmed."},
    {"unverified","prejoin_request","Verify again","Earlier whisper before joining."},
    {"pending","prejoin_held","Verify after joining","Earlier whispers did not confirm guild membership."},
    {"pending","expired_mail","Mail expired","The old mail proof has expired."},
  }
  r.PendingRevision=function() return revision end
  r.Members=function()
    reads=reads+1
    local list,info=read()
    for _,m in ipairs(list) do
      if m.guid==member.guid and states[revision] then
        info[m.status]=info[m.status]-1
        m.status,m.statusDetail,m.statusLabel,m.statusReason=unpack(states[revision])
        info[m.status]=info[m.status]+1
      end
    end
    return list,info
  end
  r.ReminderEligibility=function(_,guid) return guid==member.guid end
  r.SendInitiateReminder=function() calls=calls+1 end
  w.Show()
  w.onlineInitiatesButton:Click()
  w.search:SetText(member.name);w.search:GetScript("OnTextChanged")(w.search)
  local row=w.rows[1]
  row:GetScript("OnMouseUp")(row,"LeftButton")
  check("unverified online row starts with its reviewed reminder control",w.reminderButton:IsEnabled() and row.member.guid==member.guid)
  revision=1
  w.reminderButton:Click()
  check("a local submission blocks a stale click and immediately replaces the negative row",
    calls==0 and not w.reminderButton:IsEnabled() and not row.promote:IsShown()
    and plain(row.cells.status:GetText())=="Sync needed" and plain(row.cells.action:GetText())=="Sync while idle"
    and plain(w.detailText:GetText()):find("click Sync once",1,true))
  local count=reads
  w.Refresh();w.Refresh(true)
  check("an unchanged intake revision does not force a native roster read",reads==count)
  revision=2
  w.frame:GetScript("OnUpdate")(w.frame,5)
  check("the open desk shows a waiting result without another Guild event",
    plain(row.cells.status:GetText())=="Awaiting result" and plain(row.cells.action:GetText())=="Wait for the Watcher"
    and not row.promote:IsShown() and not w.reminderButton:IsEnabled())
  revision=3;w.Refresh()
  check("a missing receipt asks for review without rearming a reminder",
    plain(row.cells.action:GetText())=="Review original request" and not w.reminderButton:IsEnabled())
  revision=5;w.Refresh()
  local held=plain(w.detailText:GetText())
  row:GetScript("OnEnter")(row)
  local tip=table.concat(e.GameTooltip._lines," ")
  check("the held row labels fit the fixed columns and the tooltip keeps the member's next steps",
    row.cells.action:GetStringWidth()<=row.cells.action:GetWidth() and row.cells.status:GetStringWidth()<=row.cells.status:GetWidth()
    and not row.cells.action._wrap and not row.cells.status._wrap and tip:find("My status",1,true)
    and tip:find("Get my code",1,true) and not tip:find("Sync",1,true))
  check("a held pre-join history gives explicit Discord steps without enabling contact",
    plain(row.cells.action:GetText())=="Check My status" and plain(row.cells.status:GetText())=="Verify after joining"
    and held:find("My status",1,true) and held:find("Get my code",1,true) and not held:find("Sync",1,true)
    and not w.reminderButton:IsEnabled() and not row.promote:IsShown() and calls==0)
  revision=6;w.Refresh()
  check("old mail guidance still blocks reminders, promotion and automatic reuse",
    plain(row.cells.action:GetText())=="Check My status" and plain(row.cells.status:GetText())=="Mail expired"
    and plain(w.detailText:GetText()):find("Get my code",1,true) and not w.reminderButton:IsEnabled()
    and not row.promote:IsShown() and calls==0)
  revision=4;w.Refresh()
  local detail=plain(w.detailText:GetText())
  check("an earlier nonmember request points to a new code after joining without implying delivery",
    plain(row.cells.action:GetText())=="Get a fresh code" and detail:find("My status",1,true)
    and detail:find("Get my code",1,true) and not detail:find("Sync",1,true)
    and w.reminderButton:IsEnabled() and not row.promote:IsShown() and calls==0 and f.reloads==0 and f.attempts==0)
end
do
  local f=fixture(43);local e=f.e
  for _,m in ipairs(e.ROSTER) do m.class="DRUID" end
  e.ROSTER[2].class="WARRIOR";e.ROSTER[3].class="MAGE";e.ROSTER[4].class="PRIEST"
  f.w.Hide(); e.OlympusVerifyRoster=nil
  for _,module in ipairs({"OlympusVerifyWorkspace","OlympusVerifyUI","OlympusVerifyInactiveDesk","OlympusVerifyRoster"}) do
    setfenv(assert(loadfile("../OlympusVerify/"..module..".lua")),e)("OlympusVerify")
  end
  local w,s=e.OlympusVerifyRoster,e.OlympusVerifyWorkspace
  w.Show()
  local function values(index)
    if w.grid.columnMenu then w.grid.columnMenu:Hide() end
    w.headers[index].filter:Click()
    return w.grid.columnMenu
  end
  local function choose(panel,value)
    for _,item in ipairs(panel.items) do if item.option and item.option.value==value then item:Click();return end end
    error("missing column value "..value)
  end
  for i,h in ipairs(w.headers) do
    local panel=values(i)
    check("every visible header offers sort and searchable options: "..h.col.key,panel:IsShown() and panel.search and panel.ascending and panel.descending and #panel.options>0)
  end
  local names=values(1)
  check("many names are paged beyond the first nine",#names.options==43 and names.next:IsEnabled())
  names.next:Click(); check("column pager visits the next distinct native values",names.page==2)
  names.search:SetText("Synthetic0043");names.search:GetScript("OnTextChanged")(names.search)
  check("search finds a native value beyond the first page",names.items[1].option and names.items[1].option.value=="Synthetic0043")
  names.search:GetScript("OnEnterPressed")(names.search)
  check("name selection filters to the exact named row",#w.Visible()==1 and w.Visible()[1].name=="Synthetic0043")
  check("personal column values never enter SavedVariables",e.OlympusVerifyDB.deskFilters313.roster.columns.name==nil)
  names.clear:Click()
  check("unrestricted column is visibly labelled and restores every row",names.title:GetText():find("All values shown",1,true) and #w.Visible()==43)
  local classes=values(3);choose(classes,"MAGE");choose(classes,"WARRIOR")
  local filtered=w.Visible()
  check("two checked classes form a union",#filtered==2)
  local ranks=values(4);choose(ranks,"9")
  local discord=values(6);choose(discord,"alpha_discord");discord.descending:Click()
  filtered=w.Visible()
  check("different columns intersect and Discord exposes a descending sort",#filtered==1 and filtered[1].name=="Alpha" and w.view.sort=="discord" and w.view.desc)
  local prefs=e.OlympusVerifyDB.deskFilters313.roster
  check("preferences save only safe columns and sorts",prefs.columns.class.MAGE and prefs.columns.class.WARRIOR and prefs.columns.rank["9"]
    and not prefs.columns.discord and not prefs.columns.name and not prefs.text and not prefs.picked and prefs.sort=="discord")
  w.clearButton:Click()
  local seen=values(8);choose(seen,"3")
  for _,m in ipairs(w.Visible()) do assert(not m.online and m.days>=1 and m.days<7) end
  check("last-seen filter separates the offline 1-6 day bucket",#w.Visible()>=1)
  w.onlineInitiatesButton:Click()
  choose(values(3),"DRUID");choose(values(4),"7")
  check("Rank Member replaces the Online Initiates rank and retains the online and class filters",
    #w.Visible()==1 and w.Visible()[1].name=="Member" and w.view.columns.class.DRUID and w.view.presence==2)
  values(4).clear:Click()
  check("clearing only Rank keeps online and class and can show native officers too",w.view.rank==0 and not w.view.initiates
    and w.view.presence==2 and w.view.columns.class.DRUID and #w.Visible()>1)
  choose(values(8),"3")
  check("the offline Last seen choice supersedes online-only while keeping another column",
    #w.Visible()>0 and not w.Visible()[1].online and w.view.columns.class.DRUID and w.view.presence==1)
  w.clearButton:Click();w.readyButton:GetScript("OnClick")(w.readyButton)
  choose(values(5),"unverified")
  check("Verification edits replace the combined verified-Initiate shortcut while preserving native rank",
    w.view.initiates and w.view.action~=4 and #w.Visible()>0 and w.Visible()[1].status=="unverified")
  w.clearButton:Click();f.selectInitiates();w.Refresh()
  choose(values(3),"DRUID")
  w.search:SetText("no matching name");w.search:GetScript("OnTextChanged")(w.search)
  local heldPreferences=e.OlympusVerifyDB.deskFilters313.roster
  check("the default roster exposes both Initiate shortcuts and a separate Veteran check",w.readyInitiatesButton:IsVisible()
    and w.inactiveInitiatesButton:IsVisible() and w.checkAllVeteransButton:IsShown())
  local bulkChecks=0
  e.OlympusLaunch229.CheckAllVeterans=function(...) assert(select("#",...)==0);bulkChecks=bulkChecks+1;return true,"Check requested." end
  w.checkAllVeteransButton:Click()
  check("Veteran review opens without a check, filter, promotion, or reload",bulkChecks==0
    and w.view.text=="" and w.pageTitle:GetText():find("Veteran review",1,true)
    and not w.memberQueue:IsEnabled() and not w.veteranQueue:IsEnabled() and f.attempts==0 and f.reloads==0)
  w.readyInitiatesButton:Click()
  local readyNames={}
  for _,m in ipairs(w.Visible()) do readyNames[m.name]=true end
  check("Ready Initiates clears conflicts and only includes the two current signed verified targets",#w.Visible()==2
    and readyNames.Alpha and readyNames.Zulu and w.memberQueue:IsEnabled() and not w.veteranQueue:IsEnabled()
    and w.memberQueue.label:GetText():find("(2)",1,true) and w.pageTitle:GetText():find("ready to promote",1,true))
  choose(values(3),"MAGE");w.selectEligible:Click();w.readyInitiatesButton:Click()
  check("reopening Ready Initiates resets its search, columns and selection",#w.Visible()==2
    and not next(w.view.columns) and w.memberQueue:IsEnabled() and not w.grid.checkedOnly)
  w.ShowRoster()
  check("returning to Members restores its filters and keeps character searches session-only",
    w.view.text=="no matching name" and w.view.columns.class.DRUID and heldPreferences==e.OlympusVerifyDB.deskFilters313.roster
    and not heldPreferences.text)
  w.clearButton:Click()
  if not w.showSources then w.sourceButton:Click() end
  check("Source details displays the queue explanation and hover target on the shared table",w.actionInfo:IsShown()
    and w.sourceTip:IsShown() and plain(w.actionInfo:GetText())~="")
  w.sourceButton:Click()
  check("closing Source details hides its queue explanation and hover target",not w.actionInfo:IsShown() and not w.sourceTip:IsShown())
  s.viewButton:Click()
  check("preset menu and tool menu are separate from the table",s.navigation:IsShown() and s.tabs.promotions:IsShown() and not s.tabs.operations:IsShown())
  s.tabs.promotions:Click();w.selectEligible:Click()
  local received,lane
  e.OlympusLaunch229.ReviewDeskPromotions=function(targets,target) received,lane=targets,target;return true end
  w.memberQueue:Click()
  check("Member promotion review receives only exact eligible named rows",lane=="Member" and received and #received==2 and received[1].name~=received[2].name
    and received[1].guid~=received[2].guid and f.attempts==0 and f.removals==0)
  w.selectEligible:Click()
  local options=values(1);choose(options,"Alpha")
  check("filtering discards the old selection and narrows the Member queue to Alpha",w.memberQueue:IsEnabled() and not next(w.grid.picked)
    and w.memberQueue.label:GetText():find("(1)",1,true))
  w.memberQueue:Click()
  check("a single filtered Member candidate reaches named review without a selection step",lane=="Member" and #received==1 and received[1].name==e.GetGuildRosterInfo(3))
  local alpha=w.rows[1]
  alpha.pick:Click();alpha.pick:Click()
  check("unchecking the final Member keeps the queue empty",w.grid.checkedOnly and not w.memberQueue:IsEnabled())
  w.clearSelection:Click()
  check("Use all shown restores the one displayed Member",not w.grid.checkedOnly and w.memberQueue:IsEnabled())
  f.publish({specs={{guid=e.ROSTER[8].guid,name="Knight",start=7,final=5}}})
  w.clearButton:Click()
  received=nil
  check("the desk presents the signed Member as Veteran via Guild",w.veteranQueue.label:GetText():find("Veteran via Guild (1)",1,true)
    and not w.nextButton:IsEnabled() and w.queueSummary:GetText():find("1 Veteran via Guild",1,true))
  w.veteranQueue:Click()
  check("the manual Veteran button filters to the exact member with direct instructions and no review or action",not received
    and w.view.columns.action.guild_veteran and #w.Visible()==1 and w.rows[1].member.name=="Knight"
    and not w.rows[1].promote:IsShown() and not w.rows[1].pick:IsEnabled() and w.detailText:GetText():find("choose Veteran directly",1,true)
    and f.attempts==0 and f.reloads==0)
  e.ROSTER[8].rankIndex=6;f.emit("GUILD_ROSTER_UPDATE")
  f.publish({specs={{guid=e.ROSTER[8].guid,name="Knight",start=6,final=5}}})
  w.ShowPromotions();w.clearButton:Click()
  local function veteranReady()
    for _,row in ipairs(w.rows) do
      if row.member and row.member.name=="Knight" then return row.pick:IsEnabled() and row.promote:IsShown() end
    end
  end
  check("clearing Promotions includes a signed adjacent Veteran recommendation",veteranReady())
  w.ShowRoster();w.ShowPromotions()
  check("the general Promotions view offers the exact Veteran target across ranks",veteranReady())
  w.veteranQueue:Click()
  check("only the Veteran queue opens the adjacent candidate's named review",not w.memberQueue:IsEnabled()
    and w.veteranQueue:IsEnabled() and lane=="Veteran" and #received==1 and received[1].name==e.GetGuildRosterInfo(8))
  received=nil
  local earlierTime=e.NOW;e.NOW=f.sp.expiresAt;w.veteranQueue:Click()
  check("expiry between Veteran queue paint and opening review cannot reuse a stale name",received==nil and not w.veteranQueue:IsEnabled())
  e.NOW=earlierTime;w.Refresh()
  w.ShowReadyInitiates()
  check("the explicit ready-Initiates shortcut still excludes a signed Member",not veteranReady() and w.view.initiates)
  w.ShowPromotions()
  check("opening general Promotions directly after ready-Initiates shows the Veteran candidate again",veteranReady() and not w.view.initiates)
  w.ShowInactive()
  local nativeName=e.GetGuildRosterInfo(2)
  local nativeId=e.ROSTER[2].guid
  local allowed=true
  local owner={guild="OLYMPUS PRIME",realm="Native Realm",actor=f.actor,rank=1}
  e.OlympusVerifyInactiveDesk.CandidatesForDesk=function(mode)
    return allowed and {[nativeId]={name=nativeName}} or {},nil,owner
  end
  local removal
  e.OlympusVerifyInactiveDesk.ReviewDeskSelection=function(picked,mode,sourceOwner) removal={picked,mode,sourceOwner};return true end
  w.Refresh();w.selectEligible:Click()
  w.removalQueue:Click()
  check("removal preset calls only named removal review",removal and removal[2]=="policy" and removal[3]==owner and #removal[1]==1
    and removal[1][1].guid==nativeId and removal[1][1].name==nativeName and f.removals==0)
  removal=nil;allowed=false;w.removalQueue:Click()
  check("loss of eligibility before review cannot submit older selection",not removal and not next(w.grid.picked))
  allowed=true;w.Refresh();w.selectEligible:Click()
  owner.guild="Other Guild"
  w.Refresh()
  check("a confirmed change of guild cancels selection and holds the inactive preset",w.grid.scopeChanged and not next(w.grid.picked)
    and not w.removalQueue:IsEnabled() and #w.Visible()==0)
  w.Refresh();w.ShowInactive()
  check("explicitly re-opening inactive releases the scope-change hold without reselecting names",not w.grid.scopeChanged and not next(w.grid.picked))
  check("changing presets never dispatches a promotion, kick or reload",f.attempts==0 and f.removals==0 and f.reloads==0)
end
do
  local f=fixture(1000);local e=f.e
  f.w.Hide();e.OlympusVerifyRoster=nil
  for _,module in ipairs({"OlympusVerifyWorkspace","OlympusVerifyUI","OlympusVerifyInactiveDesk","OlympusVerifyRoster"}) do
    setfenv(assert(loadfile("../OlympusVerify/"..module..".lua")),e)("OlympusVerify")
  end
  local w,q=e.OlympusVerifyRoster,e.OlympusLaunch229
  f.selectInitiates();w.ShowRoster()
  local scans,scan=0,w.grid.queues
  w.grid.queues=function(...) scans=scans+1;return scan(...) end
  w.Refresh()
  local painted=w.grid.paintedQueues
  for page=1,6 do w.scroll:GetScript("OnValueChanged")(w.scroll,page);end
  check("scrolling through a thousand members reuses the same painted action lists",scans==1 and painted==w.grid.paintedQueues)
  w.ShowReadyInitiates();w.search:SetText("Alpha");w.search:GetScript("OnTextChanged")(w.search)
  w.memberQueue:Click()
  check("a real one-name desk review opens the confirmation with Alpha's next rank",q.promotionConfirm:IsVisible()
    and q.promotionConfirmInfo:GetText():find("Alpha%-Forever") and q.promotionConfirmInfo:GetText():find("Initiate > Alt",1,true) and f.attempts==0)
  w.memberQueue:Click()
  check("reopening the same review leaves the named button available without dispatch",q.promotionConfirmButton:IsEnabled() and f.attempts==0)
  q.promotionConfirmButton:Click();q.promotionConfirmButton:Click()
  check("repeated clicks on a completed Member set issue exactly one native grade",f.attempts==1
    and f.promotions[1].guid==e.ROSTER[3].guid and not q.promotionConfirmButton:IsEnabled())
  f.publish({specs={{guid=e.ROSTER[8].guid,name="Knight",start=7,final=5}}})
  w.ShowPromotions();w.veteranQueue:Click()
  check("manual instructions retire the prior confirmation and cannot arm a one-step promotion",
    not q.promotionConfirm:IsShown() and not q.confirmGuid and f.attempts==1 and not q.pending[e.ROSTER[8].guid])
  e.ROSTER[8].rankIndex=6;f.emit("GUILD_ROSTER_UPDATE")
  f.publish({specs={{guid=e.ROSTER[8].guid,name="Knight",start=6,final=5}}})
  w.ShowPromotions();w.clearButton:Click();w.veteranQueue:Click()
  check("a completed open Member review can be replaced by the named Veteran review",q.promotionConfirm:IsVisible()
    and q.promotionConfirmButton:IsEnabled() and q.promotionConfirmInfo:GetText():find("Knight%-Forever") and f.attempts==1)
  q.promotionConfirmButton:Click();q.promotionConfirmButton:Click()
  check("repeated clicks on that Veteran set submit only Knight's reviewed grade",f.attempts==2
    and f.promotions[2].guid==e.ROSTER[8].guid and not q.promotionConfirmButton:IsEnabled() and f.removals==0)
end
do
  local f=fixture(nil,"Fern Melder");local e=f.e
  f.w.Hide();e.OlympusVerifyRoster=nil
  e.GetGuildInfo=function() return "OLYMPUS PRIME","Guild Master",0 end
  e.GetRealmName=function() return "" end
  e.ROSTER[1].rankIndex=0;e.ROSTER[4].away=15;e.ROSTER[2].away=6;e.ROSTER[6].away=7
  local hash=e.OlympusHmac.sha256hex
  e.OlympusHmac.sha256hex=function(value)
    if value=="prime-guild-master|1|"..f.actor then return "d0988804294170b3414fcaf60ea77658d3b511bbd0c1ccf4286b04e47d935a16" end
    return hash(value)
  end
  local allowed=true
  e.C_GuildInfo.CanGuildRemove=function() return allowed end
  e.OlympusVerifyDB.roster=nil
  for _,module in ipairs({"OlympusVerifyWorkspace","OlympusVerifyUI","OlympusVerifyInactiveDesk","OlympusVerifyRoster"}) do
    setfenv(assert(loadfile("../OlympusVerify/"..module..".lua")),e)("OlympusVerify")
  end
  local w=e.OlympusVerifyRoster
  w.ShowRoster()
  local due=e.NOW-15
  local recipient=e.ROSTER[6]
  local wasOnline=recipient.online
  recipient.online=true
  e.OlympusVerifyAPI.Roster.ExpiredReminderReview=function()
    return {[recipient.guid]={name=recipient.name.."-Forever",deadline=due}}
  end
  w.historyButton:Click();w.historyBox.review:Click()
  check("history shortcut shows online expired warning separately, with no names selected",
    w.rows[1].member and w.rows[1].member.guid==recipient.guid and not w.rows[2].member and not w.removalQueue:IsEnabled())
  w.rows[1].pick:Click()
  check("specific officer pick enables review and no game action",w.removalQueue:IsEnabled() and f.removals==0)
  w.removalQueue:Click()
  check("expired warning reaches named secure review",e.OlympusVerifyWorkspace.active=="inactive" and f.removals==0)
  e.OlympusVerifyAPI.Roster.ExpiredReminderReview=function() return {} end
  local named
  for _,b in ipairs(e.FRAMES) do if b:GetText()=="Remove "..recipient.name.."-Forever" then named=b end end
  if named then named:Click() end
  check("verification while reviewing disarms the button before native removal",named and not named:GetAttribute("macrotext1") and not e.OlympusVerifyDB.inactiveRemovalAttempts and f.removals==0)
  recipient.online=wasOnline
  w.ShowRoster();w.search:SetText("nobody");w.search:GetScript("OnTextChanged")(w.search)
  w.inactiveInitiatesButton:Click()
  local byName={}
  for _,row in ipairs(w.rows) do if row.member then byName[row.member.name]=plain(row.cells.action:GetText()) end end
  check("Inactive Initiates uses the real native seven-day rule and reports each officer-review threshold",
    #w.Visible()==2 and byName.NameOnly=="15d offline / 7d required" and byName.Unlinked=="7d offline / 7d required"
    and not byName.Zulu and not w.removalQueue:IsEnabled() and not e.OlympusVerifyDB.roster and not w.checkAllVeteransButton:IsShown())
  w.sourceButton:Click()
  check("Inactive shows its own source explanation",w.sourceTip:IsShown() and w.actionInfo:IsShown()
    and plain(w.actionInfo:GetText()):find("native roster",1,true))
  w.sourceButton:Click()
  w.ShowRoster()
  check("the seven-day shortcut preserves the Members search and takes no guild action",w.view.text=="nobody" and f.removals==0 and f.reloads==0)
  w.ShowInactive()
  local function pick()
    for _,row in ipairs(w.rows) do if row.member and row.member.guid==e.ROSTER[4].guid then
      if row.pick:IsEnabled() then row.pick:Click();return w.removalQueue:IsEnabled() end
    end end
  end
  check("shared Inactive table can pick an eligible native name on blank realm with no export",
    not select(2,e.OlympusVerifyAPI.Roster.CurrentScope()) and pick())
  allowed=false;w.removalQueue:Click()
  check("permission loss before native review clears the picks",not w.removalQueue:IsEnabled() and not next(w.grid.picked) and e.OlympusVerifyWorkspace.active=="roster")
  allowed=true;w.Refresh();assert(pick())
  local actor=e.UnitGUID
  e.UnitGUID=function() return "Player-1-0000FFFF" end
  w.removalQueue:Click()
  check("changed officer before review cannot reuse the complete native snapshot",not next(w.grid.picked) and e.OlympusVerifyWorkspace.active=="roster")
  e.UnitGUID=actor;w.Refresh();assert(pick());w.removalQueue:Click()
  check("blank-realm named pick reaches real native removal review without Sync or guild mutation",
    e.OlympusVerifyWorkspace.active=="inactive" and not e.OlympusVerifyDB.roster and f.removals==0 and f.reloads==0)
end
print(string.format("%d passed, %d failed",passed,failed))
if failed>0 then error("roster controls failed") end
