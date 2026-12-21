export async function checkTitan400(root,check,until) {
  const {default:{S,community}}=await import("/fixture-event-ui.js");
  const orig=location.href,before=window.fetch,user={id:"pilot"},app=document.createElement("div");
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
  const owner="A".repeat(22);
  let viewer=owner,characterId="a".repeat(24);
  const writes=[],shared={roster:"pilot",lineups:[]};
  let sharedId="b".repeat(24),serverRevision=0;
  try{
    app.id="app";root.replaceChildren(app);
    Object.assign(S,{user,signedIn:true,community:context,denied:false});
    window.fetch=async(url,init)=>{
      if(!String(url).startsWith("/api/"))return before(url,init);
      if(url==="/api/community/context")return Response.json(context);
      if(url!=="/api/community/raid-planning"||init?.method!=="POST")return Response.json({error:"denied"},{status:403});
      const b=JSON.parse(init.body);
      if(b.action==="titan400"&&!allowed)return Response.json({error:"weekly_access"},{status:403});
      if(b.mode==="listLineups")return Response.json({ok:true,viewer,...shared});
      if(b.mode==="saveLineup"){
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
        if(b.viewer!==viewer||b.revision!==revision||b.action!=="titan400")throw Error("unsafe write");
        revision++;
        mine=b.mode==="save"?{...b.answer,updated:1700000000}:null;
      }
      return Response.json({ok:true,account:user.id,viewer,mine,revision,shared,titanPilot:allowed,
        zones:["UTC","America/Chicago","America/New_York","Asia/Kathmandu","Australia/Eucla"],characters:["Test Player"],
        specs:{mage:[{key:"frost",label:"Frost"}],paladin:[{key:"holy",label:"Holy"}],
          druid:[{key:"balance",label:"Balance"},{key:"feral-combat",label:"Feral Combat"}]},organizer:true,
        responses:mine?[{...mine,id:characterId,sharedId,name:"Test Player",accountLabel:"Player",verified:true,history:[20]}]:[]});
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
      mine.other.join()==="40"&&mine.otherTeams[40]==="olympus"&&!(10 in mine.otherTeams)&&mine.zone==="Asia/Kathmandu");
    const savedReply=mine;
    mine={...mine,otherTeams:undefined,cls:"paladin",spec:"holy",role:"melee",flex:[]};
    await go("titan-vanguard");
    check("a conflicting legacy answer prompts for review without assigning a new role or team",
      !el('[aria-label="Main role"]').value&&!el('[aria-label="Other team for Onyxia’s Lair"]').value&&
      app.textContent.includes("previous roles")&&!el("form").checkValidity()&&writes.length===1);
    mine=savedReply;
    await go("titan-vanguard");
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
  } finally{
    Object.assign(S,prior);
    history.replaceState(null,"",orig);
    window.fetch=before;
  }
}
