import {captureGuildActor219} from '../src/guild-command-authority219';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';
import {guildRaidNotice330} from '../src/raid-notice330';
import {readCalendar219} from '../src/guild-calendar219';
import {raidReceiptVenue330,destination,sourceDestination} from '../src/community-event-delivery';
import {runEventReminders,eventReminderMessage} from '../src/community-event-reminders';
import {consentCalendarReminder219} from '../src/guild-reminder219';
import {communityContext} from '../src/community-context';
import {PAGE_VERSION} from '../src/site-core';
import {cleanupPrivacyMessages} from '../src/privacy-provider-messages';

export async function checkRaidCutover330(base,check,me,session){
 const source='236932545793490944',forever='1578862258392408185',old='800000000000000977',current='1578863624179548270',app='1550176895671341076';
 const cfg={...base,GUILD_ID:source,SITE_GUILD_ID:source,INTROS_GUILD_ID:source,INTROS_CHANNELS:'raid-signups='+old,SITE_ADMINS:me,COMMUNITY_ORGANIZERS:me,
   EVENT_DISCORD_DELIVERY:'on',EVENT_DISCORD_REMINDERS:'on',DISCORD_BOT_TOKEN:'local-raid-cutover-only',DISCORD_APP_ID:app,CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:source,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
 delete cfg.FOREVER_RAID_CHANNEL_ID;
 const next={...cfg,FOREVER_RAID_CHANNEL_ID:current},t=Math.floor(Date.now()/1000),ids=['Y'.repeat(22),'W'.repeat(22)],db=base.DB;
 const before=await db.prepare('SELECT verified_at FROM characters WHERE discord_id=?').bind(me).first();
 await db.prepare('UPDATE characters SET verified_at=? WHERE discord_id=?').bind(t,me).run();
 const control=async(action)=>(await fetch('https://discord.com/__fixture/raid-cutover',{headers:{Authorization:'Bot local-raid-cutover-only','fixture-action':action}})).json();
 const actor=(env,guild)=>captureGuildActor219(env,{type:2,guild_id:guild,member:{user:{id:me}},data:{name:'raid'}},t,t);
 let i=995n;const click=()=>String(800000000000000000n+(++i));
 const notice=(env,a,event,verb,i)=>guildRaidNotice330(env,a,i||{type:3},event,verb,a.deadline);
 const choose=async(env,a,event,name,view)=>{
   const c=view.components.flatMap(r=>r.components).find(x=>x.placeholder===(name==='pubsend'?'Confirm channel publication':'Confirm removal from the channel'));
   if(!c)throw Error('expected confirmation '+name);
   return notice(env,a,event,name,{id:click(),type:3,data:{component_type:3,values:[c.options[0].value]}});
 };
 const a=await actor(cfg,source),events=[];
 for(const id of ids){
  await db.prepare('INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,capacity,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,?1,?2,60,?2+3600,3,?3,?4,?4,?2+86400)').bind(id,t+7200,me,t).run();
  const event=(await readCalendar219(cfg,a,id))[0],previous=await notice(cfg,a,event,'announce');
  try{await choose(cfg,a,event,'pubsend',previous);}catch(e){if(id===ids[0])throw e;}
  events.push(event);
 }
 const stored=async(id)=>(await db.prepare('SELECT guild_id,channel_id,op_id,claim_nonce,message_id,state FROM community_event_deliveries WHERE event_id=?1').bind(id).first());
 const reg=await stored(ids[0]),uncertain=await stored(ids[1]),reminders=[];
 for(const [j,title] of ['Posted reminder fixture','Held reminder fixture','Waiting reminder fixture'].entries()){
  const rid=('KLM'[j]).repeat(22);
  await db.prepare('INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?3+86400)').bind(rid,title,t+1800,me,t).run();
  const op=await consentCalendarReminder219(cfg,a,rid,'arm');if(!op)throw Error('Synthetic reminder consent failed');
  if(j<2)await runEventReminders(cfg,{eventId:rid,opId:op});
  const row=await db.prepare('SELECT state,op_id,message_id FROM community_event_reminders WHERE event_id=?').bind(rid).first();
  reminders.push({eventId:rid,opId:op,...row});
 }
 const initial=await control('cutover'),b=await actor(next,forever),lastId=initial.ids[1];
 check('actual publication before cutover produced one old-channel posted receipt and one provider-accepted unknown receipt',reg.guild_id===source&&reg.state==='posted'&&uncertain.guild_id===source&&uncertain.state==='unknown'&&!uncertain.message_id&&initial.writes.length===4);
 check('two pre-cutover reminder sends retain posted and uncertain receipts while a third only has consent',
   reminders.map(r=>r.state).join(',')==='posted,unknown,armed'&&reminders[0].message_id===initial.ids[2]&&!reminders[1].message_id);
 const site='https://'+next.SITE_HOST,headers={Cookie:session,Origin:site,'X-Olympus':PAGE_VERSION,'Content-Type':'application/json'};
 const siteRequest=new Request(site+'/api/community/events/reminder',{headers}),siteActor=await communityContext(next,siteRequest);
 const reminderRequest=async(r,remove,messageId)=>{
   const request=new Request(site+'/api/community/events/reminder/'+(remove?'remove':'reconcile'),{method:'POST',headers,body:JSON.stringify({eventId:r.eventId,opId:r.opId,...(messageId?{messageId}:{})})});
   const result=await eventReminderMessage(request,next,siteActor,remove),v=await result.json();
   if(!result.ok)throw Error('Synthetic reminder custody: '+result.status+' '+v.error);return v.reminder.state;
 };
 const heldReminder=await reminderRequest(reminders[1],false,initial.ids[3]);
 const removedReminder=await reminderRequest(reminders[0],true);
 const removedHeld=await reminderRequest(reminders[1],true);
 await runEventReminders(next,{eventId:reminders[2].eventId,opId:reminders[2].opId});
 check('an authorized original site session reconciles and removes earlier receipts; an armed source reminder never posts after cutover',
   heldReminder==='posted'&&removedReminder==='removed'&&removedHeld==='removed'&&(await control('read')).writes.length===6);
 const cards=await Promise.all(events.map(e=>notice(next,b,e,'announce')));
 check('after a venue change both old receipts block new announcement confirms',cards.every(v=>!v.components.flatMap(r=>r.components).some(c=>c.placeholder==='Confirm channel publication')));
 await control('spoof');
 let unauthorized=false;try{await choose(next,b,events[0],'pubremove',cards[0]);}catch{unauthorized=true;}
 await control('restore');await choose(next,b,events[0],'pubremove',cards[0]);
 const sub=(operation,message)=>({type:5,data:{components:[['op',operation],['message',message]].map(([custom_id,value])=>({type:1,components:[{type:4,custom_id,value}]}))}});
 let wrong=false;try{await notice(next,b,events[1],'pubcheck',sub(uncertain.op_id,reg.message_id));}catch{wrong=true;}
 const adopted='event_publication:'+ids[1]+':'+uncertain.op_id+':'+uncertain.claim_nonce;
 await db.prepare(`INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,message_id,state,cleanup_requested,created_at,updated_at,retain_until)
    SELECT ?2,'event_publication',json_array(json_object('id',?3,'g',NULL)),channel_id,message_id,'unknown',1,retain_until-31622400,updated_at,retain_until
    FROM community_event_deliveries WHERE event_id=?1 AND state='unknown'`).bind(ids[1],adopted,me).run();
 const settled=await notice(next,b,events[1],'pubcheck',sub(uncertain.op_id,lastId));
 const debt=()=>db.prepare('SELECT channel_id,message_id,state FROM privacy_provider_messages WHERE operation_id=?').bind(adopted).first();
 const proved=await debt();
 await control('spoof');const spoofDebt=await cleanupPrivacyMessages(next,me);await control('restore');
 const clean=await cleanupPrivacyMessages(next,me);
 check('adopted erasure debt follows only the original event/claim/channel tuple, checks the bot author, and cleans the recovered old message',
   proved.channel_id===old&&proved.message_id===lastId&&proved.state==='known'&&spoofDebt.held>=1&&clean.removed===1&&(await debt()).state==='removed');
 await choose(next,b,events[1],'pubremove',settled);
 check('current organizer reconciles the exact legacy nonce and can remove only bot-owned legacy messages',unauthorized&&wrong&&(await stored(ids[0])).state==='removed'&&(await stored(ids[1])).state==='removed');
 for(const event of events){const card=await notice(next,b,event,'announce');await choose(next,b,event,'pubsend',card);}
 const final=await control('read'),rows=await Promise.all(ids.map(stored));
 check('a confirmed legacy removal releases the slot and both replacement publications are exclusively in the new Forever channel',
   rows.every(r=>r.guild_id===forever&&r.channel_id===current&&r.state==='posted')&&final.writes.map(x=>x.slice(0,2).join(' ')).join('|')===[['POST',old],['POST',old],['POST',old],['POST',old],['DELETE',old],['DELETE',old],['DELETE',old],['DELETE',old],['POST',current],['POST',current]].map(x=>x.join(' ')).join('|'));
 const wrongGuild={...sourceDestination(next),guild:forever};
 check('receipt cleanup admits only the exact original and current raid destinations and holds an unrelated channel or mixed guild/channel pair',
   raidReceiptVenue330(next,sourceDestination(next))&&raidReceiptVenue330(next,destination(next))&&!raidReceiptVenue330(next,wrongGuild)&&!raidReceiptVenue330(next,{...sourceDestination(next),channel:'800000000000001478'}));
 // Replace the old unsent consent only by explicit authorization in the current venue.
 const future=reminders[2],newOp=await consentCalendarReminder219(next,b,future.eventId,'arm');
 if(!newOp||newOp===future.opId)throw Error('Fresh reminder consent held');
 await runEventReminders(next,{eventId:future.eventId,opId:newOp});
 check('new Forever reminder can be removed through the same authenticated message-management route after fresh consent',
   await reminderRequest({...future,opId:newOp},true)==='removed'&&(await control('read')).writes.slice(-2).every(w=>w[1]===current));
 await db.prepare('UPDATE characters SET verified_at=? WHERE discord_id=?').bind(before.verified_at,me).run();
 for(const id of [...ids,...reminders.map(r=>r.eventId)])await db.prepare('DELETE FROM community_events WHERE id=?').bind(id).run();
}
