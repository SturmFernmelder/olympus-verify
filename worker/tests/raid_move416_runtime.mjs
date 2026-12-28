import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {readCalendar219} from '../src/guild-calendar219';
import {editGuildRaid330} from '../src/raid-event-edit330';
import {calendarSignals384} from '../src/raid-series336';
import {distribute384} from '../src/event-dispatch384';
import {runMoves416} from '../src/raid-move416';
import {queueMove416} from '../src/raid-move-queue416';
import {DISCORD_BOT_OWNER_225 as owner} from '../src/discord-command-owner225';
import {raidStaffPreview381} from '../src/guild-calendar-metadata219';
import {captureWithdrawnHold335} from '../src/raid-seat-policy335';
import {privacySubjectKey} from '../src/privacy-serving-authority';

// Real website sessions and Discord actor, SQLite edit/claim fences, and cron dispatch.
// Only Discord's HTTP boundary uses the synthetic transport.
export async function checkMoves416({env,check,api,officerCookie,regularCookie,o,r}){
 const token=env.DISCORD_BOT_TOKEN,delivery=env.EVENT_DISCORD_DELIVERY,db=env.DB;
 const sql=(q,...args)=>db.prepare(q).bind(...args);
 const sent=async mode=>(await fetch('https://discord.com/__fixture/moves416',{headers:mode?{'fixture-mode':mode}:{}})).json();
 const iso=t=>new Date(t*1000).toISOString().replace('.000Z','Z');
 const start=Math.floor(Date.now()/60000)*60+259200,later=start+3600;
 const [raid,series,social,empty,staff,many,cancelled]=['raid','weekly','social','empty','staff','many','cancelled']
   .map(x=>('move416'+x).padEnd(22,'x'));
 const ids=Array.from({length:13},(_,i)=>'800000000000417'+String(i).padStart(3,'0'));
 const [yes,maybe,bench,hidden,no,declined,denied,late,withdrawn,blocked]=ids;
 const marker=await privacySubjectKey(env,blocked);
 const event=(id,prefix='',title='Sunday Onyxia')=>sql(`INSERT INTO community_events
   (id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,created_at,updated_at,retain_until)
   VALUES(?1,?2,?3,'@everyone <@123456789123456789> bring water',?4,60,?4+3600,40,?5,unixepoch(),unixepoch(),?4+2595600)`,
   id,prefix+id,title,start,o.id);
 const signup=(id,who,status='yes',decision=null,time=start)=>sql(`INSERT INTO community_event_signups
   (event_id,discord_id,status,raid_role,decision,rsvp_starts_at,updated_at,write_nonce)
   VALUES(?1,?2,?3,'healer',?4,?5,unixepoch(),?6)`,id,who,status,decision,time,'move'+who);
 const replies=async id=>JSON.stringify((await sql('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id',id).all()).results);
 const queue=id=>sql("SELECT value FROM site_settings WHERE key='raid-move416:'||?",id).first('value');
 const custody=id=>sql('SELECT state,message_id FROM privacy_provider_messages WHERE operation_id GLOB ?','raid-move416:'+id+':*').first();
 const edit=(eventId,revision,changes)=>api(officerCookie,'/events/update',{eventId,revision,...changes},'POST',env);
 const answer=eventRevision=>api(regularCookie,'/events/rsvp',{eventId:raid,status:'yes',revision:1,eventRevision,...(eventRevision?applicationFixture417('healer'):{})},'PUT',env);
 const same=(a,b)=>Array.isArray(a)&&[...a].sort().join() === [...b].sort().join();
 const correct=(post,audience,id,time)=>{
   const body=post?.body,mentions=body?.allowed_mentions;
   return post?.path==='/channels/1578863624179548270/messages'&&same(mentions?.parse,[])&&!mentions?.roles?.length&&
     same(mentions?.users,audience)&&same([...body.content.matchAll(/<@(\d+)>/g)].map(x=>x[1]),audience)&&
     !/@everyone|@here|<@&|bring water/.test(JSON.stringify(body))&&body.content.includes('<t:'+time+':')&&
     /reconfirm|RSVP again/i.test(body.content)&&JSON.stringify(body).includes(id)&&body.nonce&&body.enforce_nonce===true;
 };
 env.DISCORD_BOT_TOKEN='moves416';
 env.EVENT_DISCORD_DELIVERY='on';
 try{
   await db.batch(ids.flatMap((who,i)=>[
     sql("INSERT INTO site_users(discord_id,username,first_login,last_login,checked_at) VALUES(?,'Raider',unixepoch(),unixepoch(),unixepoch())",who),
     sql('INSERT INTO members(discord_id) VALUES(?)',who),
     sql("INSERT INTO community_refs(discord_id,ref,created_at) VALUES(?1,?2,unixepoch())",who,'ref4'+who),
     sql(`INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid)
        VALUES(?1,?1,?2,'member',unixepoch(),unixepoch(),?3)`,'move raider '+i,who,'Player-87-0000416'+i)
   ]));
   await db.batch([event(raid),event(series,'series336:'),event(social,'community370:'),event(empty),event(staff,'','Staff preview'),
     signup(raid,yes,'yes','accepted'),signup(raid,maybe,'tentative'),signup(raid,bench,'yes','bench'),signup(raid,hidden),
     signup(raid,no,'no'),signup(raid,declined,'yes','declined'),signup(raid,denied),signup(raid,r.id),
     signup(raid,withdrawn,'no','declined'),signup(raid,blocked),
     sql('UPDATE community_event_signups SET decision_revision=1,decided_at=unixepoch() WHERE event_id=? AND discord_id=?',raid,withdrawn),
     ...captureWithdrawnHold335(env,raid,withdrawn,'move'+withdrawn),
     signup(series,yes),signup(social,yes),signup(staff,yes),
     sql(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
       VALUES(?1,'updated',?2,unixepoch(),json_array('raidVisibility382',0))`,raid,hidden)
   ]);
   for(const id of [social,empty,staff]){
     const moved=await edit(id,1,{startsAt:iso(later)});
     check('416 no move reminder for '+id,moved.status===200&&!(await queue(id)),moved.status);
   }
   const before=await replies(raid);
   const duration=await edit(raid,1,{durationMin:90});
   check('416 duration alone does not prompt reconfirmation',duration.status===200&&!await queue(raid),duration.status);
   const move=await edit(raid,2,{startsAt:iso(later)});
   const queued=await queue(raid);
   check('416 website time edit queues only this occurrence and keeps every response and decision',
     move.status===200&&!!queued&&!queued.includes(yes)&&await replies(raid)===before,move.status);
   const stale=await edit(raid,2,{startsAt:iso(start+7200)});
   check('416 stale edit cannot replace the queued change',stale.status===409&&await queue(raid)===queued,stale.status);
   for(const revision of [undefined,2]){
     const old=await answer(revision);
     check('416 old tab cannot accept an unseen time '+revision,old.status===409&&await replies(raid)===before,old.status);
   }
   const current=await answer(3);
   check('416 current answer reconfirms original signup',current.status===200&&
     await sql('SELECT rsvp_starts_at FROM community_event_signups WHERE event_id=? AND discord_id=?',raid,r.id).first('rsvp_starts_at')===later,current.status);
   await db.batch([signup(raid,late,'yes',null,later),sql('UPDATE site_users SET denied=1 WHERE discord_id=?',denied),
     sql(`INSERT INTO privacy_denial_markers(subject_key,denied_at,retain_until,reason)
       VALUES(?,unixepoch(),unixepoch()+31536000,'rejected_guild_application_or_membership')`,marker),
     // Defer unrelated normal event publication to isolate the move wake-up.
     db.prepare(`INSERT INTO site_settings(key,value,updated_at)
       SELECT 'event-check384:'||id,json_object('revision',revision,'after',starts_at),unixepoch()
       FROM community_events WHERE id GLOB 'move416*'`)]);
   // The earlier availability test leaves a pending first publication.
   // Temporarily close it so only the reminder can wake the dispatcher.
   const other=await db.prepare(`UPDATE community_events SET publication_closed=1
     WHERE title='Final poll raid' AND status='scheduled' AND publication_closed=0 RETURNING id`).all();
   const frozen=await replies(raid);
   try{
     check('416 cron wakes up for queued move',(await calendarSignals384(env,false))?.calendar===1);
     await distribute384(env);
     check('416 completed move returns the calendar to idle',(await calendarSignals384(env,false))?.calendar===0);
   }finally{
     for(const row of other.results)await sql('UPDATE community_events SET publication_closed=0 WHERE id=?',row.id).run();
   }
   await runMoves416(env);
   const first=await sent();
   check('416 one reminder for visible outstanding Yes, Tentative, No and bench only, excluding archived declines and denial markers',
     first.length===1&&correct(first[0],[yes,maybe,bench,no],raid,later)&&await replies(raid)===frozen,first);
   await sql('DELETE FROM privacy_denial_markers WHERE subject_key=?',marker).run();
   const known=await custody(raid);
   check('416 exact provider receipt is recorded',known?.state==='known'&&known.message_id==='800000000000416001',known);

   const [weekly]=await readCalendar219(env,o,series);
   const weeklyBefore=await replies(series),newDay=start+86400;
   const changed=await editGuildRaid330(env,o,weekly,o.deadline,{title:weekly.title,details:weekly.details,starts:iso(newDay),minutes:'60'});
   check('416 Discord date change queues its weekly occurrence without editing signups',changed&&!!await queue(series)&&await replies(series)===weeklyBefore);
   await sent('offline');
   await runMoves416(env);
   const pending=JSON.parse(await queue(series));
   check('416 temporary permission lookup failure defers before any claim or ping',
     pending?.attempt===1&&pending.due>Math.floor(Date.now()/1000)&&!await custody(series)&&(await sent()).length===1);
   await sql("UPDATE site_settings SET value=json_set(value,'$.due',unixepoch()-1) WHERE key='raid-move416:'||?",series).run();
   await sent('lost');
   await Promise.all([runMoves416(env),runMoves416(env)]);
   await sent('ok');
   await runMoves416(env);
   const lost=await sent();
   check('416 competing claims and a lost Discord receipt do not repeat a ping or change signups',
     lost.length===2&&correct(lost[1],[yes],series,newDay)&&await replies(series)===weeklyBefore,lost);
   const unknown=await custody(series);
   check('416 ambiguous POST remains unknown without a message pointer',unknown?.state==='unknown'&&unknown.message_id===null,unknown);

   await db.batch([event(cancelled),signup(cancelled,yes)]);
   const moveThenCancel=await edit(cancelled,1,{startsAt:iso(later)});
   const cancel=await api(officerCookie,'/events/cancel',{eventId:cancelled,revision:2},'POST',env);
   await runMoves416(env);
   check('416 cancellation silences a pending reminder',moveThenCancel.status===200&&cancel.status===200&&
     !await queue(cancelled)&&(await sent()).length===2);

   const twelve=ids.filter(id=>id!==denied);
   await db.batch([event(many),...twelve.map(id=>signup(many,id))]);
   const roster=await replies(many);
   const firstMove=await edit(many,1,{startsAt:iso(later)}),lastMove=await edit(many,2,{startsAt:iso(newDay)});
   check('416 two rapid edits collapse to the latest time',firstMove.status===200&&lastMove.status===200&&
     JSON.parse(await queue(many)).start===newDay);
   await runMoves416(env);
   check('416 one group per dispatch with a durable continuation',(await sent()).length===3&&!!await queue(many));
   await sent('wrong');
   await runMoves416(env);
   await sent('ok');
   await runMoves416(env);
   const pages=(await sent()).slice(2);
   check('416 each of twelve replies gets one mention across pages, for the final time only',
     pages.length===2&&correct(pages[0],twelve.slice(0,10),many,newDay)&&correct(pages[1],twelve.slice(10),many,newDay)&&
     pages[0].body.nonce!==pages[1].body.nonce&&!await queue(many)&&await replies(many)===roster,pages);
   const mismatch=await sql("SELECT state FROM privacy_provider_messages WHERE message_id=?",'800000000000416004').first('state');
   check('416 an unexpected provider mention is never marked delivered',mismatch==='unknown',mismatch);

   const demo='move416owner'.padEnd(22,'x'),self={...env,SITE_ADMINS:owner},nonce='self416'.padEnd(22,'z');
   const attempt=editor=>db.batch(queueMove416(self,demo,nonce,start,editor));
   await db.batch([event(demo,'','TEST ONLY · RSVP check'),signup(demo,owner),
     sql("INSERT OR IGNORE INTO community_refs(discord_id,ref,created_at) VALUES(?,'move416ownerref0000000',unixepoch())",owner),
     sql(`UPDATE community_events SET nonce=?1,created_by=?2,starts_at=?3,ends_at=?3+3600 WHERE id=?4`,nonce,owner,later,demo)]);
   await attempt(owner);
   check('416 owner test title alone cannot trigger a mention',!await queue(demo));
   await sql(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
     VALUES(?1,'updated',?2,unixepoch(),json_array('raidCard381',null,null,'organizer',?3))`,demo,owner,raidStaffPreview381).run();
   await attempt(o.id);
   check('416 owner self-test rejects other editors',!await queue(demo));
   await attempt(owner);
   await sent('owner');
   await runMoves416(self);
   await attempt(owner);
   await runMoves416(self);
   const demoPosts=(await sent('ok')).slice(4);
   check('416 isolated owner test sends once to only the owner',demoPosts.length===1&&correct(demoPosts[0],[owner],demo,later),demoPosts);
 }finally{
   env.DISCORD_BOT_TOKEN=token;
   env.EVENT_DISCORD_DELIVERY=delivery;
   await db.batch([db.prepare("DELETE FROM site_settings WHERE key GLOB '*:move416*'"),
     sql('DELETE FROM privacy_denial_markers WHERE subject_key=?',marker),
     db.prepare("DELETE FROM privacy_provider_messages WHERE operation_id GLOB 'raid-move416:move416*'"),
     db.prepare("DELETE FROM privacy_provider_messages WHERE operation_id GLOB 'raid-test416:move416*'"),
     db.prepare("DELETE FROM community_refs WHERE ref='move416ownerref0000000'"),
     ...['community_event_changes','community_event_signups','community_events'].map(table=>
       db.prepare("DELETE FROM "+table+" WHERE "+(table==='community_events'?'id':'event_id')+" GLOB 'move416*'")),
     ...['community_refs','characters','members','site_users'].map(table=>db.prepare("DELETE FROM "+table+" WHERE discord_id GLOB '800000000000417*'"))
   ]);
 }
}
