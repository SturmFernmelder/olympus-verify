import {createCalendar219,rsvpCalendar219} from '../src/guild-calendar219';
import {advanceSeries336,configureSeries336,seriesView336} from '../src/raid-series336';
import {assistant373} from '../src/raid-assistants373';
import {communityScopedEraseStatements} from '../src/community-data-registry';
import {metadataFields219} from '../src/guild-calendar-metadata219';
import {ownEventChangeStatements} from '../src/community-events';
import {preparePrivacyHistory,finishPrivacyHistory} from '../src/privacy-access-history';
import {raidMetaHistory381} from '../src/raid-meta381';
import {FOREVER_RAID_CHANNEL,FOREVER_RAID_SIGNUPS} from '../src/forever-discord';
import {checkWebGroups376} from './raid_web_groups376_runtime.mjs';
import {checkWebOffers374} from './raid_web_offers374_runtime.mjs';
import {checkVisibility382} from './raid_visibility382_runtime.mjs';

async function checkCardHistory381(env,check,other,owner,now){
 const db=env.DB,lead='800000000000381299',room='800000000000381298',post='1581033163721805924';
 const card=['raidCard381','Web planner',room,'contact',post];
 const shape=v=>metadataFields219(JSON.stringify(v));
 check('a private card copy exposes one field name for each supported channel and source',
   ['/raid hub','/raid schedule','/event create','/raid create','/event schedule','Web planner','Discord planner']
     .every(source=>['',FOREVER_RAID_CHANNEL,FOREVER_RAID_SIGNUPS,post].every(target=>
       shape(['raidCard381',source,room,'contact',target])?.join()==='raidCard'))&&
   shape(['raidCard381','Web planner','','organizer',''])?.join()==='raidCard');
 check('malformed card and lead history fails closed without leaking an identifier',
   [['raidLead381',lead],['raidCard381'],card.slice(0,4),[...card,lead],...[
     [1,'/other'],[1,1],[2,123],[2,'12345'],[2,post],[3,'staff'],[4,lead],[4,null],
   ].map(([key,value])=>card.map((part,i)=>i===key?value:part))].every(v=>shape(v)===null)&&
   metadataFields219('[ "raidLead381" ]')===null&&metadataFields219(JSON.stringify(card)+' ')===null);
 // Use the same journal writer and privacy history projector as the Worker.
 // This private fixture date has no subscribers or delivery operations.
 const {nonce}=await db.prepare('SELECT nonce FROM community_events WHERE id=?').bind(other.id).first();
 const original=await db.prepare("SELECT fields FROM community_event_changes WHERE event_id=? AND actor=? AND action='updated'")
   .bind(other.id,owner.id).first();
 check('a newly scheduled date carries exportable organizer metadata',metadataFields219(original?.fields)?.join()==='raidCard');
 await db.batch([
   db.prepare("DELETE FROM community_event_changes WHERE event_id=? AND actor=? AND fields=?").bind(other.id,owner.id,original.fields),
   ...raidMetaHistory381(env,other.id,owner.id,now,nonce,{source:card[1],channelId:room,postId:post,leaderId:lead})
 ]);
 const copy=async subject=>{
   const g={subject,purpose:'own_export',expiresAt:now+600,generation:'a'.repeat(32),state:'active',revision:1};
   const prepared=await preparePrivacyHistory(env,g,'eventChanges',null);
   const [counts,rows]=await db.batch(prepared.statements);
   // Other planner tests use the organizer account too. Check just this fixture's records.
   const own=rows.results.filter(r=>r.event_id===other.id&&r.action==='updated');
   if(subject===lead)return (await finishPrivacyHistory(env,g,'eventChanges',prepared,now,counts.results[0],rows.results)).entries;
   return own.map(r=>prepared.definition.project(r,now));
 };
 const organizerCopy=await copy(owner.id),leadCopy=await copy(lead);
 const labels=rows=>rows.flatMap(r=>r.changedFieldNames).join();
 const encoded=JSON.stringify([organizerCopy,leadCopy]);
 check('D1 organizer and cohost history retains the assignments without recording private routes in the export',
   labels(organizerCopy)==='raidCard'&&labels(leadCopy)==='raidLeaderAssigned,raidAssistantGranted'&&
   [room,post,lead,owner.id,card[1]].every(value=>!encoded.includes(value)));
 await db.batch(communityScopedEraseStatements(env,lead,['events']));
 const scrubbed=await db.prepare("SELECT COUNT(*) n FROM community_event_changes WHERE event_id=? AND actor IS NULL AND fields='[]'").bind(other.id).first();
 check('the account eraser clears both the dated leader and their delegated grant',
   scrubbed.n===2&&!(await copy(lead)).length);
}

export async function checkWebAssistants373(env,check,api,creator,member,owner,assistant,post){
 const db=env.DB,now=Math.floor(Date.now()/1000),day=86400;
 const make=(title,offset)=>createCalendar219(env,owner,{title,starts:new Date((now+offset)*1000).toISOString(),minutes:90,capacity:10});
 const raid=await make('Website delegation',day),other=await make('Separate website date',2*day);
 const requests=(operation,version=0,target=assistant.id,cookie=creator,event=raid)=>post(cookie,
   {action:'assistants373',event:event.id,revision:event.revision,operation,version,target});
 const get=(cookie,id,local=env)=>api(cookie,'/event?id='+id,null,'GET',local);
 const write=(route,body,local=env)=>api(member,route,body,'POST',local);
 const pending={...env,DISCORD_BOT_TOKEN:['synthetic','schedule370','pending'].join('-')};
 let key,child;
 try{
   await rsvpCalendar219(env,owner,raid.id,raid.revision,'healer');
   const initial=await get(creator,raid.id),review=await requests('review');
   if(review.status!==200)throw Error('Assistant review '+review.status+' '+review.data.error+' '+review.data.message);
   check('only the current raid creator can preview an assistant, without an implicit grant',
     initial.data.event.canDelegate===true&&review.data.candidate.id===assistant.id&&review.data.assistants.length===0&&
     !(await get(member,raid.id)).data.event.canManage&&(await requests('grant',0,owner.id)).status>=400);
   const assigned=await requests('grant'),version=assigned.data.version;
   if(assigned.status!==200)throw Error('Assistant grant '+assigned.status+' '+assigned.data.error);
   const [own,foreign,blocked]=await Promise.all([get(member,raid.id),get(member,other.id),get(member,raid.id,pending)]);
   const row=own.data.signups[0];
   check('only the assigned date exposes assistant seat controls and never permits redelegation',
     assigned.data.assistants[0]?.id===assistant.id&&version>0&&own.data.event.canManage&&!own.data.event.canDelegate&&row?.ref&&
     !foreign.data.event.canManage&&!blocked.data.event?.canManage&&!blocked.data.signups?.some(r=>r.ref)&&
     (await requests('grant',version,owner.id,member)).status>=400&&(await requests('list',version,assistant.id,member)).status>=400);
   const decide=(id,revision,local=env)=>write('/events/decide',{eventId:id,entries:[{ref:row.ref,revision,decision:'accepted'}]},local);
   check('assigned assistant can preview the announcement and decide a real signup only on this date',
     (await api(member,'/events/discord?eventId='+raid.id,null,'GET',env)).status===200&&
     (await api(member,'/events/discord?eventId='+other.id,null,'GET',env)).status===403&&
     (await decide(other.id,0)).status===403&&(await decide(raid.id,0,pending)).status===403&&
     (await decide(raid.id,0)).data.results?.[0]?.result==='ok'&&
     !!await db.prepare("SELECT 1 FROM community_event_signups WHERE event_id=? AND decision='accepted' AND decided_by=?").bind(raid.id,assistant.id).first());
   const offered=(await get(member,raid.id)).data,raider=(await get(creator,raid.id)).data;
   check('a delegated organizer sees the new offer, but only the applicant can answer it',
     offered.event.isRaid===true&&offered.event.myOffer===null&&offered.signups[0]?.offer?.revision===1&&
     raider.event.myOffer?.revision===1&&raider.event.myOffer.deadline===offered.signups[0].offer.deadline&&
     raider.signups[0].status==='tentative'&&raider.signups[0].raidRole==='healer');
   await configureSeries336(env,owner,raid.id,raid.revision,0,{zone:'UTC',weeks:1,wall:new Date((now+3*day)*1000).toISOString().slice(0,16)});
   key=(await seriesView336(env,owner,raid.id)).raw.key;
   const created=await advanceSeries336(env);
   child=(await seriesView336(env,owner,raid.id)).s.anchor;
   check('new weekly occurrence inherits exactly the assigned assistant and no signup',
      created==='created'&&child!==raid.id&&await assistant373(env,assistant.id,child)&&!(await get(member,child)).data.signups.length);
   check('stale removal fails and approved revocation invalidates saved controls without changing any seats',
      (await requests('revoke',0)).status===409&&(await requests('revoke',version)).data.assistants.length===0&&
      (await decide(raid.id,1)).status===403&&!(await get(member,raid.id)).data.event.canManage&&
      (await write('/events/cancel',{eventId:raid.id,revision:raid.revision})).status===403);
   check('revoked assistants no longer see the individual seat deadline', (await get(member,raid.id)).data.signups[0].offer===null);
   const [,history]=await db.batch(ownEventChangeStatements(env,assistant.id,null));
   const ownChanges=history.results.filter(r=>r.event_id===raid.id).map(r=>metadataFields219(r.fields)?.[0]);
   check('the private event change projection recognizes only the exact grant and revocation records',
     ownChanges.join(',')==='raidAssistantGranted,raidAssistantRevoked'&&
     [[],[true],['1'],[2],[null],[1,owner.id]].every(rest=>metadataFields219(JSON.stringify(['raidAssistant373',...rest]))===null));
   const modified=await write('/events/update',{eventId:child,revision:1,durationMin:120});
   check('only the delegated occurrence can be edited and cancelled',
      modified.data.event?.durationMin===120&&(await write('/events/cancel',{eventId:child,revision:2})).data.event?.status==='cancelled');
   const list=await requests('list');
   await requests('grant',list.data.version);
   await db.prepare('UPDATE community_events SET starts_at=unixepoch()-60,ends_at=unixepoch()+5340 WHERE id=?').bind(raid.id).run();
   const roster=await api(member,'/event/attendance?id='+raid.id,null,'GET',env);
   const attendance=await write('/attendance/record',{eventId:raid.id,entries:[{ref:row.ref,state:'present',revision:0}]});
   check('current assistant can record attendance after the start, with actual actor attribution',
     roster.status===200&&attendance.data.results?.[0]?.result==='ok'&&
     !!await db.prepare('SELECT 1 FROM community_event_attendance WHERE event_id=? AND recorded_by=?').bind(raid.id,assistant.id).first());
   const erased='800000000000373299';
   const beforeErase=(await requests('list')).data.version;
   const journal=await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?) RETURNING id")
      .bind(raid.id,erased,JSON.stringify(['raidAssistant373',1])).first();
   const marker=await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),?) RETURNING id")
      .bind(raid.id,erased,JSON.stringify(['raidOffer374',1,raid.starts_at])).first();
   await db.batch(communityScopedEraseStatements(env,erased,['events']));
   const afterErase=(await requests('list')).data.version;
   check('erasure preserves the delegation high-water mark and rejects a previously valid form',
     afterErase>=journal.id&&afterErase>beforeErase&&(await requests('revoke',beforeErase)).status===409);
   check('the registered event eraser removes the assistant account and delegation markers without affecting the other lead',
     !!await db.prepare("SELECT 1 FROM community_event_changes WHERE id=? AND actor IS NULL AND fields='[]'").bind(journal.id).first()&&
     await assistant373(env,assistant.id,raid.id));
   check('the registered event eraser clears any retained offer receipts for this account',
     !!await db.prepare("SELECT 1 FROM community_event_changes WHERE id=? AND actor IS NULL AND fields='[]'").bind(marker.id).first());
   await checkCardHistory381(env,check,other,owner,now);
 }finally{
   if(key)await db.prepare('DELETE FROM site_settings WHERE key=?').bind(key).run();
   await db.batch(['community_event_attendance','community_event_signups','community_event_changes','community_events']
     .map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+' IN (?,?,?)').bind(raid.id,other.id,child??'')));
 }
 await checkWebOffers374(env,check,api,creator,member,owner,assistant,post);
 await checkWebGroups376(env,check,api,creator,member,owner,assistant,post);
 await checkVisibility382(env,check,api,creator,member,owner,assistant);
}
