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
  const writes=[];
  try{
    app.id="app";root.replaceChildren(app);
    Object.assign(S,{user,signedIn:true,community:context,denied:false});
    window.fetch=async(url,init)=>{
      if(!String(url).startsWith("/api/"))return before(url,init);
      if(url==="/api/community/context")return Response.json(context);
      if(url!=="/api/community/raid-planning"||init?.method!=="POST")return Response.json({error:"denied"},{status:403});
      const b=JSON.parse(init.body);
      if(b.action==="titan400"&&!allowed)return Response.json({error:"weekly_access"},{status:403});
      if(b.mode!=="read"){
        writes.push(b);
        if(b.viewer!==viewer||b.revision!==revision||b.action!=="titan400")throw Error("unsafe write");
        revision++;
        mine=b.mode==="save"?{...b.answer,updated:1700000000}:null;
      }
      return Response.json({ok:true,account:user.id,viewer,mine,revision,titanPilot:allowed,
        zones:["UTC","America/Chicago","Asia/Kathmandu"],characters:["Test Player"],
        specs:{mage:[{key:"frost",label:"Frost"}]},organizer:true,
        responses:mine?[{...mine,id:characterId,name:"Test Player",accountLabel:"Player",verified:true,history:[20]}]:[]});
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
    pick("Class","mage");pick("Specialization","frost");pick("Main role","ranged");
    all(".tv-form fieldset label").find(l=>l.textContent.includes("Melee DPS")).querySelector("input").click();
    pick("Join Onyxia’s Lair","other");pick("Join Hyjal Summit","yes");pick("Lead Hyjal Summit","yes");
    pick("Join Barrow Deeps","no");pick("My time zone","Asia/Kathmandu");
    button("Add hours").click();
    el(".wa-grid button").click();
    check("weekly grid, character fields and raid controls fit",fits(".tv-form,.tv-fields,.tv-cards,.wa-grid,.tv-section"));
    check("no accidental writes",writes.length===0&&el("form").checkValidity());
    button("Save my reply").click();
    await until(()=>button("Update my reply"));
    check("submit private reply by size and preserve leadership, linked status and time",writes.length===1&&mine.linked&&
      mine.hours[0]==="1"&&mine.sizes.join()==="20"&&mine.lead.join()==="20"&&mine.other.join()==="40"&&mine.zone==="Asia/Kathmandu");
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
    check("manual duty and group changes save in the browser",moved()&&choice("Duty for Test Player").value==="melee"&&
      app.textContent.includes("Saved on this browser")&&!!choice("Saved lineups")&&fits(".tva400"));
    el('input[aria-label="Select Test Player"]').click();
    check("removing a player clears the selection",selected()===false);
    button("Undo").click();
    check("undo restores the manual lineup",selected()&&moved());
    const saved=Object.values(localStorage).filter(value=>value.includes(characterId));
    check("the restored seat persists without names, guild or time zone",saved.length>0&&
      saved.every(value=>!/(Test Player|OLYMPUS PRIME|Asia\/Kathmandu)/.test(value)));
    await go("raid-availability");
    await reopen();
    check("leaving and reopening restores the exact window and the result of undo",choice("Week of Monday").value===monday&&
      choice("Duration").value==="3"&&choice("Available starts").value===start&&selected()&&moved()&&
      choice("Duty for Test Player").value==="melee"&&!!button("Copy lineup"));
    viewer="B".repeat(22);
    await reopen();
    check("another organizer cannot load the first organizer's selection",selected()===false&&!button("Copy lineup"));
    viewer=owner;
    await reopen();
    check("switching organizers preserves the original private draft",selected()&&moved());
    characterId="b".repeat(24);
    await reopen();
    check("a new character with the same label cannot inherit a seat",selected()===false&&!button("Copy lineup"));
    button("Forget lineup").click();
    check("forgetting a saved lineup requires confirmation",!!button("Confirm forget"));
    button("Confirm forget").click();
    characterId="a".repeat(24);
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
