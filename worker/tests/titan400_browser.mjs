export async function checkTitan400(root,check,until) {
  const {default:{S,community}}=await import("/fixture-event-ui.js");
  const orig=location.href,before=window.fetch,realNow=Date.now,user={id:"pilot"},app=document.createElement("div");
  const prior={user:S.user,signedIn:S.signedIn,community:S.community,denied:S.denied};
  const context={subject:{discordId:user.id},features:{events:true},
    capabilities:{applicantWrite:true,armyRead:true,confirmedGuildData:true}};
  const go=async sub=>{
    app.replaceChildren();
    history.replaceState(null,"","#/community/"+sub);
    await community(app,[sub]);
  };
  const all=q=>[...app.querySelectorAll(q)], el=q=>app.querySelector(q);
  const button=t=>all("button").find(b=>b.textContent===t);
  const pick=(key,val)=>{
    const e=el('[aria-label="'+key+'"]');
    if(!e)throw Error("Missing "+key);
    e.value=val;e.dispatchEvent(new Event("change",{bubbles:true}));
  };
  const fits=q=>all(q).every(n=>n.scrollWidth<=n.clientWidth+2);
  let allowed=true,mine=null,revision=0;
  let publicPoll=false,planner=false,lineupWrites=0;
  const others=[];
  const noHistory={responses:0,attended:0,noShows:0,lastAttended:null,lastNoShow:null};
  const attendance={10:noHistory,20:{responses:6,attended:3,noShows:2,lastAttended:1797184800,lastNoShow:1797789600},40:noHistory};
  const owner="A".repeat(22);
  let viewer=owner,characterId="a".repeat(24);
  const writes=[],shared={roster:"pilot",lineups:[]};
  let sharedId="b".repeat(24),serverRevision=0;
  let analysisReads=0,canReadHistory=true,canImport=false,extensions=0,publish,calendar415=[];
  const logEvidence=new Map();
  const responses=()=>mine?[{...mine,id:characterId,sharedId,name:"Test Player",accountLabel:"Player",
    verified:true,history:[20],attendance:publicPoll?attendance:null},...others]:[];
  try{
    app.id="app";root.replaceChildren(app);
    Object.assign(S,{user,signedIn:true,community:context,denied:false});
    window.fetch=async(url,init)=>{
      if(!String(url).startsWith("/api/"))return before(url,init);
      if(url==="/api/community/context")return Response.json(context);
      if(url!=="/api/community/raid-planning"||init?.method!=="POST")return Response.json({error:"denied"},{status:403});
      const b=JSON.parse(init.body);
      if(b.action==="titan414"&&publish&&canImport&&planner&&publicPoll&&init.headers["X-Olympus"])return publish(b);
      if(b.action==="titan400"&&!allowed)return Response.json({error:"weekly_access"},{status:403});
      if(publicPoll&&b.action!=="titan404")throw Error("Public poll used the pilot action");
      if(b.mode==="analysis"){
        if(!publicPoll||b.viewer!==viewer||Object.keys(b).sort().join()!=="action,mode,viewer")throw Error("invalid analysis request");
        analysisReads++;
        if(!planner)return Response.json({error:"weekly_access"},{status:403});
        return Response.json({ok:true,account:user.id,viewer,organizer:true,canReadHistory,canImport,
          sourceStatus411:"Test source status · Sheet temporarily unavailable",
          responses:responses().map(p=>({...p,evidence:logEvidence.get(p.sharedId)})),blocked:calendar415,now:Math.floor(Date.now()/1000)});
      }
      if(b.mode==="extendLogSummary"){
        if(!canImport||!planner||!publicPoll||b.viewer!==viewer||Object.keys(b).sort().join()!=="action,mode,viewer")
          throw Error("invalid extension request");
        extensions++;
        return Response.json({ok:true,extended:1});
      }
      if(b.mode==="listLineups")return Response.json({ok:true,viewer,...shared});
      if(b.mode==="saveLineup"){
        lineupWrites++;
        const {key,draft}=b;
        const existing=shared.lineups.find(d=>d.key===key);
        if(b.revision!==(existing?.revision??null))return Response.json({error:"lineup_stale"},{status:409});
        if(b.viewer!==viewer||b.roster!==shared.roster||!init.keepalive)throw Error("invalid planner identity");
        const revision=String(++serverRevision),updated=Math.floor(Date.now()/1000);
        shared.lineups=[{key,draft,revision,updated},...shared.lineups.filter(d=>d.key!==key)];
        return Response.json({ok:true,viewer,key,revision,updated});
      }
      if(b.mode!=="read"){
        writes.push(b);
        if(b.viewer!==viewer||b.revision!==revision||b.action!==(publicPoll?"titan404":"titan400"))throw Error("unsafe write");
        revision++;
        mine=b.mode==="save"?{...b.answer,updated:1700000000}:null;
        if(mine)delete mine.noRegularHours;
      }
      const organizer=!publicPoll||planner;
      return Response.json({ok:true,account:user.id,viewer,mine,revision,shared:organizer?shared:undefined,titanPilot:allowed,
        zones:["UTC","America/Chicago","America/New_York","Asia/Kathmandu","Australia/Eucla"],characters:["Test Player"],
        specs:{mage:[{key:"frost",label:"Frost"}],paladin:[{key:"holy",label:"Holy"}],
          druid:[{key:"balance",label:"Balance"},{key:"feral-combat",label:"Feral Combat"}]},organizer,
        responses:organizer?responses():undefined});
    };
    await go("raid-availability");
    check("invited weekly viewer can find pilot",!!el('a[href="#/community/titan-vanguard"]'));
    await go("titan-vanguard");
    check("all 168 hourly choices and three raids",all(".wa-grid button").length===168&&all(".tv-raid").length===3);
    const fields=all(".tv-fields input");
    check("verified character preselected with split name",fields[0].value==="Test"&&fields[1].value==="Player"&&fields[2].readOnly);
    pick("Character","manual");
    check("manual names and guild editable",fields.every(e=>!e.readOnly));
    pick("Character","Test Player");
    const mainRole=el('[aria-label="Main role"]');
    const flexLabels=()=>all(".tv-form fieldset label").map(l=>l.textContent.trim());
    pick("Class","mage");pick("Specialization","frost");
    check("Frost Mage has one main role and no impossible flex choices",mainRole.value==="ranged"&&
      ![...mainRole.options].some(o=>o.value==="tank")&&!flexLabels().length);
    pick("Class","druid");pick("Specialization","feral-combat");
    check("Feral requires an explicit choice between tank and melee",!mainRole.value&&
      [...mainRole.options].filter(o=>o.value).map(o=>o.value).join()==="tank,melee");
    pick("Main role","tank");
    check("flex choices exclude the current role",flexLabels().includes("Healer")&&!flexLabels().includes("Tank"));
    pick("Specialization","balance");
    check("changing spec resets a conflicting role and updates off-specs",mainRole.value==="ranged"&&
      !flexLabels().includes("Ranged DPS")&&flexLabels().includes("Tank"));
    all(".tv-form fieldset label").find(l=>l.textContent.includes("Melee DPS")).querySelector("input").click();
    pick("Join Onyxia’s Lair","other");pick("Join Hyjal Summit","yes");pick("Lead Hyjal Summit","yes");
    pick("Join Barrow Deeps","other");pick("Other team for Barrow Deeps","outside");
    check("each other team requires its own affiliation",!el("form").checkValidity());
    pick("Other team for Onyxia’s Lair","olympus");pick("Join Barrow Deeps","no");
    const zone=el('[aria-label="My time zone"]');
    const fullList=all(".tv-form label").find(l=>l.textContent.includes("Show all time zones")).querySelector("input");
    check("compact zone picker uses common names",zone.textContent.includes("Chicago")&&zone.textContent.includes("Eastern")&&zone.options.length<=26);
    fullList.click();pick("My time zone","Asia/Kathmandu");fullList.click();
    check("a non-shortlisted timezone survives returning to common choices",zone.value==="Asia/Kathmandu");
    button("Add hours").click();
    el(".wa-grid button").click();
    const dayRows=all(".tv-day");
    check("seven daily grids include the prior Chicago day and fractional offsets",dayRows.length===7&&
      dayRows.every(n=>n.querySelectorAll(".tv-hours button").length===24)&&
      /Sun.*:15.*C[SD]T/.test(dayRows[0].querySelector(".tv-server").textContent));
    dayRows[2].querySelectorAll(".tv-hours button")[18].click();
    check("Wednesday can differ from both Monday and Thursday",dayRows[2].querySelectorAll('[aria-pressed="true"]').length===1&&
      !dayRows[3].querySelector('[aria-pressed="true"]')&&dayRows[0].querySelector('[aria-pressed="true"]'));
    check("weekly grid, character fields and raid controls fit",fits(".tv-form,.tv-fields,.tv-cards,.wa-grid,.tv-section"));
    check("no accidental writes",writes.length===0&&el("form").checkValidity());
    button("Save my reply").click();
    await until(()=>button("Update my reply"));
    check("submit private reply by size and preserve leadership, linked status and time",writes.length===1&&mine.linked&&
      mine.hours[0]==="1"&&mine.hours[66]==="1"&&mine.hours[90]==="0"&&mine.sizes.join()==="20"&&mine.lead.join()==="20"&&
      mine.other.join()==="40"&&mine.otherTeams[40]==="olympus"&&!(10 in mine.otherTeams)&&mine.zone==="Asia/Kathmandu"&&
      !("clears" in mine)&&!("noRegularHours" in writes[0].answer)&&!("holidays" in writes[0].answer)&&!el(".tv-raid fieldset"));
    const savedReply=mine;
    mine={...mine,otherTeams:undefined,cls:"paladin",spec:"holy",role:"melee",flex:[]};
    await go("titan-vanguard");
    check("a conflicting legacy answer prompts for review without assigning a new role or team",
      !el('[aria-label="Main role"]').value&&!el('[aria-label="Other team for Onyxia’s Lair"]').value&&
      app.textContent.includes("previous roles")&&!el("form").checkValidity()&&writes.length===1);
    mine=savedReply;
    await go("titan-vanguard");
    check("public applicant directory and analysis stay separate from the original private pilot",
      !app.textContent.includes("All applicants")&&!button("Raid analysis")&&!analysisReads);
    button("Plan groups (1)").click();
    check("planner has editable private analysis",app.textContent.includes("Find a raid time")&&all(".tva-tab").length===3);
    all(".tva-tab")[1].click();
    check("individual reply visible only in planner with no signup writes",app.textContent.includes("Test Player")&&writes.length===1&&fits(".tva400"));

    // A non-default week, duration and quarter-hour make a suggested/default
    // roster distinguishable from the organizer's actual saved layout.
    const choice=title=>el('select[aria-label="'+title+'"]');
    const selected=()=>el('input[aria-label="Select Test Player"]')?.checked;
    const reopen=async()=>{
      await go("titan-vanguard");
      button("Plan groups (1)").click();
    };
    const monday=choice("Week of Monday").options[2].value;
    pick("Week of Monday",monday);
    pick("Duration","3");
    const start=choice("Available starts").options[1].value;
    pick("Available starts",start);
    check("opening a candidate window does not select a player",selected()===false);
    el('input[aria-label="Select Test Player"]').click();
    pick("Duty for Test Player","melee");
    button("Move").click();
    all(".tva-seat")[5].querySelector("button").click();
    const moved=()=>all(".tva-seat")[5]?.querySelector("strong")?.textContent==="Test Player";
    await until(()=>app.textContent.includes("Saved to Olympus"));
    check("manual duty and group changes save on the server",moved()&&choice("Duty for Test Player").value==="melee"&&
      app.textContent.includes("Saved to Olympus")&&!!choice("Saved lineups")&&fits(".tva400"));
    el('input[aria-label="Select Test Player"]').click();
    check("removing a player clears the selection",selected()===false);
    button("Undo").click();
    check("undo restores the manual lineup",selected()&&moved());
    await until(()=>app.textContent.includes("Saved to Olympus"));
    check("server keeps only shared references and successful saves clear recovery copies",
      shared.lineups[0]?.draft.slots[5][0]===sharedId&&!JSON.stringify(shared).includes(characterId)&&
      !/(Test Player|OLYMPUS PRIME|Asia\/Kathmandu)/.test(JSON.stringify(shared))&&
      !Object.keys(localStorage).some(k=>k.startsWith("olympus.titan402.")));
    await go("raid-availability");
    await reopen();
    check("leaving and reopening restores the exact window and the result of undo",choice("Week of Monday").value===monday&&
      choice("Duration").value==="3"&&choice("Available starts").value===start&&selected()&&moved()&&
      choice("Duty for Test Player").value==="melee"&&!!button("Copy lineup"));
    viewer="B".repeat(22);
    characterId="c".repeat(24);
    await reopen();
    check("a second authorized planner restores the same group under a new viewer reference",selected()&&moved());
    const setTarget=(label,v)=>{
      const input=el('[aria-label="'+label+' target"]');
      input.value=String(v);input.dispatchEvent(new Event("input",{bubbles:true}));
    };
    setTarget("Tank",3);
    check("unbalanced targets cannot be applied",button("Apply targets").disabled);
    setTarget("Healer",3);
    button("Apply targets").click();
    await until(()=>app.textContent.includes("Saved to Olympus"));
    viewer=owner;characterId="a".repeat(24);
    await reopen();
    check("manual lineup and role goals are shared across planners",
      selected()&&moved()&&el('[aria-label="Tank target"]').value==="3"&&el('[aria-label="Healer target"]').value==="3");
    const remote=shared.lineups[0];
    remote.revision=String(++serverRevision);
    remote.draft.slots[6]=remote.draft.slots[5];remote.draft.slots[5]=null;
    pick("Duty for Test Player","ranged");
    await until(()=>button("Use shared version")&&app.textContent.includes("Compare your changes"));
    check("overlapping edits preserve both views without a last-writer override",
      moved()&&remote.draft.slots[6][1]==="melee"&&!button("Merge separate edits")&&fits(".tva400"));
    button("Use shared version").click();button("Confirm discard").click();
    check("discarding a conflicting edit restores the shared seat",all(".tva-seat")[6]?.querySelector("strong")?.textContent==="Test Player");
    characterId="b".repeat(24);sharedId="d".repeat(24);
    await reopen();
    check("a new character with the same label cannot inherit a seat",selected()===false&&!button("Copy lineup"));
    button("Forget lineup").click();
    check("forgetting a saved lineup requires confirmation",!!button("Confirm forget"));
    button("Confirm forget").click();
    await until(()=>!choice("Saved lineups"));
    characterId="a".repeat(24);sharedId="b".repeat(24);
    await reopen();
    check("confirmed removal survives reopening without any poll writes",selected()===false&&!button("Copy lineup")&&writes.length===1);
    button("My reply").click();
    button("Withdraw reply").click();
    check("withdrawal needs confirmation",writes.length===1);
    button("Withdraw now").click();
    await until(()=>button("Save my reply"));
    check("withdrawal removes reply and updates organizer view",!mine&&!!button("Plan groups (0)"));
    allowed=false;
    await go("raid-availability");
    check("ordinary weekly view has no pilot button",!el('a[href="#/community/titan-vanguard"]'));
    await go("titan-vanguard");
    check("uninvited direct access displays no form or data",app.textContent.includes("invitation only")&&!el(".tv-form,.tva400")&&writes.length===2);
    publicPoll=true;viewer="C".repeat(22);revision=0;
    // Exercise both required weeks even when this test runs after the holidays.
    Date.now=()=>Date.parse("2026-12-23T16:00:00Z");
    const path="titan-vanguard-poll",christmas="2026-12-21",newYear="2026-12-28",none="0".repeat(168);
    const tab=name=>el('[aria-label="Edit '+name+'"]');
    const hours=()=>all('.tv-hours button[aria-pressed="true"]').length;
    await go(path);
    check("public poll admits ordinary voters without showing private planning or pilot controls",
      !!button("Save my reply")&&!!tab("Christmas week")&&!!tab("New Year’s week")&&!app.textContent.includes("Plan groups")&&
      !app.textContent.includes("Private pilot")&&!app.textContent.includes("All applicants")&&
      !button("Raid analysis")&&!analysisReads&&!el(".tva-directory406,.tva-open406,.tva-detail406,.tv409")&&writes.length===2);
    pick("Class","mage");pick("Specialization","frost");
    const {bosses404}=await import("/static/titan-bosses404.js");
    const hyjalFirst=bosses404[20][0],hyjalBoth="Self-reported clears · 2 of 13 · "+hyjalFirst+" • "+bosses404[20].at(-1);
    const bossList=size=>all(".tv-raid fieldset")[[40,20,10].indexOf(size)];
    const encounters=size=>[...bossList(size).querySelectorAll("input")].slice(1);
    const noneYet=size=>bossList(size).querySelector("input");
    const clearedAll=size=>bossList(size).querySelector("button").click();
    const marked=size=>encounters(size).filter(i=>i.checked).map(i=>i.value);
    check("no boss checklists until the player opts into a raid",!el(".tv-raid fieldset:not([hidden])"));
    pick("Join Onyxia’s Lair","yes");pick("Join Hyjal Summit","yes");pick("Lead Hyjal Summit","no");
    pick("Join Barrow Deeps","yes");pick("Lead Barrow Deeps","no");pick("My time zone","America/Chicago");
    check("each interested raid requires a separate WoW Forever boss answer",
      encounters(40).length===1&&encounters(20).length===13&&encounters(10).length===9&&
      [40,20,10].every(size=>!bossList(size).hidden&&!noneYet(size).validity.valid)&&!el("form").checkValidity());
    clearedAll(40);clearedAll(10);button("Save my reply").click();
    check("bonus boss is included in all, and missing Hyjal blocks save",writes.length===2&&
      marked(40).join()==="Onyxia"&&marked(10).length===9&&marked(10).includes("Umbrinoth")&&
      bossList(10).textContent.includes("Umbrinoth (bonus)")&&fits(".tv-section,.tv-cards,.tv-raid,.tv-raid fieldset"));
    noneYet(20).click();clearedAll(20);
    check("Cleared all replaces None yet",!noneYet(20).checked&&marked(20).length===13&&el("form").checkValidity());
    noneYet(20).click();noneYet(10).click();
    check("None yet explicitly resets checked bosses",!marked(20).length&&!marked(10).length&&el("form").checkValidity());
    encounters(20)[0].click();
    check("a specific boss replaces None yet",!noneYet(20).checked&&marked(20).join()===hyjalFirst);
    pick("Join Onyxia’s Lair","no");
    check("opting out clears and disables the hidden checklist",!marked(40).length&&bossList(40).disabled&&bossList(40).hidden);
    pick("Character","manual");
    check("changing character removes both individual bosses and explicit none",!marked(20).length&&!noneYet(10).checked);
    noneYet(10).click();clearedAll(20);
    const given=el(".tv-fields input");
    given.value="Another";given.dispatchEvent(new Event("input",{bubbles:true}));
    check("changing a manual name also clears experience",!marked(20).length&&!noneYet(10).checked);
    pick("Character","Test Player");noneYet(10).click();encounters(20)[0].click();
    const blocked=(name,expectedWrites)=>writes.length===expectedWrites&&document.activeElement===tab(name)&&
      tab(name).textContent.includes("Required · Unanswered")&&app.innerText.includes(name+" needs an answer");
    tab("New Year’s week").click();button("Save my reply").click();
    check("blank public schedules focus the first missing week without submitting",
      blocked("Usual week",2)&&!button("Skip this week")&&all(".tv-required").length===6);
    button("No regular hours").click();button("Save my reply").click();
    check("no regular hours still needs a separate Christmas answer and cannot be copied as a negative",
      blocked("Christmas week",2)&&button("Copy usual hours").disabled&&tab("Usual week").textContent.includes("Answered · No regular hours"));
    tab("Usual week").click();
    el(".tv-hours button").click();el(".tv-hours button").click();
    button("Save my reply").click();
    check("clearing the last usual hour requires a new explicit choice",blocked("Usual week",2));
    pick("Days","0");button("Add hours").click();
    tab("Christmas week").click();
    check("blank Christmas week ignores usual hours and shows exact local dates",
      hours()===0&&el(".tv-date").textContent.includes("Dec 21")&&tab("Christmas week").textContent.includes("Unanswered"));
    button("Copy usual hours").click();pick("Days","6");pick("Until","2");
    button("Add hours").click();
    check("Christmas Sunday overnight range stops before next Monday without wrapping",
      hours()===8&&all(".tv-day")[0].querySelectorAll('[aria-pressed="true"]').length===4&&
      all(".tv-server")[6].textContent.includes("Dec 28"));
    button("Save my reply").click();
    check("unanswered New Year’s week blocks submission independently",blocked("New Year’s week",2));
    button("Unavailable all week").click();button("Clear week").click();
    check("clearing a negative returns to unanswered and holiday controls fit",tab("New Year’s week").textContent.includes("Unanswered")&&
      fits(".tv-form,.tv-section,.tva-raids,.tv-hours,.tva-day,.wa-key"));
    button("Undo").click();
    check("undo restores explicit holiday unavailability without changing the usual week",
      tab("New Year’s week").textContent.includes("Unavailable")&&tab("Usual week").textContent.includes("4 h")&&
      tab("Christmas week").textContent.includes("8 h")&&el("form").checkValidity());
    button("Save my reply").click();
    await until(()=>button("Update my reply"));
    check("public submit stores three independent weeks and displays confirmation",writes.length===3&&
      mine.holidays[newYear]===none&&mine.holidays[christmas].endsWith("1111")&&mine.hours.endsWith("0000")&&
      writes[2].answer.noRegularHours===false&&all(".tv-complete").length===6&&
      app.textContent.includes("Reply saved")&&!app.textContent.includes("Plan groups"));
    check("only interested raids save, including an explicit empty clear list",!(40 in mine.clears)&&
      mine.clears[20].join()===hyjalFirst&&mine.clears[10].length===0&&marked(20).join()===hyjalFirst&&noneYet(10).checked);
    await go(path);
    check("individual clears and explicit none survive reopening the form",
      marked(20).join()===hyjalFirst&&!noneYet(20).checked&&noneYet(10).checked&&bossList(40).hidden);
    encounters(20).at(-1).click();
    tab("Christmas week").click();
    check("holiday dates and choices survive reload",hours()===8&&el(".tv-date").textContent.includes("Dec 21"));
    tab("New Year’s week").click();button("Clear week").click();button("Update my reply").click();
    check("an incomplete update leaves the prior reply intact and keeps unsaved boss edits",
      blocked("New Year’s week",3)&&mine.holidays[newYear]===none&&mine.clears[20].length===1&&marked(20).length===2);
    button("Undo").click();button("Update my reply").click();
    await until(()=>writes.length===4&&app.textContent.includes("Reply saved"));
    check("explicit holiday unavailability survives an edit",mine.holidays[newYear]===none&&mine.clears[20].length===2);
    // A pre-.408 reply can have an omitted holiday. Retain its actual state in planner views.
    mine={...mine,holidays:{[christmas]:mine.holidays[christmas]}};
    await go(path);button("Update my reply").click();
    check("a legacy missing week prompts only on update",blocked("New Year’s week",4)&&!(newYear in mine.holidays));
    planner=true;await go(path);button("Plan groups (1)").click();
    const roster=el(".tva-list details");
    roster.open=true;
    check("organizers see edited boss names and explicit none in the reply directory",
      roster.textContent.includes(hyjalBoth)&&
      roster.textContent.includes("Self-reported clears · None yet")&&fits(".tva-list,.tva-list details"));
    const planWeek=name=>all(".tva-raids .tva-day").find(el=>el.textContent.startsWith(name)).click();
    planWeek("New Year’s week");
    check("unanswered New Year’s week excludes the usual Monday from organizer suggestions",
      choice("Week of Monday").value===newYear&&!choice("Available starts")&&app.textContent.includes("1 unanswered"));
    planWeek("Christmas week");
    check("organizer can compare the dated holiday weeks",choice("Week of Monday").value===christmas&&!!choice("Available starts")&&
      app.textContent.includes("1 with hours")&&fits(".tva400,.tva-raids,.tva-day")&&writes.length===4);
    check("candidate cards distinguish self-reports from actual attendance",
      el(".tva-person").textContent.includes(hyjalBoth)&&
      el(".tva-person").textContent.includes("Returning 20")&&fits(".tva-person"));

    const dialog=".tva-detail406[open]";
    const submission=(container,name="Test Player")=>{
      const trigger=el(container+' .tva-open406[aria-label="View full submission for '+name+'"]');
      check("submission link available from "+container,!!trigger&&trigger.getClientRects().length>0);
      trigger.click();
      const detail=el(dialog);
      check("opens a read-only submission for "+name,!!detail&&detail.getClientRects().length>0&&
        detail.textContent.includes(name)&&!detail.querySelector("input,select,textarea,[contenteditable=true]"));
      return detail;
    };
    const close=()=>{
      all(dialog+" button").find(b=>b.textContent==="Close submission").click();
      check("closing the submission removes it from view",!el(dialog));
    };
    const beforeInspect=lineupWrites;
    const currentStart=choice("Available starts").value;
    submission(".tva-person");close();
    check("opening a candidate does not select them",selected()===false&&lineupWrites===beforeInspect);
    el('input[aria-label="Select Test Player"]').click();
    await until(()=>lineupWrites>beforeInspect&&app.textContent.includes("Saved to Olympus"));
    const snapshot=()=>JSON.stringify({shared,mine,writes,lineupWrites});
    const saved=snapshot();
    submission(".tva-seat");close();
    el(".tva-list").closest("details").open=true;
    el(".tva-list details").open=true;
    submission(".tva-list");close();
    button("All applicants (1)").click();
    const directory=".tva-directory406";
    const details=submission(directory);
    const weeks=all(dialog+" .tva-schedules > .tva-week");
    check("one submission covers the full schedule, converted server hours and distinct holiday answers",
      weeks.map(w=>w.querySelector("h4").textContent).join("|")==="Usual week|Christmas week|New Year’s week"&&
      weeks.map(w=>w.querySelector("header strong").textContent).join("|")==="4 h|8 h|Unanswered"&&
      weeks[0].querySelectorAll("dt").length===7&&weeks[1].querySelectorAll("dt").length===7&&
      weeks[1].querySelector(".tva-slot small").textContent.includes("CST")&&!weeks[2].querySelector(".tva-slot"));
    check("submission includes edited boss answers and verified history and fits this viewport",
      details.textContent.includes(hyjalFirst)&&details.textContent.includes(bosses404[20].at(-1))&&
      details.textContent.includes("Linked character")&&details.querySelector(".tv406-warn")?.textContent.includes("3 attended · 2 no-shows")&&
      [...details.querySelectorAll(".tv406-raid")][1].querySelectorAll("dd small").length===2&&
      fits(".tva-detail406[open],.tva-detail406[open] .tva-schedules,.tva-detail406[open] .tva-week"));
    close();
    button("Plan groups (1)").click();
    check("closing and switching views keeps selected player, window and saved lineup unchanged",
      selected()&&choice("Week of Monday").value===christmas&&choice("Available starts").value===currentStart&&
      !!el(".tva-seat .tva-open406")&&snapshot()===saved);

    // Add a second response only after testing the single-candidate draft.
    // It has no verified attendance, one flex duty and no hours over New Year.
    const manual={...mine,id:"e".repeat(24),sharedId:"f".repeat(24),name:"River Moon",first:"River",last:"Moon",
      guild:"Lunar Guard",accountLabel:"starlight",linked:false,verified:false,history:[],attendance:null,
      cls:"druid",spec:"balance",role:"ranged",flex:["healer"],sizes:[10],lead:[10],other:[40],
      otherTeams:{40:"olympus"},clears:{10:[]},notes:"Prefer weekends",holidays:{[newYear]:none}};
    others.push(manual);
    logEvidence.set(manual.sharedId,{10:1,20:1,40:0,pulls:4,recent:1797912000});
    logEvidence.set(sharedId,{10:0,20:0,40:0,pulls:0,archived:{40:2}});
    // .409 reads live replies separately from the draft's original one-person roster.
    const report=()=>el(".tv409")?.textContent??"";
    const counted=n=>report().includes(n+" replies")&&!button("Refresh analysis")?.disabled;
    button("Raid analysis").click();
    await until(()=>counted(2));
    check("read-only raid analysis fetches the new reply and compares all three raids at this width",
      analysisReads===1&&!!button("Refresh analysis")&&["Raid analysis","Onyxia","Hyjal Summit","Barrow Deeps"].every(t=>report().includes(t))&&
      fits(".tv409")&&snapshot()===saved&&all(".tv409-body,.tv409-detail").every(node=>
        [...node.childNodes].every(child=>child.nodeType!==Node.TEXT_NODE||!child.textContent.trim())));
    const panel=()=>el(".tv410-history"),entries=()=>all(".tv410-list li");
    panel().querySelector("summary").click();
    check("an unlinked applicant keeps separate reviewed log evidence without gaining officer records",
      entries().length===1&&["River Moon","No member link","Unavailable","20p × 1","10p × 1","Last ·"]
        .every(t=>entries()[0].textContent.includes(t))&&panel().textContent.includes("Sister guild verification is pending")&&
      !button("Extend active December summaries")&&!el(".tv414")&&fits(".tv410-history,.tv410-list,.tv410-list li"));
    pick("Raid history filter","all");
    check("earlier officer participation is separate and has no implied log records",
      entries().length===2&&entries()[1].textContent.includes("Earlier · 40p × 2")&&
      entries()[1].textContent.includes("No matching logs")&&panel().textContent.includes("1 in logs · 0 without visible evidence"));
    others.push({...manual,id:"7".repeat(24),sharedId:"8".repeat(24),first:"New",last:"Arrival",name:"New Arrival",
      accountLabel:"arrival",sizes:[40],other:[],otherTeams:{},lead:[],clears:{40:[]},holidays:mine.holidays});
    document.dispatchEvent(new Event("visibilitychange"));
    await until(()=>counted(3));
    check("returning to a visible page refreshes new submissions without saving a lineup",analysisReads===2&&snapshot()===saved);
    check("analysis keeps the open history filter and counts only applicants with neither source as unknown",
      panel().open&&entries().length===3&&panel().textContent.includes("1 without visible evidence"));
    pick("Raid history filter","unknown");
    check("no visible evidence differs from a manual entry with reviewed logs",
      entries().length===1&&entries()[0].textContent.includes("New Arrival")&&entries()[0].textContent.includes("No matching logs"));
    others.pop();
    button("Refresh analysis").click();
    await until(()=>counted(2));
    check("the manual refresh also removes a withdrawn reply",analysisReads===3&&!report().includes("New Arrival"));
    const refreshReport=async()=>{
      const n=analysisReads;
      button("Refresh analysis").click();
      await until(()=>analysisReads>n&&!button("Refresh analysis").disabled);
    };
    const peakRaider={...manual,id:"9".repeat(24),sharedId:"0".repeat(24),name:"Peak Raider",first:"Peak",last:"Raider",
      notes:"Please confirm flex",sizes:[40,20],lead:[20],other:[],otherTeams:{},clears:{40:[],20:[]},
      holidays:{[christmas]:none.slice(0,116)+"1111"+none.slice(120,-4)+"1111"},sources411:{sheet:[40],reports:[20]}};
    logEvidence.set(peakRaider.sharedId,{10:0,20:1,40:0});
    others.push(peakRaider);
    await refreshReport();
    pick("Raid history filter","sheet");
    check("the last known sheet and log evidence stay separate when a source is temporarily unavailable",
      panel().textContent.includes("Sheet temporarily unavailable")&&entries().length===1&&
      ["Peak Raider","Warcraft Logs · 20 players","Comms’ sheet · 40 players · Planning only"].every(t=>entries()[0].textContent.includes(t)));
    check("paired night offers both legs and explains the recruitment gap",
      el(".tv411-night")?.textContent.includes("guild members or PUGs")&&!!button("View Onyxia")&&!!button("View Hyjal")&&
      fits(".tv411-night,.tv411-legs,.tv411-legs>div"));
    button("View Onyxia").click();
    check("planning interest alone grants no returning status",!el(".tv409-detail .tv409-person").textContent.includes("★ Returning"));
    button("View Hyjal").click();
    const peakDetails=submission(".tv409-detail .tv409-groups","Peak Raider");
    check("analysis opens a current response with separate sources even when absent from the saved draft",
      ["Please confirm flex","Warcraft Logs · Participation confirmed","Comms’ sheet · Planning only"].every(t=>peakDetails.textContent.includes(t))&&
      !button("Review raid history")&&fits(dialog)&&snapshot()===saved);
    close();
    el(".tv409-compare summary").click();
    const hyjalDates=()=>all(".tv409-row").find(r=>r.querySelector("strong").textContent==="Hyjal Summit · 3 h")
      .querySelectorAll(".tv409-days button");
    const windows=()=>all(".tv409-compare .tv411-window");
    check("Friday and Sunday each have a directly inspectable Hyjal start",hyjalDates().length===2&&
      hyjalDates()[0].textContent.includes("Fri, Dec 25")&&hyjalDates()[1].textContent.includes("Sun, Dec 27"));
    hyjalDates()[0].click();hyjalDates()[1].click();
    check("selecting two dates compares named availability and overlap with local and server time",
      windows().length===2&&report().includes("1 available for both")&&windows()[1].textContent.includes("Only available here (1)")&&
      windows().every(w=>w.textContent.includes("CST")&&w.textContent.includes("Your time"))&&
      fits(".tv409-days,.tv411-comparison,.tv411-window,.tv409-detail")&&snapshot()===saved);
    windows()[0].querySelector(".btn").click();
    check("the smaller Friday turnout opens its own roster without discarding the comparison",
      ["Daily peak","Fri, Dec 25","Peak Raider"].every(t=>el(".tv409-detail").textContent.includes(t))&&
      !el(".tv409-detail").textContent.includes("Test Player")&&el(".tv409-compare").open&&windows().length===2);
    button("Back to dates").click();
    check("returning from the daily groups restores focus to the same date",document.activeElement===hyjalDates()[0]);
    const custom=()=>all(".tv415 .tv411-window"),preview=()=>el(".tv415-groups");
    const timeField=()=>el('[aria-label="Preview start"]');
    const friday=Date.parse("2026-12-26T02:15Z")/1000,sunday=friday+48*3600;
    const readsBefore=analysisReads;
    pick("Preview raid","20");pick("Preview duration","3");
    pick("Preview day","4");pick("Preview start",String(friday));
    check("non-peak Friday quarter hour compares with the full Sunday peak without touching either selected date",
      custom().length===2&&custom()[0].textContent.includes("8:15 PM CST")&&custom()[0].textContent.includes("1 available")&&
      custom()[1].textContent.includes("Weekly peak")&&custom()[1].textContent.includes("2 available")&&
      custom()[1].textContent.includes("Only available here (1)")&&windows().length===2&&
      [...timeField().options].length===85&&el('[aria-label="Preview day"]').options[0].disabled);
    pick("Compare with","day");
    check("a custom comparison can use the peak for that same day",custom()[1].textContent.includes("Daily peak")&&
      custom()[1].textContent.includes("Fri, Dec 25")&&custom()[1].textContent.includes("8:00 PM CST"));
    button("Pin this time").click();
    pick("Preview day","6");
    check("pinning a time compares two hand-picked days and preserves the Chicago quarter hour",
      timeField().value===String(sunday)&&custom().length===2&&custom()[1].textContent.includes("Pinned time")&&
      custom()[1].textContent.includes("Fri, Dec 25")&&el(".tv415").textContent.includes("1 available for both"));
    custom()[1].querySelector(".btn").click();
    check("custom groups show the pinned roster, roles, lead and vacancies at this viewport",
      ["Group 4","Open place","Peak Raider","Suggested lead","Healer (flex)"].every(t=>preview().textContent.includes(t))&&
      !preview().textContent.includes("Test Player")&&fits(".tv415,.tv415-fields,.tv415-actions,.tv415 .tv411-window,.tv415-groups"));
    button("Close groups").click();
    pick("Preview raid","40");pick("Preview duration","1");pick("Preview day","4");
    pick("Preview start",String(friday-3600));
    check("an empty one-hour Onyxia slot stays inspectable without reads, writes or stale names",
      custom()[0].textContent.includes("0 available")&&custom()[0].textContent.includes("0/40 placed")&&
      !preview().textContent&&analysisReads===readsBefore&&snapshot()===saved);
    pick("Preview start",String(friday));
    calendar415=[{start:friday+30,end:friday+60}];
    timeField().focus();
    await refreshReport();
    check("a new calendar conflict is shown on both previews without dropping the time, keyboard focus or pin",
      document.activeElement===timeField()&&timeField().value===String(friday)&&
      custom().length===2&&custom().every(c=>c.textContent.includes("Overlaps a calendar event"))&&
      fits(".tv415,.tv415-fields,.tv415 select")&&snapshot()===saved);
    custom()[0].querySelector(".btn").click();
    check("a calendar conflict permits only a read-only roster preview",
      preview().textContent.includes("Peak Raider")&&preview().textContent.includes("Group 8")&&
      preview().textContent.includes("Comparison only")&&snapshot()===saved);
    calendar415=null;
    await refreshReport();
    check("unknown calendar status remains explicit in a pinned preview",custom().every(c=>c.textContent.includes("Calendar unavailable"))&&
      preview().textContent.includes("Calendar unavailable"));
    calendar415=[];
    await refreshReport();
    // A temporary conflict changed the Friday peak. Select it again to
    // exercise withdrawal from both the daily and custom comparisons.
    hyjalDates()[0].click();
    windows().find(w=>w.textContent.includes("Fri, Dec 25")).querySelector(".btn").click();
    check("restoring the calendar retains the pin and permits both daily peaks again",
      windows().length===2&&custom().length===2&&custom()[1].textContent.includes("Pinned time"));
    submission(".tv409-detail .tv409-groups","Peak Raider");
    others.pop();
    await refreshReport();
    check("a withdrawal clears an open submission and removes only the unavailable comparison date",
      !el(dialog)&&!report().includes("Peak Raider")&&windows().length===1&&windows()[0].textContent.includes("Sun, Dec 27")&&
      snapshot()===saved);
    check("both custom windows and the open lineup recompute after a withdrawal",
      custom().length===2&&custom().every(c=>c.textContent.includes("0 available"))&&preview().textContent.includes("0/40"));
    button("Close groups").click();button("Unpin time").click();
    pick("Preview raid","20");pick("Preview day","6");pick("Preview start",String(sunday));
    custom()[0].querySelector(".btn").click();
    check("current role groups show authorized history",preview().textContent.includes("★ Returning"));
    button("Clear comparison").click();
    check("comparison can be cleared without changing the saved lineup",!windows().length&&snapshot()===saved);
    canReadHistory=false;
    await refreshReport();
    check("a lost history permission removes applicant history and gives no inferred verification reason",
      !panel()&&!report().includes("member link")&&!report().includes("★ Returning")&&report().includes("current access")&&
      !report().includes("Test source status")&&preview().textContent.includes("Test Player")&&!preview().textContent.includes("returning"));
    button("Close groups").click();
    button("New Year’s week").click();
    check("changing weeks discards custom times and does not borrow regular hours for unanswered weeks",
      !el(".tv415").textContent.includes("Dec 25")&&custom()[0].textContent.includes("0 available")&&snapshot()===saved);
    button("Christmas week").click();
    canReadHistory=canImport=true;
    await refreshReport();
    check("owner history controls appear without any automatic changes",!!panel()&&extensions===0&&snapshot()===saved);
    el(".tv409-import").open=true;
    button("Extend active December summaries").click();
    await until(()=>report().includes("Extended 1 summaries.")&&!button("Refresh analysis").disabled);
    await refreshReport();
    check("only the explicit owner click requests an extension and ordinary refresh preserves its receipt",
      extensions===1&&report().includes("Extended 1 summaries.")&&snapshot()===saved&&fits(".tv409-import"));
    {
      const plan={dates:[false,true].map((weekly,i)=>({title:i?"Hyjal Summit":"Barrow Deeps",starts:1798164000+i*86400,
        minutes:120,size:i?20:10,weekly,operation:crypto.randomUUID()})),
        players:["Test Player","Private Owner","Held Player","Prior Player","Check Player","Changed Player"].map((name,i)=>({
          name,sharedId:String(i).repeat(24),updated:1798150000,picks:[[0,"tank",1],[1,"ranged",2]]}))};
      const source=el(".tv414 textarea"),preview=button("Preview plan"),events=["conflict","new"];
      const people=["ready","self","held","sent","check","ready"],calls=[];
      let token=0,release;
      publish=async b=>{
        if(JSON.stringify(b.plan)!==JSON.stringify(plan))throw Error("changed plan");
        if(b.op==="preview")return Response.json({ok:true,viewer:"web-only",token:String(++token),
          dates:events.map(state=>({state,details:"Public details"})),players:people.map(state=>({state,reason:"Private reason"}))});
        if(b.viewer!=="web-only"||b.token!==String(token))throw Error("wrong viewer");
        calls.push(b.op+b.index);
        if(b.op==="schedule"){
          events[b.index]="scheduled";
          if(!b.index)throw Error("reply lost");
          return Response.json({ok:true,state:"scheduled",message:"Scheduled"});
        }
        if(!b.index)await new Promise(resolve=>{release=resolve;});
        const state=people[b.index]=b.index===5?"held":"sent";
        return Response.json({ok:true,state,message:"Checked recipient"});
      };
      el(".tv414").open=true;
      const file=el('.tv414 input[type="file"]'),transfer=new DataTransfer();
      transfer.items.add(new File([JSON.stringify(plan)],"private.json",{type:"application/json"}));
      file.files=transfer.files;
      file.dispatchEvent(new Event("change"));
      await until(()=>source.value===JSON.stringify(plan));
      check("file selection is local until preview",!token&&!calls.length&&!file.files.length);
      preview.click();
      await until(()=>report().includes("Resolve all calendar conflicts"));
      check("conflict blocks both owner approvals",!button("Schedule raids")&&!button("Send grouped invitations")&&!calls.length);
      events[0]="new";
      preview.click();
      await until(()=>button("Schedule raids"));
      check("private preview shows weekly dates, proposed groups, exceptions and grouped totals",
        ["Weekly","One time","Group 2 · Ranged","Held Player","6 website invitations","2 Discord mentions","Website only"]
          .every(t=>report().includes(t))&&
        !calls.length&&!button("Send grouped invitations")&&fits(".tv414,.tv414-stack,.tv414-list"));
      source.value+=" ";source.dispatchEvent(new Event("input"));
      check("editing a plan removes both approvals",!button("Schedule raids")&&!button("Send grouped invitations"));
      preview.click();
      await until(()=>button("Schedule raids"));
      button("Schedule raids").click();
      await until(()=>!preview.disabled&&report().includes("Result unconfirmed"));
      check("a lost schedule receipt stops and checks the same plan",calls.join()==="schedule0"&&
        !!button("Schedule raids")&&!button("Send grouped invitations"));
      button("Schedule raids").click();
      await until(()=>button("Send grouped invitations"));
      check("fresh schedule approval skips earlier dates and never auto-invites",calls.join()==="schedule0,schedule1");
      button("Send grouped invitations").click();
      await until(()=>!!release);
      button("Pause after current request").click();
      release();
      await until(()=>!preview.disabled&&report().includes("Paused."));
      check("pausing finishes the current player and requests a new preview without sending another invitation",
        calls.join()==="schedule0,schedule1,invite0"&&report().includes("4 website invitations")&&fits(".tv414,.tv414-stack"));
      button("Send grouped invitations").click();
      await until(()=>!preview.disabled&&report().includes("No more eligible recipients"));
      check("one request per eligible player including the owner, with receipts and separate holds",
        calls.join()==="schedule0,schedule1,invite0,invite1,invite5"&&report().includes("1 sent · 1 exception")&&
        !button("Send grouped invitations")&&snapshot()===saved&&fits(".tv414,.tv414-stack,.tv414-list"));
      publish=null;
    }
    canImport=false;
    await refreshReport();
    check("a lost owner grant clears the private publication view",!el(".tv414")&&!report().includes("Held Player"));
    button("Plan groups (1)").click();
    check("analysis leaves the original selected seat, draft window and revision intact",
      !el(".tv409")&&selected()&&choice("Available starts").value===currentStart&&snapshot()===saved);
    await go(path);
    button("All applicants (2)").click();
    const names=()=>all(directory+" .tva-open406").map(b=>b.textContent.trim()).join("|");
    const both="River Moon|Test Player";
    const search=text=>{
      const input=el(directory+' [aria-label="Search applicants"]');
      input.value=text;input.dispatchEvent(new Event("input",{bubbles:true}));
    };
    const reset=()=>button("Clear filters").click();
    check("planners can open all replies independent of the current raid or draft",names()===both&&fits(directory));
    pick("Applicant sort","attendance");
    check("verified attendance ranks before unavailable history",names()==="Test Player|River Moon");
    pick("Applicant attendance","unknown");
    check("unavailable officer attendance can be filtered directly",names()===manual.name);
    reset();
    search("STARLIGHT");
    check("case-insensitive Discord search finds the manually entered character",names()===manual.name);
    search("Lunar Guard");
    check("search also matches the submitted guild",names()===manual.name);
    reset();
    pick("Applicant role","healer");
    check("a flex healer matches the role selector even with a ranged main duty",names()===manual.name);
    reset();
    pick("Applicant class","druid");pick("Applicant specialization","balance");pick("Applicant role","healer");
    pick("Applicant leadership","10");pick("Applicant raid","10");
    check("class, specialization, flex duty, lead and raid filters combine",names()===manual.name&&fits(directory)&&
      ["class","specialization","role","leadership","raid"].map(k=>choice("Applicant "+k).value).join()==="druid,balance,healer,10,10");
    pick("Applicant raid","40");
    check("another team's raid is not counted as joining this one",names()==="");
    reset();
    check("reset restores both applicants",names()===both);
    pick("Applicant week",christmas);pick("Applicant day","0");
    pick("Applicant hour",String(mine.hours.indexOf("1")));
    check("Chicago Monday start includes a full available hour for that holiday",names()==="Test Player");
    pick("Applicant day","1");
    check("same hour on a different day excludes both applicants",names()==="");
    reset();
    pick("Applicant week",newYear);pick("Applicant availability","unanswered");
    check("holiday without an answer does not inherit usual hours",names()==="Test Player");
    pick("Applicant availability","unavailable");
    check("explicitly unavailable is distinct from skipped",names()===manual.name&&choice("Applicant day").disabled&&choice("Applicant hour").disabled);
    const manualDetail=submission(directory,manual.name);
    check("manually entered character keeps notes and unknown history separate from zero attendance",
      manualDetail.textContent.includes(manual.notes)&&manualDetail.textContent.includes("Officer attendance unavailable")&&
      manualDetail.textContent.includes("Manual entry")&&manualDetail.textContent.includes("OLYMPUS guild")&&
      manualDetail.textContent.includes("Not marked as cleared (9)")&&
      all(dialog+" .tva-week header strong").at(-1).textContent==="Unavailable");
    close();
    check("closing keeps active filters",names()===manual.name&&choice("Applicant week").value===newYear);
    reset();
    pick("Applicant attendance","repeat");
    check("verified repeated no-shows can be located without counting missing history",names()==="Test Player");
    reset();
    // A legacy build can be excluded from automatic grouping. Its owner
    // must still be reachable, even with the same name as a verified player.
    others.push({...manual,id:"1".repeat(24),sharedId:"2".repeat(24),first:"Test",last:"Player",name:"Test Player",
      zone:"Europe/London",holidays:{[newYear]:"1"+none.slice(1)},
      accountLabel:"moonstone",cls:"paladin",spec:"holy",role:"melee",flex:[],notes:"Sunday only"});
    button("Reload saved replies").click();
    await until(()=>button("All applicants (3)"));
    search("moonstone");
    check("legacy role mismatch remains reviewable by account label",all(directory+" .tva-open406").length===1);
    pick("Applicant week",christmas);pick("Applicant day","6");pick("Applicant hour","18");
    check("Chicago Sunday includes London Monday across an unanswered holiday boundary",
      !!names()&&el(directory).textContent.includes("Available · Chicago")&&el(directory).textContent.includes("Local week · Unanswered"));
    pick("Applicant hour","19");
    check("Chicago hour immediately after a London midnight slot is excluded",!names());
    reset();search("moonstone");
    el(directory+" .tva-open406").click();
    check("duplicate characters resolve to the selected account's answers",el(dialog)?.textContent.includes("Sunday only")&&
      el(dialog).textContent.includes("moonstone")&&!el(dialog).textContent.includes("Linked character"));
    button("Review raid history").click();
    await until(()=>counted(3));
    check("the private history link focuses the selected account even when character names match",
      panel().open&&entries()[0].classList.contains("tv410-target")&&entries()[0].textContent.includes("moonstone")&&
      entries()[0].textContent.includes("No matching logs")&&!el(dialog)&&snapshot()===saved);
    planner=false;
    const priorReads=analysisReads;
    button("Refresh analysis").click();
    await until(()=>analysisReads>priorReads&&!report().includes("3 replies")&&!report().includes("Hyjal Summit"));
    check("revoked organizer access clears the last report without changing the saved draft",
      !report().includes(manual.name)&&!report().includes("Test Player")&&snapshot()===saved);
    button("Reload saved replies").click();
    await until(()=>button("Update my reply"));
    check("ordinary voter sees no applicant details after planning access is removed",
      !app.textContent.includes("All applicants")&&!app.textContent.includes(manual.name)&&
      !el(".tva-directory406,.tva-open406,.tva-detail406")&&!!button("Update my reply"));
    check("directory and detail interactions send no reply or lineup changes",snapshot()===saved);

    // A fixed holiday keeps New York midnight on the previous Chicago Sunday
    // regardless of the device zone or the date of the browser run.
    const previous=mine,ny="America/New_York";
    pick("My time zone",ny);
    tab("New Year’s week").click();
    const comparison=()=>all('.tv-form input[type="checkbox"]').find(i=>
      [...i.labels].some(l=>l.textContent.includes("Show server time")));
    const localOnly=()=>!comparison()?.checked&&all(".tv-hours small[hidden]").length===168&&
      all(".tv-hours small").every(s=>!s.getClientRects().length)&&/^12\s*am$/i.test(el(".tv-hours button").innerText.trim());
    const mondayMidnight=()=>hours()===1&&el(".tv-hours button").getAttribute("aria-pressed")==="true";
    const bothTimes=()=>/Local time.*Mon.*Dec 28.*12(:00)?\s*am.*EST.*Server time.*Chicago.*Sun.*Dec 27.*11(:00)?\s*pm.*CST/is
      .test(el(".tv-server").innerText);
    check("each day labels the selected zone and only local hours are visible by default",
      comparison()?.getClientRects().length&&localOnly()&&all(".tv-date").length===7&&
      all(".tv-date").every(n=>n.innerText.includes("Local time · New York · EST")&&!n.innerText.includes("Server time"))&&
      el(".tv-date").innerText.includes("Dec 28")&&el(".tv-compare").innerText.includes("Chicago · CST")&&fits(".tv-date,.tv-hours,.tv-hours button"));
    check("the midnight button names the local hour before its Chicago equivalent",
      /Monday 12 am.*Local time.*America\/New_York.*12 am – 1 am EST.*Chicago.*Sun.*11 pm.*CST/i.test(el(".tv-hours button").getAttribute("aria-label")));
    el(".tv-hours button").click();
    check("selecting New York Monday midnight shows both times including Chicago Sunday night",
      mondayMidnight()&&bothTimes()&&fits(".tv-server"));
    comparison().click();
    check("optional Chicago labels show the previous day and zone without moving the selection",
      comparison().checked&&mondayMidnight()&&all(".tv-date").every(n=>n.innerText.includes("Server time below · Chicago · CST"))&&
      all(".tv-hours small").length===168&&
      all(".tv-hours small").every(s=>s.getClientRects().length&&s.innerText.includes("CST"))&&
      /Sun.*11(:00)?\s*pm.*CST/is.test(el(".tv-hours small").innerText)&&
      fits(".tv-form,.tv-day,.tv-hours,.tv-hours button,.tv-server"));
    el(".tv-hours small").click();
    check("clicking the Chicago label clears the same local hour",hours()===0);
    el(".tv-hours small").click();
    comparison().click();
    check("hiding Chicago labels preserves local midnight and the comparison summary",
      localOnly()&&mondayMidnight()&&bothTimes()&&snapshot()===saved);
    button("Update my reply").click();
    await until(()=>app.textContent.includes("Reply saved"));
    check("saving records Monday midnight in the chosen zone and preserves both other masks",
      writes.length===5&&mine.zone===ny&&mine.holidays[newYear]==="1"+none.slice(1)&&
      mine.hours===previous.hours&&mine.holidays[christmas]===previous.holidays[christmas]);
    await go(path);
    tab("New Year’s week").click();
    check("reopening restores the local selection with Chicago labels off",
      choice("My time zone").value===ny&&localOnly()&&mondayMidnight()&&bothTimes());
    pick("My time zone","America/Chicago");
    el(".tv-hours button").click();
    all(".tv-hours button")[1].click();
    pick("My time zone",ny);
    check("returning to the original zone with new hours still warns about the unchanged local clock",
      app.innerText.includes("Review all three weeks before saving")&&hours()===1&&
      all(".tv-hours button")[1].getAttribute("aria-pressed")==="true"&&writes.length===5);

    Date.now=()=>Date.parse("2026-12-28T05:30:00Z");
    const christmasMask=mine.holidays[christmas];
    mine={...mine,hours:none,holidays:{[christmas]:christmasMask}};
    await go(path);
    tab("Christmas week").click();
    check("Christmas has ended in New York and the saved hours are read-only",
      tab("Christmas week").textContent.includes("Ended · 8 h")&&hours()===8&&all(".tv-hours button:disabled").length===168);
    pick("My time zone","America/Chicago");
    check("the same instant is still Christmas week in Chicago",!el(".tv-hours button").disabled&&
      tab("Christmas week").textContent.includes("Answered · 8 h"));
    button("Clear week").click();pick("My time zone",ny);
    button("Update my reply").click();
    check("a saved zero usual mask needs confirmation on update",blocked("Usual week",5)&&mine.hours===none);
    button("No regular hours").click();button("Update my reply").click();
    check("only the remaining holiday is required",blocked("New Year’s week",5));
    button("Unavailable all week").click();button("Update my reply").click();
    await until(()=>writes.length===6&&app.textContent.includes("Reply saved"));
    check("explicit negatives save without changing the elapsed holiday",writes[5].answer.noRegularHours===true&&
      mine.hours===none&&mine.holidays[newYear]===none&&mine.holidays[christmas]===christmasMask);
    button("Update my reply").click();
    check("the empty usual choice requires confirmation again after save",blocked("Usual week",6));

    mine={...mine,hours:"1"+none.slice(1),holidays:{}};
    await go(path);
    Date.now=()=>Date.parse("2027-01-04T05:00:00Z");
    button("Update my reply").click();
    await until(()=>writes.length===7&&app.textContent.includes("Reply saved"));
    check("a form open across local midnight stops requiring ended weeks and never fills missing history",
      !Object.keys(mine.holidays).length&&writes[6].answer.noRegularHours===false&&
      tab("New Year’s week").textContent.includes("Ended · Unanswered"));
  } finally{
    Date.now=realNow;
    Object.assign(S,prior);
    history.replaceState(null,"",orig);
    window.fetch=before;
  }
}
