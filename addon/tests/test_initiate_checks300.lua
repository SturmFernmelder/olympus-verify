-- Exercise real logout/export, group selection, result validation and secure button.
LAUNCH_FIXTURE_ONLY=true
local fixture=assert(loadfile("test_launch_operations229.lua"))()
LAUNCH_FIXTURE_ONLY=nil
local D=assert(loadfile("directive_fixture280.lua"))()
local n=0
local function check(label,ok) assert(ok,label);n=n+1;print("PASS "..label) end
local function client(count,blank)
  local f=fixture()
  local e=f.env
  for i=3,count+1 do
    e.ROSTER[i]={name="Initiate "..i,rankIndex=9,level=11,online=false,guid=string.format("Player-2-%08X",i)}
  end
  local rank=blank and 0 or 1
  e.ROSTER[1].rankIndex=rank
  e.GetGuildInfo=function() return f.guild,f.names[rank+1],rank end
  e.GetRealmName=function() return blank and "" or f.realm end
  local verified={{guid=f.id}}
  e.OlympusVerifyAPI.Roster={
    DisplaySource=function() return {verified={members=verified}} end,
    CurrentScope=function() return f.guild,f.realm,f.actor end
  }
  if blank then
    -- The current-session core witness is captured by the launch module on load.
    e.OlympusLaunch229=nil
    setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")),e)("OlympusVerify")
    f.q=e.OlympusLaunch229
  end
  f.content="a"
  e.OlympusVerifyAPI.AutoSyncFacts=function()
    return {strict=true,sweepDigest=string.rep(f.content,64),exportedAt=e.NOW}
  end
  local function prepare()
    local rows={}
    for i,r in ipairs(e.ROSTER) do
      local name,title,slot=e.GetGuildRosterInfo(i)
      rows[i]={guid=r.guid,name=name,rank=title,rankIndex=slot}
    end
    local roster={members=rows,total=#rows,exportedAt=e.NOW,nativeGuild=f.guild,nativeRealm=e.GetRealmName(),
      nativeRankTable=e.OlympusVerifyNativeRanks.Observe(),online=1}
    e.OlympusVerifyDB.roster=roster
    f.q.PrepareRosterChecks(roster)
    return e.OlympusVerifyDB.primeInitiateChecks
  end
  local function record(control,snapshot,positive)
    local specs={}
    if positive then
      local target=positive==true and f.id or positive
      for _,row in ipairs(e.ROSTER) do
        if row.guid==target then specs[1]={guid=target,name=row.name,start=9,final=7};break end
      end
      assert(specs[1])
    end
    local before=e.OlympusLaunchSelected
    local r=D.publish(e,{control=control,guild=f.guild,realm=f.realm,scopeHash=f.scope,actor=f.actor,
      specs=specs,total=#e.ROSTER,snapshotId=snapshot,snapshotAt=e.NOW,ttl=600})
    e.OlympusLaunchSelected=before
    return r
  end
  f.emit("GUILD_ROSTER_UPDATE")
  return f,e,prepare,record,verified
end
-- Simulate a character already advanced one step by an older installation.
-- Loading that saved, confirmed record must still allow a fresh, separately
-- authorized final step. New commands must never produce this interim rank.
local function loadOldStep(f,e,target,previous)
  local row=f.q.Current().promotionByGuid[target.guid]
  local p=row.intent
  local attempt=e.NOW
  e.NOW=e.NOW+1
  target.rankIndex=p.startSlot-1;target.rank=f.names[target.rankIndex+1]
  local db=e.OlympusVerifyDB
  db.launchPromotionAttempts=db.launchPromotionAttempts or {}
  db.launchPromotionAttempts[target.guid]={
    version=3,scopeHash=f.scope,actorGuid=f.actor,targetGuid=target.guid,name=target.name.."-Forever",target=p.finalSlot,
    startSlot=p.startSlot,snapshotId=p.originSnapshotId,contextId=p.originContext,attemptedAt=attempt,previous=previous,
    intentId=p.id,intentName=p.name,intentToken=row.intentToken,originalIntentToken=row.intentToken,subjectDigest=p.subjectDigest,
    rankProfile=p.rankProfile,rankSchemeDigest=p.rankSchemeDigest,intentIssuedAt=p.issuedAt,intentExpiresAt=p.expiresAt,
    admittedSteps=0,selectedSnapshotId=p.originSnapshotId,selectedContextId=p.originContext,
    steps={{from=p.startSlot,expected=p.startSlot-1,attemptedAt=attempt,state="rank-observed",intentToken=row.intentToken,
      observedAt=e.NOW,snapshotId=p.originSnapshotId,contextId=p.originContext,admittedSteps=0}},
    state="confirmed",completed=false,observedAt=e.NOW,observedSlot=p.startSlot-1,observedGeneration=2}
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")),e)("OlympusVerify")
  f.q=e.OlympusLaunch229;f.emit("GUILD_ROSTER_UPDATE")
end
-- Read every current native Member from the complete roster, independent of desk
-- filters. Only a later individual hardware click may act on a positive result.
for _,blank in ipairs({false,true}) do
  local f,e,prepare,_,verified=client(45,blank)
  local mode=blank and "bound blank realm" or "observed realm"
  local constants=e.OlympusVerifyNativeRankConstants
  local profile=blank and constants.profiles[2] or constants.profiles[1]
  for i,name in ipairs(profile.names) do f.names[i]=name end
  local member,veteran=profile.member,profile.veteran
  assert(type(member)=="number" and type(veteran)=="number")
  local shown,expected,names={},{},{}
  for i=2,44 do
    local r=e.ROSTER[i]
    r.rank,r.rankIndex="Member",member
    verified[i-1]={guid=r.guid}
    shown[#shown+1]={guid=r.guid,name=r.name,status="verified",rank="Member",rankIndex=member}
    names[r.guid]=r.name
    if i<=42 then expected[r.guid]=true end
  end
  e.ROSTER[45].rank,e.ROSTER[45].rankIndex="Veteran",veteran
  local db=e.OlympusVerifyDB
  local heldId,unknownId=e.ROSTER[43].guid,e.ROSTER[44].guid
  db.launchPromotionSaveHolds={[heldId]=true}
  db.launchPromotionAttempts=db.launchPromotionAttempts or {}
  local original={state="unknown",completed=false}
  db.launchPromotionAttempts[unknownId]=original
  f.emit("GUILD_ROSTER_UPDATE")
  local initiates=assert(prepare())
  local manual=db.launchControl
  local sweep=assert(db.memberPromotionChecks)
  check(mode.." a complete save prepares Veteran and Initiate checks without a click or recursive sync",
    not f.syncs and f.promote==0 and f.restricted==0 and f.invites==0 and f.removals==0)
  check(mode.." a second save of unchanged facts keeps the pending Veteran results loadable",
    prepare()==initiates and db.memberPromotionChecks==sweep and not f.syncs)
  local again,waitMessage=f.q.CheckAllVeterans()
  check(mode.." repeated checks while pages are pending preserve the cycle and request no second Sync",again==false and type(waitMessage)=="string"
    and db.memberPromotionChecks==sweep and not f.syncs)
  check(mode.." Veteran check leaves the manual request and simultaneous Initiate checks in place",db.primeInitiateChecks==initiates and db.launchControl==manual)
  check(mode.." 41 offline Members span three independent pages",#sweep.controls==3 and #sweep.controls[1].targetGuids==20
    and #sweep.controls[2].targetGuids==20 and #sweep.controls[3].targetGuids==1)
  local macs={}
  for _,c in ipairs(sweep.controls) do
    local ids=c.targetGuids
    local expectedAction=blank and "select-prime-members" or "select-directive"
    local version=blank and 7 or 4
    local signed=table.concat({"launch-selected-read",tostring(version),expectedAction,c.id,tostring(e.NOW),f.scope,f.actor,table.concat(ids,","),"[]"},"|")
    check(mode.." Member read purpose, actor, native scope and zero confirmations are signed for page "..c.id,
      c.version==version and c.action==expectedAction and c.confirmations=="[]" and c.guid==f.actor and c.scopeHash==f.scope
      and c.mac==e.OlympusHmac.hmacSha256hex(e.OlympusVerifyConfig.secret,signed):sub(1,32))
    for i,id in ipairs(ids) do assert(expected[id] and (i==1 or ids[i-1]<id),"unexpected, duplicate or unordered Member");expected[id]=nil end
    macs[#macs+1]=c.mac
  end
  check(mode.." exact complete current Member set excludes other ranks and preserves held originals",next(expected)==nil
    and db.launchPromotionAttempts[unknownId]==original and db.launchPromotionSaveHolds[heldId]==true
    and sweep.mac==e.OlympusHmac.hmacSha256hex(e.OlympusVerifyConfig.secret,"member-promotion-checks|1|"..sweep.id.."|"..table.concat(macs,",")):sub(1,32))
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyRosterModel.lua")),e)("OlympusVerify")
  local function readiness() return e.OlympusVerifyRosterModel.Promotions(shown,f.q,e.NOW) end
  local function publish(c,positive,held)
    local prev=e.OlympusLaunchSelected
    local specs=positive and {{guid=positive,name=names[positive],start=member,final=veteran}} or {}
    local data,page=D.publish(e,{control=c,realm=f.realm,guild=f.guild,total=#e.ROSTER,specs=specs,held=held,ttl=600})
    e.OlympusLaunchSelected=prev
    page.rankNames,page.rankSchemeDigest,page.rankProfile={unpack(profile.names)},profile.digest,profile.profile
    if positive then
      local row=page.promotions[1]
      row.targetName,row.reason,row.intent.reason="Veteran","knight-veteran","knight-veteran"
      row.intent.rankProfile,row.intent.rankSchemeDigest=profile.profile,profile.digest
    end
    return data
  end
  local first=sweep.controls[1]
  local positive,negative,uncertain=first.targetGuids[1],first.targetGuids[2],first.targetGuids[3]
  local missing=sweep.controls[3].targetGuids[1]
  -- A guild without an active Initiate or individual request still needs an
  -- accurate top-line status for the officer's Veteran checks.
  db.primeInitiateChecks=nil
  local _,summary=readiness()
  check(mode.." Veteran-only desk reports pending until the first result loads",not summary.selection and not summary.backgroundChecks
    and summary.state=="pending" and summary.memberChecks.pending==41 and summary.reason:find("Veteran",1,true))
  local completed={}
  for i,c in ipairs(sweep.controls) do completed[i]=publish(c) end
  e.OlympusMemberChecks={version=1,id=sweep.id,records=completed}
  _,summary=readiness()
  check(mode.." Veteran-only desk distinguishes completed negative results from waiting",summary.state=="no_recommendation"
    and summary.memberChecks.checked==41 and summary.memberChecks.pending==0 and summary.reason:find("Veteran",1,true))
  local negativeFile=completed[1]
  local staged=publish(first,positive)
  e.OlympusVerifyAutoSync={Status=function() return {requested=false} end}
  initiates=assert(prepare())
  check(mode.." plain reload keeps the control while the game still sees a previous negative",db.memberPromotionChecks==sweep)
  completed[1]=staged
  local _,imported=readiness()
  check(mode.." an updated Knight result imports on its own unchanged control",imported.byGuid[positive].state=="guild_veteran"
    and not f.click(positive) and f.promote==0)
  completed[1]=negativeFile
  e.OlympusVerifyAutoSync=nil
  db.primeInitiateChecks=nil
  completed[1].completed=false;completed[1].stoppedReason="native-roster-changed-or-expired"
  _,summary=readiness()
  check(mode.." Veteran-only desk reports a held page separately",summary.state=="held" and summary.memberChecks.held==20
    and summary.memberChecks.pending==0 and summary.reason:find("Veteran",1,true))
  e.OlympusMemberChecks=nil
  db.primeInitiateChecks=initiates
  local ready=readiness()
  check(mode.." no returned pages provide no promotion authority",not next(ready) and not f.click(positive) and f.promote==0)
  local output=publish(first,positive,{{name=names[uncertain],guid=uncertain,reason="discord-entitlement-unknown"}})
  -- The result is on the Watcher's disk, but WoW cannot see it until the
  -- reload. An unrelated Veteran comes online and changes the native export.
  e.ROSTER[45].online=true
  f.content="b";e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  initiates=assert(prepare())
  check(mode.." unrelated online churn during the importing reload keeps the completed page's original control",
    db.memberPromotionChecks==sweep and not readiness()[positive])
  e.OlympusMemberChecks={version=1,id=sweep.id,records={output}}
  local digest=output.targetsDigest
  output.targetsDigest=string.rep("0",64)
  check(mode.." a result for a different target set confers no promotion",not readiness()[positive] and not f.click(positive))
  output.targetsDigest=digest
  local info
  ready,info=readiness()
  check(mode.." only the Knight-positive Member gets a direct Guild rank instruction without a one-step promotion",
    not ready[positive] and info.byGuid[positive].state=="guild_veteran" and info.guildVeterans==1
    and info.byGuid[positive].reason:find("choose Veteran directly",1,true) and info.byGuid[positive].reason:find(profile.names[member],1,true)
    and not ready[negative] and not ready[uncertain] and not ready[missing]
    and info.byGuid[uncertain].state=="held" and info.byGuid[missing].state=="checking"
    and info.byGuid[negative].state~=info.byGuid[uncertain].state and info.byGuid[negative].state~=info.byGuid[missing].state and f.promote==0)
  local detail=f.q.Current()
  check(mode.." public observation and UI inspection preserve manual and Initiate inputs",detail.selectedByGuid[positive].completed
    and detail.selectedByGuid[e.ROSTER[46].guid] and db.primeInitiateChecks==initiates and db.launchControl==manual
    and not f.syncs and not f.click(negative) and not f.click(uncertain) and not f.click(missing))
  local target
  for _,r in ipairs(e.ROSTER) do if r.guid==positive then target=r end end
  e.SECURE_MACRO_EXECUTE=function(body)
    assert(body=="/gpromote "..names[positive].."-Forever")
    f.promote=f.promote+1;target.rankIndex=member-1
  end
  check(mode.." Member to Veteran cannot send the one-step command from any action path",
    not f.click(positive) and not f.q.HardwarePromote(positive)
    and not f.q.ReviewDeskPromotions({{guid=positive,name=names[positive].."-Forever"}},"Veteran")
    and not f.q.NextAction() and f.promote==0 and f.restricted==0 and target.rankIndex==member
    and not db.launchPromotionAttempts[positive] and not f.q.pending[positive])
  loadOldStep(f,e,target)
  check(mode.." continuation uses an individual confirmed-step control",f.q.Select(positive)
    and db.launchControl.version==(blank and 6 or 4) and #db.launchControl.targetGuids==1 and db.launchControl.targetGuids[1]==positive
    and db.launchControl.confirmations~="[]" and db.memberPromotionChecks==sweep and f.syncs==1 and f.promote==0)
  local individual=db.launchControl
  for i=2,#sweep.controls do e.OlympusMemberChecks.records[i]=publish(sweep.controls[i]) end
  e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  prepare()
  local nextSweep=db.memberPromotionChecks
  local continuations=0
  for _,c in ipairs(nextSweep.controls) do
    if c.confirmations~="[]" then
      continuations=continuations+1
      assert(#c.targetGuids==1 and c.targetGuids[1]==positive and c.confirmations==individual.confirmations)
      assert(c.version==(blank and 6 or 4) and c.action==individual.action)
    else
      for _,id in ipairs(c.targetGuids) do assert(id~=positive) end
    end
  end
  check(mode.." automatic recheck separates the confirmed intermediate rank from new Member checks",nextSweep~=sweep and continuations==1
    and db.launchControl==individual and f.syncs==1 and f.promote==0)
  check(mode.." the concurrent Initiate sweep renews after its one changed-source import with the same native target",
    db.primeInitiateChecks.id~=initiates.id and #db.primeInitiateChecks.controls==1
      and #db.primeInitiateChecks.controls[1].targetGuids==1 and db.primeInitiateChecks.controls[1].targetGuids[1]==e.ROSTER[46].guid)
  check(mode.." a full Member page, one confirmed continuation, and the next Member page are interleaved",
    #nextSweep.controls==3 and #nextSweep.controls[1].targetGuids==20 and nextSweep.controls[1].confirmations=="[]"
    and nextSweep.controls[2].confirmations==individual.confirmations and #nextSweep.controls[2].targetGuids==1
    and #nextSweep.controls[3].targetGuids==20 and nextSweep.controls[3].confirmations=="[]")
end
do
  local f,e,prepare=client(3,true)
  local profile=e.OlympusVerifyNativeRankConstants.profiles[2]
  for i,name in ipairs(profile.names) do f.names[i]=name end
  for i=2,#e.ROSTER do e.ROSTER[i].rankIndex=profile.member end
  local db=e.OlympusVerifyDB
  f.emit("GUILD_ROSTER_UPDATE")
  check("an all-Member roster automatically requests Veteran checks without any Initiates",prepare()==nil
    and db.memberPromotionChecks and #db.memberPromotionChecks.controls[1].targetGuids==3 and not f.syncs)
  local function publishNegatives(envelope)
    local data,page=D.publish(e,{control=envelope.controls[1],realm=f.realm,guild=f.guild,total=#e.ROSTER,specs={},ttl=600})
    page.rankNames,page.rankSchemeDigest,page.rankProfile={unpack(profile.names)},profile.digest,profile.profile
    e.OlympusMemberChecks={version=1,id=envelope.id,records={data}}
  end
  local start=db.memberPromotionChecks
  publishNegatives(start)
  local terminal=e.OlympusMemberChecks
  e.OlympusMemberChecks=nil -- File written by the Watcher; yet to be loaded by this client.
  e.NOW=e.NOW+1;prepare()
  check("importing unseen Veteran results keeps the exact pending signed reads",db.memberPromotionChecks==start)
  e.OlympusMemberChecks=terminal
  e.OlympusVerifyAutoSync={Status=function() return {requested=true} end}
  e.NOW=e.NOW+1;prepare()
  local changed=db.memberPromotionChecks
  check("immediate Sync after loaded negatives checks Discord again on unchanged native facts",
    changed and changed.id~=start.id and changed.controls[1].observedAt==e.NOW and f.promote==0)
  f.content="b";prepare()
  check("unrelated changes keep pending Veteran requests on their original source",db.memberPromotionChecks==changed)
  e.ROSTER[2].name="Other Current Name";f.content="c";prepare()
  local replaced=db.memberPromotionChecks
  check("a changed exact subject name immediately replaces outstanding automatic Veteran checks",replaced.id~=changed.id)
  db.memberPromotionInputs.proof="untrusted";prepare()
  check("an altered subject handoff cannot retain an old request",db.memberPromotionChecks.id~=replaced.id)
  replaced=db.memberPromotionChecks
  e.NOW=e.NOW+300;prepare()
  check("an unfinished Member sweep remains importable through five minutes",db.memberPromotionChecks==replaced)
  e.NOW=e.NOW+1;prepare()
  check("an unfinished Member sweep rotates at 301 seconds without extending its old deadline",
    db.memberPromotionChecks.id~=replaced.id and db.memberPromotionChecks.controls[1].observedAt==e.NOW
      and replaced.controls[1].observedAt==e.NOW-301)
  replaced=db.memberPromotionChecks
  e.NOW=e.NOW+599;prepare()
  check("one second of remaining Member authority cannot consume the new export",db.memberPromotionChecks.id~=replaced.id)
  local exported=db.roster.exportedAt
  e.NOW=e.NOW+2
  e.OlympusVerifyAPI.AutoSyncFacts=function() return {strict=true,sweepDigest=string.rep("a",64),exportedAt=exported} end
  f.q.PrepareRosterChecks(db.roster)
  local fresh=db.memberPromotionChecks.controls[1]
  check("hashing across a second signs the original export timestamp in both the ID and deadline",
    fresh.observedAt==exported and fresh.id:match("^(%d+):")==tostring(exported))
  f.q.PrepareRosterChecks(nil)
  check("a failed complete export clears automatic checks while preserving manual evidence",not db.memberPromotionChecks
    and not db.memberPromotionInputs and db.launchControl==f.discovery and f.promote==0 and not f.syncs)
end
-- .379: a still-unanswered page with only 28 seconds left must not turn
-- the next full export into an almost-expired check. The following import
-- must then match the Watcher's staged recommendations *without* another Sync.
for _,layout in ipairs({"observed realm","bound blank realm","Co-GM blank realm"}) do
  local blank=layout~="observed realm"
  local f,e,prepare=client(572,blank)
  local mode=layout
  local profile=e.OlympusVerifyNativeRankConstants.profiles[layout=="Co-GM blank realm" and 3 or 2]
  for i,name in ipairs(profile.names) do f.names[i]=name end
  for i=3,518 do e.ROSTER[i].rankIndex=profile.member end
  f.emit("GUILD_ROSTER_UPDATE")
  local db=e.OlympusVerifyDB
  local oldInitiates=assert(prepare())
  local oldMembers=assert(db.memberPromotionChecks)
  local function result(batch,who,final)
    local previous=e.OlympusLaunchSelected
    local data,page=D.publish(e,{control=batch.controls[1],guild=f.guild,realm=f.realm,total=#e.ROSTER,
      specs={{name=who.name,guid=who.guid,start=who.rankIndex,final=final}},ttl=600,snapshotAt=batch.controls[1].observedAt})
    e.OlympusLaunchSelected=previous
    page.rankNames,page.rankSchemeDigest,page.rankProfile={unpack(profile.names)},profile.digest,profile.profile
    local row=page.promotions[1]
    row.intent.rankProfile,row.intent.rankSchemeDigest=profile.profile,profile.digest
    if final==profile.veteran then row.targetName,row.reason,row.intent.reason="Veteran","knight-veteran","knight-veteran" end
    return {version=1,id=batch.id,records={data}}
  end
  e.OlympusMemberChecks=result(oldMembers,e.ROSTER[3],profile.veteran)
  e.OlympusInitiateChecks=result(oldInitiates,e.ROSTER[2],profile.member)
  e.NOW=e.NOW+572
  local current=f.q.Current()
  check(mode.." old partial checks remain on their original deadline before a new export",
    current.backgroundChecks.checked==20 and current.memberChecks.checked==20
      and current.freshness[f.id].expiresAt==e.NOW+28)
  e.OlympusVerifyAutoSync={Status=function() return {requested=false} end}
  check(mode.." plain reload still imports the partial recommendations with 28 seconds left",
    prepare()==oldInitiates and db.memberPromotionChecks==oldMembers and f.q.Current().freshness[f.id].expiresAt==e.NOW+28)
  e.OlympusVerifyAutoSync.Status=function() return {requested=true} end
  local initiates=assert(prepare())
  local members=assert(db.memberPromotionChecks)
  check(mode.." a full export with 28 seconds left replaces both partially loaded checklists",
    members.id~=oldMembers.id and initiates.id~=oldInitiates.id and #members.controls==26 and #initiates.controls==3)
  for _,batch in ipairs({members,initiates}) do
    for _,control in ipairs(batch.controls) do assert(control.observedAt==db.roster.exportedAt) end
  end
  current=f.q.Current()
  check(mode.." new controls cover all 516 Members and 56 Initiates without inheriting an old positive",
    current.memberChecks.pending==516 and current.backgroundChecks.pending==56 and not current.promotionByGuid[f.id]
      and not f.click(f.id) and f.promote==0)
  local stagedMembers=result(members,e.ROSTER[3],profile.veteran)
  local stagedInitiates=result(initiates,e.ROSTER[2],profile.member)
  e.NOW=e.NOW+45
  e.OlympusVerifyAutoSync.Status=function() return {requested=false} end
  f.content="b"
  check(mode.." the importing reload keeps both pending controls despite unrelated activity",
    prepare()==initiates and db.memberPromotionChecks==members and db.launchControl==f.discovery)
  e.OlympusInitiateChecks,e.OlympusMemberChecks=stagedInitiates,stagedMembers
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")),e)("OlympusVerify")
  f.q=e.OlympusLaunch229;f.emit("GUILD_ROSTER_UPDATE")
  current=f.q.Current()
  local member=e.ROSTER[3].guid
  check(mode.." the reloaded module accepts both staged recommendations at their exact dates",
    current.promotionByGuid[member].targetSlot==profile.veteran and current.promotionByGuid[f.id].targetSlot==profile.member
      and current.freshness[member].controlId==members.controls[1].id
      and current.freshness[f.id].controlId==initiates.controls[1].id
      and current.freshness[f.id].expiresAt==initiates.controls[1].observedAt+600
      and not f.syncs and not f.click(member) and f.promote==0)
  if blank then
    check("only an individual officer click advances the Initiate after import",f.click(f.id) and f.promote==1
      and not f.click(f.id) and f.promote==1)
  else
    e.NOW=initiates.controls[1].observedAt+600;f.emit("GUILD_ROSTER_UPDATE")
    check("the imported result expires on its original clock without triggering a promotion",
      not f.click(f.id) and not f.click(member) and f.promote==0 and not f.syncs)
  end
end
for _,problem in ipairs({"offline rows hidden","rank table changed","native GUID missing","no Members","global custody conflict","combat"}) do
  local f,e,prepare=client(2,true)
  local steward=e.OlympusVerifyNativeRankConstants.profiles[2]
  for i,name in ipairs(steward.names) do f.names[i]=name end
  if problem~="no Members" then e.ROSTER[2].rankIndex=8 end
  f.emit("GUILD_ROSTER_UPDATE")
  local init=assert(prepare())
  local db=e.OlympusVerifyDB
  local original=db.memberPromotionChecks
  if problem=="offline rows hidden" then e.GetGuildRosterShowOffline=function() return false end
  elseif problem=="rank table changed" then f.names[3]="Unrecognized rank"
  elseif problem=="native GUID missing" then e.ROSTER[2].guid=nil
  elseif problem=="global custody conflict" then db.launchPromotionCustodyConflict=true
  elseif problem=="combat" then e.InCombatLockdown=function() return true end end
  local ok,message=f.q.CheckAllVeterans()
  check(problem.." returns an explanation and preserves all existing controls",ok==false and type(message)=="string" and #message>0
    and db.memberPromotionChecks==original and db.primeInitiateChecks==init and db.launchControl==f.discovery and not f.syncs and f.promote==0)
end
-- A returning Initiate with an actual saved, observed 9 -> 8 step can receive
-- a *new* signed recommendation. Never treat an old command as a continuation.
local function returned(blank)
  local f,e,prepare=client(1,blank)
  local profile=e.OlympusVerifyNativeRankConstants.profiles[2]
  local db,id=e.OlympusVerifyDB,f.id
  for i,name in ipairs(profile.names) do f.names[i]=name end
  local function publish(envelope,snapshot,change)
    local target=e.ROSTER[2].rankIndex
    local data,page=D.publish(e,{control=envelope.controls[1],actor=f.actor,guild=f.guild,realm=f.realm,
      scopeHash=f.scope,context=string.format("%032x",snapshot),snapshotId=snapshot,snapshotAt=e.NOW,
      specs={{guid=id,name="Candidate",start=target,final=target==9 and 8 or 6,intentId="test-return-"..snapshot}},ttl=600,total=#e.ROSTER})
    page.rankNames,page.rankSchemeDigest,page.rankProfile={unpack(profile.names)},profile.digest,profile.profile
    local row=page.promotions[1]
    row.intent.rankProfile,row.intent.rankSchemeDigest=profile.profile,profile.digest
    if target==8 then row.reason,row.intent.reason,row.targetName="knight-veteran","knight-veteran","Veteran" end
    if change then change(row,page) end
    local reply={version=1,id=envelope.id,records={data}}
    if target==9 then e.OlympusInitiateChecks=reply else e.OlympusMemberChecks=reply end
    e.OlympusLaunchSelected=nil
  end
  publish(assert(prepare()),525)
  assert(f.click(id))
  e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE");f.emit("PLAYER_LOGOUT")
  local old=db.launchPromotionAttempts[id]
  assert(old.completed and old.state=="confirmed" and old.target==8 and old.observedSlot==8)
  -- Load the saved copy in a new client session, at the same GUID and scope.
  e.ROSTER[2].rankIndex=9
  e.NOW=e.NOW+15*86400
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")),e)("OlympusVerify")
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyRosterModel.lua")),e)("OlympusVerify")
  f.q=e.OlympusLaunch229;f.emit("GUILD_ROSTER_UPDATE")
  f.read=function()
    local name,rank,slot=e.GetGuildRosterInfo(2)
    local ready,d=e.OlympusVerifyRosterModel.Promotions({{name=name,rank=rank,rankIndex=slot,guid=id,status="verified"}},f.q,e.NOW)
    return ready[id],d.byGuid[id]
  end
  return f,e,prepare,publish,old
end
for _,blank in ipairs({true,false}) do
  local f,e,prepare,publish,old=returned(blank)
  local id,db=f.id,e.OlympusVerifyDB
  local mode=blank and "bound realm" or "named realm"
  check(mode.." dated successful receipt alone cannot repeat an earlier promotion",not f.read() and not f.click(id) and f.promote==1)
  local fresh=prepare()
  check(mode.." a returned Initiate joins the next automatic check without claiming an old step",
    fresh and #fresh.controls==1 and fresh.controls[1].targetGuids[1]==id and fresh.controls[1].confirmations=="[]"
    and db.launchPromotionAttempts[id]==old and f.promote==1 and not f.syncs and not f.read())
  local function refused(why,change)
    publish(fresh,742,change)
    check(mode.." "..why.." cannot recycle the old promotion after a rank change",not f.read() and not f.click(id)
      and f.promote==1 and db.launchPromotionAttempts[id]==old and old.completed)
  end
  refused("the previous intent",function(row) row.intent.id=old.intentId end)
  refused("the previous approval time",function(row) row.intent.originSnapshotAt=old.attemptedAt end)
  refused("the previous token",function(row) row.intentToken=old.intentToken end)
  refused("the previous context",function(row,page) row.intent.originContext=old.contextId;page.scan.id=old.contextId end)
  refused("a changed character name",function(row) row.name="Other";row.intent.name="Other" end)
  refused("a negative result",function(row,page) page.promotions={};page.held={{name=row.name,guid=id,reason="unverified-initiate"}} end)
  publish(fresh,524)
  check(mode.." an older roster number with new clocks does not unlock the button",not f.read() and not f.click(id) and f.promote==1)
  publish(fresh,742)
  local ready,detail=f.read()
  check(mode.." only a new selected recommendation is ready with earlier rank history visible",ready and detail.state=="ready"
    and detail.reason:find("Guild activity",1,true) and f.promote==1 and db.launchPromotionAttempts[id]==old)
  check(mode.." review warns that the rank is lower again and cancel makes no request",
    f.q.ReviewDeskPromotions({{guid=id,name=e.GetGuildRosterInfo(2)}},"Member") and f.q.promotionConfirmInfo:GetText():find("lower again",1,true)
    and f.promote==1)
  f.q.promotionConfirmCancel:Click()
  check(mode.." a new separate officer click saves the exact previous receipt once",f.click(id) and not f.click(id)
    and f.promote==2 and db.launchPromotionAttempts[id].previous==old and old.completed and old.snapshotId==525
    and db.launchPromotionAttempts[id].state=="unknown" and db.launchPromotionAttempts[id].snapshotId==742)
  e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE");f.emit("PLAYER_LOGOUT")
  local saved=db.launchPromotionAttempts[id]
  check(mode.." logout keeps both completed histories and their distinct original snapshots",saved.completed and saved.previous
    and saved.previous.completed and saved.previous.snapshotId==525 and saved.snapshotId==742 and f.promote==2 and not f.syncs)
end
for _,block in ipairs({"old authority","unknown outcome","missing step","conflicting receipt","missing history hold","client block","wrong actor","name changed","wrong scope","storage conflict"}) do
  local f,e,prepare,_,old=returned(true)
  local id,db=f.id,e.OlympusVerifyDB
  if block=="old authority" then e.NOW=old.intentExpiresAt
  elseif block=="unknown outcome" then old.state,old.completed="unknown",false
  elseif block=="missing step" then old.steps={}
  elseif block=="conflicting receipt" then old.steps[1].snapshotId=old.selectedSnapshotId+3
  elseif block=="missing history hold" then db.launchPromotionSaveHolds={[id]={reason="retained"}}
  elseif block=="client block" then f.q.promotionBlocked=true
  elseif block=="wrong actor" then old.actorGuid="Player-1-0000CCCA"
  elseif block=="name changed" then e.ROSTER[2].name="Other"
  elseif block=="wrong scope" then old.scopeHash=string.rep("e",16)
  elseif block=="storage conflict" then db.launchPromotionCustodyConflict=true end
  f.emit("GUILD_ROSTER_UPDATE")
  check(block.." refuses returning Initiate checks and actions while preserving the receipt",not prepare() and not f.q.Select(id)
    and not f.q.SelectMany({id}) and not f.click(id) and not f.read() and db.launchPromotionAttempts[id]==old
    and f.promote==1 and not f.syncs)
end
for _,method in ipairs({"Select","SelectMany"}) do
  local f,e,_,_,old=returned(true)
  local db,id=e.OlympusVerifyDB,f.id
  check(method.." checks a returned Initiate on a clean control without dispatch",
    f.q[method](method=="Select" and id or {id}) and db.launchControl.confirmations=="[]" and db.launchControl.targetGuids[1]==id
    and db.launchPromotionAttempts[id]==old and f.promote==1 and f.syncs==1)
end
do
  -- Complete only the safe adjacent step of a saved Veteran promotion, then
  -- observe the same character back at Member weeks later.
  local f,e,prepare,publish,old=returned(true)
  local db,id=f.env.OlympusVerifyDB,f.id
  e.ROSTER[2].rankIndex=8;f.emit("GUILD_ROSTER_UPDATE")
  prepare();publish(db.memberPromotionChecks,742)
  local initial=f.q.Current().promotionByGuid[id].intent
  assert(not f.click(id) and f.promote==1 and db.launchPromotionAttempts[id]==old)
  loadOldStep(f,e,e.ROSTER[2],old)
  e.NOW=e.NOW+1;prepare()
  local steps=assert(db.memberPromotionChecks)
  local r,p=D.publish(e,{control=steps.controls[1],guild=f.guild,realm=f.realm,scopeHash=f.scope,actor=f.actor,
    specs={{guid=id,name="Candidate",start=8,final=5,ack=1,intentId=initial.id,origin={snapshotId=742,
      snapshotAt=initial.originSnapshotAt,context=initial.originContext,issued=initial.issuedAt,expires=initial.expiresAt}}},
    snapshotId=743,snapshotAt=e.NOW,total=2,context=string.rep("b",32)})
  p.rankProfile,p.rankSchemeDigest,p.rankNames=initial.rankProfile,initial.rankSchemeDigest,{unpack(f.names)}
  local row=p.promotions[1]
  row.targetSlot,row.intent.finalSlot,row.intent.rankProfile,row.intent.rankSchemeDigest=6,6,p.rankProfile,p.rankSchemeDigest
  e.OlympusLaunchSelected=nil;e.OlympusMemberChecks={version=1,id=steps.id,records={r}}
  assert(f.click(id));e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  local prior=db.launchPromotionAttempts[id]
  check("only the separate acknowledged Alt to Veteran click completes the saved intent",
    prior.completed and prior.target==6 and prior.previous==old and f.promote==2 and e.ROSTER[2].rankIndex==6)
  e.NOW=e.NOW+20*86400;e.ROSTER[2].rankIndex=8
  f.emit("GUILD_ROSTER_UPDATE");prepare()
  local renewal=assert(db.memberPromotionChecks)
  check("a former Veteran at Member joins the next ordinary read without reusing a previous confirmation",
    renewal.controls[1].confirmations=="[]" and renewal.controls[1].targetGuids[1]==id and not f.read() and not f.click(id))
  publish(renewal,788)
  local ready,info=f.read()
  check("the fresh Veteran result retains both records and cannot move a returned Member into Alt",
    not ready and info.state=="guild_veteran" and info.reason:find("lower again",1,true) and not f.click(id)
    and db.launchPromotionAttempts[id]==prior and prior.previous==old and f.promote==2 and not f.syncs)
end
local function reviewedPair()
  local f,e,prepare,record=client(43,true)
  local envelope=prepare()
  local id1,id2=f.id,envelope.controls[2].targetGuids[1]
  e.OlympusInitiateChecks={version=1,id=envelope.id,records={record(envelope.controls[1],101,id1),
    record(envelope.controls[2],101,id2),record(envelope.controls[3],101,false)}}
  local function pick(id)
    for i,row in ipairs(e.ROSTER) do if row.guid==id then return {guid=id,name=e.GetGuildRosterInfo(i)},row end end
  end
  local first,row1=pick(id1);local second,row2=pick(id2)
  check("duplicate and renamed picks cannot open a promotion review",not f.q.ReviewDeskPromotions({first,first})
    and not f.q.ReviewDeskPromotions({{guid=id1,name=second.name}}) and f.promote==0)
  check("reviewing two named Initiates spanning pages does not issue a command",f.q.ReviewDeskPromotions({first,second}) and f.promote==0)
  local sent={}
  e.SECURE_MACRO_EXECUTE=function(text) sent[#sent+1]=text end
  local b=f.q.promotionConfirmButton
  return f,e,first,row1,second,row2,b,sent
end
do
  local f,e,first,_,second,_,b,sent=reviewedPair()
  check("an open review is above the roster and can be explicitly reopened",f.q.promotionConfirm:GetFrameStrata()=="FULLSCREEN_DIALOG"
    and f.q.ReviewDeskPromotions({first},"Member") and f.q.confirmGuid==first.guid and #sent==0)
  check("a Veteran button cannot replace the current review with an Initiate promotion",
    not f.q.ReviewDeskPromotions({second},"Veteran") and f.q.confirmGuid==first.guid and #sent==0)
  b:Click()
  check("a reviewed second set opens even when a submitted review still owns the dialog",
    f.q.ReviewDeskPromotions({second},"Member") and f.q.confirmGuid==second.guid and f.q.pending[first.guid] and #sent==1)
  b:Click();b:Click()
  check("reopening the review preserves custody and refuses replay",#sent==2 and sent[2]=="/gpromote "..second.name
    and f.q.pending[first.guid] and f.q.pending[second.guid] and not f.q.ReviewDeskPromotions({first},"Member"))
  local scheme={member=8,veteran=6}
  check("a Knight Initiate's next action stays in the Member lane until Member is reached",
    f.q.PromotionLane(9,"Veteran",scheme)=="Member" and not f.q.PromotionLane(8,"Veteran",scheme)
    and f.q.PromotionLane(7,"Veteran",scheme)=="Veteran" and not f.q.PromotionLane(6,"Veteran",scheme)
    and not f.q.PromotionLane(8,"Member",scheme))
end
do
  local f,e,first,row1,second,row2,b,sent=reviewedPair()
  local id1,id2=first.guid,second.guid
  b:Click()
  check("the next reviewed promotion is available while the first rank receipt is outstanding",f.q.pending[id1] and not f.q.pending[id2]
    and #sent==1 and sent[1]=="/gpromote "..first.name and f.q.confirmGuid==id2 and b:IsEnabled())
  b:Click();b:Click()
  check("two hardware releases spend two signed names once without receiving prior results",#sent==2 and sent[2]=="/gpromote "..second.name
    and f.q.pending[id1] and f.q.pending[id2] and not b:IsEnabled() and not b:GetAttribute("type1"))
  row2.rankIndex=8;e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  check("the second promotion can be observed before the first without issuing or replaying a click",not f.q.pending[id2] and f.q.pending[id1]
    and #sent==2 and f.q.promotionConfirmInfo:GetText():find("1 awaiting a receipt",1,true))
  row1.rankIndex=8;e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  check("every rank receipt belongs to its own GUID and exact next rank",not f.q.pending[id1] and not f.q.pending[id2]
    and #sent==2 and f.q.promotionConfirmInfo:GetText():find("2 rank changes observed",1,true))
end
do
  local f,e,first,row1,second,row2,b,sent=reviewedPair()
  b:Click();b:Click()
  row1.rankIndex,row2.rankIndex=8,8;e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  check("one fresh roster confirms two exact named rank increases together",not f.q.pending[first.guid] and not f.q.pending[second.guid]
    and #sent==2 and f.q.promotionConfirmInfo:GetText():find("2 rank changes observed",1,true))
end
do
  local f,e,first,row1,second,row2,b,sent=reviewedPair()
  b:Click();row2.rankIndex=8;b:Click()
  check("a rank changed since review cannot spend the next click or dispatch another selected name",#sent==1 and f.q.pending[first.guid]
    and not f.q.pending[second.guid] and not f.q.promotionConfirm:IsShown())
end
do
  local f,e,first,row1,second,row2,b,sent=reviewedPair()
  b:Click();b:Click();f.q.promotionConfirmCancel:Click()
  f.emit("ADDON_ACTION_BLOCKED","OlympusVerify","C_GuildInfo.Promote()")
  row1.rankIndex,row2.rankIndex=8,8;e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
  check("late unnamed client refusal after close keeps both attempted rank outcomes unknown",f.q.promotionBlocked and f.q.pending[first.guid]
    and f.q.pending[second.guid] and f.q.pending[first.guid].record.state=="unknown" and f.q.pending[second.guid].record.state=="unknown" and #sent==2)
end
for _,blank in ipairs({false,true}) do
  local f,e,prepare,record=client(43,blank)
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyRosterModel.lua")),e)("OlympusVerify")
  local rows={}
  for i=2,#e.ROSTER do
    local member=e.ROSTER[i]
    rows[#rows+1]={name=member.name,guid=member.guid,rank="Initiate",rankIndex=9,status="verified"}
  end
  local function readiness() return e.OlympusVerifyRosterModel.Promotions(rows,f.q,e.NOW) end
  local envelope=prepare()
  local mode=blank and "bound blank realm" or "observed realm"
  check(mode.." automatically prepares all 43 Initiates in three pages",envelope and #envelope.controls==3)
  local seen,macs={},{}
  for i,c in ipairs(envelope.controls) do
    check(mode.." page "..i.." bounded and scope-bound",#c.targetGuids==(i<3 and 20 or 3)
      and c.version==(blank and 5 or 4) and c.confirmations=="[]" and c.guid==f.actor and c.scopeHash==f.scope)
    for j,id in ipairs(c.targetGuids) do assert(not seen[id] and (j==1 or c.targetGuids[j-1]<id));seen[id]=true end
    macs[i]=c.mac
  end
  check(mode.." set signature binds exact ordered pages",
    envelope.mac==e.OlympusHmac.hmacSha256hex(e.OlympusVerifyConfig.secret,"prime-initiate-sweep|1|"..envelope.id.."|"..table.concat(macs,",")):sub(1,32))
  check(mode.." no forced Sync or promotion",not f.syncs and f.promote==0 and f.restricted==0
    and e.OlympusVerifyDB.launchControl==f.discovery and e.OlympusLaunchSelected==nil)
  check(mode.." unchanged export reuses existing controls",prepare()==envelope)
  local ready,details=readiness()
  check(mode.." verified characters await a loaded result without requeueing or promoting",
    not next(ready) and details.byGuid[f.id].state=="checking" and details.byGuid[f.id].label=="Awaiting Watcher result"
    and details.state=="pending" and not f.syncs and f.promote==0 and e.OlympusVerifyDB.primeInitiateChecks==envelope)
  local first=record(envelope.controls[1],101,true)
  e.OlympusInitiateChecks={version=1,id=envelope.id,records={first}}
  local current=f.q.Current()
  check(mode.." partial read only covers the 20 completed targets",current.backgroundChecks.checked==20 and current.backgroundChecks.pending==23
    and current.freshness[f.id].snapshotId==101 and current.backgroundChecks.total==43 and f.promote==0)
  ready,details=readiness()
  local other=envelope.controls[1].targetGuids[1]
  if other==f.id then other=envelope.controls[1].targetGuids[2] end
  check(mode.." a completed read offers Promote immediately only for the recommended character",
    ready[f.id] and details.byGuid[f.id].state=="ready" and not ready[other]
    and details.byGuid[other].label=="No promotion available" and not f.syncs and f.promote==0)
  local name
  for _,row in ipairs(rows) do if row.guid==other then name=row.name end end
  first.page.held={{guid=other,name=name,reason="unverified-initiate"}}
  local secondPending=record(envelope.controls[2],102,false)
  secondPending.running,secondPending.completed=true,false
  e.OlympusInitiateChecks.records[2]=secondPending
  ready,details=readiness()
  check(mode.." shows the returned verification hold even for a locally Verified display",
    not ready[other] and details.byGuid[other].state=="held" and details.byGuid[other].label=="Verification required")
  check(mode.." distinguishes a loaded running check from one awaiting its first result",
    details.byGuid[envelope.controls[2].targetGuids[1]].label=="Watcher check in progress"
    and details.byGuid[envelope.controls[3].targetGuids[1]].label=="Awaiting Watcher result"
    and details.verifiedAwaitingResult==23 and f.promote==0)
  e.NOW=e.NOW+75
  local second=record(envelope.controls[2],102,false)
  e.OlympusInitiateChecks.records[2]=second
  current=f.q.Current()
  check(mode.." later receipt cannot renew earlier group or expire unread groups at 60s",
    current.backgroundChecks.checked==40 and current.backgroundChecks.pending==3
    and current.freshness[f.id].page==first.page and first.page.snapshotAt<second.page.snapshotAt)
  f.emit("GUILD_ROSTER_UPDATE")
  check(mode.." single fresh positive requires an actual separate officer click",f.promote==0 and f.click(f.id) and f.promote==1)
  check(mode.." previous positive or repeated click cannot send a second rank command",not f.click(f.id) and f.promote==1)
  e.NOW=e.NOW+526
  local stillRunning=record(envelope.controls[3],103,false)
  stillRunning.running,stillRunning.completed=true,false
  e.OlympusInitiateChecks.records[3]=stillRunning
  current=f.q.Current()
  check(mode.." initial signed deadline holds incomplete and complete pages",current.backgroundChecks.held==43 and current.backgroundChecks.checked==0)
  ready,details=readiness()
  check(mode.." expired negative results no longer describe current eligibility",
    not next(ready) and details.byGuid[other].state=="expired" and details.byGuid[other].label=="Eligibility check expired")
end
do
  local f,e,prepare=client(201,true)
  local hints={}
  local priority={}
  for _,i in ipairs({39,83,117,149,189}) do
    local guid=e.ROSTER[i].guid
    hints[#hints+1]={guid=guid}
    priority[guid]=true
  end
  e.OlympusVerifyAPI.Roster.DisplaySource=function() return nil,"stale",true,hints end
  local envelope=prepare()
  local prioritized=0
  for _,guid in ipairs(envelope.controls[1].targetGuids) do if priority[guid] then prioritized=prioritized+1 end end
  local current=f.q.Current()
  check("five dated links across 201 native Initiates all reach the first signed page",
    #envelope.controls==11 and prioritized==5 and current.backgroundChecks.total==201)
  check("dated hints alone leave every row awaiting the Worker",current.backgroundChecks.checked==0
    and #current.promotions==0 and not f.click(hints[1].guid) and f.promote==0)
end
do
  local f,e,prepare,record,verified=client(41,false)
  local a=prepare()
  check("unchanged first results-loading reload keeps its original control",prepare()==a)
  e.OlympusInitiateChecks={version=1,id=a.id,records={record(a.controls[1],77,true)}}
  f.content="b"
  local b=prepare()
  check("unrelated native changes allow one import of an incomplete signed set",b==a and not e.OlympusVerifyDB.primeInitiateInputs.awaitingLoad)
  b=prepare()
  local current=f.q.Current()
  check("new sweep does not take a positive from earlier cycle",current.backgroundChecks.total==41 and current.backgroundChecks.checked==0
    and b.id~=a.id and not f.click(f.id) and f.promote==0)
  e.OlympusInitiateChecks={version=1,id=b.id,records={record(b.controls[1],78,false)}}
  verified[#verified+1]={guid=e.ROSTER[3].guid}
  check("new verification rotates even if its GUID stays on same page",prepare().id~=b.id)
end
for _,blank in ipairs({false,true}) do
  local f,e,prepare,record=client(43,blank)
  local cycle=prepare()
  local pages,first=cycle.controls,record(cycle.controls[1],101,true)
  local secondGuid=pages[2].targetGuids[1]
  local later=record(pages[2],101,secondGuid)
  local waiting=record(pages[3],101,false)
  waiting.page,waiting.coveredGuids,waiting.completed,waiting.running=nil,{},false,true
  e.OlympusInitiateChecks={version=1,id=cycle.id,records={first,later,waiting}}
  -- This session loaded only one result. The Watcher completes the rest on
  -- disk while WoW is running. Lua won't see those bytes until the next load.
  later.page,later.coveredGuids,later.completed,later.running=nil,{},false,true
  e.NOW=e.NOW+30
  check("displayed first page plus pending records does not spend the unchanged-source handoff",
    prepare()==cycle and e.OlympusVerifyDB.primeInitiateInputs.awaitingLoad
      and f.q.Current().backgroundChecks.checked==20 and not f.click(secondGuid))
  e.NOW=e.NOW+30
  check("one normal import reload preserves the signed set while the native content is unchanged",
    prepare()==cycle and e.OlympusVerifyDB.primeInitiateInputs.awaitingLoad)
  e.OlympusInitiateChecks.records[2]=record(pages[2],101,secondGuid)
  e.OlympusInitiateChecks.records[3]=record(pages[3],101,false)
  local full=f.q.Current()
  check("one import sees all 43 results and the second-page positive on its own original dated control",
    full.backgroundChecks.checked==43 and full.backgroundChecks.pending==0 and full.freshness[secondGuid].controlId==pages[2].id
      and full.freshness[secondGuid].page==e.OlympusInitiateChecks.records[2].page and full.freshness[secondGuid].expiresAt==cycle.controls[1].observedAt+600
      and f.promote==0 and not f.syncs)
  f.content="b"
  check("subsequent changed-source export rotates without borrowing the previous positive",
    prepare().id~=cycle.id and f.q.Current().backgroundChecks.checked==0 and not f.click(secondGuid) and f.promote==0)
end
do
  local f,e,prepare,record,verified=client(41,false)
  local cycle=prepare()
  e.OlympusInitiateChecks={version=1,id=cycle.id,records={record(cycle.controls[1],88,true)}}
  f.content="b"
  verified[#verified+1]={guid=e.ROSTER[3].guid}
  check("even a first handoff refuses changed verified targets in an otherwise unchanged partition",prepare().id~=cycle.id)
  cycle=e.OlympusVerifyDB.primeInitiateChecks
  e.OlympusVerifyAPI.AutoSyncFacts=function() return nil end
  check("unknown native content cannot authorize the one-time handoff",prepare().id~=cycle.id)
end
do
  local f,e,prepare,record=client(21,false)
  local q=prepare()
  local held=record(q.controls[2],45,false)
  held.page,held.coveredGuids,held.completed,held.running,held.stoppedReason=nil,{},false,false,"source-refused"
  e.OlympusInitiateChecks={version=1,id=q.id,records={record(q.controls[1],45,true),held}}
  check("a terminal source refusal has no action authority",f.q.Current().backgroundChecks.held==1)
  f.content="b"
  check("all terminal outcomes rotate on a changed source without an extra import",prepare().id~=q.id)
end
-- The result can exist on disk while Lua still sees a partial set. Exercise
-- both sides of a relog using fresh module instances and the real roster export.
do
  local function boot(saved,roster,now,results)
    local f,e,_,record=client(24,false)
    e.OlympusVerifyDB=saved or {}
    e.ROSTER,e.NOW=roster or e.ROSTER,now or e.NOW
    e.OlympusInitiateChecks=results
    e.PLAYER_GUID=f.actor
    e.UnitName=function() return "Officer" end
    for _,name in ipairs({"OlympusVerify.lua","OlympusVerifyLaunch229.lua"}) do
      setfenv(assert(loadfile("../OlympusVerify/"..name)),e)("OlympusVerify")
    end
    f.q=e.OlympusLaunch229
    local core=e.OlympusVerifyFrame
    local function event(kind,...) core:GetScript("OnEvent")(core,kind,...) end
    event("ADDON_LOADED","OlympusVerify")
    event("GUILD_ROSTER_UPDATE")
    f.emit("GUILD_ROSTER_UPDATE")
    return f,e,event,record
  end
  local f,e,event,record=boot()
  event("PLAYER_LOGOUT")
  local db=e.OlympusVerifyDB
  local original=db.primeInitiateChecks
  local native=db.primeInitiateInputs.native
  local first,second=original.controls[1],original.controls[2]
  local target=second.targetGuids[1]
  local visible=record(first,91,false)
  local onDisk=record(second,91,target)
  e.OlympusInitiateChecks={version=1,id=original.id,records={visible}}
  check("unseen second-page Initiate has no loaded promotion while its signed result is on disk",
    f.q.Current().backgroundChecks.pending==4 and f.q.Current().freshness[target].actionHeld and not f.click(target))
  local previousLevel,previousAway=e.ROSTER[2].level,e.ROSTER[2].away
  e.ROSTER[2].level,e.ROSTER[2].away=previousLevel+1,previousAway+1
  e.NOW=e.NOW+2
  event("PLAYER_LOGOUT")
  check("real logout exports changed level and last-online with the original pending controls and deadline",
    db.roster.members[2].level==previousLevel+1 and db.roster.members[2].lastOnline==(previousAway+1)*86400
      and e.OlympusVerifyAPI.AutoSyncFacts(true).sweepDigest~=native and db.primeInitiateChecks==original
      and db.primeInitiateInputs.native==native and db.primeInitiateInputs.awaitingLoad==false)
  local loaded,session,save=boot(db,e.ROSTER,e.NOW,{version=1,id=original.id,records={visible,onDisk}})
  local current=loaded.q.Current()
  check("a fresh client accepts the unseen positive only on its prior signed second-page control",
    current.backgroundChecks.checked==24 and current.backgroundChecks.pending==0 and current.freshness[target].controlId==second.id
      and current.freshness[target].page==onDisk.page and current.freshness[target].expiresAt==second.observedAt+600
      and #current.promotions==1 and current.promotions[1].guid==target and f.promote==0 and loaded.promote==0)
  -- Within the routine same-source interval, an exact original snapshot is
  -- still reusable. It must never grant a second changed-source handoff.
  session.ROSTER[2].level,session.ROSTER[2].away=previousLevel,previousAway
  save("PLAYER_LOGOUT")
  check("exact original source can reuse its current results after relog without rearming the import",
    session.OlympusVerifyAPI.AutoSyncFacts(true).sweepDigest==native and db.primeInitiateChecks==original
      and db.primeInitiateInputs.awaitingLoad==false)
  session.ROSTER[2].level=previousLevel+2
  save("PLAYER_LOGOUT")
  check("following changed-source logout rotates and clears the old positive without promotion",
    db.primeInitiateChecks.id~=original.id and loaded.q.Current().freshness[target].actionHeld
      and not loaded.q.Current().promotionByGuid[target] and not loaded.click(target) and loaded.promote==0)
end
-- Each case begins with a positive from the first signed page and a still
-- unread second page. Subject or proof changes must retire that positive.
local function invalidatesInitiateRead(label,change)
  local f,e,prepare,record,verified=client(21,false)
  local old=prepare()
  e.OlympusInitiateChecks={version=1,id=old.id,records={record(old.controls[1],81,true)}}
  assert(f.q.Current().promotionByGuid[f.id] and f.q.Current().backgroundChecks.pending==1)
  change(f,e,verified,old)
  local replacement=prepare()
  local current=f.q.Current()
  local source=current and current.freshness[f.id]
  check(label,(not replacement or replacement.id~=old.id) and (not source or source.controlId~=old.controls[1].id)
    and not f.click(f.id) and f.promote==0)
end
invalidatesInitiateRead("officer GUID change retires the incomplete signed set",function(f,e)
  f.actor="Player-1-0000AAAB";e.ROSTER[1].guid=f.actor
end)
invalidatesInitiateRead("officer name change retires the incomplete signed set",function(_,e) e.ROSTER[1].name="Other Officer" end)
invalidatesInitiateRead("officer rank change retires the incomplete signed set",function(f,e)
  e.ROSTER[1].rankIndex=2;e.GetGuildInfo=function() return f.guild,f.names[3],2 end
end)
invalidatesInitiateRead("another recognized rank scheme retires the incomplete signed set",function(f,e)
  for i,name in ipairs(e.OlympusVerifyNativeRankConstants.profiles[2].names) do f.names[i]=name end
end)
invalidatesInitiateRead("changed target GUID retires the incomplete signed set",function(_,e) e.ROSTER[2].guid="Player-1-0000BBBC" end)
invalidatesInitiateRead("changed target name retires the incomplete signed set",function(_,e) e.ROSTER[2].name="Renamed Candidate" end)
invalidatesInitiateRead("changed target rank retires the incomplete signed set",function(_,e) e.ROSTER[2].rankIndex=8 end)
invalidatesInitiateRead("loss of verified priority retires the incomplete signed set",function(_,_,verified) verified[1]=nil end)
invalidatesInitiateRead("a changed native realm retires the incomplete signed set",function(f) f.realm="Other Realm" end)
invalidatesInitiateRead("an existing promotion hold retires the signed read for that target",function(f,e)
  e.OlympusVerifyDB.launchPromotionSaveHolds={[f.id]=true}
end)
invalidatesInitiateRead("tampered original native digest cannot reuse a signed read",function(_,e)
  e.OlympusVerifyDB.primeInitiateInputs.native=string.rep("b",64)
end)
invalidatesInitiateRead("tampered subject proof cannot reuse an exact-source read",function(_,e)
  e.OlympusVerifyDB.primeInitiateInputs.proof=string.rep("0",32)
end)
invalidatesInitiateRead("legacy missing subject proof rotates even on the exact native source",function(_,e)
  e.OlympusVerifyDB.primeInitiateInputs.proof=nil
end)
invalidatesInitiateRead("incomplete unspent read expires at its original deadline despite changed native data",function(f,e)
  e.NOW=e.NOW+600;f.content="b"
end)
for _,changed in ipairs({false,true}) do
  local f,e,prepare,record=client(999,false)
  local cycle=prepare()
  local first=record(cycle.controls[1],92,true)
  e.OlympusInitiateChecks={version=1,id=cycle.id,records={first}}
  e.NOW=e.NOW+300
  if changed then
    f.content="b"
    check("50-page import keeps the signed issue time across unrelated native changes at five minutes",
      prepare()==cycle and not e.OlympusVerifyDB.primeInitiateInputs.awaitingLoad and f.q.Current().backgroundChecks.checked==20)
    check("50-page changed native handoff cannot be spent twice",prepare().id~=cycle.id and f.q.Current().backgroundChecks.checked==0)
  else
    check("a fresh 50-page cycle can import at 300 seconds",prepare()==cycle and e.OlympusVerifyDB.primeInitiateInputs.awaitingLoad)
    check("import preserves its first page's expiry and pending groups",f.q.Current().backgroundChecks.checked==20
      and f.q.Current().backgroundChecks.pending==979 and first.page.expiresAt==cycle.controls[1].observedAt+600)
    e.NOW=e.NOW+50
    check("a 350-second-old unfinished cycle rotates even with identical content",prepare().id~=cycle.id)
  end
end
for _,age in ipairs({301,600}) do
  local f,e,prepare,record=client(21,false)
  local cycle=prepare()
  local records={record(cycle.controls[1],67,true)}
  if age==301 then records[2]=record(cycle.controls[2],67,false) end
  e.OlympusInitiateChecks={version=1,id=cycle.id,records=records}
  e.NOW=e.NOW+age
  if age==600 then
    check("at the original 600-second deadline every covered row is held",f.q.Current().backgroundChecks.held==21 and not f.click(f.id))
  end
  check("routine refresh rotates at 301s and an unspent import cannot cross 600s",prepare().id~=cycle.id)
end
do
  local f,e,prepare,record=client(42,false)
  e.ROSTER[#e.ROSTER].guid=nil
  local init=prepare()
  check("named-realm collection records missing GUIDs and preserves known local targets",init and e.OlympusVerifyDB.primeInitiateMissingGuids==1
    and #init.controls==3 and #init.controls[3].targetGuids==1)
  local data=record(init.controls[1],20,true)
  e.OlympusInitiateChecks={version=1,id=init.id,records={data}}
  init.mac=string.rep("0",32)
  check("changed envelope cannot enable old positives",not f.q.Current().backgroundChecks and not f.click(f.id))
  e.ROSTER[3].guid=f.id
  check("duplicate GUIDs invalidate coverage",prepare()==nil)
  e.ROSTER={e.ROSTER[1]}
  check("empty native pool clears previous cycle",prepare()==nil and not f.q.Current().backgroundChecks)
end
do
  local f,e=client(999,false)
  local function load(name) setfenv(assert(loadfile("../OlympusVerify/"..name)),e)("OlympusVerify") end
  e.PLAYER_GUID=f.actor
  e.UnitName=function() return "Officer" end
  e.OlympusVerifyDB={}
  load("OlympusVerify.lua")
  load("OlympusVerifyLaunch229.lua")
  local core=e.OlympusVerifyFrame
  local event=core:GetScript("OnEvent")
  event(core,"ADDON_LOADED","OlympusVerify")
  event(core,"GUILD_ROSTER_UPDATE")
  check("a native roster event never signs or dispatches 50 background checks on a timer",e.OlympusVerifyDB.primeInitiateChecks==nil and not f.syncs and f.promote==0)
  event(core,"PLAYER_LOGOUT")
  local set=e.OlympusVerifyDB.primeInitiateChecks
  check("real core logout exports the complete 1000-player roster and signs 999 Initiates",set and #set.controls==50 and #set.controls[50].targetGuids==19
    and e.OlympusVerifyDB.roster.total==1000 and not f.syncs and f.promote==0)
  local sweep=e.OlympusLaunch229.Current().backgroundChecks
  check("a 50-group request without replies is fully visible as pending",sweep.total==999 and sweep.pending==999 and sweep.checked==0)
  -- This non-Initiate changes rank on the last row; the other 998 requests
  -- retain the exact same GUIDs, partitions and order across both exports.
  e.ROSTER[1000].rankIndex=7
  event(core,"PLAYER_LOGOUT")
  local partial=e.OlympusVerifyDB.primeInitiateChecks
  check("complete source records its native digest independent of the signed targets",
    partial and type(e.OlympusVerifyDB.primeInitiateInputs.native)=="string" and #partial.controls==50)
  e.NOW=e.NOW+1
  event(core,"PLAYER_LOGOUT")
  check("fresh timestamp alone preserves the partially loaded 1000-row request",e.OlympusVerifyDB.primeInitiateChecks==partial)
  e.ROSTER[1000].rankIndex=6
  event(core,"PLAYER_LOGOUT")
  check("a non-target rank change preserves one import with a different full roster digest",
    e.OlympusVerifyDB.primeInitiateChecks==partial and not e.OlympusVerifyDB.primeInitiateInputs.awaitingLoad
      and e.OlympusVerifyAPI.AutoSyncFacts(true).sweepDigest~=e.OlympusVerifyDB.primeInitiateInputs.native)
  event(core,"PLAYER_LOGOUT")
  local rotated=e.OlympusVerifyDB.primeInitiateChecks
  check("non-target Alt to Veteran never extends the signed cycle after its import is spent",
    rotated and rotated.id~=partial.id and rotated.mac~=partial.mac
      and table.concat(rotated.controls[50].targetGuids,",")==table.concat(partial.controls[50].targetGuids,",")
      and f.promote==0 and not f.syncs)
end
local function notifications(blank)
  local f,e,prepare,record=client(23,blank)
  local api=e.OlympusVerifyAPI
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerify.lua")),e)("OlympusVerify")
  api.Roster.IsEnrolledPrimeGM=e.OlympusVerifyAPI.Roster.IsEnrolledPrimeGM
  e.OlympusVerifyAPI=api
  local hash=e.OlympusHmac.sha256hex
  local enrolled="prime-guild-master|1|"..f.actor
  e.OlympusHmac.sha256hex=function(data)
    if data==enrolled then return "d0988804294170b3414fcaf60ea77658d3b511bbd0c1ccf4286b04e47d935a16" end
    return hash(data)
  end
  e.ROSTER[1].name,e.ROSTER[1].rankIndex="Fern Melder",0
  e.GetGuildInfo=function() return f.guild,f.names[e.ROSTER[1].rankIndex+1],e.ROSTER[1].rankIndex end
  f.realm="CAMWOW US2 Realm 3 PvE";f.scope=D.scope(e,f.guild,f.realm)
  api.Name={Mine=function() return e.ROSTER[1].name end}
  setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")),e)("OlympusVerify");f.q=e.OlympusLaunch229
  f.emit("GUILD_ROSTER_UPDATE")
  local calls={}
  e.OlympusVerifyAutoSync={ShowReadyNotice=function(count,expiry) calls[#calls+1]={count,expiry} end}
  local cycle=prepare()
  local second=cycle.controls[2].targetGuids[1]
  local function publish(first,later)
    e.NOW=e.NOW+1;f.emit("GUILD_ROSTER_UPDATE")
    e.OlympusInitiateChecks={version=1,id=cycle.id,records={record(cycle.controls[1],92,first),record(cycle.controls[2],92,later)}}
    local names={}
    for _,member in ipairs(e.ROSTER) do names[member.guid]=member.name end
    for _,result in ipairs(e.OlympusInitiateChecks.records) do
      local promotion=result.page.promotions[1]
      for _,guid in ipairs(result.coveredGuids) do
        if not promotion or promotion.guid~=guid then
          table.insert(result.page.held,{guid=guid,name=names[guid],reason="unverified-initiate"})
        end
      end
    end
  end
  local function poll(safe) f.q.PollInitiateAlerts(function() return safe~=false end) end
  return f,e,cycle,second,publish,poll,calls,prepare
end
for _,blank in ipairs({false,true}) do
  local f,e,cycle,_,publish,_,_,prepare=notifications(blank)
  e.NOW=e.NOW+572
  e.OlympusVerifyAutoSync.Status=function() return {requested=true} end
  check("explicit ready-list import preserves the same pre-expiry evidence",
    f.q.ArmReadyReview() and prepare()==cycle)
  f.q.CancelReadyReview()
  check("cancelling ready-list import restores regular renewal",prepare().id~=cycle.id)
end
do
  local f,e,cycle,_,publish,poll=notifications(false)
  local q=f.q
  local opens=0;e.OlympusVerifyRoster={ShowReadyInitiates=function() opens=opens+1 end}
  check("enrolled observed-realm Fern can request one review",q.ArmReadyReview())
  q.OpenRequestedReview(function() return true end)
  check("requesting a post-import review cannot open or promote before reload",opens==0 and f.promote==0)
  local function reload()
    setfenv(assert(loadfile("../OlympusVerify/OlympusVerifyLaunch229.lua")),e)("OlympusVerify")
    f.q=e.OlympusLaunch229;f.emit("GUILD_ROSTER_UPDATE")
  end
  reload()
  local guid=e.UnitGUID;e.UnitGUID=function() return nil end;f.q.OpenRequestedReview(function() return true end);e.UnitGUID=guid
  check("a temporarily unreadable player during login preserves the one-shot review",opens==0 and e.OlympusVerifyDB.primeReadyReview)
  f.q.OpenRequestedReview(function() return false end)
  check("post-import list waits for a safe client",opens==0 and e.OlympusVerifyDB.primeReadyReview)
  f.q.OpenRequestedReview(function() return true end);f.q.OpenRequestedReview(function() return true end)
  check("one requested reload opens the actual review path exactly once even with no new toast or candidate",opens==1 and not e.OlympusVerifyDB.primeReadyReview and f.promote==0 and not f.syncs)
  f.realm="Other Realm";check("another realm cannot arm a review",not f.q.ArmReadyReview())
  f.realm="CAMWOW US2 Realm 3 PvE";e.UnitGUID=function() return "Player-1-00ABCDEF" end
  check("a same-name other GUID on the official realm cannot arm a review",not f.q.ArmReadyReview())
  e.UnitGUID=function() return f.actor end;e.ROSTER[1].rankIndex=1
  check("an enrolled former GM cannot arm a review",not f.q.ArmReadyReview())
end
for _,bad in ipairs({"ok","stale","wrong-scope","extra-field","bad-id","unknown","native-nonempty"}) do
  local f,e,cycle,_,publish,poll,calls=notifications(true)
  local db=e.OlympusVerifyDB
  local previous=e.ROSTER;e.ROSTER={previous[1]}
  if bad=="native-nonempty" then e.ROSTER[2]=previous[2] end
  db.primeInitiateChecks=nil
  e.OlympusInitiateChecks={version=1,kind="no-native-initiates",scopeHash=f.scope,snapshotId=77,snapshotAt=e.NOW,records={}}
  if bad=="stale" then e.OlympusInitiateChecks.snapshotAt=e.NOW-600
  elseif bad=="wrong-scope" then e.OlympusInitiateChecks.scopeHash=string.rep("0",16)
  elseif bad=="extra-field" then e.OlympusInitiateChecks.another=true
  elseif bad=="bad-id" then e.OlympusInitiateChecks.snapshotId=0
  elseif bad=="unknown" then e.OlympusInitiateChecks=nil end
  local reads=0
  local native=e.GetGuildRosterInfo
  e.GetGuildRosterInfo=function(...) reads=reads+1;return native(...) end
  f.emit("GUILD_ROSTER_UPDATE");poll()
  check("only fresh corroborated zero sets an empty baseline: "..bad,(db.primeInitiateNotices and db.primeInitiateNotices.baseline==true or false)==(bad=="ok") and #calls==0)
  if bad=="native-nonempty" then
    local first=reads
    for i=1,5 do e.NOW=e.NOW+5;f.emit("GUILD_ROSTER_UPDATE");poll() end
    check("a contradictory zero cannot read the native roster on every timer or roster update",first>0 and reads==first)
    e.NOW=e.NOW+5;e.ROSTER={previous[1]};f.emit("GUILD_ROSTER_UPDATE");poll()
    check("a genuinely empty roster after the retry delay can corroborate the original zero",reads>first and db.primeInitiateNotices.baseline and #calls==0)
  elseif bad=="ok" then
    local empty=e.OlympusInitiateChecks
    e.ROSTER=previous;db.primeInitiateChecks=cycle;publish(true,false);poll()
    check("first ready member after true zero alerts without a whisper",#calls==1)
    e.ROSTER={previous[1]};db.primeInitiateChecks=nil;e.OlympusInitiateChecks=empty;f.emit("GUILD_ROSTER_UPDATE");poll()
    check("old zero cannot clear a newer dated positive",db.primeInitiateNotices.seen[f.id]>0)
    e.NOW=e.NOW+1;e.OlympusInitiateChecks={version=1,kind="no-native-initiates",scopeHash=f.scope,snapshotId=78,snapshotAt=e.NOW,records={}};poll()
    e.ROSTER=previous;db.primeInitiateChecks=cycle;publish(true,false);poll()
    check("same GUID returning after a true native empty result can alert again",#calls==2)
  end
end
for _,blank in ipairs({false,true}) do
  local f,e,cycle,second,publish,poll,calls=notifications(blank)
  publish(true,false);poll()
  check("first complete eligibility baseline leaves existing ready members quiet",#calls==0 and e.OlympusVerifyDB.primeInitiateNotices.baseline)
  publish(true,second);poll(false)
  check("new readiness waits until safe",#calls==0)
  poll()
  check("new later-page eligible native Initiate is announced without whisper or reload",#calls==1 and calls[1][1]==1 and calls[1][2]==cycle.controls[2].observedAt+600
    and e.PRINTS[#e.PRINTS]:find("/olv ready",1,true) and not f.syncs and f.promote==0)
  poll();publish(true,second);poll()
  check("same eligibility from another page read never repeats a notice",#calls==1)
  publish(true,false);local page=e.OlympusInitiateChecks.records[2]
  page.completed,page.running,page.page,page.coveredGuids=false,true,nil,{}
  poll();publish(true,second);poll()
  check("partial or pending coverage cannot re-arm an old positive",#calls==1)
  publish(true,false);poll();publish(true,second);poll()
  check("explicit later negative followed by positive alerts once for this new opportunity",#calls==2 and f.promote==0)
end
do
  local f,e,cycle,_,publish,poll,calls=notifications(true)
  local proof={member=true,observedAt=e.NOW,scopeHash=f.scope}
  check("an observed whisper matches only its current native Initiate",not f.q.IsInitiateWhisper("Other character",f.id,proof)
    and f.q.IsInitiateWhisper("Candidate",f.id,proof) and #calls==0)
  e.OlympusInitiateChecks={version=1,id=cycle.id,records={}}
  local native=e.GetGuildRosterInfo
  local reads=0;e.GetGuildRosterInfo=function(...) reads=reads+1;return native(...) end
  for i=1,20 do poll() end
  check("pending whisper and missing results do not alert or repeatedly read the native roster",reads==0 and #calls==0 and not f.syncs)
  publish(true,false);poll()
  check("a genuine locally observed candidate can alert on the first accepted positive",#calls==1 and f.promote==0)
  local before=reads;for i=1,20 do poll() end
  check("steady result file incurs no repeated native scan",reads==before)
end
do
  local f,e,_,_,publish,poll,calls=notifications(false)
  publish(true,false)
  local old=e.OlympusInitiateChecks
  e.NOW=e.NOW+2
  check("a new local whisper can be retained before an old result is loaded",f.q.IsInitiateWhisper("Candidate",f.id,{member=true,scopeHash=f.scope,observedAt=e.NOW}))
  poll()
  check("a still-unexpired positive fetched before the whisper cannot consume or announce it",#calls==0 and e.OlympusVerifyDB.primeInitiateNotices.whispers[f.id]==e.NOW)
  publish(true,false);poll()
  check("a later checked positive can announce the pending character",#calls==1)
  publish(false,false);poll()
  e.OlympusInitiateChecks=old;poll()
  check("restoring an older positive cannot reverse a later recorded negative",#calls==1)
  publish(true,false);poll()
  check("an actually newer positive remains observable",#calls==2)
end
do
  local f,e,_,_,publish,poll,calls=notifications(true)
  local function held(reason)
    publish(false,false)
    e.OlympusInitiateChecks.records[1].page.held={{guid=f.id,name="Candidate",reason=reason}}
    return e.OlympusInitiateChecks
  end
  publish(true,false);poll()
  local negative=held("unverified-initiate");poll()
  publish(true,false);poll()
  check("the Worker's explicit unverified-initiate hold rearms once on later verification",#calls==1)
  for _,reason in ipairs({"pending-verification","verification-unknown","selected-rank-changed"}) do
    held(reason);poll();publish(true,false);poll()
    check(reason.." retains previous eligibility history without a repeated alert",#calls==1)
  end
  held("unverified-initiate").records[1].page.held[1].name="A different Initiate";poll()
  publish(true,false);poll()
  check("unverified data for a different native name cannot rearm the covered GUID",#calls==1)
  held("unverified-initiate").records[1].page.held={};poll()
  publish(true,false);poll()
  check("covered GUID without an explicit result preserves previous readiness",#calls==1)
  e.OlympusInitiateChecks=negative;poll();publish(true,false);poll()
  check("replaying the old explicit unverified hold cannot rearm a newer positive",#calls==1)
end
for _,gate in ipairs({"officer","permission","permission-target","rank","custody","tampered","expired"}) do
  local f,e,cycle,_,publish,poll,calls=notifications(false)
  publish(false,false);poll();publish(true,false)
  if gate=="officer" then e.ROSTER[1].name="Another Officer"
  elseif gate=="permission" then e.CanGuildPromote=function() return false end
  elseif gate=="permission-target" then e.C_GuildInfo.IsGuildRankAssignmentAllowed=function() return false end
  elseif gate=="rank" then e.ROSTER[2].rankIndex=8
  elseif gate=="custody" then f.q.pending[f.id]={}
  elseif gate=="tampered" then e.OlympusInitiateChecks.records[1].targetsDigest=string.rep("0",64)
  elseif gate=="expired" then e.NOW=e.NOW+600;f.emit("GUILD_ROSTER_UPDATE") end
  poll();check(gate.." hold prevents a private ready alert or native effect",#calls==0 and not f.syncs and f.promote==0)
end
print(n.." passed, 0 failed")
