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
        if(b.viewer!=="scope"||b.revision!==revision||b.action!=="titan400")throw Error("unsafe write");
        revision++;
        mine=b.mode==="save"?{...b.answer,updated:1700000000}:null;
      }
      return Response.json({ok:true,account:user.id,viewer:"scope",mine,revision,titanPilot:allowed,
        zones:["UTC","America/Chicago","Asia/Kathmandu"],characters:["Test Player"],
        specs:{mage:[{key:"frost",label:"Frost"}]},organizer:true,
        responses:mine?[{...mine,id:"sample",name:"Test Player",accountLabel:"Player",verified:true,history:[20]}]:[]});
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
