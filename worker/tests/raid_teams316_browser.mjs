// Real browser forms, history and responsive layout of the production raid-teams
// module, using an isolated member/leader model. No production accounts or network.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {browserRun,readBrowserScenario} from './raid_browser_process.mjs';
import {divisionRosters341,PRIME_CHARTER341} from '../src/raid-divisions341.ts';

async function browserScenario(progress) {
  const {renderRaidTeams,personalTeamAttendanceLabel}=await import('/static/raid-teams.js');
  const base='#/community/raid-teams',teamId='db9d29c6-1311-4fee-82a0-d3dbd670aaa2',eventId='E'.repeat(22);
  const character={name:'Fixture Healer',guid:'Player-87-00000200'};
  const leader={name:'Fixture Lead',guid:'Player-87-00000201'};
  const team={id:teamId,name:'Tuesday Learners',leader:leader.name,philosophy:'Learning',schedule:'Tuesday evenings',timezone:'America/Chicago',
    loot:'Two soft reserves',expectations:'Bring water',status:'recruiting',capacity:20,needs:'Restoration healer',primaryCount:1,reserveCount:0,revision:1};
  let seat,persona='member',answer=null,offerAccepted=0,tepoch=0,scheduled=false;
  const owner={},writes=[];
  let attendanceEnabled=true,refusal=null,refreshes=0,releaseContext,garbleSchedule=true,loseApplication=true;
  let dropDecision=null,missingDecision=false,waitForContext=true;
  let charterRead={},profile=null,profileReply='lost',releaseProfile,offerReply='lost',ownerOnHold=false;
  let charterAccessFixture;
  const charterHeader='X-Olympus-Charter-Check', unexpectedCharterLabels=[];
  const acceptedCharter={name:'Café Raiders',philosophy:'Learning',schedule:'Weeknight raids',timezone:'America/Chicago',
    loot:'Two soft reserves',expectations:'',needs:'',status:'recruiting',capacity:20,roleNeeds:[],
    weeklyWindows:[{day:2,start:'19:00',end:'21:00'},{day:2,start:'22:00',end:'01:00'},{day:5,start:'18:00',end:'20:00'}]};
  const decisionReceipts=new Map();
  const checks=[],assert=(name,v)=>{if(!v)throw Error(name);checks.push(name);progress(checks.length,name);},root=document.querySelector('main');
  function h(tag,attrs,...children) {
    const node=document.createElement(tag);
    for(const [k,v] of Object.entries(attrs||{})) {
      if(v==null||v===false)continue;
      if(k==='text')node.textContent=v; else if(k==='class')node.className=v;
      else if(k.startsWith('on'))node.addEventListener(k.slice(2),v);
      else if(k==='value'||k==='selected'||k==='checked'||k==='disabled')node[k]=v;
      else node.setAttribute(k,v===true?'':String(v));
    }
    for(const child of children.flat(Infinity))if(child!==null&&child!==undefined&&child!==false)node.append(child);
    return node;
  }
  const frame=(title,aside,...kids)=>h('section',{class:'card stack'},h('h2',{text:title}),aside,...kids);
  const raid={eventId,title:'BWL healer run',teamName:team.name,groupMask:3,groupLabel:'Groups 1, 2',timezone:'UTC',startsAt:Math.floor(Date.now()/1000)+36000,
    revision:1,status:'scheduled',assemblyMinutes:15,preparation:'Bring a flask',loot:team.loot,expectations:team.expectations};
  raid.endsAt=raid.startsAt+5400;
  const planner={active:false,revision:1,decisionRevision:0,observation:0};
  const mine=()=>({...raid,answer,canRespond:true,canManage:persona==='leader',rsvpRevision:planner.active?planner.revision:answer?1:0});
  async function api(method,url,body) {
    const path=url.split('?')[0],manager=persona==='leader';
    if(refusal?.method===method)throw Object.assign(Error('Review guild membership'),{status:refusal.status,data:{error:'standing_held'}});
    if(method==='GET') {
      const params=new URL(url,location.href).searchParams;
      if(params.has('receipt'))return {operationId:params.get('receipt'),decision:params.get('decision'),
        state:decisionReceipts.has(params.get('receipt'))?'applied':'unrecorded'};
      if(path.endsWith('/my-next-raid')) return {characters:[character],selectedGuid:character.guid,events:scheduled&&seat?.state==='primary'?[mine()]:[],raid:mine(),addonImport:'OLR1|'+character.guid+'|123|1'};
      if(path.endsWith('/calendar'))return {events:scheduled&&seat?.state==='primary'?[mine()]:[],attendanceEnabled,roster:seat?.state==='primary'?[{seatId:seat.id,name:character.name,role:planner.active?'flex':'healer',answer,
        ...(planner.active?{ownSeat:manager?0:1,ownRequestedAnswer:manager?null:planner.requested,ownClass:manager?null:planner.cls,ownSpec:manager?null:planner.spec,
          ownRaidRole:manager?null:planner.role,requestedSeat:1,signupRevision:planner.revision,decisionRevision:planner.decisionRevision}:{}),
        ...(attendanceEnabled?{attendance:planner.observation?'present':null,attendanceReason:planner.reason??null,attendanceLabel:planner.reason==='late'?'Second pull':null,attendanceRevision:planner.observation}:{})}]:[]};
      if(path.endsWith(teamId))return {team:{...team,...charterRead},characters:[manager?leader:character],members:seat?.state==='primary'?[seat]:[],
        applications:manager&&seat?.state==='submitted'?[seat]:[],canManage:manager,canViewRoster:manager||seat?.state==='primary',isLeader:manager,ownsCharter:manager||ownerOnHold,mine:manager?{id:'s1',role:'tank',state:'primary'}:seat};
      return {teams:[team],players:[],characters:[character],profile};
    }
    writes.push(JSON.stringify(body));
    if(dropDecision && body.operationId) {
      const kind=body.action==='decide'?'decline':body.action;
      if(kind!==dropDecision)throw Error('Unexpected destructive fixture request');
      if(!missingDecision) {
        decisionReceipts.set(body.operationId,kind);
        if(kind==='transfer')persona='member';else seat.state=kind==='remove'?'withdrawn':'declined';
      }
      dropDecision=null;
      throw Object.assign(Error('Connection closed after dispatch'),{status:0});
    }
    if(planner.active && body.area==='calendar') {
      if(body.action==='deadline' && manager && body.revision===raid.revision){
        raid.signupClosesAt=raid.startsAt-body.minutes*60;raid.revision++;
        throw Object.assign(Error('Deadline receipt lost'),{status:0});
      }
      if(body.action==='rsvp'&&!manager&&body.rsvpRevision===planner.revision){
        planner.requested=body.answer;planner.cls=body.playerClass;planner.spec=body.spec;planner.role=body.flexRole;planner.revision++;answer='waitlisted';
        throw Object.assign(Error('Waitlisted receipt lost'),{status:0});
      }
      if(body.action==='decideSeat'&&manager&&body.signupRevision===planner.revision&&body.decisionRevision===planner.decisionRevision&&body.seatId===seat.id){
        answer=body.decision==='accepted'?planner.requested:'waitlisted';planner.decisionRevision++;
        throw Object.assign(Error('Seat receipt lost'),{status:0});
      }
      if(body.action==='attendance'&&manager&&attendanceEnabled&&body.seatId===seat.id&&body.attendanceRevision===planner.observation){
        planner.reason=body.state;planner.observation++;
        return {eventId,state:'present',attendanceReason:planner.reason,attendanceRevision:planner.observation};
      }
      throw Object.assign(Error('Planner rejected this operation'),{status:409});
    }
    switch(body.action) {
      case 'profile':
        profile={guid:character.guid,revision:body.revision+1,role:body.role,listed:body.listed?1:0,
          playerClass:'Druid',spec:'Restoración',availability:'Evenings',notes:'Bring water'};
        if(profileReply==='lost')throw Object.assign(Error('Lost profile reply'),{status:0});
        await new Promise(resolve=>{releaseProfile=resolve;});break;
      case 'edit':
        if(body.area==='calendar') {
          if(!manager || body.eventId!==raid.eventId)throw Error('wrong occurrence edit');
          Object.assign(raid,{title:'Café practice',preparation:'Bring water\nMeet early',durationMin:body.durationMin,revision:raid.revision+1});
          throw Object.assign(Error('Lost occurrence reply'),{status:0});
        }
        if(!manager || body.area!=='team' || body.teamId!==teamId)throw Error('wrong charter editor');
        Object.assign(team,acceptedCharter,{revision:team.revision+1});
        throw Object.assign(Error('Connection closed after charter save'),{status:0});
      case 'apply':if(manager||body.guid!==character.guid||body.role!=='healer')throw Error('wrong applicant');seat={id:'s2',character:character.name,guid:character.guid,role:body.role,note:'Private healer application Café',revision:1,state:'submitted'};break;
      case 'decide':if(!manager||body.state!=='offered_primary')throw Error('wrong team office');seat.state=body.state;seat.revision++;break;
      case 'respond':
        if(manager||seat.state!=='offered_primary'||body.state!=='primary')throw Error('wrong self acceptance');
        if(offerReply==='lost'){offerReply='conflict';throw Object.assign(Error('Connection lost'),{status:0});}
        if(offerReply==='conflict')throw Object.assign(Error('Schedule conflict'),{status:409,data:{error:'other_primary_commitment'}});
        seat.state='primary';seat.revision++;team.primaryCount++;offerAccepted++;break;
      case 'schedule':if(!manager||JSON.stringify(body.groups)!=='[1,2]'||body.capacity!==10||body.occurrences!==1)throw Error('wrong subgroup or capacity');scheduled=true;break;
      case 'rsvp':if(manager||seat.state!=='primary'||body.answer!=='late')throw Error('wrong RSVP');answer=body.answer;break;
      default:throw Error('unexpected write '+body.action);
    }
    if(body.action==='apply' && loseApplication) {loseApplication=false;throw Object.assign(Error('Network connection closed'),{status:0});}
    if(body.action==='schedule') {
      if(garbleSchedule) {garbleSchedule=false;throw Object.assign(Error('Unreadable response'),{status:201,data:{error:'unreadable_answer'}});}
      return {eventIds:[eventId]};
    }
    if(body.action==='rsvp')throw Object.assign(Error('Saved reply lost'),{status:0});
    return {ok:true};
  }
  async function draw(){
    const n=++tepoch,parts=location.hash.replace(base,'').split('/').filter(Boolean);
    const access=parts[0]==='new' && charterAccessFixture;
    async function observedApi(method,url,body,options) {
      const path=url.split('?')[0],headers=new Headers(options?.headers);
      if (!access || method!=='GET' || path!=='/api/community/raid-teams') {
        if (headers.has(charterHeader)) unexpectedCharterLabels.push({method,path});
        return api(method,url,body,options);
      }
      access.calls.push({method,path,phase:headers.get(charterHeader),headerCount:[...headers].length});
      const outcome=access.outcomes.shift()??200;
      if(outcome==='unreadable')throw Object.assign(Error('Unreadable response'),{status:200,data:{error:'unreadable_answer'}});
      if(outcome!==200)throw Object.assign(Error('Charter access check failed'),{status:outcome});
      return api(method,url,body,options);
    }
    await renderRaidTeams(root,parts,{h,frame,api:observedApi,owner,applicationSpecs:{priest:[{key:'holy',label:'Holy'}],warrior:[{key:'arms',label:'Arms'}]},live:()=>n===tepoch,explain:e=>e.message,
      refreshCommunity:async({live})=>{
        refreshes++;
        if(waitForContext)await new Promise(r=>{releaseContext=r;});
        if(live() && refusal?.status===403) {tepoch++;root.replaceChildren(h('p',{text:'Verify your guild character.'}));}
      }});
  }
  window.addEventListener('hashchange',draw);
  const by=(tag,text)=>[...root.querySelectorAll(tag)].find(el=>el.textContent.trim()===text);
  async function until(f){
    for(let i=0;i<150;i++){if(f())return;await new Promise(r=>setTimeout(r,20));}
    throw Error('view did not settle: '+location.hash+' / '+root.innerText.slice(0,180));
  }
  async function click(tag,text,wait){const el=by(tag,text);assert('reachable '+text,!!el);el.click();await until(wait);}
  function fits(){return document.documentElement.scrollWidth<=innerWidth+1;}
  location.replace(base);await draw();
  await until(()=>by('a','View charter and roster'));
  assert('directory fits viewport',fits());
  await click('a','My raider profile',()=>by('button','Save profile'));
  const profileForm=()=>root.querySelector('form[aria-label="My raider profile"]');
  Object.entries({playerClass:' Druid ',spec:'Restoracio\u0301n ',availability:' Evenings',notes:'  Bring water '})
    .forEach(([key,value])=>{profileForm().elements[key].value=value;});
  profileForm().requestSubmit();await until(()=>by('button','Check the current record'));
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('profile readback recognizes normalized fields and a saved false listing flag',profileForm().elements.spec.value==='Restoración' && !profileForm().elements.listed.checked);
  profileReply='delay';profileForm().elements.listed.checked=true;profileForm().requestSubmit();await until(()=>!!releaseProfile);
  await click('a','Find a team',()=>by('a','View charter and roster'));
  history.back();await until(()=>root.textContent.includes('Waiting for the original save response'));
  assert('the replacement profile view blocks writes during the in-flight request',!!profileForm().closest('[inert]')&&!by('button','Retry the same request'));
  releaseProfile();await until(()=>root.textContent.includes('Raider profile saved.') && !root.querySelector('[inert]'));
  assert('the original successful response refreshes and unlocks the mounted view once',profileForm().elements.listed.checked&&writes.filter(s=>JSON.parse(s).action==='profile').length===2);
  await click('a','Find a team',()=>by('a','View charter and roster'));
  await click('a','View charter and roster',()=>by('button','Submit application'));
  const apply=root.querySelector('form[aria-label="Apply to Tuesday Learners"]');
  apply.elements.role.value='healer';apply.elements.note.value=' Private healer application Cafe\u0301 ';
  apply.requestSubmit();await until(()=>by('button','Check the current record'));
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('a lost application reply is proved by a fresh read without resubmitting',writes.filter(s=>JSON.parse(s).action==='apply').length===1);
  assert('application does not create roster place',seat.state==='submitted'&&offerAccepted===0);
  persona='leader';await draw();
  const decision=root.querySelector('form[aria-label="Review Fixture Healer"]');
  decision.elements.state.value='offered_primary';decision.requestSubmit();await until(()=>seat.state==='offered_primary'&&!root.querySelector('[aria-busy="true"]'));
  assert('offer remains pending own confirmation',team.primaryCount===1&&offerAccepted===0);
  persona='member';await draw();
  assert('member sees own place and no managerial operation',!!by('button','Accept primary place')&&!by('summary','Edit team charter'));
  await click('button','Accept primary place',()=>by('button','Retry the same request'));
  await click('button','Retry the same request',()=>root.textContent.includes('weekly raid times overlap'));
  assert('a refused replay explains the overlap and keeps the unused offer intact',seat.state==='offered_primary' && !by('button','Stop retrying and reload current access'));
  await click('button','Check the current record',()=>by('button','Stop retrying and reload current access'));
  waitForContext=false;await click('button','Stop retrying and reload current access',()=>root.textContent.includes('You stopped retrying.'));
  assert('stopping an unknown acceptance preserves the refusal and original offer without a third POST',root.textContent.includes('weekly raid times overlap') &&
    writes.filter(s=>JSON.parse(s).action==='respond').length===2 && !root.querySelector('[inert]') && seat.state==='offered_primary');
  waitForContext=true;refreshes=0;offerReply='accept';
  await click('button','Accept primary place',()=>root.textContent.includes('Roster place confirmed.'));
  assert('one accepted place and no implied RSVP',offerAccepted===1&&answer===null);
  persona='leader';await draw();
  await click('a','Team calendar',()=>by('summary','Schedule a raid'));
  by('summary','Schedule a raid').click();
  const schedule=root.querySelector('form[aria-label="Schedule a team raid"]');
  schedule.elements.title.value='BWL healer run';schedule.elements.localStart.value='2027-03-23T19:00';
  schedule.elements.capacity.value='10';schedule.elements.audience.value='selected';schedule.requestSubmit();
  await until(()=>root.textContent.includes('Choose at least one group to invite.'));
  assert('empty subgroup selection cannot invite whole team',!scheduled);
  for(const box of schedule.querySelectorAll('input[name=groups]'))box.checked=['1','2'].includes(box.value);
  schedule.elements.seatSlot.value='farm';schedule.elements.seatRules.value='priest/holy=2';
  schedule.requestSubmit();await until(()=>scheduled && !!by('button','Retry the same request'));
  const sentSchedule=writes.map(s=>JSON.parse(s)).find(b=>b.action==='schedule');
  assert('the web charter freezes the selected template and exact seat limits on the scheduled occurrence',sentSchedule.seatSlot==='farm'&&sentSchedule.seatRules==='priest/holy=2');
  assert('an unreadable HTTP 201 freezes the original schedule and keeps its status unknown',!!schedule.closest('[inert]') && root.textContent.includes('save result is unknown'));
  schedule.elements.title.value='Changed after the lost answer'; schedule.requestSubmit();
  assert('frozen form cannot submit a replacement operation',writes.filter(s=>JSON.parse(s).action==='schedule').length===1);
  await click('button','Check the current record',()=>root.textContent.includes('does not confirm the original request'));
  assert('an existing similar-looking event does not confirm the original scheduling request',!!by('button','Retry the same request'));
  await click('button','Retry the same request',()=>root.textContent.includes('Raid schedule saved.'));
  const operations=writes.filter(s=>JSON.parse(s).action==='schedule');
  assert('intentional replay preserves exact schedule bytes and the original operation ID',operations.length===2 && operations[0]===operations[1]);
  assert('leader schedules ten-player evening for two specific parties',root.textContent.includes('Groups 1, 2'));
  persona='member';await draw();await until(()=>by('a','View raid details'));
  assert('ordinary member sees one assigned occurrence and no organizer actions',root.textContent.includes(raid.title)&&!by('summary','Schedule a raid')&&fits());
  await click('a','View raid details',()=>location.hash.endsWith(eventId)&&by('a','All occurrences')&&by('button','Save response'));
  assert('single occurrence hides private manager attendance controls',!by('h3','Responses and attendance')&&!by('summary','Cancel this occurrence'));
  const rsvp=root.querySelector('form[aria-label="RSVP for BWL healer run"]');rsvp.elements.answer.value='late';rsvp.requestSubmit();
  await until(()=>by('button','Retry the same request'));
  history.back();await until(()=>!location.hash.endsWith(eventId)&&by('a','View raid details')&&by('button','Check the current record'));
  const sameEvent=root.querySelector('form[aria-label="RSVP for BWL healer run"]');sameEvent.requestSubmit();
  assert('Back to the calendar list preserves the same event hold and prevents a replacement RSVP',!!sameEvent.closest('[inert]')&&writes.filter(s=>JSON.parse(s).action==='rsvp').length===1);
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('explicit healer response shown',root.textContent.includes('Running late')&&answer==='late'&&fits());
  history.forward();await until(()=>location.hash.endsWith(eventId)&&by('a','All occurrences')&&by('button','Save response'));
  assert('back and forward reopen current occurrence',root.textContent.includes('Running late'));
  await click('a','My next raid',()=>root.querySelector('textarea[readonly]'));
  assert('own character schedule is copyable',root.querySelector('textarea[readonly]').value.startsWith('OLR1|'+character.guid)&&fits());
  const heldRow=personalTeamAttendanceLabel(h,{id:null,teamId:null,title:'Private team raid (retained attendance)'});
  const namedRow=personalTeamAttendanceLabel(h,{id:eventId,teamId,title:raid.title});
  assert('a former member sees a retained attendance label without a clickable destination',heldRow.textContent==='Private team raid (retained attendance)'&&heldRow.tagName!=='A'&&!heldRow.querySelector('a'));
  root.appendChild(namedRow);namedRow.click();
  await until(()=>location.hash===base+'/'+teamId+'/calendar/'+eventId&&by('a','All occurrences'));
  assert('a current member opens the matching private occurrence from their named attendance entry',root.textContent.includes(raid.title)&&!!by('button','Save response'));
  persona='leader';await draw();by('summary','Edit this occurrence').click();
  const occurrence=root.querySelector('form[aria-label="Edit BWL healer run"]');
  occurrence.elements.title.value='  Cafe\u0301 practice  ';occurrence.elements.timezone.value=' Etc/UTC ';
  occurrence.elements.preparation.value=' Bring water\r\nMeet early  ';occurrence.requestSubmit();await until(()=>by('button','Check the current record'));
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('calendar edit readback recognizes normalized title, zone and multiline preparation',!!by('h3','Café practice')&&writes.filter(s=>JSON.parse(s).action==='edit'&&JSON.parse(s).area==='calendar').length===1);
  planner.active=true;raid.seatPolicy=JSON.stringify({slot:'farm',version:1,limits:[{kind:'spec',key:'priest/holy',max:2}]});await draw();
  await until(()=>by('a','Download roster CSV'));
  const download=new URL(by('a','Download roster CSV').href);
  assert('manager CSV targets the actual private team occurrence, and upcoming raids do not offer attendance export',
    download.pathname==='/api/community/raid-planner/tools'&&download.searchParams.get('scope')==='team'&&download.searchParams.get('event')===eventId&&!by('a','Download attendance CSV'));
  const deadline=root.querySelector('form[aria-label^="Set signup deadline for"]');
  deadline.elements.minutes.value=30;deadline.requestSubmit();await until(()=>by('button','Check the current record'));
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('set signup deadline confirms the exact thirty minute change with one write',raid.signupClosesAt===raid.startsAt-1800&&writes.filter(s=>JSON.parse(s).action==='deadline').length===1);
  persona='member';await draw();
  const preferred=root.querySelector('form[aria-label^="RSVP for"]');
  preferred.elements.answer.value='confirmed';preferred.elements.playerClass.value='priest';preferred.elements.playerClass.dispatchEvent(new Event('change'));
  assert('specializations are limited to the selected class and manager controls are hidden',preferred.elements.spec.options.length===2&&
    preferred.elements.spec.options[1].textContent==='Holy'&&!by('button','Save deadline')&&!by('button','Move '+character.name+' to waitlist'));
  preferred.elements.spec.value='holy';preferred.elements.flexRole.value='healer';preferred.requestSubmit();await until(()=>by('button','Check the current record'));
  const verifiedSpec=planner.spec;planner.spec='shadow';
  await click('button','Check the current record',()=>!!by('button','Stop retrying and reload current access'));
  assert('a waitlisted response cannot resolve a lost save for a different specialization',!!by('button','Retry the same request'));
  planner.spec=verifiedSpec;await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('the original requested answer, class, spec and flex role are all confirmed by the saved waitlist readback',planner.cls==='priest'&&planner.spec==='holy'&&planner.role==='healer'&&root.textContent.includes('Waitlisted'));
  persona='leader';await draw();
  await click('button','Confirm seat for '+character.name,()=>by('button','Check the current record'));
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  await click('button','Move '+character.name+' to waitlist',()=>by('button','Check the current record'));
  await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('manager can assign and release an invited member’s seat using exact signup and decision revisions',planner.decisionRevision===2&&answer==='waitlisted');
  raid.startsAt=Math.floor(Date.now()/1000)-100;raid.attendanceLabels=['Present','Second pull','Partial run','Absent','Excused','Unknown'];attendanceEnabled=false;answer='late';await draw();
  assert('disabled attendance omits states and recording controls but retains member responses',
    !!by('h3','Responses') && !by('dt','Attendance') && !by('button','Save attendance') && root.textContent.includes('Running late'));
  attendanceEnabled=true;await draw();
  assert('enabled attendance allows team managers to record participation after the start',!!by('button','Save attendance'));
  await until(()=>by('a','Download attendance CSV'));
  const log=root.querySelector('form[aria-label^="Record attendance for"]');
  assert('the charter’s six observed attendance labels are offered with their stable meanings',log.elements.state.options.length===6&&[...log.elements.state.options].some(o=>o.value==='late'&&o.text==='Second pull'));
  log.elements.state.value='late';log.requestSubmit();await until(()=>root.textContent.includes('Attendance saved.'));
  persona='member';await draw();
  assert('the invited member sees their observed attendance without access to marking or changes to seats',root.textContent.includes('Your recorded attendance: Second pull')&&
    !by('button','Save attendance')&&!by('button','Save deadline')&&!by('a','Download roster CSV')&&!by('a','Download attendance CSV')&&!by('button','Confirm seat for '+character.name));
  planner.active=false;persona='leader';await draw();
  location.hash=base+'/'+teamId;await until(()=>by('button','Confirm transfer to '+character.name));
  persona='member';ownerOnHold=true;await draw();
  assert('charter owner on verification hold sees the transfer requirement and cannot leave or manage',root.textContent.includes('Restore verification of its founding character') && !by('button','Confirm leave team') && !by('summary','Edit team charter'));
  ownerOnHold=false;await draw();assert('a regular primary member can still leave',!!by('button','Confirm leave team'));
  persona='leader';await draw();
  by('summary','Edit team charter').click();
  const edit=root.querySelector('form[aria-label="Edit charter"]');
  Object.entries({name:'  Cafe\u0301 Raiders  ',schedule:'  Weeknight raids ',timezone:' US/Central ',loot:' Two soft reserves ',expectations:'   ',needs:''})
    .forEach(([key,value])=>{edit.elements.namedItem(key).value=value;});
  const enteredWindows=[acceptedCharter.weeklyWindows[2],acceptedCharter.weeklyWindows[1],acceptedCharter.weeklyWindows[0]];
  enteredWindows.forEach((w,i)=>{
    [...edit.querySelectorAll('button')].find(el=>el.textContent==='Add weekly time').click();
    edit.elements['windowDay'+(i+1)].value=String(w.day);edit.elements['windowStart'+(i+1)].value=w.start;edit.elements['windowEnd'+(i+1)].value=w.end;
  });
  edit.requestSubmit();await until(()=>by('button','Check the current record'));
  const frozenEdit=writes.at(-1),original=JSON.parse(frozenEdit);
  assert('the submitted charter preserves its input order, decomposed text and time-zone alias',JSON.stringify(original.weeklyWindows)===JSON.stringify(enteredWindows) &&
    original.name==='  Cafe\u0301 Raiders  ' && original.timezone===' US/Central ' && original.expectations==='   ');
  for(const alternate of [{weeklyWindows:acceptedCharter.weeklyWindows.map((w,i)=>i===1?{...w,end:'02:00'}:w)},
      {timezone:'America/Denver'},{loot:'One soft reserve'},{roleNeeds:['healer']},{capacity:21},{status:'full'},{revision:original.revision}]) {
    charterRead=alternate;
    const previous=by('button','Check the current record');previous.click();
    await until(()=>!previous.isConnected && root.textContent.includes('does not confirm the original request'));
    assert('charter readback refuses a different '+Object.keys(alternate)[0],!!by('button','Retry the same request'));
  }
  charterRead={};await click('button','Check the current record',()=>root.textContent.includes('The current record confirms'));
  assert('canonical windows, trimmed NFC text, empty optional values and IANA aliases confirm one edit',writes.at(-1)===frozenEdit &&
    writes.filter(s=>JSON.parse(s).area==='team' && JSON.parse(s).action==='edit').length===1 && !root.querySelector('[inert]') && !by('button','Retry the same request'));
  for(const kind of ['transfer','remove','decline','missing']) {
    persona='leader';seat.state=kind==='decline'||kind==='missing'?'submitted':'primary';
    await draw();
    const before=writes.length;
    dropDecision=kind==='missing'?'decline':kind;
    missingDecision=kind==='missing';
    if(dropDecision==='decline') {
      const decision=root.querySelector('form[aria-label="Review Fixture Healer"]');
      decision.elements.state.value='declined';decision.requestSubmit();
    } else {
      by('button',kind==='transfer'?'Confirm transfer to '+character.name:'Confirm removal of '+character.name).click();
    }
    await until(()=>by('button','Check the current record'));
    await click('button','Check the current record',()=>kind==='missing'?by('button','Stop retrying and reload current access'):
      root.textContent.includes('The original decision was recorded.'));
    if(kind==='missing') {
      waitForContext=false;
      await click('button','Stop retrying and reload current access',()=>root.textContent.includes('You stopped retrying.'));
      waitForContext=true;refreshes=0;
    }
    assert('lost '+kind+' is resolved without a second mutation or a stuck form',
      writes.length===before+1 && !root.querySelector('[inert]') && !by('button','Retry the same request'));
  }
  missingDecision=false;
  seat.state='submitted';await draw();await until(()=>by('button','Save decision'));
  refusal={method:'POST',status:403};
  root.querySelector('form[aria-label="Review Fixture Healer"]').requestSubmit();
  await until(()=>refreshes===1 && releaseContext);
  assert('403 clears private application notes and management controls before access refresh completes',
    !root.textContent.includes('Private healer application') && !by('button','Save decision'));
  releaseContext();await until(()=>root.textContent.includes('Verify your guild character.'));
  refusal={method:'GET',status:503}; releaseContext=undefined;
  const accessRead=draw();await until(()=>refreshes===2 && releaseContext);
  assert('a 503 roster read clears private data and refreshes the community context',!by('button','Save decision') && !root.textContent.includes('Private healer application'));
  releaseContext();await accessRead;
  waitForContext=false;refusal=null;
  function trackCharter(...outcomes) {
    charterAccessFixture={outcomes,calls:[]};
    return charterAccessFixture;
  }
  const onlyAccessReads=(fixture,count)=>fixture.calls.length===count &&
    fixture.calls.every(c=>c.method==='GET' && c.path==='/api/community/raid-teams');
  const phases=(fixture,...expected)=>fixture.calls.length===expected.length &&
    fixture.calls.every((c,i)=>c.headerCount===1 && c.phase===expected[i]);
  const publish=()=>by('button','Publish charter');
  const retry=()=>by('button','Check current access');
  const charterStatus=()=>root.querySelector('[role="status"]')?.textContent;
  const loadedCharter=()=>publish() && !retry() && !charterStatus() &&
    root.querySelector('form[aria-label="Create a raid team"]').elements.guid.value===character.guid;
  const initial=trackCharter(503,200), beforeRetry=writes.length;
  location.hash=base+'/new';
  await until(()=>initial.calls.length===1 && charterStatus());
  const charterView=tepoch;
  assert('the first temporary charter refusal gives feedback while the form and manual retry are unavailable',!publish() && !retry());
  await until(loadedCharter);
  assert('the charter recovers automatically, clears its warning and keeps the same page',tepoch===charterView && onlyAccessReads(initial,2));
  assert('the initial and automatic reads each send only their fixed diagnostic header',phases(initial,'initial','auto_retry'));
  const healthy=trackCharter(200);
  await draw();await until(loadedCharter);
  assert('a healthy first read sends only the initial label',phases(healthy,'initial'));
  for(const fault of [0,524,'unreadable']) {
    const recovered=trackCharter(fault,200);
    await draw();await until(loadedCharter);
    assert('a temporary '+fault+' read also reopens the charter automatically',onlyAccessReads(recovered,2));
  }

  const persistent=trackCharter(503,503,503,200);
  await draw();await until(retry);
  assert('two transient failures leave the manual retry available and the charter closed',
    onlyAccessReads(persistent,2) && !publish() && !!charterStatus());
  await click('button','Check current access',()=>retry() && persistent.calls.length>=3);
  // Leave enough time for another automatic attempt to expose an accidental polling loop.
  await new Promise(resolve=>setTimeout(resolve,1500));
  assert('a failed manual access check stays manual',onlyAccessReads(persistent,3) && !!retry() && !publish());
  const manualView=tepoch;
  await click('button','Check current access',loadedCharter);
  assert('successful manual recovery immediately clears the warning on the same mounted page',
    onlyAccessReads(persistent,4) && manualView===tepoch);
  assert('each explicit retry is labeled manual, including a second manual click',
    phases(persistent,'initial','auto_retry','manual_retry','manual_retry'));

  for(const status of [401,403,429]) {
    const denied=trackCharter(status);
    await draw();await until(retry);
    assert('a '+status+' refusal allows manual recovery without an automatic GET',onlyAccessReads(denied,1) && !publish());
  }
  const leaving=trackCharter(503);
  const staleView=draw();
  await until(()=>leaving.calls.length===1 && charterStatus() && !retry());
  await click('a','Find a team',()=>by('a','View charter and roster'));
  await staleView;
  await new Promise(resolve=>setTimeout(resolve,1500));
  assert('leaving before the scheduled retry prevents the old request and preserves the directory',
    onlyAccessReads(leaving,1) && !!by('a','View charter and roster') && !retry());
  assert('automatic and manual access recovery sent no writes',writes.length===beforeRetry);
  assert('directory reads, other raid views, write requests and receipt checks never send charter labels',
    unexpectedCharterLabels.length===0);
  const {checkPlannerLanding340}=await import('/fixture-planner.js');
  await checkPlannerLanding340(h,root,assert);
  const {checkPlannerTools340}=await import('/fixture-planner-tools.js');
  await checkPlannerTools340(root,assert);
  const {checkGuildPlanner340}=await import('/fixture-guild-planner.js');
  await checkGuildPlanner340(root,assert);
  const data=await fetch('/fixture-divisions.json').then(r=>r.json());
  const groupId=data.id,mutations=[],reads=[];
  const splitOwner={};
  const divisionView=async(parts,manager=true)=>{
    const api=async(method,path,b)=>{
      if(method==='POST'){
        mutations.push(b);
        return b.action==='schedule'?{eventIds:[eventId]}:{ok:true};
      }
      reads.push(path);
      if(path.includes('/calendar'))return {events:[]};
      return {team:{...team,id:groupId,capacity:40,leader:data.members[0].character,primaryCount:3},mine:data.members[0],
        characters:[],members:data.members,applications:[],canViewRoster:true,canManage:manager,isLeader:manager,divisions:data.divisions};
    };
    await renderRaidTeams(root,[groupId,...parts],{h,frame,api,owner:splitOwner,live:()=>true,explain:e=>e.message});
  };
  await divisionView([]);
  const tabs=root.querySelector('[aria-label="Choose raid roster"]');
  assert('seven 40/20/10 roster selectors fit a PRIME charter with an unassigned leader',tabs?.children.length===7&&fits());
  by('button','OLYMPUS PRIME Raid B1 (10)').click();
  const splitCard=tabs.nextElementSibling;
  assert('B1 shows groups 5 and 6, excludes A1 and opens only its own calendar',
    splitCard.textContent.includes('Fixture Five')&&!splitCard.textContent.includes('Fixture One')&&
    splitCard.querySelector('a').hash.endsWith('/calendar/b1')&&splitCard.textContent.includes('Group 6')&&fits());
  assert('the seat holder gets only the permitted Forever voice link in a separate tab',
    reads.some(u=>u.endsWith(groupId+'?voice=1'))&&by('a','Open voice room')?.href==='https://discord.com/channels/1578862258392408185/800000000000034105'&&
    by('a','Open voice room').rel.includes('noreferrer'));
  by('summary','Seat a raid leader').click();
  by('button','Assign leader to group').click();
  await until(()=>root.textContent.includes('Leader seated.'));
  assert('seating an existing leader assigns a group without adding officer permissions',mutations[0].action==='group'&&
    mutations[0].groupNumber===5&&mutations[0].seatId==='founder'&&!Object.hasOwn(mutations[0],'enabled'));
  await divisionView(['calendar','b1']);
  by('summary','Schedule a raid').click();
  const splitForm=root.querySelector('form[aria-label="Schedule a team raid"]');
  splitForm.elements.title.value='Private B1';
  splitForm.elements.localStart.value='2027-01-15T19:00';
  assert('dedicated calendar reads the chosen split and keeps the invitees fixed',
    reads.some(u=>u.endsWith('/calendar?division=b1'))&&!splitForm.elements.audience&&!splitForm.elements.groups&&fits());
  splitForm.requestSubmit();
  await until(()=>root.textContent.includes('Raid schedule saved.'));
  assert('the B1 form sends only groups 5 and 6 and ten seats',mutations[1].capacity===10&&mutations[1].groups.join()==='5,6');
  await divisionView(['calendar','b1'],false);
  assert('ordinary team members see their roster calendar without manager controls',root.textContent.includes('Fixture Five')&&!by('summary','Schedule a raid')&&fits());
  await (await import('/fixture-divisions357.js')).checkDivisions357({root,h,frame,renderRaidTeams,team,data,assert,until,fits});
  const {checkRoster357}=await import('/fixture-roster357.js');
  await checkRoster357(root,assert);
  const {checkDelete398}=await import('/fixture-delete398.js');
  await checkDelete398(root,assert,until);
  const {checkAttendance399}=await import('/fixture-attendance399.js');
  await checkAttendance399(root,assert,until);
  const {checkTitan400}=await import('/fixture-titan400.js');
  await checkTitan400(root,assert,until);
  return {width:innerWidth,checks};
}

const assets=new URL('../public/static/',import.meta.url);
const candidates=[process.env.OLYMPUS_CHROMIUM,process.env.CHROME_BIN,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
let executable;
for(const candidate of candidates)try{await fs.access(candidate);executable=candidate;break;}catch{}
assert.ok(executable,'Set OLYMPUS_CHROMIUM to an installed Chromium browser.');
console.log('Testing the raid planner in '+executable);
const profiles=await fs.mkdtemp(path.join(os.tmpdir(),'olympus-raid-browser-'));
async function runViewport(scenario){
  const route=location.pathname.slice(0,location.pathname.lastIndexOf('/'));
  const width=Number(route.split('/')[2]);
  async function signal(kind,value){
    const r=await fetch(route+'/'+kind,{method:'POST',body:JSON.stringify(value)});
    if(!r.ok)throw Error('Fixture callback was refused: '+kind+' '+r.status);
  }
  await signal('ready',{width});
  // A burst of synchronous assertions needs just its most recent progress update.
  let latest=null,sending=null;
  function progress(count,name){
    latest={count,name};
    if(!sending)sending=(async()=>{
      try{while(latest){const value=latest;latest=null;await signal('progress',value);}}
      finally{sending=null;}
    })().catch(()=>{});
  }
  try{
    const result=await scenario(progress);
    if(sending)await sending;
    await signal('result',result);
  }catch(error){await signal('result',{error:String(error.stack||error)});}
}
const script='('+runViewport.toString()+')('+browserScenario.toString()+');';
let active;
const server=http.createServer(async(req,res)=>{
  const run=active,route=run?'/viewport/'+run.width+'/'+run.token:null;
  if(req.method==='POST'){
    const kind=req.url.split('/').pop();
    if(!run||req.url!==route+'/'+kind||!['ready','progress','result'].includes(kind)){res.writeHead(404);res.end();return;}
    let text='';for await(const chunk of req){
      text+=chunk;
      if(text.length>131072){res.writeHead(413);res.end();return;}
    }
    let value;try{value=JSON.parse(text);}catch{res.writeHead(400);res.end();return;}
    const accepted=active===run&&run.receive(run.token,kind,value);
    res.writeHead(accepted?204:409);res.end();return;
  }
  if(run&&req.url===route){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end('<!doctype html><iframe src="'+route+'/page" title="Raid teams" width="'+run.width+'" height="900" frameborder="0"></iframe>');return;
  }
  if(run&&req.url===route+'/page'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self'; script-src 'self'; font-src 'none'; img-src 'none'");
    res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/static/app.css"><main class="container"></main><script type="module" src="/scenario.js"></script>');return;
  }
  if(req.url==='/fixture-divisions.json'){
    const members=[['founder','Fixture Founder',null],['one','Fixture One',1],['five','Fixture Five',5]].map(([id,character,groupNumber])=>({
      id,character,groupNumber,isLeader:Number(id==='founder'),isOfficer:0,state:'primary',revision:1,role:'flex'}));
    const voice=new Map([['b1','https://discord.com/channels/1578862258392408185/800000000000034105']]);
    res.setHeader('Content-Type','application/json');res.end(JSON.stringify({id:PRIME_CHARTER341,members,divisions:divisionRosters341(PRIME_CHARTER341,members,voice)}));return;
  }
  if(req.url==='/fixture-planner.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(await fs.readFile(new URL('./raid_planner340_browser_scenario.mjs',import.meta.url)));return;}
  if(req.url==='/fixture-roster357.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    res.end(await fs.readFile(new URL('./raid_roster357_browser.mjs',import.meta.url)));return;
  }
  if(req.url==='/fixture-delete398.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    res.end(await fs.readFile(new URL('./calendar_delete398_browser.mjs',import.meta.url)));return;
  }
  if(req.url==='/fixture-divisions357.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    res.end(await fs.readFile(new URL('./raid_divisions357_browser.mjs',import.meta.url)));return;
  }
  if(req.url==='/fixture-attendance399.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    res.end(await fs.readFile(new URL('./attendance_overview399_browser.mjs',import.meta.url)));return;
  }
  if(req.url==='/fixture-titan400.js'){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    res.end(await fs.readFile(new URL('./titan400_browser.mjs',import.meta.url)));return;
  }
  if(['/static/titan400.css','/static/titan-analysis400.css'].includes(req.url)){
    res.setHeader('Content-Type','text/css');res.end(await fs.readFile(new URL(req.url.slice(8),assets)));return;
  }
  if(['/static/titan-insights409.js','/static/titan-plan409.js','/static/titan-publish414.js',
    '/static/titan400.js','/static/titan-applicants406.js','/static/titan-schedules406.js','/static/titan-bosses404.js','/static/titan-analysis400.js','/static/titan-drafts401.js','/static/titan-roles402.js','/static/titan-week402.js','/static/titan-shared402.js','/static/weekly-time394.js','/static/weekly-availability394.js','/static/raid-art357.js','/static/raid-crew421.js','/static/raid-ui357.js','/static/raid-groups376.js','/static/raid-composition394.js','/static/attendance-import397.js','/static/raid-log397.js','/static/attendance-overview399.js'].includes(req.url)){
    res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(await fs.readFile(new URL(req.url.slice(8),assets)));return;
  }
  if(/^\/static\/wow\/(?:talents\/)?[a-z0-9_-]+\.(?:jpg|png|woff2)$/.test(req.url)){
    try{res.end(await fs.readFile(new URL(req.url.slice(8),assets)));}catch{res.writeHead(404);res.end();}return;
  }
  if(req.url==='/fixture-event-ui.js'){
    // Exercise the real IIFE's private views without booting the site or signing a member in.
    const source=await fs.readFile(new URL('app.js',assets),'utf8');
    res.setHeader('Content-Type','text/javascript; charset=utf-8');
    res.end('export default '+source.replace(/\brender\(\);\s*\}\)\(\);\s*$/, 'S.signedIn=true;S.user={id:"fixture"};return {h,discordEventLink,signupsPanel,eventCard,rsvpForm,raidApplicationSteps374,eventForm,syncCalendarAddress393,S,communityEvent,organizerAttendance,community:ROUTES.community};})();'));return;
  }
  if(req.url==='/fixture-planner-tools.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(await fs.readFile(new URL('./raid_planner_tools340_browser.mjs',import.meta.url)));return;}
  if(req.url==='/fixture-guild-planner.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(await fs.readFile(new URL('./raid_guild_planner340_browser.mjs',import.meta.url)));return;}
  if(req.url==='/static/raid-planning340.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(await fs.readFile(new URL('raid-planning340.js',assets)));return;}
  if(req.url==='/scenario.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(script);return;}
  const name={'/static/app.css':'app.css','/static/raid-teams.js':'raid-teams.js','/static/raid-utilities341.js':'raid-utilities341.js','/static/raid-planner-tools340.js':'raid-planner-tools340.js','/static/raid-planner.js':'raid-planner.js'}[req.url];
  if(name){try{const data=await fs.readFile(new URL(name,assets));res.setHeader('Content-Type',name.endsWith('.css')?'text/css':'text/javascript; charset=utf-8');res.end(data);}catch{res.writeHead(404);res.end();}return;}
  res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
try{
  for(const width of [1440,390]){
    const run=browserRun(width,randomUUID());active=run;
    console.log('Opening the '+width+'px browser fixture.');
    // On Windows Edge can relaunch with this switch, leave the observed child
    // with code 0 and keep the test profile locked. Keep the isolated child attached.
    const edgeFlags=process.platform==='win32' && /msedge\.exe$/i.test(executable)?['--edge-skip-compat-layer-relaunch']:[];
    const browser=spawn(executable,[...edgeFlags,'--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--disable-sync',
      '--hide-scrollbars','--window-size='+width+',900','--user-data-dir='+path.join(profiles,String(width)),
      'http://127.0.0.1:'+server.address().port+'/viewport/'+width+'/'+run.token],{stdio:['ignore','ignore','pipe'],windowsHide:true});
    const result=await readBrowserScenario(browser,run);active=null;
    assert.equal(result.error,undefined,result.error);console.log(JSON.stringify({requestedWidth:width,...result}));
    assert.ok(Math.abs(result.width-width)<=2,'chromium viewport width did not match the intended layout');
  }
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));
  // Only the isolated browser profile made by this test.
  await fs.rm(profiles,{recursive:true,force:true,maxRetries:6,retryDelay:150}).catch(()=>{});}
