import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {divisionRosters341,PRIME_CHARTER341} from '../src/raid-divisions341';

export async function checkRaidDivisions341(env,check,api,memberCookie,leadCookie,member,lead,path,form){
  const team=path.split('/')[2],charter='/raid-teams/'+team;
  const masks=[255,15,240,3,12,48,192],keys=['main','a','b','a1','a2','b1','b2'];
  const forty=Array.from({length:40},(_,i)=>({id:'s'+i,character:'Fixture '+i,state:'primary',
    groupNumber:1+Math.floor(i/5),isLeader:Number(i===0),isOfficer:Number(i===20)}));
  const prime=divisionRosters341(PRIME_CHARTER341,[...forty,{...forty[1],id:'r',state:'reserve'},{...forty[1],id:'u',groupNumber:null}]);
  check('PRIME maps one 40 to exactly two 20s and four 10s, without reserves or unassigned seats',
    prime.length===7&&prime.every((v,i)=>v.key===keys[i]&&v.mask===masks[i]&&v.seatIds.length===v.size&&
      v.label.startsWith('OLYMPUS PRIME ')&&v.seatIds.every(id=>forty.some(s=>s.id===id&&v.groups.includes(s.groupNumber))))&&
    forty.every(s=>prime.filter(v=>v.seatIds.includes(s.id)).length===3)&&prime[5].label==='OLYMPUS PRIME Raid B1 (10)'&&
    prime[5].leads.join()==='Fixture 20'&&prime[6].leads.length===0);
  const {data:detail}=await api(memberCookie,charter);
  check('another 40-player charter uses generic labels and displays only current assigned leadership',
    !detail.canManage&&detail.divisions.length===7&&detail.divisions.every((v,i)=>!v.label.includes('PRIME')&&v.mask===masks[i]&&
    v.seatIds.length===([0,1,3].includes(i)?2:0))&&detail.divisions[3].leads.join()===detail.team.leader&&
    !JSON.stringify(detail.divisions).includes(member.id));
  const parts=card=>card.components.flatMap(r=>r.components);
  const ctrl=(card,label)=>parts(card).find(c=>c.label===label||c.placeholder===label)?.custom_id;
  const native=async(a,interaction)=>{
    const reply=await raidHub222(env,a,{...interaction,guild_id:OLYMPUS_FOREVER_ID});
    assertGuildAnswer219(reply);
    return reply;
  };
  const click=(a,custom_id,key)=>native(a,{type:3,data:{custom_id,component_type:key?3:2,...(key?{values:[key]}:{})}});
  const roster=a=>click(a,['r222',a.id,a.deadline,'t330','members',team.replace(/-/g,''),0,1].join(':'));
  const choose=async(a,key)=>click(a,ctrl(await roster(a),'40 / 20 / 10 rosters and schedules'),key);
  const assigned=await choose(lead,'a1'),viewer=await choose(member,'a1'),empty=await choose(lead,'b1');
  const schedule='Schedule this roster…',picker='Open a raid on this schedule';
  check('Forever provides group leads, assigned players and native planning only to the team manager, with no cross-group invitations',
    !!ctrl(assigned,schedule)&&!!ctrl(assigned,'With seat limits…')&&!!ctrl(assigned,'With signup form…')&&
    !ctrl(viewer,schedule)&&!ctrl(empty,schedule)&&!ctrl(viewer,picker)&&empty.embeds[0].fields.every(f=>f.value==='Unassigned')&&
    assigned.embeds[0].fields.length===2&&assigned.embeds[0].description.includes(detail.team.leader));
  const display=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:ctrl(assigned,schedule),component_type:2}},lead);
  const values={title:'Division test',start:form.localStart,duration:'90',repeat:'1; 10',prep:'Fixture'};
  const submit=(a,timing,id)=>native(a,{type:5,id,data:{custom_id:display.data.custom_id.replace(lead.id,a.id),
    components:display.data.components.map(r=>{
      const k=r.components[0].custom_id;
      return {type:1,components:[{type:4,custom_id:k,value:k==='repeat'?timing:values[k]}]};
    })}});
  let refused=0;
  try{await submit(member,'1; 10','800000000000341041');}catch{refused++;}
  try{await submit(lead,'1; all; 40; 15','800000000000341042');}catch{refused++;}
  check('a forged manager or a whole-team override cannot schedule via the private split modal',refused===2);
  await submit(lead,'1; 10','800000000000341043');
  const {data:page}=await api(memberCookie,path+'?division=a1');
  const event=page.events[0];
  check('native 10-player schedule reaches the website with its exact mask, capacity and assembly time',
    page.events.length===1&&event.groupMask===3&&event.capacity===10&&event.assemblyMinutes===10&&event.title==='Division test'&&
    !(await api(leadCookie,path+'?division=a')).data.events.length&&!!ctrl(await choose(member,'a1'),picker));
  check('unknown, ambiguous and occurrence-specific division filters fail closed',
    (await api(memberCookie,path+'?division=other')).status===404&&
    (await api(memberCookie,path+'?division=a1&division=b')).status===404&&
    (await api(memberCookie,path+'?division=a1&eventId='+event.eventId)).status===404);
  const fromWeb=await api(leadCookie,path,{...form,opId:'M'.repeat(22),groups:prime[1].groups,capacity:20,occurrences:1});
  const card=await choose(member,'a');
  check('a 20-player website booking is selectable in Forever and separate from the 10-player schedule',
    fromWeb.status===201&&parts(card).some(c=>c.options?.some(o=>o.value===fromWeb.data.eventIds[0]))&&
    !(await api(memberCookie,path+'?division=b')).data.events.length);
  const whole=await api(leadCookie,path,{...form,opId:'W'.repeat(22),groups:[],capacity:40,occurrences:1});
  const mainDates=(await api(memberCookie,path+'?division=main')).data;
  const mainCard=await choose(member,'main');
  check('whole-team bookings appear on the 40-player schedule in both clients without joining smaller splits',
    whole.status===201&&mainDates.events.some(e=>e.groupMask===0&&e.eventId===whole.data.eventIds[0])&&
    mainDates.events.every(e=>e.groupMask===0||e.groupMask===255)&&
    parts(mainCard).some(c=>c.options?.some(o=>o.value===whole.data.eventIds[0]))&&
    !(await api(memberCookie,path+'?division=b1')).data.events.length);
  const founder=detail.members.find(s=>s.isLeader===1);
  const clear=await api(leadCookie,charter,{action:'group',seatId:founder.id,revision:founder.revision,groupNumber:null});
  const chosen=await choose(lead,'b1'),who=await click(lead,ctrl(chosen,'Seat a raid leader…'));
  const seat=await click(lead,ctrl(who,'Choose a group for a leader'),'lead5');
  const select=parts(seat).find(c=>c.placeholder==='Seat a leader in group 5');
  check('only unassigned primary leaders can fill the leadership selector, and only managers can open it',
    clear.status===200&&select?.options?.length===1&&select.options[0].value.startsWith(founder.id+':')&&
    !ctrl(await choose(member,'b1'),'Seat a raid leader…'));
  await click(lead,select.custom_id,select.options[0].value);
  const current=(await api(memberCookie,charter)).data;
  check('leader placement reaches the website, moves one primary into B and B1 and grants no team officer rights',
    [0,2,5].every(i=>current.divisions[i].leads.join()===detail.team.leader)&&
    current.divisions[3].leads.length===0&&current.members.every(s=>!s.isOfficer)&&!current.canManage);
  const oldMenu=ctrl(await roster(member),'40 / 20 / 10 rosters and schedules');
  await env.DB.prepare("UPDATE raid_team_seats316 SET state='withdrawn',group_number=NULL WHERE team_id=? AND discord_id=?").bind(team,member.id).run();
  const former=(await api(memberCookie,charter)).data;
  let held=false;
  try{await click(member,oldMenu,'b1');}catch{held=true;}
  check('a former team member cannot read any division seats or use their prior roster control',
    !former.canViewRoster&&former.members?.length===0&&former.divisions?.length===0&&held);
  // Local-only PRIME identity with a single accepted seat. Discord HTTP is the
  // synthetic, GET-only provider from the Workerd qualification harness.
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO raid_teams316(id,leader_id,leader_birth,leader_guid,name,philosophy,schedule,timezone,loot,expectations,needs,status,capacity)
      SELECT ?,leader_id,leader_birth,leader_guid,'PRIME fixture',philosophy,schedule,timezone,loot,expectations,needs,status,40 FROM raid_teams316 WHERE id=?`).bind(PRIME_CHARTER341,team),
    env.DB.prepare(`INSERT INTO raid_team_seats316(id,team_id,discord_id,account_birth,character_guid,role,state,group_number,charter_revision)
      SELECT 'fixture341-voice-seat',?,discord_id,account_birth,character_guid,role,'primary',5,1 FROM raid_team_seats316 WHERE team_id=? AND discord_id=?`).bind(PRIME_CHARTER341,team,lead.id),
  ]);
  const voicePage=async(cookie,server=env)=>(await api(cookie,'/raid-teams/'+PRIME_CHARTER341+'?voice=1',null,'GET',server)).data;
  const visible=await voicePage(leadCookie),other=await voicePage(memberCookie);
  const links=visible.divisions.filter(d=>d.voiceUrl);
  check('only matching unique visible and connectable Forever rooms reach an eligible PRIME viewer, without category metadata',
    links.map(v=>v.key).join()==='main,b2'&&links[0].voiceUrl==='https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/800000000000034101'&&
    !JSON.stringify(visible).includes('permission_overwrites')&&!JSON.stringify(visible).includes('800000000000034102')&&
    !other.canViewRoster&&other.divisions?.length===0&&!JSON.stringify(other).includes('voiceUrl'));
  const unavailable=await voicePage(leadCookie,{...env,FOREVER_RAID_CHANNEL_ID:undefined});
  check('the seven PRIME rosters survive a missing voice provider, with no inherited room links',
    unavailable.divisions.length===7&&!unavailable.divisions.some(d=>d.voiceUrl));
  const primeMenu=await click(lead,['r222',lead.id,lead.deadline,'t330','members',PRIME_CHARTER341.replace(/-/g,''),0,1].join(':'));
  const launch=ctrl(primeMenu,'40 / 20 / 10 rosters and schedules');
  const main=await click(lead,launch,'main'),hidden=await click(lead,launch,'a');
  check('native PRIME roster uses the same per-viewer voice read as the website, with no link for a personal denial',
    parts(main).some(c=>c.label==='Open voice room'&&c.url===links[0].voiceUrl)&&!parts(hidden).some(c=>c.url));
}
