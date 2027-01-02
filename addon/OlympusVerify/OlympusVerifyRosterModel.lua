-- Read-only explanation of the existing promotion projection. These candidates
-- are button visibility only: HardwarePromote remains the sole action path and
-- repeats its native identity, rank, permission and original-attempt checks.
local M = {}
OlympusVerifyRosterModel = M

local function readable(value)
  if type(issecretvalue) == "function" then
    local ok, secret = pcall(issecretvalue, value)
    if not ok or secret then return false end
  end
  return true
end
local function whole(value, low, high)
  return readable(value) and type(value) == "number" and value == value
    and value == math.floor(value) and value >= low and value <= high
end
local function guid(value)
  return readable(value) and type(value) == "string" and #value <= 40
    and value:match("^Player%-%d+%-%x+$") ~= nil
end
local function array(value, maximum)
  if type(value) ~= "table" or getmetatable(value) ~= nil then return nil end
  local count = 0
  for key in pairs(value) do
    count = count + 1
    if count > maximum or not whole(key, 1, maximum) then return nil end
  end
  for index = 1, count do if rawget(value, index) == nil then return nil end end
  return count
end
local function detail(state, label, reason)
  return { state = state, label = label, reason = reason }
end
local function sourceReason(value)
  if readable(value) and type(value) == "string" then
    return value:gsub("[%c|]", " "):sub(1, 320)
  end
end
local function initiate(row)
  return type(row) == "table" and readable(row.rankIndex) and row.rankIndex == 9
end
local function verified(row)
  local base = row.verification
  return row.status == "verified" and row.historicalLinked ~= true
    and (type(base) ~= "table" or base.status == "verified" and base.historicalLinked ~= true)
end
local function pageRanks(page)
  return type(page)=="table" and OlympusVerifyNativeRanks and OlympusVerifyNativeRanks.Profile(page.rankProfile,page.rankSchemeDigest)
end
local function recommendation(row,page)
  local ranks=pageRanks(page) -- Missing page metadata is a hold, never a historical-profile default.
  return ranks and type(row)=="table" and guid(row.guid) and whole(row.currentSlot,0,9) and ((row.reason=="verified-initiate" and (row.currentSlot==ranks.initiate or row.currentSlot>ranks.member and type(row.intent)=="table" and row.intent.startSlot==ranks.initiate and row.intent.acknowledgedSteps==ranks.initiate-row.currentSlot) and row.targetSlot==ranks.member and row.targetName=="Member")
    or (row.reason=="knight-veteran" and whole(row.currentSlot,ranks.veteran+1,ranks.initiate) and row.targetSlot==ranks.veteran and row.targetName=="Veteran"))
end
local rowHolds = {
  ["native-rank-unconfirmed"] = {"Guild rank unconfirmed", "Open the WoW guild roster and check this character's rank. Wait for offline members to load, then click Sync."},
  ["selected-rank-changed"] = {"Guild rank changed", "Check the character's current rank in the WoW guild roster, then click Sync with the full list loaded."},
  ["pending-verification"] = {"Verification in progress", "Ask the member to open My status in #olympus-verify. On Fern, click Sync if their original whisper is waiting for export."},
  ["verification-unknown"] = {"Verification unconfirmed", "Ask the member to open My status in #olympus-verify. Match the character shown there to the selected WoW row before checking again."},
  ["unverified-initiate"] = {"Verification required", "Ask the Initiate to use Get my code in #olympus-verify and whisper from this character. An officer can send a reminder from their online row."},
  ["discord-entitlement-unknown"] = {"Discord role unconfirmed", "The Watcher rechecks this account’s Knight rank in Discord automatically. Check the desktop list for the new result, then load it at login or reload."},
  ["directive-rank-policy-held"] = {"Promotion policy held", "Compare the guild's current rank names with /olv diagnostics scope. Ask the Guild Master to review the rank setup before checking again."},
}
-- A local submission, its delivery receipt and a promotion recommendation
-- have independent clocks. A pending request can withhold a button, never
-- supply one. Guild rows carry the classifier in verification, desk rows inline.
local requestSteps = {
  local_pending = {"Sync while idle", "Open the full guild roster and click Sync once while idle. Keep the Watcher running. The member does not need to whisper again."},
  whisper_unknown = {"Check Officer Recovery", "The Watcher has no confirmed result for this whisper. Ask the member to check My status in #olympus-verify. Review the original in Officer Recovery. Do not resend."},
  whisper_held = {"Review held request", "The server held this request. Ask the member to check My status in #olympus-verify. Review the original with an officer. Sync will not retry it."},
  server_pending = {"Check Discord status", "Ask the member to open My status in #olympus-verify. Discord reports a pending verification without a matching local whisper."},
  awaiting_verification = {"Wait for the Watcher", "Check the desktop Watcher. When the result appears, /reload while idle to load it here. Keep the original request."},
  refresh_verification = {"Refresh with Sync", "Open the full guild roster and click Sync once while idle. Load the new Watcher list before deciding whether to request another code."},
  verification_review = {"Review original request", "Ask the member to check My status in #olympus-verify. Check /olv status and review the original request before sending any reminder."},
  expired_mail = {"Check My status", "The old mail proof has expired. Check My status in #olympus-verify. If still unlinked with no request pending, use Get my code and whisper the new code from this character."},
  prejoin_held = {"Check My status", "Earlier whispers did not confirm guild membership. Ask the member to open My status in #olympus-verify. If still unlinked, use Get my code and whisper the new code from this character."},
  prejoin_request = {"Get a fresh code", "The earlier whisper did not show guild membership. Ask the member to open My status in #olympus-verify. If still unlinked, use Get my code and whisper a fresh code from this character now that it is on the roster."},
  pending = {"Verification in progress", "Ask the member to check My status in #olympus-verify. Wait for a verified result before reviewing promotion."},
}
local function requestHold(row)
  if not initiate(row) then return end
  local key=row.statusDetail or type(row.verification)=="table" and row.verification.statusDetail
  local step
  if row.status=="pending" then
    step=key~="prejoin_request" and requestSteps[key] or requestSteps.pending
  elseif row.status=="unverified" and key=="prejoin_request" then
    step=requestSteps.prejoin_request
  end
  if step then
    local info=detail("held",step[1],step[2])
    info.verificationHold=true
    return info
  end
end

-- Keep the validated reason in the details and make the cause visible in
-- the narrow Promotion column. Do not render raw Watcher codes or identifiers.
local checkLabels = {
  ["native-roster-receipt-required"]="Sync full roster",
  ["native-roster-changed-or-expired"]="Refresh roster with Sync",
  ["rate-limit-retries-exhausted"]="Watcher rate limited",
  ["rate-limit-exceeds-scan"]="Watcher rate limited",
  ["selection-admission-expired"]="Check expired",
  ["selected-target-unavailable"]="Check roster identity",
  ["invalid-selected-page"]="Invalid check result",
  ["source-unknown"]="Check result unknown",
  ["source-refused"]="Check refused",
  ["directive-rank-policy-held"]="Promotion policy held",
  ["native-rank-scheme-unconfirmed"]="Guild rank table unconfirmed",
  ["flagship-native-scope-unconfirmed"]="Check guild and realm",
  ["native-secret-unconfigured"]="Check server settings",
  ["selection-source-not-current"]="Sync guild roster",
  ["native-snapshot-unavailable"]="Sync full roster",
  ["promotion-actor-unconfirmed"]="Check officer rank",
  ["native-identity-ambiguous"]="Check roster identity",
  ["entitlement-expired"]="Rank check expired",
  ["native-snapshot-changed"]="Guild roster changed",
  ["launch-page-verification-changed"]="Verification changed",
  ["selection-read-expired"]="Check expired",
  ["launch-read-window-exhausted"]="Check timed out",
  ["scan-expired"]="Check expired",
  ["operator-stopped"]="Officer stopped check",
  ["superseded"]="Load newer result",
}
local function stoppedCheck(selected,row,canCheck)
  if selected.code=="unverified-initiate" and initiate(row) and row.status=="unverified" then
    local why=rowHolds["unverified-initiate"]
    return detail("held",why[1],why[2])
  end
  local label=checkLabels[selected.code] or "Review eligibility"
  local why=selected.reason
  if selected.refreshable and initiate(row) and not verified(row) and
    not (selected.code=="native-rank-scheme-unconfirmed" or selected.code=="promotion-actor-unconfirmed") then
    -- The Check button is unavailable to these Initiates. Do not send the
    -- officer looking for a control that cannot appear on this row.
    why="Confirm the character in the guild roster and ask the member to check My status in #olympus-verify. Once verified, click Sync with the full roster loaded."
  elseif canCheck and (selected.code=="entitlement-expired"
    or selected.code=="selection-read-expired" or selected.code=="scan-expired" or selected.code=="launch-read-window-exhausted"
    or selected.code=="launch-page-verification-changed") then
    why="Open the guild roster, let offline members load and click Sync. When the Watcher shows a new result, /reload while idle."
  end
  return detail(canCheck and "check" or "held",label,why)
end
-- Held-row reason text is not validated by Current. Count only fixed codes and
-- use fixed display text; never copy an arbitrary source reason into the UI.
local function sourceRows(rows, maximum, byGuid, counts, risk)
  local count = array(rows, maximum)
  if not count then return nil end
  for index = 1, count do
    local row = rows[index]
    if type(row) ~= "table" or not guid(row.guid) then return nil end
    local code = readable(row.reason) and type(row.reason) == "string" and row.reason or "other"
    code = risk and code == "unverified-initiate" and code or not risk and rowHolds[code] and code or "other"
    counts[code] = (counts[code] or 0) + 1
    if byGuid[row.guid] ~= nil then byGuid[row.guid] = false
    else byGuid[row.guid] = code end
  end
  return count
end

-- A stopped discovery projection is history, not an unresolved native action.
-- This permits only a fresh deliberate READ after qualifying the full current
-- table. AttemptHeld is still checked first per GUID; no candidate is granted.
local READ_REFRESH_STOPS={['operator-stopped']=true,['scan-expired']=true,['superseded']=true,
  ['rate-limited']=true,['rate-limit-retries-exhausted']=true,['rate-limit-exceeds-scan']=true,
  ['discovery-budget-exhausted']=true,['refresh-budget-exhausted']=true}
local function FreshReadContext(current)
  local source=OlympusLaunchQueue
  local policyRead=current and current.rankHeld and current.rankHeldReason=="directive-rank-policy-held"
  if not current or not policyRead and (not current.actionHeld or type(current.loadedScan)~="table"
    or not READ_REFRESH_STOPS[current.loadedScan.code])
    or type(source)~="table" or getmetatable(source)~=nil or rawget(source,"pages")~=current.pages then return false end
  local stopped=rawget(source,"stoppedReason")
  if stopped~=nil and not READ_REFRESH_STOPS[stopped] then return false end -- Unknown/raw source only adds denial.
  local native=OlympusVerifyNativeRanks
  if type(native)~="table" or type(native.Observe)~="function" or type(native.Qualified)~="function" then return false end
  local ok,qualified=pcall(function()
    local observed=native.Observe()
    local scheme=type(native.Scheme)=="function" and native.Scheme(observed)
    return native.Qualified(observed) and (not policyRead or native.PrimeMemberScheme(scheme))
  end)
  return ok and qualified==true
end

-- list is the unfiltered native roster with its existing base verification
-- classification. knownVerifiedInitiates is potential only, never action proof.
-- held counts loaded Initiate recommendations without a ready native target;
-- notReadyInitiates also includes members with no recommendation at all.
function M.Promotions(list, launchAPI, now)
  local candidates = {}
  local diagnostics = { nativeInitiates = 0, knownVerifiedInitiates = 0,
    recommendations = 0, ready = 0, readyInitiates = 0, held = 0, notReadyInitiates = 0,
    knownVerifiedNotReady = 0, verifiedAwaitingResult = 0, duplicateGuids = 0, partial = false,
    stalePages = 0, pageCount = 0, queueAvailable = false, legacyUnsupported = false,
    sourceHeld = 0, riskReview = 0, heldReasonCounts = {}, riskReasonCounts = {},
    pageStatusCounts = { ready = 0, partial = 0 },
    byGuid = {}, byRow = {}, byIndex = {}, counts = {} }
  local size = array(list, 1000)
  if not size then
    diagnostics.state, diagnostics.reason, diagnostics.inputUnavailable = "unavailable",
      "Open the WoW guild roster, show offline members and wait for the list to fill. Reopen the officer desk to check the ranks.", true
    return candidates, diagnostics
  end
  local seen = {}
  for index = 1, size do
    local row = list[index]
    if type(row) ~= "table" or getmetatable(row) ~= nil then
      diagnostics.state, diagnostics.reason, diagnostics.inputUnavailable = "unavailable",
        "The native roster contains an unreadable row; promotion readiness is unknown.", true
      return candidates, diagnostics
    end
    if initiate(row) then diagnostics.nativeInitiates = diagnostics.nativeInitiates + 1 end
    if guid(row.guid) then seen[row.guid] = (seen[row.guid] or 0) + 1 end
  end
  for _, count in pairs(seen) do if count > 1 then diagnostics.duplicateGuids = diagnostics.duplicateGuids + 1 end end

  if now == nil and type(time) == "function" then local ok, value = pcall(time); if ok then now = value end end
  local current, unavailable, originalPages, sourceHeld, riskReview = nil, nil, {}, {}, {}
  local historicalPages={}
  if not whole(now, 1, 2147483647) then unavailable = "The current clock is unavailable; source expiry cannot be checked."
  elseif type(launchAPI) ~= "table" or type(launchAPI.Current) ~= "function" then
    diagnostics.legacyUnsupported = true
    unavailable = "A supported dated promotion API is unavailable. Legacy invite queues and verification labels cannot authorize promotion."
  elseif type(launchAPI.HardwarePromote) ~= "function" then
    unavailable = "Restore the official officer addon files, keep Fern's private configuration, then /reload to load the promotion button."
  elseif type(launchAPI.pending) ~= "table" then
    unavailable = "Open Guild activity and check the character's current rank. Have the Guild Master review the missing action history before trying another promotion."
  else
    local ok, value, why = pcall(launchAPI.Current) -- existing validated source, dot call; no hardware action
    if ok and type(value) == "table" then current = value
    else unavailable = ok and sourceReason(why) or "The dated promotion projection could not be checked." end
    if not current then
      unavailable = (unavailable or "No dated promotion projection is loaded.")
        .. " On Fern, open the guild roster and let offline rows load. Click Sync once. When the desktop viewer shows updated results, /reload to load them here."
    end
  end
  if current then
    local pages, promotions = array(current.pages, 50), array(current.promotions, 1000)
    local primeInitiateRead=current.identity and current.identity.primeInitiates==true
    if not pages or pages==0 and not current.selection and not current.backgroundChecks and not current.memberChecks and not primeInitiateRead or not promotions or type(current.freshness) ~= "table" then
      unavailable, current = "The validated projection is incomplete; original page freshness is unavailable.", nil
    else
      diagnostics.queueAvailable, diagnostics.pageCount = true, pages
      diagnostics.partial, diagnostics.scanComplete = current.partial == true, current.scanComplete == true
      diagnostics.stalePages = whole(current.stalePages, 0, 50) and current.stalePages or 0
      for pageIndex = 1, pages do
        local page = current.pages[pageIndex]
        local rows = type(page) == "table" and array(page.promotions, 20)
        if not rows or type(page.scan) ~= "table" or type(page.entitlements) ~= "table" then
          unavailable, current = "An original promotion source page is unavailable or malformed.", nil
          break
        end
        if page.status == "ready" or page.status == "partial" then
          diagnostics.pageStatusCounts[page.status] = diagnostics.pageStatusCounts[page.status] + 1
        end
        for index = 1, rows do
          local row = page.promotions[index]
          if recommendation(row,page) then
            historicalPages[row.guid]=row
            if originalPages[row.guid] ~= nil then originalPages[row.guid] = false
            else originalPages[row.guid] = { row = row, page = page } end
          end
        end
      end
      if current and current.selectedByGuid then
        for id,chosen in pairs(current.selectedByGuid) do
          local source=chosen.completed and chosen.checked.freshness[id]
          originalPages[id]=source and source.row and recommendation(source.row,source.page) and {row=source.row,page=source.page} or nil
        end
      elseif current and current.selection and current.selection.completed then
        local chosen=current.selection
        for id in pairs(chosen.covered) do originalPages[id]=nil end
        for _,row in ipairs(chosen.page.promotions) do
          if recommendation(row,chosen.page) then originalPages[row.guid]={row=row,page=chosen.page} end
        end
      end
      if current then
        local heldCount = sourceRows(current.held, 1000, sourceHeld, diagnostics.heldReasonCounts, false)
        local riskCount = sourceRows(current.riskBuffer, 1000, riskReview, diagnostics.riskReasonCounts, true)
        if not heldCount or not riskCount then
          unavailable, current = "Source hold and risk-review diagnostics are unavailable or malformed.", nil
        else diagnostics.sourceHeld, diagnostics.riskReview = heldCount, riskCount end
      end
    end
  end
  local recommendations = {}
  if current then
    for _, row in ipairs(current.promotions) do
      if recommendation(row,current.freshness and current.freshness[row.guid] and current.freshness[row.guid].page) then
        diagnostics.recommendations = diagnostics.recommendations + 1
        if recommendations[row.guid] ~= nil then recommendations[row.guid] = false else recommendations[row.guid] = row end
      end
    end
  end
  if not current then
    local roster=OlympusVerifyAPI and OlympusVerifyAPI.Roster
    if roster and roster.RankCaptureHold then
      diagnostics.rankAction,diagnostics.rankLabel=roster.RankCaptureHold()
      unavailable=diagnostics.rankAction or unavailable
    end
  end
  diagnostics.queueAvailable = current ~= nil
  diagnostics.current = current -- One validated context for this paint; never a persistent authority cache.
  diagnostics.loadedScan=current and current.loadedScan or nil
  diagnostics.selection=current and current.selection or nil
  diagnostics.backgroundChecks=current and current.backgroundChecks or nil
  diagnostics.memberChecks=current and current.memberChecks or nil

  local freshRead=FreshReadContext(current) -- One complete native rank-table observation per model paint.
  local displayRanks=pageRanks(current and current.selection and current.selection.completed and current.selection.page)
    or pageRanks(current and current.pages and current.pages[1])
  for index = 1, size do
    local row, info = list[index], nil
    local id = guid(row.guid) and row.guid or nil
    local selected=current and (current.selectedByGuid and current.selectedByGuid[id] or
      not current.selectedByGuid and current.selection and current.selection.covered[id] and current.selection)
    local checkedWithoutPromotion=selected and selected.completed and not recommendations[id]
    local rankScheme=pageRanks(id and originalPages[id] and originalPages[id].page) or displayRanks
    local attemptStatus,returning
    if id and type(launchAPI)=="table" and type(launchAPI.PromotionStatus)=="function" then
      attemptStatus,returning=launchAPI.PromotionStatus(id,current,row.rankIndex,row.full or row.name)
    end
    local boundMember=current and current.identity and current.identity.primeInitiates and row.rankIndex==8
      and row.rank=="Member" and verified(row)
    local memberMayCheck=boundMember and not launchAPI.pending[id] and (attemptStatus=="clear" or attemptStatus=="settled" or attemptStatus=="renew")
    local request=requestHold(row)
    if initiate(row) and id and seen[id] == 1 and verified(row) then
      diagnostics.knownVerifiedInitiates = diagnostics.knownVerifiedInitiates + 1
    end
    if not id then info = detail("missing_guid", "Native GUID unavailable", "Open the WoW guild roster and let offline rows load. Select this character again once their full row is available.")
    elseif seen[id] ~= 1 then info = detail("duplicate_guid", "Duplicate native GUID", "Open the WoW guild roster and wait for one complete list. If the same character still appears twice, ask the Guild Master to review both rows.")
    elseif not whole(row.rankIndex, 0, 9) then info = detail("unavailable", "Native rank unavailable", "Open the WoW guild roster, wait for this character's rank to appear, then select the row again.")
    elseif memberMayCheck and not selected then
      info=detail("check","Veteran check due","Open the WoW guild roster, let offline members load, then click Sync. The Watcher checks Discord ranks for all Members. Load the results at login or reload, then select the member and follow the Promotion instructions.")
    elseif (attemptStatus=="settled" and not (boundMember and selected) or attemptStatus=="confirmed") then info=detail("wrong_rank","Target rank observed (history retained)","A complete native roster previously confirmed this original target. Its command history is retained; this historical fact never enables a repeat.")
    elseif rankScheme and readable(row.rank)
      and (row.rankIndex==rankScheme.member and row.rank=="Member" or row.rankIndex==rankScheme.veteran and row.rank=="Veteran")
      and (attemptStatus=="pending" or attemptStatus=="blocked" or current and launchAPI.pending[id]~=nil) then
      info=detail("held",row.rank.." (history retained)",attemptStatus=="blocked"
        and "The native roster currently lists this character as "..row.rank..". The client reported a blocked promotion API; its block and original history remain in place. No addon promotion is ready from this view."
        or "The native roster currently lists this character as "..row.rank..". Earlier promotion history remains held or unconfirmed; it has not been cleared or treated as completed. No addon promotion is ready from this view.")
    elseif rankScheme and not whole(row.rankIndex,rankScheme.veteran+1,rankScheme.initiate) then info = detail("wrong_rank", "Native rank needs no supported promotion", "This source profile only supports promotion from native slots below its Veteran target through Initiate; no supported target is above this current rank.")
    elseif not current then info = request or detail("unavailable", diagnostics.rankLabel or "Promotion source unavailable", unavailable)
    elseif attemptStatus=="blocked" then info=detail("held","Client promotion action blocked","The client reported a blocked promotion API. Original attempt history is retained; this view cannot clear the block or send a fallback.")
    elseif launchAPI.pending[id] ~= nil or attemptStatus=="pending"
      or not attemptStatus and type(launchAPI.AttemptHeld)=="function" and launchAPI.AttemptHeld(id,current,row.rankIndex) then
      local waiting=launchAPI.pending[id]
      if type(waiting)=="table" and whole(waiting.observeUntil,now+1,2147483647) then
        info=detail("pending","Waiting for WoW rank","Open the WoW guild roster and show offline members. Wait for the next rank to appear. Do not click again.")
      else
        info=detail("held","Review rank history","Open Guild activity and compare the last promotion with this character's current WoW rank. An officer must review unresolved attempts. The addon will not repeat them.")
      end
    elseif request then info=request
    elseif attemptStatus=="renew" and (not selected or recommendations[id]) then
      info=detail("check","New rank check needed","This character held a higher rank before. Review Guild activity, then Sync the full roster. Load the new result at login or reload. The previous promotion cannot be repeated.")
    elseif attemptStatus=="recheck" then info=detail("recheck","Next rank check due","The last rank change is confirmed. In PRIME, Sync checks the next Veteran step. You can also recheck this character now. Load the fresh result, then click once for the next rank.")
    elseif selected and not selected.completed then
      if selected.state=="pending" and initiate(row) and row.status=="unverified" then
        -- A background promotion check does not submit a verification.
        -- Keep the row in Promotions, without enabling a promotion or
        -- overriding the current reminder and removal checks.
        info=detail("held","Verification required","The Watcher is checking promotion eligibility only. Ask the member to open #olympus-verify, choose Get my code and whisper it from this character.")
        info.verificationHold=true
      elseif selected.state=="pending" then
        local label = selected.code=="awaiting-result" and "Awaiting Watcher result"
          or selected.code=="rate-limited-wait" and "Watcher rate limited" or "Watcher check in progress"
        info=detail("checking",label,selected.reason)
      else info=stoppedCheck(selected,row,selected.refreshable==true and (memberMayCheck or initiate(row) and verified(row))) end
    elseif current.identity and current.identity.primeInitiates and initiate(row) and verified(row)
      and not selected then
      info=detail("check","Awaiting roster export","On Fern, open the full guild roster and click Sync. The Watcher checks the Initiate automatically. After the result loads in WoW, select the character and click Promote when ready.")
    elseif freshRead and initiate(row) and verified(row)
      and (sourceHeld[id]==nil or current.rankHeldReason=="directive-rank-policy-held" and sourceHeld[id]=="directive-rank-policy-held") and riskReview[id]==nil
      and not selected
      and (current.freshness[id]==nil or type(current.freshness[id])=="table" and current.freshness[id].kind=="discovery") then
      info=detail("check","Check eligibility","The scan's old results do not authorize a promotion. Click Check to request a separate current result for this character. Check does not restart the old scan, change its dates or clear promotion history.")
    elseif memberMayCheck and selected and selected.completed and selected.page and whole(selected.page.expiresAt,1,2147483647)
      and not sourceHeld[id] and not riskReview[id]
      and (recommendations[id]==nil or recommendations[id] and now>=selected.page.expiresAt) then
      info=detail("check",recommendations[id] and "Veteran check expired" or "No Veteran promotion",recommendations[id]
        and "The last Knight recommendation expired. Sync the complete guild roster to check all Members again, then load the result at login or reload."
        or "The last check found no Veteran promotion for this Member. The Watcher checks their current Discord rank again on Sync.")
    elseif checkedWithoutPromotion and selected.page and whole(selected.page.expiresAt,1,2147483647) and now>=selected.page.expiresAt then
      info=detail("expired","Eligibility check expired","This character's last completed check has expired. The next complete roster export can request a fresh result.")
    elseif current.actionHeld and not checkedWithoutPromotion
      and not (current.freshness[id] and current.freshness[id].kind=="selected" and current.freshness[id].actionHeld==false) then info = detail("held", diagnostics.loadedScan and diagnostics.loadedScan.label or "Projection stopped or held",
      diagnostics.loadedScan and (diagnostics.loadedScan.summary.." Next step: "..diagnostics.loadedScan.nextStep)
        or "The loaded projection is stopped or superseded. No promotion is ready; review its original control state.")
    elseif not recommendations[id] then
      if sourceHeld[id] then
        local hold=rowHolds[sourceHeld[id]]
        info = detail("held", hold and hold[1] or "Eligibility on hold", hold and hold[2]
          or "The server withheld this promotion. Review the current check with an officer.")
      elseif riskReview[id] then
        info = detail("no_recommendation", "Source risk review only", "The source lists this Initiate for unverified risk review only. This is not a promotion recommendation or permission to remove a member.")
      elseif checkedWithoutPromotion then
        info = detail("no_recommendation", "No promotion available", "The Watcher checked this character and returned no eligible promotion. A later complete roster export can pick up changes to verification or rank.")
      else
        info = detail("no_recommendation", "No loaded recommendation", verified(row)
          and "Verification is complete. Click Sync with the full guild roster loaded so the Watcher can check the Member promotion. Load the new result at login or /reload."
          or "No supported Member or Veteran recommendation is loaded for this GUID. Verification or other admission checks may still be needed.")
      end
    else
      local source, original = current.freshness[id], originalPages[id]
      local page = original and original.page
      if not original or original.row ~= recommendations[id] or type(source) ~= "table"
        or not whole(source.expiresAt, 1, 2147483647) or not whole(source.scanExpiresAt, 1, 2147483647)
        or source.expiresAt ~= page.expiresAt or source.scanExpiresAt ~= page.scan.expiresAt
        or source.offset ~= page.entitlements.offset or source.row~=original.row or source.page~=page then
        info = detail("unavailable", "Original source unavailable", "The recommendation is not bound to its original page and scan expiry; no promotion is ready.")
      elseif source.actionHeld then info=detail("held","Fresh check required","Click Sync with the full guild roster loaded. Check the Watcher for this character's new result before reviewing a promotion.")
      elseif source.kind~="selected" or type(recommendations[id].intent)~="table" then info=detail("no_recommendation","Check selected GUID","Discovery is advisory. A fresh Directive selected plan is required before a promotion click.")
      elseif row.rankIndex~=recommendations[id].currentSlot and attemptStatus~="continue" then info=detail("wrong_rank","Native rank changed","The current native rank differs from this recommendation. Recheck the selected GUID; no action is ready.")
      elseif not rankScheme or not readable(row.rank) or row.rank~=rankScheme.names[row.rankIndex+1] then info=detail("unavailable","Native rank label unconfirmed","The native rank label does not match this exact source profile and slot. Recheck the selected GUID; no action is ready.")
      elseif now >= source.scanExpiresAt then info = detail("expired", "Original scan expired", "Select this character and check eligibility again. Load the new result before clicking Promote.")
      elseif now >= source.expiresAt then info = detail("expired", "Recommendation page expired", "Select this character and request a fresh eligibility check. Click Promote once the new result shows Ready.")
      elseif OlympusVerifyNativeRanks.VeteranViaGuild(rankScheme,row.rankIndex,recommendations[id].targetName) then
        local why=OlympusVerifyNativeRanks.VeteranViaGuild(rankScheme,row.rankIndex,recommendations[id].targetName)
        if returning then why="Rank is lower again. Check Guild activity first. "..why end
        info=detail("guild_veteran","Veteran via Guild",why)
        info.targetName,info.targetSlot="Veteran",rankScheme.veteran
      else
        candidates[id], diagnostics.ready = true, diagnostics.ready + 1
        if initiate(row) then diagnostics.readyInitiates=diagnostics.readyInitiates+1 end
        info = detail("ready", "Ready for "..recommendations[id].targetName, "A fresh dated recommendation matches this unique native GUID and current rank. One hardware click must recheck native identity, rank, permission and prior attempts before acting.")
        if returning then
          info.reason="This character's rank is lower again. Check Guild activity for a demotion or rejoin before using this new recommendation. The previous promotion is still on record."
        end
        if attemptStatus=="continue" then info.reason="A newer complete native roster confirmed the previous one-rank step in this original context. One separate hardware click may request the next rank; the named target and original expiry remain unchanged." end
        if source.kind=="selected" then
          info.reason=info.reason.." Original selected recommendation: "..tostring(math.max(0,math.min(source.expiresAt,source.scanExpiresAt)-now)).." seconds remaining. Reloading does not renew it."
        end
        info.targetName,info.targetSlot=recommendations[id].targetName,recommendations[id].targetSlot
        info.nextRank=rankScheme.names[row.rankIndex]
        info.rankProfile,info.rankSchemeDigest=rankScheme.profile,rankScheme.digest
      end
    end
    info.historical=historicalPages[id]~=nil
    info.historicalTargetName=historicalPages[id] and historicalPages[id].targetName or nil
    diagnostics.byRow[row], diagnostics.byIndex[index] = info, info
    if id then diagnostics.byGuid[id] = info end
    diagnostics.counts[info.state] = (diagnostics.counts[info.state] or 0) + 1
    if initiate(row) and id and seen[id] == 1 and verified(row) and not candidates[id] then
      diagnostics.knownVerifiedNotReady = diagnostics.knownVerifiedNotReady + 1
      if info.state=="checking" then diagnostics.verifiedAwaitingResult=diagnostics.verifiedAwaitingResult+1 end
    end
  end
  diagnostics.historicalRecommendations=0;for _ in pairs(historicalPages) do diagnostics.historicalRecommendations=diagnostics.historicalRecommendations+1 end
  diagnostics.guildVeterans=diagnostics.counts.guild_veteran or 0
  diagnostics.held = math.max(0, diagnostics.recommendations - diagnostics.ready - diagnostics.guildVeterans)
  diagnostics.notReadyInitiates = math.max(0, diagnostics.nativeInitiates - diagnostics.readyInitiates)
  if not current then diagnostics.state, diagnostics.reason = "unavailable", unavailable
  elseif diagnostics.ready>0 then diagnostics.state,diagnostics.reason="ready",tostring(diagnostics.ready).." fresh supported recommendation(s); each hardware click rechecks the exact native target."
  elseif diagnostics.guildVeterans>0 then diagnostics.state,diagnostics.reason="guild_veteran",
    "Veteran eligible. Select a character in the WoW Guild roster and choose Veteran directly from the rank list."
  elseif current.selection and current.selection.completed and (diagnostics.counts.expired or 0)>0 then diagnostics.state,diagnostics.reason="expired","The selected recommendation has expired; its original clocks remain unchanged. Recheck the selected GUID for a new read."
  elseif current.selection then diagnostics.state,diagnostics.reason=current.selection.state=="pending" and "pending" or "held",current.selection.reason
  elseif current.memberChecks and current.memberChecks.pending>0 then diagnostics.state,diagnostics.reason="pending",
    "The Watcher is checking Members for Veteran. Load the results at your next login or reload."
  elseif current.memberChecks and current.memberChecks.held>0 then diagnostics.state,diagnostics.reason="held",
    "Some Veteran reads are held or expired. Select a character for the reason."
  elseif current.backgroundChecks and current.backgroundChecks.pending>0 then diagnostics.state,diagnostics.reason="pending",
    "Some eligibility checks are still awaiting a Watcher result. Results load at login or reload."
  elseif current.backgroundChecks and current.backgroundChecks.held>0 then diagnostics.state,diagnostics.reason="held",
    "Some eligibility checks are held or expired. Select a character to see the reason."
  elseif current.memberChecks then diagnostics.state,diagnostics.reason="no_recommendation",
    "The loaded Veteran checks found no current promotion ready for an officer click."
  elseif current.identity and current.identity.primeInitiates then diagnostics.state,diagnostics.reason="no_recommendation",
    "The next complete PRIME roster export checks Initiates in the background. A separate officer click promotes an eligible member."
  elseif current.actionHeld then diagnostics.state, diagnostics.reason = "held", diagnostics.loadedScan
    and (diagnostics.loadedScan.reason.." No recommendations are actionable. Next step: "..diagnostics.loadedScan.nextStep)
    or "The promotion projection is stopped or superseded. No recommendations are actionable."
  elseif diagnostics.ready > 0 then diagnostics.state, diagnostics.reason = "ready", tostring(diagnostics.ready) .. " fresh recommendation(s) match unique native Initiates; each hardware click rechecks the native action."
  elseif diagnostics.recommendations == 0 then
    diagnostics.state, diagnostics.reason = "no_recommendation", diagnostics.nativeInitiates == 0
      and "No native Initiates (slot 9) are present in the current roster; no promotion is ready."
      or "No supported Member or Veteran recommendations are loaded. Known verified Initiates are potential candidates only."
  elseif (diagnostics.counts.expired or 0) > 0 then diagnostics.state, diagnostics.reason = "expired", "Loaded recommendation pages or their original scan have expired; no promotion is ready."
  elseif (diagnostics.counts.pending or 0) > 0 then diagnostics.state, diagnostics.reason = "pending", "Original promotion attempts remain pending or unconfirmed; no automatic retry is permitted."
  else diagnostics.state, diagnostics.reason = "held", "Loaded recommendations do not match an actionable unique native Initiate. Inspect each row's reason." end
  if current and current.backgroundChecks then
    local sweep=current.backgroundChecks
    diagnostics.reason=diagnostics.reason.." Background check: "..sweep.checked.." of "..sweep.total
      .." native Initiates checked, "..sweep.pending.." awaiting results, "..sweep.held.." held or expired. Reload to load newer Watcher results."
  elseif diagnostics.partial then diagnostics.reason = diagnostics.reason .. " Discovery is partial; absent recommendations may be undiscovered." end
  if diagnostics.memberChecks then
    local sweep=diagnostics.memberChecks
    diagnostics.reason=diagnostics.reason..(" Veteran checks: %d of %d checked, %d pending, %d held or expired."):format(sweep.checked,sweep.total,sweep.pending,sweep.held)
  end
  local missing=OlympusVerifyDB and OlympusVerifyDB.primeInitiateMissingGuids
  if whole(missing,1,1000) then diagnostics.reason=diagnostics.reason.." "..missing.." native Initiate(s) have no readable GUID and could not be checked." end
  if diagnostics.sourceHeld > 0 or diagnostics.riskReview > 0 then
    diagnostics.reason = diagnostics.reason .. " Source projection: " .. diagnostics.sourceHeld .. " held; "
      .. diagnostics.riskReview .. " risk-review only. Neither is a promotion recommendation."
  end
  if diagnostics.pageStatusCounts.partial > 0 then
    diagnostics.reason = diagnostics.reason .. " " .. diagnostics.pageStatusCounts.partial
      .. " page(s) have partial status; completed discovery does not clear source holds."
  end
  if diagnostics.stalePages > 0 then
    diagnostics.reason = diagnostics.reason .. " " .. diagnostics.stalePages .. " stale source page(s) are advisory only."
  end
  if diagnostics.loadedScan and not current.actionHeld and not current.selection then
    diagnostics.reason=diagnostics.reason.." "..diagnostics.loadedScan.reason.." Next step: "..diagnostics.loadedScan.nextStep
  end
  if diagnostics.selection then diagnostics.reason=diagnostics.reason.." Selected read: "..diagnostics.selection.reason.." Original discovery retains "..tostring(diagnostics.historicalRecommendations or 0).." dated recommendation(s)." end
  return candidates, diagnostics
end
