import {whisperInstructions} from '../src/relays';
import {serverTime394,serverSlot397,discordWindow397} from '../src/raid-server-time394';
import {assertGuildAnswer219,executeGuildCommand219,handleGuildCommand219} from '../src/guild-commands219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {rsvpFixture417} from './raid_applications417_runtime.mjs';
import {effective348,prefs348} from '../src/raid-preferences348';
import {raidModal222} from '../src/raid-hub222';
import {FOREVER_RAID_CHANNEL,FOREVER_RAID_SIGNUPS} from '../src/forever-discord';

const rows=v=>(v?.components??[]).flatMap(r=>r.components);
const button=(v,re)=>rows(v).find(c=>c.type===2&&re.test(c.label)&&!c.disabled);
const zones=v=>rows(v).find(c=>c.type===3)?.options.map(o=>o.value);
const stamp=(v,t)=>JSON.stringify(v.embeds).includes('<t:'+t+':');
const now=()=>Math.floor(Date.now()/1000);
const day=t=>new Date(t*1000).toISOString().slice(0,10);
// US Central switches on the second Sunday in March and the first in November.
// In a 53-week interval the next switch can be outside the 366-day planner
// horizon. Use London (last Sunday in March and October) for that case.
function transition(month,hour,last=false){
  for(let y=new Date().getUTCFullYear();;y++){
    const first=new Date(Date.UTC(y,month,1));
    const end=new Date(Date.UTC(y,month+1,0));
    const sunday=last?end.getUTCDate()-end.getUTCDay():1+(7-first.getUTCDay())%7+(month===2?7:0);
    const instant=Date.UTC(y,month,sunday,hour,30)/1000;
    if(instant>now()+600)return instant;
  }
}
async function held(action){
  try{return await action();}
  catch(e){
    if(!(e instanceof Error)||e instanceof TypeError||e instanceof ReferenceError||/D1_ERROR|SQLITE/.test(e.message))throw e;
    return null;
  }
}

// Drive the same component IDs, select values, modal inputs and ephemeral
// embeds returned by Discord controls. The external Discord fixture permits
// member reads only. Confirmation must never send a channel post.
export async function checkLocalTime380(env,check,o,r,api,cookie){
  const central = month=>serverTime394(Date.UTC(2026,month,3,3)/1000);
  check('server labels follow the Chicago date, time and seasonal zone',
    /Jan 2, 2026.*9:00.*PM CST/.test(central(0)) && /Jul 2, 2026.*10:00.*PM CDT/.test(central(6)));
  const foldStart=Date.UTC(2026,10,1,6,30)/1000;
  const folded=discordWindow397(foldStart,foldStart+3600);
  check('a repeated Chicago hour keeps both seasonal labels alongside the viewer timestamps',
    folded.includes('<t:'+foldStart+':F>') && folded.includes('<t:'+(foldStart+3600)+':t>') &&
    /Server .*1:30.*AM CDT.*1:30.*AM CST/.test(folded));
  const nextDay=Date.UTC(2027,0,2,2)/1000;
  check('a midnight end names the next Chicago date',/Fri, Jan 1, 2027.*8:00.*PM CST.*Sat, Jan 2, 2027.*12:00.*AM CST/.test(serverSlot397(nextDay,nextDay+14400)));
  const tips=whisperInstructions({OFFICER_CHARACTERS:'Officer Test'},'EXAMPLE',nextDay,{online:[],known:false});
  check('verification issue distinguishes a character whisper from a Battle.net conversation',
    tips.some(line=>line.includes('Battle.net')&&line.includes('character whisper'))&&tips.includes('/w Officer Test !verify EXAMPLE'));
  const db=env.DB,title='Local clock 380',channel_id=env.FOREVER_RAID_CHANNEL_ID,delivery=env.EVENT_DISCORD_DELIVERY;
  const date=day(now()+7*86400),start=Date.parse(date+'T00:00:00Z')/1000-5400;
  const fields={title,starts:date+' 8:00 AM',minutes:'240',capacity:'20',details:'Check _this_ time\nbefore confirming.'};
  const dates=async()=> (await db.prepare("SELECT * FROM community_events WHERE title=?").bind(title).all()).results;
  let sequence=0;
  function controls(cfg,a){
    const input=(type,data,message)=>({
      type,data,channel_id,application_id:cfg.DISCORD_APP_ID,guild_id:a.guild,member:{user:{id:a.id}},
      id:String(800000000000038000n+BigInt(++sequence)),token:'fixture-local-time-380-only',message
    });
    const execute=async i=>{
      const result=await executeGuildCommand219(cfg,a,i);
      assertGuildAnswer219(result);
      return result;
    };
    const component=(v,selector,change={})=>{
      const select=typeof selector==='string',c=select?rows(v).find(b=>b.type===3):button(v,selector);
      if(!c)throw new TypeError('Missing control '+selector);
      return input(3,{custom_id:c.custom_id,component_type:c.type,...(select?{values:[selector]}:{})},
        {flags:64,embeds:v.embeds,id:'800000000000038999',channel_id,...change});
    };
    const click=(...args)=>execute(component(...args));
    const select=(v,placeholder,value)=>{
      const c=rows(v).find(b=>b.type!==2&&placeholder.test(b.placeholder));
      if(!c)throw new TypeError('Missing picker '+placeholder);
      return execute(input(3,{custom_id:c.custom_id,component_type:c.type,values:[value]},
        {flags:64,embeds:v.embeds,id:'800000000000038999',channel_id}));
    };
    const modal=async(v,re)=>{
      let deferred=false;
      const click=component(v,re);
      const response=await handleGuildCommand219(cfg,click,now(),()=>{deferred=true;});
      const {type,data}=await response.json();
      if(deferred||type!==9||data.custom_id.length>100||data.title.length>45||!rows(data).length||rows(data).length>5)
        throw new TypeError('Expected an immediate Discord modal for '+re);
      return {...data,origin:click.message};
    };
    const submit=(form,values)=>execute(input(5,{custom_id:form.custom_id,components:rows(form).map(c=>{
      if(!Object.hasOwn(values,c.custom_id))throw new TypeError('Unexpected local-time field '+c.custom_id);
      return {type:1,components:[{type:4,custom_id:c.custom_id,value:values[c.custom_id]}]};
    })},form.origin));
    const slash=(name,command,data=fields)=>execute(input(2,{name,options:[{type:1,name:command,
      options:Object.entries(data).map(([name,value])=>['minutes','capacity'].includes(name)?
        {name,type:4,value:Number(value)}:{name,type:3,value})}]}));
    const picker=async id=>{
      const home=await execute(input(2,{name:'raid',options:[{type:1,name:'hub',options:id?[{type:3,name:'find',value:id}]:[]}]}));
      const launch=component(home,id?/^Edit event/:/^Schedule (?:an event|a raid)/);
      if(raidModal222(launch,a))throw new TypeError('Old ISO form intercepted the local time picker');
      return execute(launch);
    };
    const choose=async(v,query,zone)=>{
      const results=await submit(await modal(v,/^Search zones/),{query});
      if(!zones(results)?.includes(zone))throw new TypeError('Search failed for '+query);
      return click(results,zone);
    };
    return {click,picker,choose,modal,submit,slash,select};
  }
  const {click,picker,choose,modal,submit,slash,select}=controls(env,o);
  const confirm=/^Confirm raid/,open=/^Use zone/;
  try{
    env.EVENT_DISCORD_DELIVERY='on';
    const initial=await picker(),more=await click(initial,/^Next/),back=await click(more,/^Previous/);
    check('local scheduling starts with a reversible 25-zone picker and does not create an event',
      zones(initial).length===25&&zones(more).every(z=>!zones(initial).includes(z))&&
      zones(back).join()===zones(initial).join()&&!(await dates()).length);
    const direct=await slash('raid','schedule'),alias=await slash('event','create');
    check('both slash commands preview local times in the default zone with no silent insert',
      [direct,alias].every(p=>stamp(p,start+9.5*3600)&&!!button(p,confirm))&&!(await dates()).length);
    const missing=await slash('raid','schedule',{title,starts:date+'T18:00:00Z',minutes:'120'});
    const incomplete=await modal(missing,open);
    check('an ISO command with no seats or details opens the required form before any public write',
      !button(missing,confirm)&&rows(incomplete).length===5&&rows(incomplete).every(field=>field.required)&&!(await dates()).length);
    check('both previews explain public posting before the organizer confirms',
      [direct,alias].every(p=>['#raid-signups','#raid-announcements','Discord Events'].every(n=>p.embeds[0].description.includes(n))));
    const changeZone=await click(direct,/^Change zone/);
    const darwin=await choose(changeZone,'Darwin','Australia/Darwin');
    const form=await modal(darwin,open),prefill=Object.fromEntries(rows(form).map(c=>[c.custom_id,c.value]));
    check('zone changes retain all fields and wall time across a zone search',
      prefill.starts===date+' 08:00'&&['title','details','minutes','capacity'].every(k=>prefill[k]===fields[k]));
    check('changing one event zone leaves personal time preferences alone and opens all five fields',
      (await effective348(env,o)).zone==='UTC'&&rows(form).length===5&&rows(form).every(c=>c.label.length<=45));
    const initialDate=await click(darwin,/^Pick date/),nextDate=await click(initialDate,/^Later dates/);
    const thisDate=await select(await click(nextDate,/^Earlier dates/),/^Date/,date);
    const selectedTime=await select(await select(thisDate,/^Hour/,'16'),/^Minute/,'35');
    const chosenForm=await modal(selectedTime,/^Add raid details/);
    check('paged civil-date, hour and minute menus fill the local form without losing its details',
      !await held(()=>select(nextDate,/^Date/,date))&&
      rows(chosenForm).find(c=>c.custom_id==='starts')?.value===date+' 16:35'&&
      rows(chosenForm).find(c=>c.custom_id==='details')?.value===fields.details&&
      stamp(selectedTime,start+8*3600+35*60)&&!(await dates()).length);
    for(const starts of [date+' 25:30',date+' 8:10 AMZ','2000-02-29 00:00']){
      const invalid=await held(()=>submit(form,{...fields,starts}));
      check('invalid or past local time cannot be confirmed: '+starts,
        !button(invalid,/^Confirm/)&&!(await dates()).length);
    }
    const plain=await submit(form,fields);
    const mismatch=await submit(form,{...fields,details:'Meet on January 3rd, 2001 at 9 PM EST.'});
    const prior=new Date(start*1000).toLocaleDateString('en-US',{timeZone:'UTC',year:'numeric',month:'long',day:'numeric'});
    const neighbor=await submit(form,{...fields,details:prior+' in UTC'});
    const range=await submit(form,{...fields,title:'January 3–8, 2001'});
    check('private review warns on a conflicting written date without blocking confirmation or changing the intended instant',
      mismatch.embeds[0].description.includes('January 3rd, 2001')&&stamp(mismatch,start)&&!!button(mismatch,confirm)&&
      mismatch.embeds[0].description.includes('Discord Events, announcements and signup posts')&&!(await dates()).length);
    check('a neighboring UTC day and an explicit date range do not produce a false warning',
      [neighbor,range].every(p=>stamp(p,start)&&!p.embeds[0].description.includes('outside the scheduled date')));
    const refusedLeader=await select(plain,/^Choose a raid leader/,r.id);
    const contact=await select(refusedLeader,/^Choose a raid leader/,o.id);
    const unavailable=await select(contact,/^Choose a voice room/,'800000000000034103');
    const meeting=await select(unavailable,/^Choose a voice room/,'800000000000034101');
    const staff=await select(meeting,/^Choose a posting channel/,'1581033163721805924');
    const notice=await select(staff,/^Choose a posting channel/,FOREVER_RAID_CHANNEL);
    const forSignup=await select(notice,/^Choose a posting channel/,FOREVER_RAID_SIGNUPS);
    const read=(draft,name)=>draft.embeds[0].fields.find(f=>f.name===name)?.value;
    check('meeting-room restrictions, posting choices and command source survive independent private selections',
      read(refusedLeader,'Raid leader')==='Organizer'&&!JSON.stringify(unavailable).includes('800000000000034103')&&
      read(forSignup,'Meeting room')==='<#800000000000034101>'&&
      read(staff,'Posting channel')==='<#1581033163721805924>'&&
      read(notice,'Posting channel')==='<#'+FOREVER_RAID_CHANNEL+'>'&&read(forSignup,'Posting channel')==='<#'+FOREVER_RAID_SIGNUPS+'>'&&
      read(forSignup,'From')==='/raid schedule'&&read(alias,'From')==='/event create'&&!(await dates()).length);
    const over=await submit(await modal(forSignup,/^Role targets/),{tank:'2',healer:'4',damage:'15'});
    const preview=await submit(await modal(over,/^Role targets/),{tank:'2',healer:'4',damage:'14'});
    check('leader and target selections stay private and unconfirmed. Over-capacity targets cannot be confirmed',
      rows(plain).some(c=>c.type===5)&&!button(over,confirm)&&!!button(preview,confirm)&&
      !!button(await click(over,/^Reset raid options/),confirm)&&!(await dates()).length);
    const changedTargets=structuredClone(preview);
    changedTargets.embeds[0].fields.find(f=>f.name==='Role targets').value='3 tanks · 3 healers · 14 damage';
    check('tampering with the signed role counts cannot create a date',
      !await held(()=>click(changedTargets,confirm))&&!(await dates()).length);
    check('12-hour Darwin preview resolves to the previous UTC date before any writes',
      stamp(preview,start)&&!!button(preview,confirm)&&!(await dates()).length);
    const wrong=controls(env,r),changed=structuredClone(preview),expired=structuredClone(preview);
    changed.embeds[0].title+=' changed';
    const old=button(expired,confirm);
    old.custom_id=old.custom_id.replace(/:\d{10}:/,':'+(now()-1)+':');
    check('a different member, public copy, altered proof and expired button cannot confirm this private draft',
      old.custom_id!==button(preview,confirm).custom_id&&
      !await held(()=>wrong.click(preview,confirm))&&!await held(()=>click(preview,confirm,{flags:0}))&&
      !await held(()=>click(changed,confirm))&&!await held(()=>click(expired,confirm))&&!(await dates()).length);

    const leaderEnv={...env,DISCORD_BOT_TOKEN:'synthetic-schedule370-lead'};
    const capture=cfg=>captureGuildActor219(cfg,{type:2,guild_id:r.guild,member:{user:{id:r.id}},data:{name:'raid'}},now(),now());
    const leader=await capture(leaderEnv);
    const lead=controls(leaderEnv,leader);
    const leadForm=await lead.modal(await lead.picker(),open);
    const offered=await lead.submit(leadForm,{...fields,starts:date+' 20:30'});
    const delegated=await lead.select(offered,/^Choose a raid leader/,o.id);
    check('a scheduling-only lead cannot appoint another manager when sharing a date',
      read(delegated,'Raid leader')==='Organizer'&&delegated.content?.includes('Only an organizer')&&read(delegated,'From')==='/raid hub'&&
      !rows(delegated).some(c=>c.placeholder?.includes('voice room'))&&!JSON.stringify(delegated).includes('1581033163721805924')&&!(await dates()).length);
    const afterLoss=controls(env,await capture(env));
    check('a Forever-only Raid Leader can preview but cannot save after losing scheduling access',
      !!button(offered,confirm)&&!await held(()=>afterLoss.click(offered,confirm))&&!(await dates()).length);
    const saved=await click(preview,confirm);
    await held(()=>click(preview,confirm));
    await held(()=>click(direct,confirm));
    const created=await dates(),event=created[0];
    check('the creator sees a private preview shortcut for the selected signup destination',
      rows(saved).some(c=>c.custom_id?.endsWith(':forum:'+event.id+':1:1'))&&
      !rows(saved).some(c=>/:(announce|leadpeek):/.test(c.custom_id)));
    const targets=JSON.parse(event.role_targets);
    check('the selected role mix reaches the original calendar record',targets.tank===2&&targets.healer===4&&targets.damage===14);
    check('the private confirmation includes the creator, original meeting room and source command',
      [o.id,'800000000000034101','/raid schedule'].every(value=>saved.embeds.some(e=>e.description?.includes(value))));
    check('a second Confirm interaction still leaves a single four-hour date and one native time',
      created.length===1&&event.created_by===o.id&&event.starts_at===start&&event.ends_at===start+14400&&
      event.capacity===20&&event.details===fields.details&&event.revision===1&&stamp(saved,start));
    const id=event.id;
    const web=await api(cookie,'/raid-schedule?id='+id,null,'GET',env);
    check('the website reads exactly the raid time confirmed in Discord',
      web.status===200&&web.data.raids.some(e=>e.id===id&&Date.parse(e.startsAt)/1000===start&&Date.parse(e.endsAt)/1000===start+14400));
    check('one participant signs up before a local edit',await rsvpFixture417(env,r,id,1,'healer'));

    const london=Math.max(transition(2,8),transition(10,6))+3600>now()+365*86400;
    const zone=london?'Europe/London':'America/Chicago';
    const gap=london?transition(2,1,true):transition(2,8),first=london?transition(9,0,true):transition(10,6),second=first+3600;
    await prefs348(env,o,event,'form',{zone:'UTC',lang:'de',date:'iso',clock:'12'});
    const selected=await choose(await picker(id),london?'London':'Central Time',zone);
    await click(selected,/^Save zone/);
    const pref=await effective348(env,o),editPicker=await picker(id);
    check('explicit Save zone preserves other settings, leaves another user alone and sets the next editor default',
      pref.zone===zone&&pref.lang==='de'&&pref.clock==='12'&&pref.date==='iso'&&
      (await effective348(env,r)).zone==='UTC'&&editPicker.embeds[0].fields[0].value.includes(zone));
    const edit=await modal(editPicker,open);
    const change=starts=>submit(edit,{...fields,starts,minutes:'90'});
    const skipped=await change(day(gap)+(london?' 01:30':' 02:30'));
    check('a non-existent spring time offers no confirmation or edit',
      !button(skipped,/^Confirm/)&&(await dates())[0].revision===1);
    const skipMenu=await click(skipped,/^Pick date/);
    const corrected=await select(skipMenu,/^Hour/,'04');
    check('the calendar disables the next step during a local clock gap and restores it after changing hours',
      !button(skipMenu,/^Add raid details/)&&!!button(corrected,/^Add raid details/)&&(await dates())[0].revision===1);
    const correction=rows(await modal(skipped,open));
    check('a skipped time retains the organizer’s title and wall clock for correction',
      correction.find(f=>f.custom_id==='title')?.value===fields.title&&
      correction.find(f=>f.custom_id==='starts')?.value===day(gap)+(london?' 01:30':' 02:30'));
    const fold=await change(day(first)+' 01:30');
    check('rescheduling suggests checking any written times',fold.embeds[0].description.includes('Check any times'));
    check('the repeated local hour offers two different native timestamps and two explicit choices',
      stamp(fold,first)&&stamp(fold,second)&&!!button(fold,/^Confirm earlier/)&&!!button(fold,/^Confirm later/));
    const later=await click(fold,/^Confirm later/);
    await held(()=>click(fold,/^Confirm earlier/));
    const updated=(await dates())[0];
    const signup=await db.prepare('SELECT status,raid_role,rsvp_starts_at FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,r.id).first();
    check('confirming the later instant preserves the existing RSVP at its original time and fences the stale earlier button',
      updated.id===id&&updated.revision===2&&updated.starts_at===second&&updated.ends_at===second+5400&&
      updated.capacity===20&&stamp(later,second)&&signup?.status==='yes'&&signup.raid_role==='healer'&&signup.rsvp_starts_at===start);
    check('the repeated-hour edit queues the chosen instant for existing RSVPs',
      !!await db.prepare("SELECT 1 FROM site_settings WHERE key='raid-move416:'||?1 AND value->>'start'=?2 AND value->>'previous'=?3")
        .bind(id,second,start).first());
    check('one original automatic signup timer is retained for refresh and no separate manual delivery is queued',
      !!await db.prepare("SELECT 1 FROM site_settings WHERE key='raid-forum342:'||? AND value->>'calendar417'=1 AND value->>'state'='queued'").bind(id).first()&&
      !await db.prepare("SELECT 1 FROM community_event_deliveries WHERE event_id=?1 UNION ALL SELECT 1 FROM community_event_reminders WHERE event_id=?1 UNION ALL SELECT 1 FROM site_settings WHERE key='raid-native349:'||?1").bind(id).first());
  }finally{
    env.EVENT_DISCORD_DELIVERY=delivery;
    await db.prepare("DELETE FROM site_settings WHERE key LIKE 'raid-tools343:prefs348:%' AND updated_by=?").bind(o.id).run();
    for(const e of await dates())await db.batch([
      db.prepare("DELETE FROM site_settings WHERE key='raid-move416:'||?").bind(e.id),
      db.prepare("DELETE FROM site_settings WHERE key='raid-forum342:'||?").bind(e.id),
      ...['community_event_signups','community_event_changes','community_events']
        .map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+'=?').bind(e.id))]);
  }
}
