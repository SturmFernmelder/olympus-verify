// Genuine Worker requests and D1. Only the Discord inventory and responses are synthetic.
import {communityPackedExportPlan} from '../src/community-data-registry';
import { OLYMPUS_FOREVER_ID } from '../src/forever-discord';

export async function checkDivision394({env,check,api,regularCookie,officerCookie,o,r}) {
  const name='Silver Oak', user=o.id;
  const inventory=async()=> (await fetch('https://discord.com/__fixture/division394')).json();
  const request=(op,prior,fields={},mode='lead',headers)=>api(regularCookie,'/raid-planning',{
    action:'division394',op,...(prior ? {viewer:prior.viewer,revision:prior.revision} : {}),...fields
  },'POST',{...env,DISCORD_BOT_TOKEN:'d394-'+mode},headers);
  const ok=async(op,prior,fields)=>{
    const result=await request(op,prior,fields);
    if(result.status!==200||result.data?.ok!==true)
      throw Error('Division '+op+' at step '+(prior?.steps??0)+' HTTP '+result.status+' '+result.data?.error);
    return result.data;
  };
  const refused=async(...args)=>[400,403,409].includes((await request(...args)).status);
  const start=await ok('read');
  check('a verified Forever raid leader starts with one blank division and a bound editor',
    start.phase==='new' && start.account===r.id && typeof start.viewer==='string' && !!start.viewer &&
    typeof start.revision==='string' && start.total===15 && start.steps===0 && !start.rooms.length);
  check('the base leader role, standing, page version, origin, name and original account are required before setup',
    await refused('claim',start,{name},'member') && await refused('claim',start,{name},'prime') &&
    await refused('claim',start,{name},'timeout') && await refused('claim',start,{name},'lead',{Origin:'https://elsewhere.invalid'}) &&
    await refused('claim',start,{name},'lead',{'X-Olympus':'1'}) && await refused('claim',start,{name:'@everyone'}) &&
    await refused('claim',start,{name,viewer:'another-account'}) && !(await inventory()).writes.length);
  let state=await ok('claim',start,{name});
  check('claim reserves a single name without creating Discord resources and rejects stale setup',
    state.phase==='building' && state.steps===0 && state.name===name && state.revision!==start.revision &&
    await refused('advance',start) && await refused('claim',state,{name:'Another'}) &&
    await refused('advance',state,{},'member') && !(await inventory()).writes.length);
  const original=state;
  for(let i=1;i<=15;i++){
    const previous=state;
    state=await ok('advance',previous);
    const seen=await inventory();
    check('division step '+i+' creates exactly one resource in order',
      state.steps===i && state.revision!==previous.revision && seen.writes.length===i &&
      seen.roles.length===Math.min(i,7) && seen.channels.length===Math.max(0,i-7) &&
      state.phase===(i===15?'ready':'building'));
  }
  const ready=await ok('read'), created=await inventory();
  const ids=new Set([...created.roles,...created.channels].map(x=>x.id));
  const voice=created.channels.filter(c=>c.type===2);
  const link=c=>'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+c.id;
  check('completed setup survives a new request, preserves all seven room links and blocks old advances',
    ready.phase==='ready' && ready.name===name && ready.rooms.length===7 && ids.size===15 &&
    voice.every(c=>ready.rooms.some(v=>v.label&&v.link===link(c))) && await refused('advance',original) &&
    (await inventory()).writes.length===15);
  check('each split reserves three bench spaces, with private voice access and no server role permissions',
    voice.map(c=>c.user_limit).join() === '43,23,23,13,13,13,13' &&
    created.channels.every(c=>c.permission_overwrites.some(p=>p.id===OLYMPUS_FOREVER_ID && p.type===0 &&
      p.allow==='0' && BigInt(p.deny)===(1024n|1048576n))) &&
    created.roles.every(role=>role.permissions==='0' && !role.mentionable && !role.hoist));
  const copy=communityPackedExportPlan(env,r.id,['raid_teams']);
  const {records}=copy.shape(await env.DB.batch(copy.statements)).raid_teams;
  const claim=records.find(row=>row.entry==='raidDivision')?.value;
  check('the leader account copy includes the team and omits member data',claim?.name===name&&claim.createdSteps===15&&!('ids' in claim));
  const membership={user,group:'B1',assistant:'B'};
  check('a malformed group, non-human target or invalid user never changes Discord',
    await refused('assign',ready,{...membership,group:'A5'}) &&
    await refused('assign',ready,{...membership,assistant:'A2'}) &&
    await refused('assign',ready,{...membership,user:'@everyone'}) &&
    await refused('assign',ready,membership,'bot') && (await inventory()).writes.length===15);
  const assigned=await ok('assign',ready,membership), granted=await inventory();
  const seats=granted.roles.filter(role=>granted.held.includes(role.id));
  const assistants=granted.channels.flatMap(c=>c.permission_overwrites.filter(p=>p.type===1 && p.id===user));
  check('B1 grants three division roles and one assistant voice permission while preserving the unrelated role',
    seats.length===3 && granted.held.includes(created.held[0]) && granted.held.length===4 &&
    seats.map(r=>r.name).join()===['40','20 B','10 B1'].map(label=>name+' · '+label).join() &&
    granted.channels.find(c=>c.name===name+' · 20 B')?.permission_overwrites.some(p=>p.id===user) &&
    assistants.length===1 && (BigInt(assistants[0].allow)&4194304n)!==0n &&
    granted.writes.length===19 && granted.writes.slice(15).every(w=>w.method==='PUT'));
  check('removal requires the current editor and the assigned team',
    await refused('remove',ready,{user,group:'B1'}) && await refused('remove',assigned,{user,group:'A2'}) &&
    (await inventory()).writes.length===19);
  await ok('remove',assigned,{user,group:'B1'});
  const removed=await inventory();
  check('removal clears just the tracked assignment and voice permission',
    removed.held.join()===created.held.join() && removed.channels.every(c=>c.permission_overwrites.every(p=>p.id!==user)) &&
    removed.writes.length===23 && removed.writes.slice(19).every(w=>w.method==='DELETE' &&
      granted.writes.slice(15).some(add=>add.path===w.path)));

  const owner=(op,prior,fields={},mode='owner')=>api(officerCookie,'/raid-planning',{
    action:'division394',op,...(prior?{viewer:prior.viewer,revision:prior.revision}:{}),...fields
  },'POST',{...env,DISCORD_BOT_TOKEN:'d394-'+mode});
  const own=async(...args)=>{
    const result=await owner(...args);
    if(result.status!==200||result.data?.ok!==true)throw Error('Server owner '+args[0]+' HTTP '+result.status+' '+result.data?.error);
    return result.data;
  };
  for(const mode of ['member','absent','wrong','unavailable','ownerTimeout']){
    const answer=await owner('read',null,{owner_id:o.id},mode);
    check('site admin needs a current active Forever owner proof ('+mode+')',
      answer.status===403&&!answer.data?.choices);
  }
  const blank=await own('read'),current=await ok('read'),division=current.revision;
  check('the owner without a Raid Leader role gets a separate claim and a list with no raw account identifiers',
    blank.account===o.id&&blank.phase==='new'&&!blank.delegated&&blank.choices.length===1&&
    blank.choices[0].name===name&&blank.choices[0].revision===division&&
    Object.keys(blank.choices[0]).sort().join()==='name,revision'&&!current.choices&&
    await refused('read',null,{division})&&await refused('read',null,{division},'owner'));
  check('an ordinary leader cannot request an owner pilot or retire a live claim',
    await refused('pilot',current)&&await refused('retirePilot',current)&&
    (await owner('retirePilot',current,{division})).status===409);
  let test=await own('pilot',blank);
  for(let i=0;i<15;i++)test=await own('advance',test);
  const occupied=await inventory();
  check('owner-only pilot creates seven empty voice rooms and never assigns people',
    test.pilot && test.phase==='ready' && test.rooms.length===7 && occupied.roles.length===14 &&
    (await owner('assign',test,{user:r.id,group:'B1'})).status===409 &&
    (await owner('retirePilot',test,{},'member')).status===403);
  const initialTest=test;
  test=await own('retirePilot',test);
  check('cleanup holds stale revisions and cannot resume setup',
    test.retiring && test.steps===14 && (await owner('retirePilot',initialTest)).status===409 &&
    (await owner('advance',test)).status===409);
  for(let i=14;i>0;i--)test=await own('retirePilot',test);
  const cleared=await inventory();
  check('only the pilot was removed, leaving the preexisting live team intact',
    test.phase==='new' && !test.pilot && cleared.writes.length===removed.writes.length+30 &&
    JSON.stringify(cleared.channels)===JSON.stringify(removed.channels) &&
    JSON.stringify(cleared.roles)===JSON.stringify(removed.roles));
  const ownTeam=await own('claim',test,{name:'Gold Oak'});
  check('a genuine owner division cannot use test cleanup',(await owner('retirePilot',ownTeam)).status===409);
  const selected=await own('read',null,{division});
  const member={user:'800000000000039499',group:'A2',assistant:'A2'};
  check('a server-owner claim leaves the other team untouched and cannot reuse its editor',
    ownTeam.phase==='building'&&!ownTeam.delegated&&selected.delegated&&selected.name===name&&selected.rooms.length===7&&
    (await owner('assign',selected,{division,...member,viewer:current.viewer})).status===409&&
    (await owner('assign',selected,{...member})).status===409&&
    (await owner('assign',selected,{division,...member,user:r.id})).status===409&&
    (await owner('assign',selected,{division,...member},'moved')).status===409&&
    (await inventory()).writes.length===53);
  const changed=await own('assign',selected,{division,...member}),updated=await inventory();
  const originalLeader=await ok('read'),stillOwn=await own('read');
  check('delegated writes preserve original claim, leader permission, current revision and separate owner scope',
    changed.delegated&&changed.choices[0].revision===changed.revision&&changed.revision!==division&&
    originalLeader.revision===changed.revision&&originalLeader.name===name&&
    stillOwn.name===ownTeam.name&&stillOwn.revision===ownTeam.revision&&updated.extra.length===3&&
    updated.channels.every(c=>c.permission_overwrites.some(p=>p.id===r.id&&p.type===1)&&
      !c.permission_overwrites.some(p=>p.id===o.id))&&
    (await owner('read',null,{division})).status===409&&
    await refused('read',null,{division:stillOwn.revision})&&
    (await owner('remove',changed,{division:changed.revision,user:member.user,group:member.group},'member')).status===403&&
    (await inventory()).writes.length===57);
  await own('remove',changed,{division:changed.revision,user:member.user,group:member.group});
  const final=await inventory();
  check('owner can undo only the delegated assignment, preserving unrelated roles and room ownership',
    !final.extra.length&&final.held.join()===removed.held.join()&&final.writes.length===61&&
    JSON.stringify(final.channels)===JSON.stringify(removed.channels));
}
