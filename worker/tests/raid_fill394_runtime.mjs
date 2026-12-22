import {captureGuildActor219} from '../src/guild-command-authority219';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';
import {OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_CHANNEL as channel} from '../src/forever-discord';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {tools343} from '../src/raid-ops343';
import {eventNoticeExpiry384} from '../src/event-announce384';
import {serverTime394} from '../src/raid-server-time394';
import {countingD1} from './d1_statement_budget.mjs';
import {advanceForum342,forumOperation342,forumButton342} from '../src/raid-forum342';
import {sign} from '../src/site-core';
import {noticeChannel358} from '../src/raid-approval358';

export async function checkFill394(raw,setup,provider,officer){
 const checks=[],check=(ok,label)=>{if(!ok)throw Error(label);checks.push(label);};
 const meter=countingD1(raw),env=await setup(meter.native),db=env.DB,at=Math.floor(Date.now()/1000);
 env.SITE_ADMINS=officer;
 env.CANONICAL_RANKS233=JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:env.GUILD_ID,
   ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))});
 const sql=(q,...v)=>db.prepare(q).bind(...v);
 await provider('reset');
 await db.batch([sql('INSERT INTO site_users(discord_id,first_login,last_login) VALUES(?,0,0)',officer),
   sql('INSERT INTO members(discord_id) VALUES(?)',officer),
   sql("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at) VALUES('sun','Sun',?,'member',1,2)",officer)]);
 const a=await captureGuildActor219(env,{type:2,data:{name:'raid'},guild_id:guild,member:{user:{id:officer}}},at,at);
 const page=tools343.findIndex(t=>t.key==='fill394')+1;
 const key=id=>'raid-fill-in394:'+id;
 const make=async(name,{offset=3600,kind='',title='Hyjal',status='scheduled',closed=0,created=1790000000}={})=>{
   const id=name.padEnd(22,'z');
   await sql(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,status,publication_closed)
     VALUES(?1,?2,?3,'private notes',?4,90,?4+5400,?5,?6,?6,?4+2597400,?7,?8)`,id,kind+id,title,at+offset,officer,created,status,closed).run();
   return id;
 };
 const click=async(id,value='view',directory=false)=>{
   const action=directory?'raidops':value==='view'?'opsview':'opschoose';
   const custom_id=['r222',officer,a.deadline,action,id,1,directory?1:page].join(':');
   const answer=await raidHub222(env,a,{type:3,guild_id:guild,member:{user:{id:officer}},
     data:{custom_id,component_type:action==='opschoose'?3:2,values:[value]}});
   assertGuildAnswer219(answer);
   return {text:answer.embeds[0].description,buttons:answer.components.flatMap(r=>r.components)};
 };
 const preview=async(id,role='preview:1')=>(await click(id,role)).buttons.find(b=>b.type===3)?.options.find(o=>o.value.startsWith('send:'))?.value;
 const shown=async id=>(await click(id,'view',true)).buttons.some(b=>b.label==='Find raid fill-ins');
 const raid=await make('rush',{title:'Hyjal @everyone @here <@'+officer+'>'}),next=await make('active',{offset:-120,kind:'series336:'});
 const staff=await make('staff'),privateDate=await make('team');
 // Even a private occurrence whose op_id looks public remains ineligible.
 await db.batch([
   sql(`INSERT INTO raid_teams316(id,leader_id,leader_birth,leader_guid,name,philosophy,schedule,timezone,loot,expectations,needs,status,capacity)
    VALUES('private',?,?,'fixture','Private','','','UTC','','','','forming',10)`,officer,a.birth),
   sql(`INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,
     assembly_minutes,preparation,charter_revision,loot,expectations) VALUES(?,'private','a',0,'h','Team raid','UTC',1,0,'',1,'','')`,privateDate)
 ]);
 await sql("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?)",
   staff,officer,JSON.stringify(['raidCard381','Web planner','','organizer','1581033163721805924'])).run();
 const targeted=await make('targeted414');
 await sql("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,NULL,'updated',unixepoch(),?)",
   targeted,JSON.stringify(['raidTargeted414'])).run();
 for(const id of [staff,privateDate,targeted,await make('event',{kind:'community370:'}),await make('oldEvent',{kind:'legacy:'}),
   await make('cancel',{status:'cancelled'}),await make('closed',{closed:1}),await make('far',{offset:86460}),
   await make('ended',{offset:-6000}),await make('pilot',{title:'BWL PILOT'}),await make('test',{title:'Test run'})]){
   check(!await shown(id)&&!await preview(id),'Fill-in control hidden and direct preview held for '+id.replace(/z+$/,''));
 }
 const pending=await make('unpublished',{created:1797529800});
 check(!await preview(pending),'A first automatic announcement still due cannot race a manual fill-in.');
 await sql(`INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
   VALUES(?,'event_publication','[]',?,'known',unixepoch(),unixepoch(),unixepoch()+31622400)`,'event-announce384:'+pending,channel).run();
 check(!await preview(pending),'A recent first announcement starts the ten-minute cooldown for the same date.');
 const roles=(await click(raid)).buttons[0].options;
 const send=await preview(raid,roles.find(r=>r.label==='Healer').value),other=await preview(next);
 check(await shown(raid)&&!!send&&!!other&&!(await provider()).length,'Upcoming and active raids have private previews with no automatic send.');
 const changed=await make('changed'),stale=await preview(changed);
 await sql("UPDATE community_events SET status='cancelled' WHERE id=?",changed).run();
 await click(changed,stale);
 await click(next,send);await click(raid,send.replace('send:1','send:2'));await click(raid,send.replace(/:\d{10}:/,':'+(at-1)+':'));
 env.SITE_ADMINS='';
 await click(raid,send);
 env.SITE_ADMINS=officer;
 await provider('denied');await click(raid,send);
 await provider('quarantine');await click(raid,send);
 check(!(await provider()).length&&!await sql('SELECT 1 FROM site_settings WHERE key=?',key(raid)).first(),
   'Cancellation, a different raid, tampered role or expiry, lost authority, missing permission and quarantine spend no claim.');
 await sql(`INSERT INTO community_event_signups(event_id,discord_id,status,raid_role,rsvp_starts_at,updated_at,decision,decision_revision,write_nonce)
    VALUES(?,?,'yes','damage',?,unixepoch(),'accepted',1,?)`,raid,officer,at+3600,'x'.repeat(22)).run();
 const roster=async()=>JSON.stringify(await sql('SELECT * FROM community_event_signups WHERE event_id=?',raid).first());
 const before=await roster();
 await Promise.all([click(raid,send),click(raid,send)]);
 const writes=await provider(),body=writes[0]?.body;
 check(writes.length===1&&writes[0].channel===channel&&writes[0].method==='POST'&&body.enforce_nonce&&body.nonce==='fi'+raid&&
   body.allowed_mentions.parse.join()==='everyone'&&body.content.match(/@/g)?.length===1&&body.content.includes('Healer')&&
   body.content.includes(serverTime394(at+3600))&&body.content.includes('<t:'+(at+3600)+':F>')&&body.components[0].components[0].url.endsWith(raid)&&
   !JSON.stringify(body).includes(officer)&&!JSON.stringify(body).includes('private notes')&&await roster()===before,
   'Racing confirmations produce one bounded mention with local and server times, no private notes, and identical RSVP.');
 check((await click(raid,send)).text.includes('confirmed')&&(await click(next,other)).text.includes('ten minutes')&&(await provider()).length===1,
   'Replays show the known result and a second raid waits for the channel cooldown.');
 await sql('UPDATE privacy_provider_messages SET created_at=created_at-610,retain_until=retain_until-610 WHERE operation_id=?',key(raid)).run();
 await provider('lost');
 meter.start();
 const lost=await click(next,other),physical=meter.stop();
 check(physical.length>0&&physical.length<100,'Fill-in confirmation used '+physical.length+' physical statements on the local fixture.');
 check(lost.text.includes('unconfirmed')&&(await click(next,other)).text.includes('unconfirmed')&&(await provider()).length===2&&
   !!await sql("SELECT 1 FROM privacy_provider_messages WHERE operation_id=? AND state='unknown' AND message_id IS NULL",key(next)).first(),
   'A lost provider answer keeps unknown custody and cannot send again.');
 await sql('UPDATE community_events SET retain_until=unixepoch()-1 WHERE id=?',raid).run();
 await eventNoticeExpiry384(env);
 check(!!await sql("SELECT 1 FROM privacy_provider_messages WHERE operation_id=? AND state='known' AND cleanup_requested=1 AND message_id=?",
   key(raid),writes[0].id).first(),'The known fill-in pointer enters the existing expiry and erasure path.');
 // Check the actual nested starter payload and both publication paths against
 // the same dates and actor used for the manual fill-in exclusions above.
 const forum=async mode=>(await fetch('https://discord.com/__fixture/raid-forum342',{
   method:'POST',body:JSON.stringify({mode})})).json();
 Object.assign(env,{DISCORD_BOT_TOKEN:'synthetic-signup-deadline',CHANNEL_NOTICES:noticeChannel358,PRIVACY_ERASURE_ENABLED:'true'});
 await forum('theme');
 for(const id of [targeted,await make('ordinary414')]){
   const due=at+900,quiet=id===targeted;
   const {token}=await forumOperation342(env,a,id,1,{action:'forumPreview',due},quiet);
   await forumOperation342(env,a,id,1,{action:'forumSchedule',due,token},quiet);
   const k='raid-forum342:'+id;
   const entry=JSON.parse(await sql('SELECT value FROM site_settings WHERE key=?',k).first('value'));
   entry.due=Math.floor(Date.now()/1000)-1;
   entry.proof=await sign(env.COOKIE_SECRET,'raid-forum342',
     JSON.stringify([id,a.id,a.birth,a.generation,a.version,entry.revision,entry.starts,entry.due,entry.nonce,entry.token]));
   await sql('UPDATE site_settings SET value=? WHERE key=?',JSON.stringify(entry),k).run();
   const posted=await advanceForum342(env),msg=(await forum()).message;
   const alert=await sql('SELECT 1 FROM site_settings WHERE key=?','raid-alert370:'+id).first();
   check(posted==='posted'&&msg.flags===(quiet?4096:undefined)&&!msg.allowed_mentions.parse.length&&
     msg.components.length===3&&await forumButton342(env,id,1,msg.id,msg.id)&&!!alert===!quiet,
     quiet?'Targeted forum card keeps signup controls, suppresses push notifications and skips the alert queue.':
       'Ordinary forum card keeps its signup controls and opt-in alert queue.');
 }
 return checks;
}
