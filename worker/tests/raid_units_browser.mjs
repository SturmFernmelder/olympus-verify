// The production unit views in the existing real-browser harness.
// All members, contacts and events here are isolated fixture data.
export async function checkRaidUnits(h,root,assert) {
  const {renderRaidTeams}=await import('/static/raid-teams.js');
  const teamId='0175b5d7-e072-4367-9fe8-54ca86173b0b',base='#/community/raid-teams/'+teamId;
  const frame=(title,aside,...kids)=>h('section',{class:'card stack'},h('h2',{text:title}),aside,...kids);
  const team={id:teamId,name:'Fixture Charter Forty',leader:'Group One',capacity:40,status:'forming',revision:4,
    schedule:'Agreed later',timezone:'America/Chicago',loot:'Published fixture rules',expectations:'Respect the roster',
    philosophy:'Learning',needs:'',primaryCount:9,primaryOccupied:9,reserveCount:1,reserveOccupied:1,weeklyWindows:[]};
  const members=Array.from({length:8},(_,i)=>({id:'seat'+(i+1),character:['Group One','Group Two','Group Three','Group Four',
    'Group Five','Group Six','Group Seven','Group Eight'][i],role:i===0?'tank':'healer',state:'primary',groupNumber:i+1,revision:1,isOfficer:false}));
  members.push({id:'unassigned',character:'Unassigned Primary',role:'melee',state:'primary',groupNumber:null,revision:1,isOfficer:false},
    {id:'reserve',character:'Reserve Member',role:'ranged',state:'reserve',groupNumber:null,revision:1,isOfficer:false});
  const definitions=[
    ['main','Main',null,[1,2,3,4,5,6,7,8],40],
    ['a','A','main',[1,2,3,4],20],['b','B','main',[5,6,7,8],20],
    ['a1','A1','a',[1,2],10],['a2','A2','a',[3,4],10],
    ['b1','B1','b',[5,6],10],['b2','B2','b',[7,8],10],
  ];
  const units=definitions.map(([key,label,parentKey,groups,capacity])=>({key,label,parentKey,groups,capacity,revision:0,
    leaderSeatId:null,backupSeatId:null,schedule:'',timezone:'',preparation:''}));
  const start=Math.floor(Date.now()/1000)+86400;
  const events=[['Whole roster raid',0],['A raid',15],['A1 raid',3],['A2 raid',12],['B raid',240]].map(([title,groupMask],i)=>({
    eventId:String(i+1).repeat(22),title,groupMask,groupLabel:groupMask?'Fixture groups':'Whole team',
    teamName:team.name,startsAt:start+i*7200,endsAt:start+i*7200+3600,timezone:'America/Chicago',revision:1,
    assemblyMinutes:15,preparation:'Fixture preparation',loot:team.loot,expectations:team.expectations,capacity:40,
    durationMin:60,status:'scheduled',canManage:false,canRespond:false,
  }));
  let manager=true,rosterAccess=true,route=[teamId],epoch=0,readOverride=null,unitWriteMode='lost-applied',refuseGet=false;
  const owner={},writes=[],reads=[];
  async function api(method,url,body) {
    if (method==='GET') {
      reads.push(url);
      if(refuseGet)throw Object.assign(Error('Current access unavailable'),{status:403});
      const parsed=new URL(url,location.href);
      if(parsed.pathname.endsWith('/calendar')) return {events:parsed.searchParams.has('after')?[events[4]]:events,
        next:parsed.searchParams.has('after')?null:'next-page',roster:[],attendanceEnabled:false};
      if(parsed.pathname.endsWith(teamId)) return {
        team,characters:[],members:rosterAccess?members:[],applications:[],canManage:manager&&rosterAccess,
        isLeader:manager&&rosterAccess,ownsCharter:manager&&rosterAccess,canViewRoster:rosterAccess,
        mine:rosterAccess?members[0]:null,
        units:rosterAccess?units.map(u=>({...u,...(readOverride?.key===u.key?readOverride.values:{})})):[],
      };
      throw Error('Unexpected fixture read: '+url);
    }
    writes.push(JSON.stringify(body));
    if(body.area==='team'&&body.action==='unit') {
      if(!manager||!rosterAccess||body.teamId!==teamId)throw Error('Unexpected unit write authority');
      if(unitWriteMode==='lost-before'){unitWriteMode='success';throw Object.assign(Error('Request result unknown'),{status:0});}
      const unit=units.find(u=>u.key===body.unitKey);
      if(!unit||unit.revision!==body.revision||body.teamRevision!==team.revision)
        throw Object.assign(Error('Stale fixture revision'),{status:409,data:{error:'stale'}});
      Object.assign(unit,{
        leaderSeatId:body.leaderSeatId,backupSeatId:body.backupSeatId,revision:body.revision+1,
        schedule:body.schedule.trim().normalize('NFC'),preparation:body.preparation.trim().normalize('NFC'),
        timezone:body.timezone.trim()?new Intl.DateTimeFormat('en-US',{timeZone:body.timezone.trim()}).resolvedOptions().timeZone:'',
      });
      if(unitWriteMode==='lost-applied')throw Object.assign(Error('Saved unit receipt lost'),{status:0});
      return {ok:true};
    }
    if(body.area==='calendar'&&body.action==='schedule')return {eventIds:['S'.repeat(22)]};
    throw Error('Unexpected fixture write: '+body.action);
  }
  const by=(tag,text)=>[...root.querySelectorAll(tag)].find(el=>el.textContent.trim()===text);
  const unitCard=name=>root.querySelector('article[aria-label="'+name+' unit"]');
  const unitForm=name=>root.querySelector('form[aria-label="Edit '+name+' unit"]');
  const scheduleForm=()=>root.querySelector('form[aria-label="Schedule a team raid"]');
  async function until(fn) {
    for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,20));}
    throw Error('Raid unit view did not settle: '+root.textContent.slice(0,240));
  }
  async function draw(next=route) {
    route=next;
    const current=++epoch;
    await renderRaidTeams(root,route,{h,frame,api,owner,live:()=>current===epoch,
      explain:error=>error.message,refreshCommunity:async()=>{}});
  }
  async function click(text,wait) {
    const element=by('button',text);
    assert('unit action is reachable: '+text,!!element);
    element.click();
    await until(wait);
  }
  function submitUnit(name,values) {
    const form=unitForm(name);
    for(const [key,value]of Object.entries(values))form.elements[key].value=value;
    form.requestSubmit();
  }
  await draw();
  assert('one charter displays exactly seven canonical units',root.querySelectorAll('article[aria-label$=" unit"]').length===7&&
    definitions.every(([,label,, ,capacity])=>by('h4',(label==='Main'?'Main raid':'Raid '+label)+' · '+capacity+' players')));
  assert('all unit schedules and contacts start unassigned without a calendar write',units.every(u=>u.revision===0)&&
    !writes.length&&unitForm('Main raid').elements.schedule.value===''&&unitForm('Main raid').elements.timezone.value==='');
  assert('Main includes the unassigned primary and excludes the reserve from its derived roster',
    unitCard('Main raid').textContent.includes('Unassigned Primary')&&!unitCard('Main raid').textContent.includes('Reserve Member'));
  for(const [key,label,,groups]of definitions.slice(1)) {
    const card=unitCard('Raid '+label);
    assert('derived '+label+' membership uses the parent roster groups without unassigned or reserve seats',
      members.filter(m=>m.groupNumber).every(m=>card.textContent.includes(m.character)===groups.includes(m.groupNumber))&&
      !card.textContent.includes('Unassigned Primary')&&!card.textContent.includes('Reserve Member'));
  }
  assert('contact choices contain only primary members in the relevant unit',
    unitForm('Raid A1').elements.leaderSeatId.options.length===3&&unitForm('Main raid').elements.leaderSeatId.options.length===10);
  assert('unit calendar links identify the same charter and fixed unit',
    by('a','Open Raid A1 calendar and planner').getAttribute('href')===base+'/calendar/unit/a1');
  assert('assignment explains that contact names grant no management access',
    root.textContent.includes('assigning a contact does not grant management access'));
  submitUnit('Raid A',{leaderSeatId:'seat1',backupSeatId:'seat1'});
  assert('duplicate leader and backup selections are rejected before a write',writes.length===0&&root.textContent.includes('Choose different people'));
  submitUnit('Raid A',{leaderSeatId:'seat1',backupSeatId:'seat2',schedule:'  Tuesday 19:00 ',timezone:' US/Central ',preparation:' Bring water  '});
  await until(()=>by('button','Check the current record'));
  const original=writes[0],body=JSON.parse(original),saved=units.find(u=>u.key==='a');
  assert('unit mutation targets only the requested metadata with independent unit and charter revisions',
    body.action==='unit'&&body.area==='team'&&body.teamId===teamId&&body.unitKey==='a'&&body.revision===0&&body.teamRevision===4);
  const alternatives=[{revision:0},{revision:2},{leaderSeatId:'seat3'},{backupSeatId:null},
    {schedule:'Wednesday 19:00'},{timezone:'America/Denver'},{preparation:'Different plan'}];
  for(const values of alternatives) {
    readOverride={key:'a',values};
    const prior=by('button','Check the current record');
    prior.click();
    await until(()=>!prior.isConnected&&root.textContent.includes('does not confirm the original request'));
    assert('unit readback refuses a different '+Object.keys(values)[0],!!by('button','Retry the same request')&&writes.length===1);
  }
  readOverride=null;
  await click('Check the current record',()=>root.textContent.includes('The current record confirms the requested change.'));
  assert('an exact normalized unit readback confirms the lost receipt without another mutation',
    saved.revision===1&&saved.timezone==='America/Chicago'&&writes.length===1&&!root.querySelector('[inert]'));
  unitWriteMode='lost-before';
  submitUnit('Raid A1',{leaderSeatId:'seat1',backupSeatId:'seat2',schedule:'Later by agreement',timezone:'UTC',preparation:'Use the unit plan'});
  await until(()=>by('button','Retry the same request'));
  const beforeRetry=writes.at(-1);
  await click('Retry the same request',()=>root.textContent.includes('Unit contacts and plan saved.'));
  assert('unknown unit writes retry byte-for-byte without changing the chosen authority or revision',
    writes.at(-1)===beforeRetry&&JSON.parse(writes.at(-1)).action==='unit');
  manager=false;
  await draw();
  assert('being the named unit leader does not reveal roster or metadata management controls',
    unitCard('Raid A1').textContent.includes('Group One')&&!unitForm('Raid A1')&&!by('summary','Edit team charter')&&!by('button','Save group'));
  await draw([teamId,'calendar','unit','a1']);
  assert('contact-only leaders can read their unit plan but cannot schedule',
    root.textContent.includes('Use the unit plan')&&!scheduleForm());
  manager=true;
  await draw([teamId,'calendar','unit','a1']);
  let form=scheduleForm();
  const checked=()=>[...scheduleForm().querySelectorAll('input[name="groups"]:checked')].map(el=>Number(el.value));
  assert('the A1 planner preselects exactly two groups and ten places without inventing a date',
    form.elements.capacity.value==='10'&&form.elements.audience.value==='selected'&&JSON.stringify(checked())==='[1,2]'&&
    form.elements.timezone.value==='UTC'&&form.elements.localStart.value===''&&form.elements.title.value===''&&form.elements.preparation.value==='Use the unit plan');
  assert('unit calendars include whole-team and intersecting larger raids, excluding unrelated groups',
    !!by('h3','Whole roster raid')&&!!by('h3','A raid')&&!!by('h3','A1 raid')&&!by('h3','A2 raid')&&!by('h3','B raid'));
  assert('a unit calendar still links to each ordinary occurrence for responses and exports',
    [...root.querySelectorAll('a')].some(a=>a.getAttribute('href')===base+'/calendar/'+'1'.repeat(22)));
  assert('the unit route is not sent as an event identifier',reads.filter(url=>url.includes('/calendar')).every(url=>!url.includes('eventId=unit')));
  await click('Next page',()=>root.textContent.includes('No raids involving these groups appear on this page.'));
  assert('filtered empty pages retain truthful shared-calendar pagination',!!by('button','First page')&&!by('h3','B raid'));
  await draw([teamId,'calendar','unit','main']);
  form=scheduleForm();
  assert('Main preselects the whole parent team including reserves with no group subset',
    form.elements.capacity.value==='40'&&form.elements.audience.value==='all'&&checked().length===0&&
    root.textContent.includes('includes accepted primary members and reserves'));
  units[0].preparation='P'.repeat(500);
  await draw([teamId]);
  assert('the full allowed unit preparation stays editable within its visible field limit',
    unitForm('Main raid').elements.preparation.value===units[0].preparation&&
    unitForm('Main raid').elements.preparation.maxLength===500);
  await draw([teamId,'calendar','unit','main']);
  assert('the full allowed unit preparation is preserved in a new event without truncation',
    scheduleForm().elements.preparation.value===units[0].preparation);
  units[0].preparation=('A detailed unit plan. ').repeat(30);
  await draw([teamId,'calendar','unit','main']);
  assert('long private preparation stays visible and requires an explicit shorter event summary',
    root.textContent.includes(units[0].preparation)&&scheduleForm().elements.preparation.value===''&&
    root.textContent.includes('event preparation summary of up to 500 characters'));
  await draw([teamId,'calendar','unit','a1']);
  form=scheduleForm();
  form.elements.title.value='Fixture A1 schedule';
  form.elements.localStart.value='2030-01-01T19:00';
  form.requestSubmit();
  await until(()=>root.textContent.includes('Raid schedule saved.'));
  const scheduled=JSON.parse(writes.at(-1));
  assert('an explicit unit schedule reuses the normal calendar API with fixed preselected groups and capacity',
    scheduled.area==='calendar'&&scheduled.action==='schedule'&&scheduled.capacity===10&&JSON.stringify(scheduled.groups)==='[1,2]'&&scheduled.occurrences===1);
  rosterAccess=false;manager=false;
  await draw([teamId]);
  assert('an unrelated viewer receives no private unit panel',!by('h3','Raid units')&&!root.textContent.includes('Use the unit plan'));
  await draw([teamId,'calendar','unit','a1']);
  assert('an unavailable unit route exposes neither private plans nor shared event cards',
    root.textContent.includes('This raid unit is unavailable under your current roster access.')&&!by('h3','Whole roster raid')&&!scheduleForm());
  rosterAccess=true;manager=true;refuseGet=true;
  await draw([teamId]);
  assert('loss of current access clears unit preparation and contacts',
    !root.textContent.includes('Use the unit plan')&&!unitCard('Raid A1')&&!unitForm('Raid A1'));
  refuseGet=false;
  await draw([teamId]);
  assert('unit views fit the current desktop or mobile viewport',document.documentElement.scrollWidth<=innerWidth+1);
}
