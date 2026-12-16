import {captureGuildActor219, guildCalendarRolesNow219, guildStaffNow219} from '../src/guild-command-authority219';
import {createCalendar219} from '../src/guild-calendar219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {assistant373} from '../src/raid-assistants373';

export async function checkSchedule370(base,check,api,officerCookie,regularCookie,r) {
  const db=base.DB, at=Math.floor(Date.now()/1000), instant=seconds=>new Date(seconds*1000).toISOString();
  const as=role=>({...base,DISCORD_BOT_TOKEN:'synthetic-schedule370-'+role});
  const read=(query,role='member',cookie=regularCookie)=>api(cookie,'/raid-schedule?'+query,null,'GET',as(role));
  const post=(role,body,cookie=regularCookie,headers)=>api(cookie,'/events',body,'POST',as(role),headers);
  const ids=new Set();
  const account=await db.prepare("SELECT guid FROM characters WHERE discord_id=? AND status='member'").bind(r.id).all();
  const update=status=>db.batch(account.results.map(x=>db.prepare('UPDATE characters SET status=?1 WHERE guid=?2').bind(status,x.guid)));
  const form=(n,kind='raid')=>({opId:'sd370'+String(n).padStart(17,'0'),kind,title:'Fixture '+n,startsAt:instant(at+900+n),durationMin:60,capacity:10,details:'private preparation'});
  try {
    const env=as('lead'), actor=await captureGuildActor219(env,{type:2,data:{name:'raid'},guild_id:OLYMPUS_FOREVER_ID,member:{user:{id:r.id}}},at,at);
    const roles=await guildCalendarRolesNow219(env,actor.id,actor.guild);
    check('a Forever leader can schedule in Discord without inheriting administrator or attendance powers',
      !roles.officer&&!roles.council&&roles.scheduleRaid&&!await guildStaffNow219(env,actor));
    const created=await createCalendar219(env,actor,{title:'Discord raid',minutes:90,starts:instant(at+1200)});
    ids.add(created.id);
    check('a verified Forever raid lead can create the basic Discord raid',created.own===1&&created.status==='scheduled');
    const approved=await read('access=1','officer');
    const good=await post('officer',{...form(5),viewer:approved.data.viewer});
    if(good.status!==200)throw Error('Verified scheduler HTTP '+good.status+' '+good.data?.error);
    ids.add(form(5).opId);
    check('a Forever guild officer can also create via the calendar',good.data.event.id===form(5).opId);
    const options=await read('raidOptions=1&q='+r.id,'lead',officerCookie);
    check('only authorized planners can inspect eligible leaders and approved rooms',options.status===200&&
      options.data.leaders.some(x=>x.id===r.id)&&options.data.posts.some(x=>x.name==='#raid-signups')&&
      !options.data.posts.some(x=>x.name.includes('raid-leads'))&&(await read('raidOptions=1')).status===403);
    const ticket={...form(11),viewer:(await read('access=1','lead',officerCookie)).data.viewer,leaderId:r.id,postId:'1578863624179548270'};
    check('unknown leader and unapproved posting choices cannot change the calendar',
      (await post('lead',{...ticket,postId:'800000000000000017'},officerCookie)).status===400&&
      (await post('lead',{...ticket,leaderId:'800000000000000017'},officerCookie)).status===400);
    const second=await post('lead',ticket,officerCookie);
    if(second.status!==200)throw Error('Dual planner creation HTTP '+second.status+' '+second.data?.error);
    ids.add(ticket.opId);
    const grant=await db.prepare("SELECT created_by FROM community_events WHERE id=?").bind(ticket.opId).first();
    check('the creator stays and only a currently eligible co-organizer manages this date',
      grant.created_by!==r.id&&await assistant373(env,r.id,ticket.opId)&&!await assistant373(as('member'),r.id,ticket.opId)&&
      !await assistant373(env,r.id,form(5).opId));
    const meta=(await api(officerCookie,'/event?id='+ticket.opId,null,'GET',env)).data?.event?.raidMeta;
    check('the saved website raid retains the source, contact and destination',meta?.source==='Web planner'&&meta.leaderId===r.id&&meta.post==='#raid-announcements');
    check('a repeated key cannot swap leaders or destinations',
      (await post('lead',{...ticket,postId:null},officerCookie)).status===409&&
      (await post('lead',{...ticket,leaderId:null},officerCookie)).status===409);
    await update('left');
    const earlier=await read('access=1','lead');
    const viewer=earlier.data.viewer;
    for (const [role,wantEvent,wantRaid] of [
      ['officer',true,true],['council',true,true],['sub',true,true],['prime',false,true],['lead',false,true],
      ['member',false,false],['pending',false,false],['expired',false,false]]) {
      const answer=await read('access=1',role);
      check('live scheduling access for '+role,answer.status===200 && answer.data.canScheduleEvent===wantEvent && answer.data.canScheduleRaid===wantRaid);
    }
    const raid={...form(2),viewer}, social={...form(1,'event'),viewer};
    check('role loss, account switch, stale page, foreign origin and unscoped forms cannot schedule',
      (await post('member',raid)).status===403 && (await post('lead',raid,officerCookie)).status===409 &&
      (await post('lead',raid,regularCookie,{'X-Olympus':'1'})).status===409 &&
      (await post('lead',raid,regularCookie,{Origin:'https://other.invalid'})).status===403 &&
      (await post('lead',{...raid,kind:undefined,viewer:undefined})).status===403);
    check('a raid-only leader cannot create a general event', (await post('lead',social)).status===403);
    for(const [n,role] of [[1,'officer'],[2,'lead'],[3,'sub'],[4,'council']]){
      const data=n===1?social:{...form(n),viewer};
      const created=await post(role,data);
      if(created.status!==200)throw Error('Scheduler '+role+' HTTP '+created.status+' '+created.data?.error);
      ids.add(data.opId);
      check('scheduling never grants private reader payload to '+role,JSON.stringify(created.data)===JSON.stringify({scheduledId:data.opId}));
    }
    const replay=await post('prime',raid);
    check('a repeated scheduling operation has one result, cannot switch its purpose or reveal the operation to another account',
      replay.data.replay && (await post('officer',{...raid,kind:'event'})).status===409 &&
      (await read('receipt='+raid.opId)).data.stored && !(await read('receipt='+raid.opId,'member',officerCookie)).data.stored);
    const [privateDate,cancelled,past,series]=[6,7,8,9].map(n=>form(n).opId);
    for(const [id,op,start,status] of [[privateDate,'team316:'+privateDate,at+60,'scheduled'],[cancelled,cancelled,at+70,'cancelled'],[past,past,at-40,'scheduled'],[series,'series336:weekly',at+80,'scheduled']]){
      await db.prepare('INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,capacity,created_at,updated_at,retain_until,status) VALUES(?1,?2,?1,?3,60,?3+3600,40,?4,?4,?3+86400,?5)').bind(id,op,start,at,status).run();
      ids.add(id);
    }
    const result=await read('limit=3');
    if(result.status!==200)throw Error('Upcoming dates HTTP '+result.status+' '+result.data?.error);
    const list=result.data.raids;
    check('three nearest shared raids skip private, canceled, general and already-started dates',
      list.map(e=>e.id).join() === [series,form(2).opId,form(3).opId].join() &&
      list.every(e=>Object.keys(e).sort().join()==='capacity,endsAt,id,openInterest,openPlaces,signupClosesAt,startsAt,title') &&
      list.every(e=>e.openInterest===true) && list[1].openPlaces===10 && !(await read('id='+privateDate)).data.raids.length);
    const window=new URLSearchParams({from:instant(at),to:instant(at+1190)});
    const month=await read(window);
    check('the basic planner month exposes no private member data or calendar writes',
      month.data.raids.some(e=>e.id===raid.opId)&&!JSON.stringify(month.data).includes('private preparation')&&
      (await api(regularCookie,'/event?id='+raid.opId,null,'GET',as('member'))).status===403 &&
      (await read('limit=3','member','')).status===401);
    await db.prepare('UPDATE members SET banned=1 WHERE discord_id=?').bind(r.id).run();
    check('a ban blocks the public schedule, its private receipt and writes',
      (await read('limit=3')).status===403&&(await read('receipt='+raid.opId)).status===403&&(await post('lead',raid)).status===403);
  } finally {
    await db.prepare('UPDATE members SET banned=0 WHERE discord_id=?').bind(r.id).run();
    await update('member');
    if(ids.size)await db.batch([...ids].map(id=>db.prepare('DELETE FROM community_events WHERE id=?').bind(id)));
  }
}
