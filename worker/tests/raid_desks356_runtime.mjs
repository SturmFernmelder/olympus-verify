import {operations343,tools343} from '../src/raid-ops343';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {readCalendar219} from '../src/guild-calendar219';
import {reference343} from '../src/raid-reference343';
import {DISCORD_BOT_OWNER_225 as uid} from '../src/discord-command-owner225';
import {transitionMode356} from '../src/raid-transition356';

const held=async task=>{try{await task();return false;}catch{return true;}};
export async function checkDesks356(env,check,o,r,api,officerCookie,regularCookie){
 const id='desks356'.padEnd(22,'e'),db=env.DB,at=Math.floor(Date.now()/1000),start=at+86400;
 const room='800000000000035601',mode='raid-transition356:forever',desks='raid-desks356:forever',pair='raid-tools343:transfer:'+id;
 const cfg={...env,SITE_ADMINS:[o.id,uid].join(','),DISCORD_BOT_TOKEN:'synthetic-groups356'};
 const series='raid-series336:'+id;
 const keys=[mode,desks,pair,series];
 const old=await db.prepare('SELECT * FROM site_settings WHERE key IN (?,?,?,?)').bind(...keys).all();
 const had=async sql=>!!await db.prepare(sql).bind(uid).first();
 const prior=await had('SELECT 1 FROM members WHERE discord_id=?'),user=await had('SELECT 1 FROM site_users WHERE discord_id=?'),subject=await had('SELECT 1 FROM privacy_subjects WHERE subject_id=?');
 try{
   const a=await captureGuildActor219(cfg,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id:uid}}},at,at);
   await db.batch([
     db.prepare('DELETE FROM site_settings WHERE key IN (?,?,?,?)').bind(...keys),
     db.prepare('INSERT OR IGNORE INTO members(discord_id,banned) VALUES(?,0)').bind(uid),
     db.prepare("INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) VALUES('deskstest356','Fixture','Player-3560-AAAEBBCD',?1,'member',?2,?2)").bind(uid,at),
     db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Desk',?2,60,?2+3600,?3,unixepoch(),unixepoch(),?2+86400)").bind(id,start,o.id)
   ]);
   const [e]=await readCalendar219(cfg,a,id);
   const manage=(value='view',fields={})=>operations343(cfg,a,e,'desksadmin',value,fields);
   const transition=(value='view')=>operations343(cfg,a,e,'transition',value,{});
   const action=async(v)=>v.actions[0].value;
   const component=async (actor,kind,page,channel_id)=>{
     const custom_id=['r222',actor.id,actor.deadline,kind,id,e.revision,page].join(':');
     const response=await raidHub222(actor===a?cfg:env,actor,{type:3,guild_id:o.guild,channel_id,data:{component_type:2,custom_id}});
     assertGuildAnswer219(response);
     const all=response.components.flatMap(row=>row.components),ids=all.map(x=>x.custom_id).filter(Boolean);
     if(ids.length!==new Set(ids).size)throw Error('Duplicate custom ID');
     return all.map(button=>button.label);
   };
   for(const actor of [r,a]){
     let page=1,labels;
     do{
       labels=await component(actor,'raidops',page++);
       check('unique controls with a single access shortcut on every page',labels.filter(x=>x==='My raid access').length===1);
     }while(labels.includes('More tools')&&page<=10);
   }
   const access=await component(r,'opsview',tools343.findIndex(t=>t.key==='access')+1);
   check('private access links show member tools and exclude owner and organizer actions',
    access.includes('My raid inbox')&&!access.includes('Raid-Helper transition')&&!access.includes('Check raid readiness'));
   check('organizers cannot reconfigure access, rooms or publisher mode',await held(()=>operations343(env,o,e,'desksadmin','view',{}))&&
     await held(()=>operations343(env,o,e,'transition','view',{}))&&await held(()=>operations343(env,r,e,'desks','view',{})));
   check('voice channels, room URLs and arbitrary routing fields rejected',
     await held(()=>manage('form',{slot:'dkp',room:'800000000000035602'}))&&await held(()=>manage('form',{slot:'dkp',room:'https://invalid'}))&&
     await held(()=>manage('form',{slot:'general',room})));
   for(const slot of ['archive','dkp','leader','logging','notification']){
     const choice=await action(await manage('form',{slot,room}));
     const other=await action(await manage('form',{slot:'dkp',room}));
     await manage(choice);
     const packet=await operations343(cfg,a,e,'desks',slot,{});
     check('reviewed '+slot+' room opens a private workflow with bounded channel link and stale confirmation held',
       packet.links[0].url==='https://discord.com/channels/'+o.guild+'/'+room&&packet.shortcuts.length>=3&&await held(()=>manage(other)));
     if(slot==='archive'){
       const [home,pinned]=await Promise.all([component(a,'raidops',1),component(a,'raidops',1,room)]);
       check('room choice changes the working menu without changing tool IDs',home[0]==='Bring my Raid-Helper RSVP'&&pinned[0]==='Raid history & CSV');
     }
     await manage(await action(await manage('reset:'+slot)));
     check(slot+' reset restores standalone tools',!(await operations343(cfg,a,e,'desks',slot,{})).links);
   }
   const control=async m=>action(await transition('review:'+m));
   await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())")
    .bind(series,JSON.stringify({status:'held',publication:{days:1}})).run();
   const stale=await control('finish'),report=await transition();
   await db.prepare("UPDATE site_settings SET value=json_set(value,'$.status','active') WHERE key=?").bind(series).run();
   check('held publisher is counted and resuming invalidates preview even at equal totals',
     report.lines.some(l=>l.includes('Held for retry 1'))&&await held(()=>transition(stale)));
   await db.prepare('DELETE FROM site_settings WHERE key=?').bind(series).run();
   const approve=await control('finish');
   const ref=await reference343(env,o,e,'transfer','view'),connection='800000000000034315';
   const frozen=await reference343(env,o,e,'transfer',await ref.token('c',connection));
   await transition(approve);
   check('closing new pairings blocks a concurrent commit and owner replay',await held(()=>frozen.commit(connection))&&
     await held(()=>transition(approve))&&await transitionMode356(cfg)==='finish');
   const complete=await control('local');
   await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())').bind(pair,JSON.stringify({data:connection,starts:start-1,retain:start+3600})).run();
   check('a moved pairing blocks the handoff and invalidates an earlier preview',await held(()=>transition(complete))&&
    !(await transition()).actions.some(x=>x.value==='review:local')&&await transitionMode356(cfg)==='finish');
   await db.prepare("UPDATE site_settings SET value='{' WHERE key=?").bind(pair).run();
   check('unreadable pairing is a hold',await held(()=>control('local')));
   await db.prepare("UPDATE site_settings SET value=? WHERE key=?").bind(JSON.stringify({data:''}),pair).run();
   await transition(await control('local'));
   const templates=await api(regularCookie,'/raid-planning?view=templates',undefined,'GET',env);
   check('Olympus alone disables stale transfer controls, website calendar and private menu',
     templates.data.calendarMode==='local'&&await held(()=>operations343(env,r,e,'transfer','view',{}))&&
     !(await component(r,'raidops',1)).includes('Bring my Raid-Helper RSVP'));
   const hub=await raidHub222(env,r,{type:2,guild_id:r.guild,data:{name:'raid',options:[{type:1,name:'hub'}]}});
   assertGuildAnswer219(hub);
   check('the native signup forum remains available after handoff',hub.components.flatMap(x=>x.components).some(x=>
     x.label==='Forever #raid-signups'&&x.url==='https://discord.com/channels/'+r.guild+'/1578862259348832438'));
   await transition(await control('finish'));await transition(await control('open'));
   check('owner may reopen after review without touching any signups',await transitionMode356(cfg)==='open'&&
    !(await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?').bind(id).first()));
 }finally{
   await db.batch([db.prepare('DELETE FROM site_settings WHERE key IN (?,?,?,?)').bind(...keys),
    ...old.results.map(v=>db.prepare('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)').bind(v.key,v.value,v.updated_at,v.updated_by)),
    db.prepare('DELETE FROM community_events WHERE id=?').bind(id),db.prepare("DELETE FROM characters WHERE name_key='deskstest356'")]);
   if(!prior)await db.prepare('DELETE FROM members WHERE discord_id=?').bind(uid).run();
   if(!user)await db.prepare('DELETE FROM site_users WHERE discord_id=?').bind(uid).run();
   if(!subject)await db.prepare('DELETE FROM privacy_subjects WHERE subject_id=?').bind(uid).run();
 }
}
