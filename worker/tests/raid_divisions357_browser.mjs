// Synthetic charter for the browser scenario and offline demo. Only group moves
// can change these in-memory seats. All other operations are refused.
export function divisionFixture357(capacity=40) {
  const id=capacity===40?"b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5":"f0899206-a911-4fb4-8a88-c1e8a46ddd6a";
  const team={id,name:"Mount Olympus",leader:"Atlas",schedule:"Friday evenings",timezone:"America/Chicago",capacity,
    philosophy:"Progression",needs:"Healers and ranged damage",loot:"Soft reserve",expectations:"Arrive ready to pull.",
    status:"recruiting",revision:1,primaryCount:capacity===40?26:capacity===20?14:8,reserveCount:1};
  const names=["Atlas","Beryl","Cedar","Dawn","Eden","Fox","Glen","Hera","Iris","Jade","Kestrel","Lúna","Mira","Nova",
    "Orion","Piper","Quartz","Reed","Sable","Topaz","Vale","Willow","Xenia","Yarrow","Zenith","Ash","Birch"];
  const roles=["tank","healer","melee","ranged","flex"];
  const members=names.slice(0,team.primaryCount+1).map((character,i)=>({
    id:"seat"+i,character,groupNumber:i===0||i===team.primaryCount?null:i<=5?1:2+Math.floor((i-6)/3),
    state:i===team.primaryCount?"reserve":"primary",role:roles[i%5],revision:3,isLeader:Number(i===0),isOfficer:Number(i===15)
  }));
  const opts={manager:true,canView:true,held:0,team,members,writes:[]};
  const groups=capacity===40?[["main","Main Raid",1,8],["a","Raid A",1,4],["b","Raid B",5,8],
    ["a1","Raid A1",1,2],["a2","Raid A2",3,4],["b1","Raid B1",5,6],["b2","Raid B2",7,8]]:[];
  opts.api=async(method,path,b)=>{
    if(method==="GET"){
      const divisions=groups.map(([key,title,start,last])=>{
        const sub=Array.from({length:last-start+1},(_,i)=>start+i),size=sub.length*5;
        const seats=members.filter(m=>m.state==="primary"&&sub.includes(m.groupNumber));
        return {key,label:"OLYMPUS PRIME "+title+" ("+size+")",groups:sub,size,seatIds:seats.map(m=>m.id),
          leads:key==="main"?[team.leader]:seats.filter(m=>m.isOfficer||m.isLeader).map(m=>m.character)};
      });
      return structuredClone({team:{...team,primaryOccupied:team.primaryCount+opts.held,reserveOccupied:1},
        mine:opts.canView?members[opts.manager?0:1]:null,members:opts.canView?members:[],characters:[],applications:[],
        canViewRoster:opts.canView,canManage:opts.canView&&opts.manager,isLeader:opts.manager,ownsCharter:opts.manager,divisions:opts.canView?divisions:[]});
    }
    opts.writes.push(b);
    if(!opts.manager||!opts.canView||path!=="/api/community/raid-teams"||method!=="POST"||b.action!=="group"||b.teamId!==id)
      throw Object.assign(Error("Only sample group moves are available."),{status:400});
    const m=members.find(s=>s.id===b.seatId);
    if(!m||m.state!=="primary"||m.revision!==b.revision||b.groupNumber!==null&&
      (![1,2,3,4,5,6,7,8].includes(b.groupNumber)||members.filter(s=>s.groupNumber===b.groupNumber).length>=5)){
      throw Object.assign(Error("Stale seat"),{status:409,data:{error:"stale_revision"}});
    }
    m.groupNumber=b.groupNumber;
    m.revision++;
    return {ok:true};
  };
  return opts;
}

export async function checkDivisions357({root,h,frame,renderRaidTeams,assert,until,fits}) {
  let current;
  async function draw(source,api=source.api){
    current=source;
    await renderRaidTeams(root,[source.team.id],{h,frame,api,live:()=>current===source,refreshCommunity:async()=>{},
      owner:source,explain:e=>e.message});
  }
  const all=s=>Array.from(root.querySelectorAll(s));
  const one=s=>root.querySelector(s);
  const click=label=>all("button").find(b=>b.textContent===label).click();
  const person=name=>all(".rd-person").find(b=>b.querySelector("strong").textContent===name);
  const group=n=>one('[data-rd-group="'+n+'"]');
  const drag=(name,n)=>{
    const src=person(name),zone=group(n),dataTransfer=new DataTransfer();
    const event=type=>new DragEvent(type,{dataTransfer,bubbles:true,cancelable:true});
    src.dispatchEvent(event("dragstart"));zone.dispatchEvent(event("dragover"));
    zone.dispatchEvent(event("drop"));src.dispatchEvent(event("dragend"));
    return dataTransfer;
  };
  const source=divisionFixture357();
  await draw(source);
  assert("main composition has eight parties, visible primaries only, role icons and 40 places",
    all(".rd-party").length===8&&all(".rd-party .rd-slot,.rd-party .rd-person").length===40&&
    all("button.rd-person").length===26&&!person("Birch")&&all(".rd-totals img").length===5&&fits());
  click("OLYMPUS PRIME Raid B (20)");
  assert("division B omits players in the other four parties",all(".rd-party").length===4&&!person("Beryl")&&!!person("Piper"));
  click("OLYMPUS PRIME Raid B1 (10)");
  const transfer=drag("Atlas",5);
  assert("drop opens a staged review in the correct division without exporting player data",all(".rd-party").length===2&&
    one('select[name=moveTo]').value==="5"&&one(".rd-edit").textContent.includes("Atlas")&&!source.writes.length&&
    transfer.types.length===1&&transfer.getData("application/x-olympus-seat")==="move"&&fits());
  click("Cancel move");
  assert("cancel returns to the selected player without changing the seat",document.activeElement===person("Atlas")&&!source.writes.length);
  drag("Atlas",5);
  const ok=all("button").find(b=>b.textContent==="Confirm move");
  ok.click();ok.click();
  await until(()=>group(5)?.textContent.includes("Atlas")&&!one("[inert]"));
  const request=source.writes[0];
  assert("double confirmation makes one revision-bound group request and stays in the reviewed split",source.writes.length===1&&
    request.area==="team"&&request.action==="group"&&request.teamId===source.team.id&&request.groupNumber===5&&request.revision===3&&
    request.seatId==="seat0"&&Object.keys(request).length===6&&one('.rd-tabs [aria-pressed="true"]').textContent.endsWith("B1 (10)"));
  person("Atlas").click();
  const slot=one('[name="moveTo"]');
  assert("the click alternative focuses the destination and excludes the current party",document.activeElement===slot&&
    Array.from(slot.options,o=>o.value).join()==="6,");
  slot.value="";
  click("Confirm move");
  await until(()=>group(0)?.textContent.includes("Atlas")&&!one("[inert]"));
  assert("unassign sends null with the fresh revision and never submits an RSVP",
    source.writes[1].revision===4&&source.writes[1].groupNumber===null&&source.writes[1].action==="group");
  click("OLYMPUS PRIME Main Raid (40)");
  drag("Atlas",1);
  assert("full-party drop refuses to displace anyone",one(".rd-edit").hidden&&source.writes.length===2&&one(".rd-note").textContent.includes("full"));
  person("Atlas").click();
  const stale=all("button").find(b=>b.textContent==="Confirm move");
  click("OLYMPUS PRIME Raid A (20)");
  stale.click();
  assert("a detached confirmation cannot write after changing divisions",source.writes.length===2);
  source.manager=false;
  await draw(source);
  assert("a team member sees role composition without management handles",all(".rd-person").length===25&&!one(".rd-board button")&&
    !one(".rd-board [draggable=true]")&&!one(".rd-tray"));
  source.canView=false;
  await draw(source);
  assert("a charter visitor cannot see party members or open the board",!one(".rd-board")&&!root.textContent.includes("Beryl"));
  for(const n of [10,20]){
    const team=divisionFixture357(n);
    team.held=1;
    await draw(team);
    assert("a "+n+"-player charter uses its own calendar and protects hidden places",all(".rd-party").length===n/5&&!one(".rd-tabs")&&
      one(".rd-view a").hash.endsWith("/calendar")&&one(".rd-slot").textContent==="No visible player"&&fits());
  }
  const staleSeat=divisionFixture357(10);
  await draw(staleSeat);
  person("Atlas").click();
  staleSeat.members[0].revision++;
  click("Confirm move");
  await until(()=>root.textContent.includes("This record changed")&&!one("[inert]"));
  assert("a stale revision keeps the original parties and offers a fresh read",group(0).textContent.includes("Atlas")&&
    !group(2).textContent.includes("Atlas")&&staleSeat.writes.length===1&&!!one(".rd-note button"));
  const superseded=divisionFixture357(10);
  await draw(superseded,async(...args)=>{
    const value=await superseded.api(...args);
    if(args[0]==="POST"){
      superseded.members[0].groupNumber=null;
      superseded.members[0].revision++;
    }
    return value;
  });
  drag("Atlas",2);click("Confirm move");
  await until(()=>root.textContent.includes("seat changed again"));
  assert("a superseded assignment shows the authoritative readback instead of announcing success",
    group(0).textContent.includes("Atlas")&&!root.textContent.includes("Group 2 saved."));
  const revoked=divisionFixture357(10);
  await draw(revoked,async(...args)=>{
    if(args[0]==="POST")throw Object.assign(Error("Team role removed"),{status:403});
    return revoked.api(...args);
  });
  drag("Atlas",2);click("Confirm move");
  await until(()=>root.textContent.includes("Check current access"));
  assert("manager denial clears the board and all player controls",!one(".rd-board")&&!root.textContent.includes("Beryl"));
  const lost=divisionFixture357(10);
  await draw(lost,async(...args)=>{
    const value=await lost.api(...args);
    if(args[0]==="POST")throw Error("lost response");
    return value;
  });
  drag("Atlas",2);click("Confirm move");
  await until(()=>root.textContent.includes("Check the current record"));
  click("Check the current record");
  await until(()=>root.textContent.includes("current record confirms"));
  assert("a lost response can be resolved by reading the current groups without another move",
    lost.writes.length===1&&group(2).textContent.includes("Atlas")&&!one("[inert]"));
}
