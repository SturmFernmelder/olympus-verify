export async function checkRoster357(root, check) {
  const app=document.createElement('div');
  app.id='app';root.replaceChildren(app);
  const {default:{h,discordEventLink,signupsPanel,eventCard,rsvpForm,raidApplicationSteps374,eventForm,syncCalendarAddress393,organizerAttendance}}=await import('/fixture-event-ui.js');
  const e={id:'R'.repeat(22),title:'Raid test',canManage:true,organizer:{displayName:'Fixture lead'},revision:2,signupGeneration:1,
    status:'scheduled',startsAt:new Date(Date.now()+86400000).toISOString(),signupClosesAt:new Date(Date.now()+7200000).toISOString(),
    capacity:10,durationMin:180,counts:{yes:7,no:1,tentative:2,accepted:4,confirmed:2,waitlisted:1,provisional:1,earlier:1,byRole:{tank:1,healer:2,damage:3}},
    details:'Leave <strong>text</strong> as text.',roleTargets:{tank:1,healer:2,damage:7}};
  const href='https://discord.com/events/1578862258392408185/1234567890123456789';
  const party={...e,isRaid:false,canManage:false,title:'Beach party',discordEventUrl:href,
    counts:{...e.counts,earlier:2,currentReplies:{yes:6,no:0,tentative:1,earlier:3,byRole:{tank:1,healer:1,damage:3}}},
    details:'Transmog competition\nPvP event\nSimon says event\nThen at the end we try to kill Anacronos\n\n🎮 Trivia\n'+e.details};
  const item=eventCard(party,true),detail=eventCard(party,false);
  app.append(item,detail);
  const original=location.href, route="community/calendar/"+e.id, query="?to="+encodeURIComponent(route);
  const clip=Object.getOwnPropertyDescriptor(navigator,'clipboard');
  try {
    history.replaceState(null,'','/'+query+'&utm_source=discord');
    syncCalendarAddress393('',route);
    check('signed-in event URL restores its fragment and supports address-bar sharing',location.hash==='#/'+route && location.search===query);
    history.replaceState(null,'','/'+query+'#/community/calendar');
    syncCalendarAddress393('community/calendar',route);
    check('new-tab calendar navigation clears a stale event query',location.hash==='#/community/calendar'&&!location.search);
    history.replaceState(null,'','/#/'+route);
    syncCalendarAddress393(route);
    check('old bookmarks gain a server-readable event without a new history entry',location.search===query);
    syncCalendarAddress393(route+'/roster');
    check('roster navigation drops preview context',!location.search);
    let written;
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async x=>{written=x;}}});
    const copy=detail.querySelector('.event-follow button');
    copy.click();await Promise.resolve();
    check('copy shares only an event link and no private fragment',written===location.origin+'/'+query&&detail.textContent.includes('Event link copied.'));
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});
    copy.click();await Promise.resolve();
    const input=detail.querySelector('.event-follow input');
    check('clipboard refusal selects the same read-only URL for manual copying',input?.readOnly && input.value===written && input.selectionEnd===written.length);
    check('no copy for cancelled or malformed events',!eventCard({...party,status:'cancelled'},false).querySelector('.event-follow button')&&!eventCard({...party,id:'bad'},false).querySelector('.event-follow button'));
  } finally {
    if(clip)Object.defineProperty(navigator,'clipboard',clip);else delete navigator.clipboard;
    history.replaceState(null,'',original);
  }
  const follows=card=>{
    const a=card.querySelector('a.event-discord');
    return a?.href===href && a.target==='_blank' && a.relList.contains('noopener') && a.relList.contains('noreferrer') &&
      a.textContent==='Follow in Discord' && a.getBoundingClientRect().width>0;
  };
  check('calendar and detail show the named creator, a separate Discord follow action and the local start',
    [item,detail].every(card=>follows(card)&&card.textContent.includes('Created by')&&card.textContent.includes('Fixture lead')) &&
    detail.querySelector('time').dateTime===party.startsAt && detail.textContent.includes('doesn’t sign you up'));
  check('activity accents preserve original text, blank lines, supplied emoji and plain markup at this width',
    [item,detail].every(card=>card.querySelector('.details').textContent===party.details && !card.querySelector('.details strong') &&
      [...card.querySelectorAll('.details [aria-hidden=true]')].map(el=>getComputedStyle(el,'::before').content.replaceAll('"','')).join('')==='🎭⚔️🎮🐉' &&
      card.scrollWidth<=card.clientWidth+1));
  const withheld=eventCard({...e,organizer:{displayName:'Guild organizer'}},false);
  check('missing, cancelled, expired, malformed and other-server links are withheld without guessing the creator',
    withheld.textContent.includes('Created by Guild organizer') && !withheld.querySelector('a') &&
    !discordEventLink({...party,status:'cancelled'}) && !discordEventLink({...party,startsAt:'2020-01-01T00:00:00Z'}) &&
    [null,[href],href+'?extra',href.replace('discord.com','discord.com.example'),href.replace('157886','157887'),href.slice(0,-3),href+'11']
      .every(discordEventUrl=>!discordEventLink({...party,discordEventUrl})));
  const {renderRaidPlanner}=await import('/static/raid-planner.js');
  app.replaceChildren();
  await renderRaidPlanner(app,{h,discordEventLink,live:()=>true,api:async(method,url)=>{
    if(method==='GET'&&url==='/api/community/raid-schedule?access=1')return {};
    if(method==='GET'&&url.startsWith('/api/community/events?'))return {events:[party],nextCursor:null};
    throw Error('Unexpected event request');
  }});
  const agenda=app.querySelector('.rp-event');
  check('the list, agenda and detail separate all earlier replies while retaining signup capacity',
    item.textContent.includes('6 yes of 10 places, 1 tentative, 0 no')&&item.textContent.includes('tanks 1, healers 1, damage 3')&&
    detail.querySelector('.rp-stats').textContent.includes('Yes replies6Tentative1No replies0')&&detail.textContent.includes('3 signup places')&&
    agenda.querySelector('.rp-numbers').textContent.includes('6 Yes1 tentative0 no')&&
    [item,detail,agenda].every(card=>card.textContent.includes('3 before time change')));
  check('the member agenda keeps its Olympus RSVP distinct from the Discord event',
    follows(agenda)&&agenda.textContent.includes('Created by Fixture lead')&&agenda.querySelector('.rp-bottom a').hash==='#/community/calendar/'+party.id &&
    agenda.scrollWidth<=agenda.clientWidth+1);
  app.replaceChildren();
  const rows=[
    {displayName:'Zulu',character:'Ñò Spirit',raidRole:'healer',status:'yes',changedSinceRsvp:true,ref:'z'},
    {displayName:'Amber',character:'Meadow',signupClass:'mage',signupSpec:'frost',raidRole:'damage',status:'tentative',decision:'bench',ref:'a'},
    {displayName:'Blue',status:'no',ref:'b'}
  ];
  const panel=signupsPanel(e.id,rows,'more',e);
  app.append(eventCard(e,false),panel);
  const attendance=eventCard({...e,myAttendance:{state:"present",recordedAt:new Date().toISOString()}},false);
  check('attendance and availability keep their text alongside distinct colors',attendance.querySelector('[data-answer=present]')?.textContent.includes("present")&&
    getComputedStyle(panel.querySelector('[data-answer=no]')).backgroundColor!==getComputedStyle(panel.querySelector('[data-answer=tentative]')).backgroundColor);
  const visible=()=>[...panel.querySelectorAll('tbody tr')].filter(el=>!el.hidden);
  const controls=panel.querySelector('.rp-roster'),find=controls.querySelector('input');
  const [answer,role,decision,order]=controls.querySelectorAll('select');
  const type=(el,value)=>{el.value=value;el.dispatchEvent(new Event(el===find?'input':'change'));};
  check('event distinguishes signup space and organizer assignments',app.querySelector('.rp-overview').textContent.includes('3 signup places')&&app.textContent.includes('6 unassigned seats'));
  check('event keeps the organizer description plain',app.querySelector('.rp-overview .details').textContent===e.details&&!app.querySelector('.rp-overview .details strong'));
  check('officer decisions and firm seats stay distinct',app.querySelector('.rp-stats').textContent.includes('Confirmed2 / 10')&&app.querySelector('.rp-overview').textContent.includes('1 on officer waitlist'));
  check('roster controls and summary fit the viewport',app.scrollWidth<=innerWidth+1&&controls.scrollWidth<=controls.clientWidth+1);
  const draft=visible()[0].querySelector('select');
  draft.value='accepted';
  type(find,'no spirit');
  check('character matching folds accents and suggests only matching authorized names',visible().length===1&&panel.querySelector('datalist').children.length===1&&panel.querySelector('datalist option').value==='Ñò Spirit');
  type(role,'healer');type(answer,'earlier');type(decision,'undecided');
  check('combined roster filters keep changed-time healer with a draft',visible().length===1&&visible()[0].contains(draft));
  type(decision,'bench');
  check('zero matches warns when additional roster pages exist',visible().length===0&&panel.textContent.includes('Only loaded rows'));
  controls.querySelector('button').click();
  type(order,'displayName');
  check('roster sort retains unsaved controls and distinguishes standby from tentative',visible()[0].textContent.includes('Amber')&&visible()[2].contains(draft)&&draft.value==='accepted');
  type(decision,'bench');
  check('waitlist matches only the officer decision',visible().length===1&&visible()[0].textContent.includes('Amber'));
  controls.querySelector('button').click();
  check('reset restores source order and focus',visible().length===3&&visible()[0].contains(draft)&&document.activeElement===find);
  for(let i=0;i<60&&!panel.querySelector('.rp-checks');i++)await new Promise(resolve=>setTimeout(resolve,10));
  check('declared class and spec receive local icons and text, unknown builds have no invented badge',
    panel.querySelectorAll('.rp-raider-class').length===1&&panel.querySelector('[data-raider-class="mage"] .rp-raider-class')?.textContent.includes('Frost')&&
    panel.querySelector('.rp-raider-class img:last-of-type')?.getAttribute('src')==='/static/wow/talents/icon-spell_frost_frostbolt02.jpg');
  const classList=panel.querySelector('.rp-checks');
  classList.querySelector('summary').click();
  classList.querySelector('input[value=mage]').click();
  check('checkbox class filter and officer draft coexist',visible().length===1&&visible()[0].textContent.includes('Amber')&&draft.value==='accepted');
  classList.querySelector('input[value=unknown]').click();
  check('checking both restores all classes without discarding drafts',visible().length===3&&visible()[0].contains(draft));
  controls.querySelector('button').click();
  type(find,'frost');check('declared specialization is searchable',visible().length===1&&visible()[0].dataset.raiderClass==='mage');
  const reader=signupsPanel(e.id,rows,null,{...e,canManage:false});
  app.replaceChildren(reader);
  check('read-only roster search never offers a decision control',reader.querySelector('input[type=search]')&&!reader.querySelector('tbody select')&&!reader.querySelector('tbody button'));
  check('the saved state distinguishes a previous response, an officer waitlist and a withdrawal',
    [...reader.querySelectorAll('.rp-decision')].map(el=>el.textContent).join()==='Earlier reply,Waitlisted,Unavailable');
  type(reader.querySelector('[aria-label="Filter roster by officer decision"]'),'undecided');
  check('a withdrawal never looks like an outstanding assignment',reader.querySelectorAll('tbody tr:not([hidden])').length===1);
  const offer={revision:8,deadline:Math.floor(Date.now()/1000)+3600,flagged:true,expired:false};
  const mine={character:'Fixture Healer',status:'tentative',decision:'accepted',revision:4,raidRole:'healer'};
  const pending={...e,isRaid:true,mine,myOffer:offer};
  const approval=raidApplicationSteps374();
  check('application approval points to per-date signup and separate seat confirmation',
    approval.querySelector('a')?.hash==='#/community/raid-planner'&&approval.textContent.includes('Confirm my seat'));
  const roster=signupsPanel(e.id,[
    {...mine,ref:'p',displayName:'Awaiting',offer},
    {...mine,ref:'c',displayName:'Firm',status:'yes'},
    {...mine,ref:'ex',displayName:'Past',offer:{...offer,expired:true}}
  ],null,pending);
  app.replaceChildren(roster);
  const filter=roster.querySelector('[aria-label="Filter roster by officer decision"]');
  const single=key=>{type(filter,key);const rows=roster.querySelectorAll('tbody tr:not([hidden])');return rows.length===1&&rows[0];};
  const waiting=single('flagged');
  check('leaders see the deadline and cannot inadvertently reissue the same offer',waiting&&waiting.textContent.includes('Follow up')&&
    waiting.textContent.includes('Deadline')&&waiting.querySelector('button').disabled&&single('pending')===waiting);
  check('expired offers and confirmed seats have distinct filters',single('expired').textContent.includes('standby')&&single('confirmed').textContent.includes('Firm'));
  const before=window.fetch,requests=[],writes=[],reloads=[];
  const until=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('Seat confirmation fixture timeout');};
  const control=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text);
  const draw=ev=>app.replaceChildren(eventCard(ev,false),rsvpForm(ev,msg=>reloads.push(msg)));
  let lost=false,changed=false,busy=false;
  try{
    window.fetch=async(url,init)=>{
      if(!String(url).startsWith('/api/'))return before(url,init);
      requests.push(url);
      if(init.method==='GET'&&url==='/api/community/raid-planning?view=signup&event='+e.id)
        return Response.json({eventId:e.id,revision:e.revision,own:{signupRevision:changed?9:mine.revision},viewer:'private-viewer',closed:false});
      const data=JSON.parse(init.body);writes.push({url,method:init.method,data});
      if(lost)throw Error('response interrupted');
      if(busy)return Response.json({error:'write_admission_held'},{status:503});
      return Response.json(init.method==='PUT'?{event:{id:e.id,mine:{status:'no'}}}:{confirmed:true});
    };
    draw({...e,isRaid:true,raidMeta:{creator:'Fixture creator',leader:'Fixture lead',channel:'Example room',source:'Discord',
      creatorId:'not-a-user',leaderId:'123456789012345678',channelId:'987654321012345678',
      postId:'222222222222222222',post:'#approved-room'}});
    check('private raid summary separates source and leadership and validates Discord destinations',
      ['Fixture creator','Fixture lead','Example room','Discord'].every(label=>app.querySelector('.rc-facts381').textContent.includes(label))&&
      !!app.querySelector('.rc-facts381 a[href="https://discord.com/users/123456789012345678"]')&&
      !!app.querySelector('.rc-facts381 a[href="https://discord.com/channels/1578862258392408185/987654321012345678"]')&&
      !app.querySelector('a[href*="not-a-user"]')&&
      !!app.querySelector('.rc-links381 a[href="https://discord.com/channels/1578862258392408185/222222222222222222"]')&&
      app.querySelector('.rc-links381 a').hash==='#/community/calendar/'+e.id+'/roster');
    const quick=app.querySelector('.rc-pick381 button[data-role="healer"]');
    quick.click();
    check('role shortcut prepares a Yes but cannot submit or claim a seat',
      quick.getAttribute('aria-pressed')==='true' && app.querySelector('#f-rsvp-role').value==='healer' &&
      app.querySelector('#f-rsvp-status').value==='yes' && requests.length===0 && !writes.length);
    check('the answer bar stays in flow and the raid summary fits at this width',
      getComputedStyle(app.querySelector('.rc-reply381 .savebar')).position==='static'&&app.scrollWidth<=innerWidth+1);
    draw(pending);await until(()=>control('Confirm my seat'));
    check('one seat offer shows a local deadline and requires an explicit click',!writes.length&&app.textContent.includes('Confirm by'));
    check('an offered seat cannot be confirmed by the generic RSVP form',!app.querySelector('form'));
    const seatBox=control('Confirm my seat').closest('section');
    check('the seat controls fit both viewports',seatBox.scrollWidth<=seatBox.clientWidth+1);
    const confirm=control('Confirm my seat');confirm.click();confirm.click();await until(()=>reloads.length===1);
    const post=writes[0];
    check('a double click confirms once with the captured viewer, event and offer revisions then refreshes',
      writes.length===1&&post.method==='POST'&&post.url==='/api/community/raid-planning'&&post.data.action==='confirmSeat374'&&
      post.data.viewer==='private-viewer'&&post.data.event===e.id&&post.data.revision===e.revision&&post.data.offerRevision===offer.revision);
    draw({...pending,mine:{...mine,status:'yes'},myOffer:null});
    check('a confirmed seat needs no second confirmation',app.textContent.includes('Seat confirmed')&&!control('Confirm my seat'));
    draw(pending);await until(()=>control('Decline and withdraw'));control('Decline and withdraw').click();control('Cancel').click();
    await until(()=>!document.querySelector('dialog[open]'));
    check('cancelling a withdrawal leaves the offer intact',writes.length===1);
    control('Decline and withdraw').click();control('Confirm withdrawal').click();await until(()=>reloads.length===2);
    check('withdrawal uses the existing signup revision and the no reply',writes[1].method==='PUT'&&writes[1].url==='/api/community/events/rsvp'&&
      writes[1].data.status==='no'&&writes[1].data.revision===mine.revision&&writes[1].data.eventId===e.id);
    const count=requests.length;
    draw({...pending,myOffer:{...offer,deadline:1}});await until(()=>control('Check my seat'));
    check('a passed deadline prevents acceptance even before the standby job runs',!control('Confirm my seat')&&requests.length===count&&app.textContent.includes('standby'));
    changed=true;draw(pending);await until(()=>control('Check my seat'));
    check('a newer signup revision blocks the original offer',!control('Confirm my seat')&&writes.length===2);
    changed=false;lost=true;draw(pending);await until(()=>control('Confirm my seat'));control('Confirm my seat').click();await until(()=>reloads.length===3);
    check('a lost reply triggers one readback without a second submission',writes.length===3&&reloads[2]?.includes('lost'));
    lost=false;busy=true;
    const interrupted=async()=>{
      draw(pending);await until(()=>control('Confirm my seat'));control('Confirm my seat').click();
      await until(()=>app.textContent.includes('Checking your current seat'));
      check('overload pauses readback and removes the send control',!control('Confirm my seat')&&reloads.length===3);
    };
    await interrupted();
    // Replace the old view before the delayed read. Only the new one can ask
    // for a fresh seat, even when the older timer finishes first.
    await interrupted();
    await new Promise(resolve=>setTimeout(resolve,950));
    check('one delayed readback on the current view and no repeated answer after a 503',
      reloads.length===4&&reloads[3]?.includes('Check your current seat')&&writes.length===5);
    busy=false;
    const group=async()=>{
      const raid={...e,signupGeneration:12,isRaid:true,openInterest:true,canEditGroups:true,capacity:20,counts:{...e.counts,yes:29,confirmed:6,accepted:7}};
      const seats=Array.from({length:6},(_,i)=>({ref:"seat"+i,status:"yes",decision:"accepted",displayName:"Person "+i,character:"Player "+i,
        ...(i?{}:{signupClass:"mage",signupSpec:"frost"}),raidRole:i?"healer":"damage",groupNumber:i===5?null:1}));
      const unconfirmed={displayName:"Pending offer",ref:"offer",status:"tentative",decision:"accepted",offer};
      const mount=async(ev,layout=seats)=>{
        app.replaceChildren(eventCard(ev,false),signupsPanel(e.id,[unconfirmed,seats[0]],"next",ev,null,layout));
        await until(()=>!!app.querySelector(".rg-party"));
        check("Optional roster guidance never becomes a stray null label",
          ![...app.querySelector(".rg-board").childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()));
      };
      const board=()=>app.querySelector(".rg-board"), parties=()=>[...board().querySelectorAll(".rg-party")];
      const select=i=>board().querySelector('[data-seat="'+i+'"]');
      for(const [capacity,total] of [[40,8],[10,2],[12,3]]){
        await mount({...raid,capacity,canEditGroups:false,canManage:false},seats.map(({ref,signupClass,signupSpec,...row})=>row));
        check("read-only "+capacity+"-player board has every group including partial groups without management controls",
          parties().length===total&&board().querySelectorAll(".rg-party li").length===capacity&&!board().querySelector("select,button,[data-raider-class]"));
      }
      await mount(raid);
      check("open interest over capacity keeps the leader decision distinct from presigned seats",
        app.querySelector(".rp-overview").textContent.includes("regardless of signup order")&&!app.querySelector(".rp-overview").textContent.includes("signup places"));
      check("full group projection is independent of loaded signups, holds ungrouped players and excludes offers",
        parties().length===4&&parties()[0].querySelectorAll(".rg-player").length===5&&board().querySelector(".rg-unplaced").textContent.includes("Player 5")&&
        !board().textContent.includes("Pending offer")&&app.querySelector("tbody").textContent.includes("Pending offer")&&
        parties()[0].querySelector('[data-raider-class="mage"] img').getAttribute("src")==="/static/wow/class-mage.png");
      const lineup=board().querySelector('.rg-lineup381');
      check("confirmed role columns show group numbers and real class art without including offers",
        lineup.querySelectorAll("li").length===6 && !lineup.textContent.includes("Pending offer") &&
        lineup.querySelector('[data-raider-class="mage"] b').textContent==="G1" &&
        lineup.querySelector('[data-raider-class="mage"] img').getAttribute('src')==='/static/wow/class-mage.png');
      check("groups fit on this viewport with no horizontal scrolling",board().scrollWidth<=board().clientWidth+1&&
        parties().every(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1));
      const saves=[];let reads=0,mode="save";
      window.fetch=async(url,init)=>{
        if(init.method==="GET"&&url==="/api/community/event?id="+raid.id){
          reads++;
          return Response.json({event:raid,signups:[unconfirmed],nextCursor:null,groupSeats:seats});
        }
        if(init.method!=="POST"||url!=="/api/community/events/decide")throw Error("unexpected request");
        const sent=JSON.parse(init.body);saves.push(sent);
        if(mode==="lost")throw Error("no response");
        if(mode==="stale")return Response.json({error:"group_conflict"},{status:409});
        for(const change of sent.groups)seats.find(row=>row.ref===change.ref).groupNumber=change.groupNumber;
        raid.signupGeneration++;
        return Response.json({saved:true});
      };
      app.querySelector(".comp394-open > summary").click();
      await until(()=>app.querySelector(".comp394"));
      const draft=app.querySelector(".comp394"), slot=i=>draft.querySelector('[data-slot="'+i+'"]');
      const score=()=>draft.querySelector(".cp-rating b").textContent;
      const inDraft=label=>[...draft.querySelectorAll('button')].find(b=>b.textContent===label);
      const pick=key=>draft.querySelector('[data-choice="'+key+'"]').click();
      const fits=el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth+1;
      check("draft follows the full confirmed projection with visible builds and no pending offers",
        draft.querySelectorAll(".cp-party").length===4&&slot(0).textContent.includes("Frost")&&
        slot(5).textContent.includes("Ungrouped")&&!draft.textContent.includes("Pending offer")&&fits(draft));
      const original=score();
      draft.querySelector(".cp-library summary").click();
      draft.querySelector(".cp-tools summary").click();
      inDraft("Save on device").click();
      const stored=localStorage.getItem("olympus.raid.formations.v1");
      check("saved plans are anonymous and the expanded toolkit fits the viewport",
        stored && JSON.parse(stored)[0].code.startsWith("OC1_")&&!/Player|Person|seat0|Raid test/.test(stored)&&
        draft.textContent.includes("Counterspell")&&fits(draft)&&!saves.length);
      inDraft("Load").click();
      inDraft("Review group moves").click();
      check("imported formations with hidden classes cannot place unidentified players",
        !slot(0).textContent.includes("Player 0")&&!inDraft("Confirm group moves")&&draft.querySelector(".cp-review").textContent.includes("clear match"));
      inDraft("Undo").click();
      inDraft("Forget").click();
      check("forget removes the saved plan and undo restores the in-memory player",
        !JSON.parse(localStorage.getItem("olympus.raid.formations.v1")).length&&slot(0).textContent.includes("Player 0"));
      slot(6).click();pick("warrior");pick("protection");pick("tank");
      check("draft editor including specialization tiles fits the viewport",fits(draft.querySelector("dialog")));
      inDraft("Add to draft").click();
      check("draft addition updates the rating and the role recommendations immediately",score()!==original&&
        slot(6).textContent.includes("Protection")&&!draft.querySelector(".cp-needs").textContent.includes("tank"));
      slot(6).click();type(draft.querySelector(".cp-move select"),"0");inDraft("Move / swap").click();
      check("draft swaps keep live groups untouched",slot(0).textContent.includes("Protection")&&slot(6).textContent.includes("Frost")&&
        select(0).value==="1"&&control("Save groups").disabled&&saves.length===0&&reads===0);
      slot(0).click();inDraft("Remove").click();inDraft("Undo").click();
      check("removal is reversible and all party tiles fit",slot(0).textContent.includes("Protection")&&[...draft.querySelectorAll(".cp-seat")].every(fits));
      type(draft.querySelector('[aria-label="Draft size"]'),"40");
      check("40 players means eight draft groups",draft.querySelectorAll(".cp-party").length===8);
      inDraft("Reset draft").click();
      check("reset restores original confirmed seats and score",score()===original&&slot(0).textContent.includes("Frost")&&slot(6).textContent.includes("Add"));
      inDraft("Review group moves").click();
      check("live group changes are previewed individually without changing the board",
        draft.querySelector(".cp-review").textContent.includes("Player 5")&&inDraft("Confirm group moves")&&
        select(5).value===""&&saves.length===0);
      inDraft("Cancel").click();
      type(select(5),"1");
      inDraft("Review group moves").click();
      check("an unsaved manual move blocks a competing formation",
        !inDraft("Confirm group moves")&&draft.querySelector(".cp-review").textContent.includes("unsaved changes")&&saves.length===0);
      check("overfull draft is blocked until both sides of the move are ready",control("Save groups").disabled&&!!board().querySelector(".rg-over"));
      type(select(0),"2");
      const saveGroups=control("Save groups");
      saveGroups.click();saveGroups.click();
      await until(()=>reads===1&&select(0)&&!select(0).disabled);
      check("one batch saves just the two group changes at the displayed revision and reads them back",
        !draft.isConnected&&saves.length===1&&saves[0].revision===raid.revision&&saves[0].signupGeneration===12&&saves[0].eventId===e.id&&
        JSON.stringify(saves[0].groups)===JSON.stringify([{ref:"seat0",groupNumber:2},{ref:"seat5",groupNumber:1}])&&
        !saves[0].entries&&parties()[1].textContent.includes("Player 0")&&app.querySelector(".rg-receipt").textContent.includes("saved"));
      for(const next of ["stale","lost"]){
        mode=next;
        const prior=reads;
        type(select(5),"");
        control("Save groups").click();
        await until(()=>reads===prior+1&&select(5)&&!select(5).disabled);
        check(next+" group update refreshes without a second write or changing a signup",saves.length===reads&&
          saves.at(-1).groups[0].groupNumber===null&&select(5).value==="1"&&app.querySelector(".rg-receipt").textContent.includes(next==="lost"?"lost":"changed"));
      }
      mode="save";
      const prior=reads;
      app.querySelector(".comp394-open > summary").click();
      await until(()=>app.querySelector(".comp394"));
      const fresh=app.querySelector(".comp394");
      const operation=text=>[...fresh.querySelectorAll("button")].find(b=>b.textContent===text);
      fresh.querySelector('[data-slot="5"]').click();
      type(fresh.querySelector(".cp-move select"),"10");operation("Move / swap").click();
      operation("Review group moves").click();
      const confirmed=operation("Confirm group moves");
      confirmed.click();confirmed.click();
      await until(()=>reads===prior+1&&select(0)&&!select(0).disabled);
      check("a confirmed draft move sends one existing group assignment with no role, seat or signup edit",
        saves.length===reads&&!saves.at(-1).entries&&saves.at(-1).signupGeneration===13&&
        JSON.stringify(saves.at(-1).groups)===JSON.stringify([{ref:"seat0",groupNumber:3}])&&select(0).value==="3");
    };
    await group();
    const saved=[],options=[];
    let canDelegate=true;
    window.fetch=async(url,init)=>{
      if(!String(url).startsWith('/api/'))return before(url,init);
      const u=new URL(url, location.href);
      if(init.method!=='GET'||u.pathname!=='/api/community/raid-schedule'||u.searchParams.get('raidOptions')!=='1')
        throw Error('unexpected raid setup action');
      const q=u.searchParams.get('q');
      options.push(q);
      return Response.json({canDelegate,leaders:q==='Scout'||!canDelegate?[{id:'111111111111111111',name:'Scout'}]:[],
        posts:[{id:'222222222222222222',name:'#approved-room'}],channels:[{id:'333333333333333333',name:'Meeting room'}]});
    };
    const watch={...e,isRaid:false,title:'Watch party',startsAt:'2026-12-19T02:00:00Z',details:'January 3rd, 2027 at 9 PM EST'};
    let attempted;
    const editor=eventForm(watch,async v=>{attempted=v;return 'unchanged';});
    app.replaceChildren(editor);
    const advisory=()=>editor.querySelector('[data-date-check]').textContent;
    const change=(name,value)=>{
      const field=editor.querySelector('#f-ev-'+name);
      field.value=value;
      field.dispatchEvent(new Event('change',{bubbles:true}));
    };
    check('event editor flags a written date outside every local start and end day',
      advisory().includes('January 3rd, 2027')&&editor.querySelector('[data-date-check]').getBoundingClientRect().width>0);
    change('details','Jan 1–7 and a 10-man group');
    check('ranges are not interpreted as a scheduled date',!advisory());
    change('details',watch.details);
    change('time-zone','utc');
    change('start','2027-01-04T02:00');
    check('a matching US date on the prior UTC day clears the warning and reminds the editor to check times',
      !advisory().includes('January')&&advisory().includes('Check any times'));
    change('title','Watch party · Jan. 3, 2028');
    check('a conflicting year in the title is advisory',advisory().includes('Jan. 3, 2028')&&!attempted);
    editor.requestSubmit();
    await until(()=>!!attempted);
    check('saving with a warning leaves the selected instant and both text fields intact',
      attempted.title==='Watch party · Jan. 3, 2028'&&attempted.details===watch.details&&
      Date.parse(attempted.startsAt)===Date.parse('2027-01-04T02:00:00Z'));
    const setup=eventForm(null, async v=>{saved.push(v);return 'unchanged';},{raid:true});
    app.replaceChildren(setup);
    check('both forms disclose who can see the creator, event details and announcement handle before submission',
      [setup,eventForm(null,()=>{})].every(form=>{
        const warning=form.querySelector('p')?.textContent||'';
        return /everyone in Olympus Forever/i.test(warning)&&/creator.{0,30}display name/i.test(warning)&&
          /full details.{0,20}Discord Events/i.test(warning)&&/private information/i.test(warning)&&
          /announcements.{0,50}username/i.test(warning)&&warning.includes('signup posts');
      }) && !saved.length);
    const field=k=>setup.querySelector('#f-ev-'+k);
    await until(()=>field('channel').options.length===2);
    type(field('title'),'Test setup');
    type(field('details'),'Meet at the entrance.');
    type(field('leader-query'),'Scout');control('Find leader').click();
    await until(()=>field('leader').options.length===2);
    type(field('leader'),'111111111111111111');
    type(field('post'),'222222222222222222');
    type(field('channel'),'333333333333333333');
    type(field('capacity'),'10');
    for(const [k,n] of [['tank','1'],['healer','2'],['damage','7']]) type(setup.querySelector('[data-role="'+k+'"]'),n);
    field('zone-search').value='Chicago';field('zone-search').dispatchEvent(new Event('input'));
    type(field('time-zone'),'America/Chicago');
    check('creation picks approved destinations and narrows named zones without a write',
      options.join(',')===',Scout'&&field('time-zone').options.length===3&&field('time-zone').value==='America/Chicago'&&
      !saved.length&&setup.scrollWidth<=setup.clientWidth+1);
    type(field('start'),'2027-03-14');type(field('time'),'02:30');
    setup.requestSubmit();
    check('a nonexistent local hour cannot schedule a raid',!saved.length&&setup.textContent.includes('does not exist'));
    type(field('start'),'2027-11-07');type(field('time'),'01:30');
    setup.requestSubmit();
    check('clock overlap requires an explicit occurrence',!saved.length&&field('occurrence').options.length===3&&field('occurrence').value==='');
    type(field('occurrence'),field('occurrence').options[2].value);
    setup.requestSubmit();
    await until(()=>control('Confirm raid'));
    const review=control('Confirm raid').closest('dialog');
    check('the final review identifies the organizer choices and pilot restrictions before committing',
      !saved.length&&review.textContent.includes('Scout')&&review.textContent.includes('Meeting room')&&
      review.textContent.includes('Meet at the entrance.')&&review.textContent.includes('without an automatic Discord post'));
    control('Confirm raid').click();
    await until(()=>saved.length===1);
    const value=saved[0];
    check('later Chicago occurrence preserves leader, room, destination and requested role counts',
      Date.parse(value.startsAt)===Date.parse('2027-11-07T07:30:00Z')&&value.leaderId==='111111111111111111'&&
      value.postId==='222222222222222222'&&value.channelId==='333333333333333333'&&
      value.roleTargets.tank===1&&value.roleTargets.healer===2&&value.roleTargets.damage===7);
    const edit=eventForm({...e,isRaid:true,startsAt:'2027-11-07T07:30:26.000Z'},async v=>{saved.push(v);return 'unchanged';});
    app.replaceChildren(edit);edit.requestSubmit();
    await until(()=>saved.length===2);
    check('editing an existing raid keeps the original seconds and cannot overwrite its creation choices',
      Date.parse(saved[1].startsAt)===Date.parse('2027-11-07T07:30:26Z')&&
      !('leaderId' in saved[1])&&!('channelId' in saved[1])&&!('postId' in saved[1])&&options.length===2);
    canDelegate=false;
    const limited=eventForm(null,async()=>{throw Error('unexpected save');},{raid:true});
    app.replaceChildren(limited);
    await until(()=>limited.querySelector('#f-ev-post').options.length===2);
    check('a scheduling-only viewer cannot see cohost identities or private staff destinations',
      limited.querySelector('.rc-search381').hidden && limited.querySelector('[data-field=ev-leader]').hidden &&
      !limited.textContent.includes('Scout') && !limited.outerHTML.includes('111111111111111111') &&
      !limited.outerHTML.includes('1581033163721805924') && limited.textContent.includes('Only organizers') &&
      !limited.querySelector('#f-ev-post').disabled && !limited.querySelector('#f-ev-channel').disabled);
  }finally{window.fetch=before;}
  try{
    app.replaceChildren();
    const seat={eventRevision:2,signupRevision:4,decisionRevision:3}, marks=[];
    const player={ref:'p',displayName:'Confirmed player',rsvp:'yes',noShowSeat:seat,noShow:false,noShowCount:1,lastOtherNoShowAt:'2026-12-05T02:00:00Z'};
    const ended={...e,isRaid:true,startsAt:new Date(Date.now()-86400000).toISOString()};
    let locked=false;
    window.fetch=async(url,init)=>{
      if(!String(url).startsWith('/api/'))return before(url,init);
      if(init.method==='GET' && url==='/api/community/event/attendance?id='+e.id) {
        return Response.json({event:ended,attendanceLocked:locked,attendance:[player,{ref:'t',displayName:'Pending player',rsvp:'tentative'}]});
      }
      if(init.method==='POST' && url==='/api/community/attendance/record'){
        const entry=JSON.parse(init.body).entries[0];
        marks.push(entry);
        return Response.json({results:[{ref:entry.ref,result:'ok',entry:{attendance:{state:entry.state==='no_show'?'absent':entry.state,
          revision:entry.revision+1,recordedAt:new Date().toISOString()}}}]});
      }
      throw Error('Unexpected attendance request');
    };
    await organizerAttendance(app,e.id);
    const [ready,unconfirmed]=app.querySelectorAll('select.rp-attendance-state');
    const show=app.querySelector('[aria-label="Filter attendance"]'), tr=ready.closest('tr'), save=tr.querySelector('button');
    check('a confirmed seat offers No-show only to the recorder and keeps the import controls visible',
      !!ready.querySelector('option[value=no_show]')&&!unconfirmed.querySelector('option[value=no_show]')&&
      app.querySelector('[aria-label="Evidence source"]')&&tr.textContent.includes('1 no-show'));
    type(ready,'no_show');
    check('merely choosing No-show has no effect', !marks.length && tr.dataset.mark==='');
    save.click(); save.click(); await until(()=>tr.dataset.mark==='no_show');
    type(show,'repeat');
    check('one explicit no-show carries the seat revisions and updates repeat counts on screen',
      marks.length===1 && marks[0].state==='no_show' && marks[0].seat.decisionRevision===3 && marks[0].revision===0 &&
      !tr.hidden && unconfirmed.closest('tr').hidden && tr.textContent.includes('2 no-shows'));
    type(ready,'excused'); save.click(); await until(()=>tr.hidden);
    type(show,'all');
    check('an excused correction leaves history only and a mobile-friendly table',
      marks.length===2 && marks[1].revision===1 && !marks[1].seat && tr.textContent.includes('1 no-show') &&
      !tr.hidden && app.scrollWidth<=innerWidth+1);
    locked=true;
    app.replaceChildren();
    await organizerAttendance(app,e.id);
    check('locked attendance is read-only, including import and no-show controls',
      [...app.querySelectorAll('select.rp-attendance-state')].every(el=>el.disabled)&&!app.querySelector('[aria-label="Evidence source"]'));
  }finally{window.fetch=before;}
  await checkCrew421(app,check,h);
}

async function checkCrew421(root,check,h){
 const {mountCrew421}=await import('/static/raid-crew421.js');
 const header=h('div');root.replaceChildren(header);
 const creator={id:'1'.repeat(18),name:'Organizer'},leader={id:'2'.repeat(18),name:'Leader'},assist={id:'3'.repeat(18),name:'Assist'};
 const actors=[{id:'a'.repeat(22),name:'Ranger',attended:true},{id:'b'.repeat(22),name:'Scout',attended:false}];
 const event={id:'z'.repeat(22),isRaid:true,canManage:true,canDelegate:true,status:'scheduled',revision:6,
   startsAt:new Date(Date.now()+86400000).toISOString(),title:'Titan Vanguard · Hyjal'};
 let current={version:4,creator,leader:null,assistants:[],canSetLeader:true,maxAssistants:8},saved=[],sent=[],preview=null,changed=null,drift=false;
 const viewer='viewer',common={ok:true,account:creator.id,revision:event.revision,viewer,eventId:event.id};
 const api=async(method,path,data)=>{
   if(method==='GET')return {...common,...current};
   if(data.event!==event.id||data.revision!==6||data.op!=='list'&&data.viewer!==viewer)throw Error('unexpected viewer');
   if(data.action==='assistants373'){
     const person=data.leader||data.target===leader.id?leader:assist;
     if(data.operation==='search')return {...common,...current,matches:[person]};
     if(data.operation.startsWith('review'))return {...common,...current,candidate:person};
     if(data.version!==current.version)throw Error('stale');
     current={...current,version:current.version+1};saved.push(data.operation);
     if(data.operation==='setLeader'){current.leader=person;current.maxAssistants=7;}
     if(['grant','grantDate'].includes(data.operation))current.assistants=[{...person,dateOnly:data.operation==='grantDate'}];
     return {...common,...current};
   }
   if(data.op==='list')return {...common,canInvitePast:true};
   if(data.op==='past421')return {...common,raids:['x','y'].map((id,i)=>({id:id.repeat(22),title:'Past raid '+i,
     startsAt:new Date(Date.now()-86400000*(i+1)).toISOString(),attendees:1,signups:1}))};
   if(data.op==='people421')return {...common,people:data.includeSignups?actors:actors.slice(0,1),limit:40};
   if(data.op==='preview421'){
     preview=data;
     return {...common,people:actors.filter(p=>data.users.includes(p.id)),channel:'#raid-announcements',startsAt:event.startsAt,
       title:event.title,token:'review',viewer:drift?'different':viewer};
   }
   if(data.op==='send421'){sent.push(data);return {...common,sent:data.users.length-1,skipped:0,held:1};}
   throw Error('unexpected operation');
 };
 const opts={event,api,h,account:creator.id,now:()=>Date.now()/1000,live:()=>header.isConnected,
    server:()=> '8 pm CST',format:()=> '6 pm PST',onLeadChanged:p=>changed=p};
 const btn=s=>Array.from(header.querySelectorAll('button')).find(el=>el.textContent===s);
 const click=async s=>{const b=btn(s);if(!b||b.disabled)throw Error('Missing action '+s+' '+header.textContent.slice(-160));b.click();await new Promise(resolve=>setTimeout(resolve,0));};
 const choose=async(s,p)=>{
    await click(s);const query=header.querySelector('input[type=search]');query.value=p.name;
    await click('Search');await click('Review');
 };
 mountCrew421(header,opts);
 await click('Leader & assistants');await choose('Choose leader',leader);
 check('leader changes require review',saved.length===0&&btn('Confirm leader'));
 await click('Confirm leader');await choose('Add assistant',assist);await click('Grant access');
 check('leadership readback is scoped to this date',changed.id===leader.id&&saved.join('/')==='setLeader/grantDate'&&btn('Remove'));
 await click('Invite past raiders');
 const choices=()=>Array.from(header.querySelectorAll('.crew421-choice input'));
 choices()[0].click();await click('Choose players');
 check('past attendees only and nobody preselected by default',choices().length===1&&btn('Preview invitations').disabled);
 await click('Change raids');header.querySelector('.crew421-toggle input').click();choices()[1].click();await click('Choose players');
 await click('Select shown');await click('Preview invitations');
 check('cross-date selection previews exactly once, with the destination visible',preview.sources.length===2&&preview.users.length===2&&
   preview.includeSignups&&sent.length===0&&header.textContent.includes('#raid-announcements')&&header.scrollWidth<=innerWidth+1);
 await click('Back to players');choices()[1].click();await click('Preview invitations');
 const submit=btn('Send 1 invitation');submit.click();submit.click();await new Promise(resolve=>setTimeout(resolve,0));
 check('one confirmed batch only, with a visible uncertain delivery warning',sent.length===1&&sent[0].users.length===1&&
    sent[0].token==='review'&&!submit.isConnected&&header.textContent.includes('unconfirmed')&&!header.textContent.includes('null'));
 await click('Check current list');choices()[0].click();await click('Choose players');await click('Select shown');
 drift=true;await click('Preview invitations');
 check('new viewer cannot see the pending preview',!btn('Send 1 invitation')&&sent.length===1&&btn('Check current list'));
 current={...current,canSetLeader:false,creator:{id:'',name:'Organizer'}};
 mountCrew421(header,opts);await click('Leader & assistants');
 check('designated lead can delegate assists without reassigning leadership',btn('Add assistant')&&!btn('Change leader')&&!btn('Lead it myself'));
 header.replaceChildren();mountCrew421(header,{...opts,event:{...event,canDelegate:false}});
 check('assistants can invite but cannot appoint others',btn('Invite past raiders')&&!btn('Leader & assistants'));
 header.replaceChildren();mountCrew421(header,{...opts,event:{...event,canManage:false}});
 check('no organizer panels for ordinary raiders',header.childElementCount===0);
}
