/** One bounded group per signed calendar continuation. Only the original
 * RSVP writer can answer for the new time. Never mirror a Discord reaction,
 * poll reply, unaccepted invitation or legacy import into this audience. */
import type {Env} from './env';
import {now} from './db';
import {sign} from './site-core';
import {siteMemberLink} from './site-return';
import {autoAuthority384} from './event-scope384';
import {moveAudience416} from './event-announce384';
import {discordCommandOwner225} from './discord-command-owner225';
import {movePrefix416,moveReady416,moveScope416,testScope416} from './raid-move-queue416';
import {eventTitle388} from './event-description387';
import {discordWindow397} from './raid-server-time394';
import {currentRaidSource416} from './forever-raid-account';
import {eventParticipantSql226} from './guild-event-owner226';
import {enabled384,visibilityEnabled382} from './raid-visibility382';
import {cutoffSql332} from './raid-signup-deadline332';
import {discord,ownMessage,knownRefusal,exactContent,exactComponents,type ActionRow} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_CHANNEL as channel,VERIFY_APP_ID as bot} from './forever-discord';
import {PRIVACY_REPLAY,privacyProviderCustodyDatabase,privacyGenerationExpressionFenceSql,privacySubjectKey} from './privacy-serving-authority';

type Job={test:number;move:string;start:number;previous:number;due:number;cursor:string;attempt:number};
type Date416={id:string;actor:string;g:string|null;revision:number;title:string;ends:number;open:number};
type Answer={id:string;ref:string;g:string|null;nonce:string};
const batchSize=10;
const snow=/^[1-9]\d{16,19}$/,token=/^[\w-]{22}$/;

const eligible=(env:Env)=>`s.event_id=e.id AND s.rsvp_starts_at<>e.starts_at
 AND s.status IN ('yes','tentative','no') AND s.decision IS NOT 'declined'
 AND NOT EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND h.actor=s.discord_id
  AND h.fields->>0='guildSeatHold335' AND h.fields->>1=s.decision_revision
  AND h.fields->>2=s.rsvp_starts_at AND h.fields->>3='declined')
 AND ${enabled384('s.discord_id')} AND ${eventParticipantSql226(env,'s.discord_id')}
 AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')`;

// Discord's explicit users allowlist is separate from the visible text.
// Store a pointer only to this exact bot post. Never replay a lost receipt.
async function send(env:Env,e:Date416,job:Job,users:string[],operation:string,subjects:string,nonce:string){
 const content='🗓️ **'+eventTitle388(e.title)+' has moved**\n'+discordWindow397(job.start,e.ends)+
   '\nLast scheduled for <t:'+job.previous+':F>. Your earlier signup is saved. **Please RSVP again** for the new time, even if you can still attend.\n'+
   users.map(id=>'<@'+id+'>').join(' ');
 const components:ActionRow[]=[{type:1,components:[{type:2,style:5,label:'Review and RSVP',
   url:siteMemberLink('olympus.roachcouncil.com','community/calendar/'+e.id)}]}];
 return deliverMemberNotice417(env,channel,users,operation,subjects,nonce,content,components);
}

/** Both types of notification require the exact allowlist and a durable,
 * single-use custody claim before POST. Never resend an uncertain result. */
export async function deliverMemberNotice417(env:Env,channel:string,users:string[],operation:string,subjects:string,nonce:string,
 content:string,components:ActionRow[]){
 const payload={content,components,embeds:[],allowed_mentions:{parse:[],users},nonce,enforce_nonce:true};
 let state='unknown',pointer:string|null=null,matched=false;
 try{
   const r=await discord(env,'POST','/channels/'+channel+'/messages',payload),m=r.value;
   if(knownRefusal(r.status))state='refused';
   if(r.status===200&&ownMessage(m,{guild,channel,host:''},bot)&&
      (m.nonce==null||m.nonce===nonce)&&exactContent(m,content)&&exactComponents(m,components)){
     pointer=m.id;
     const mentions=m.mentions;
     matched=m.mention_everyone===false&&Array.isArray(m.mention_roles)&&!m.mention_roles.length&&
       Array.isArray(mentions)&&mentions.length===users.length&&users.every(id=>mentions.some(v=>v?.id===id));
     if(matched)state='known';
   }
 }catch{/* Never repeat a write whose outcome is uncertain. */}
 const saved=await privacyProviderCustodyDatabase(env).prepare(`UPDATE privacy_provider_messages
   SET state=?4,message_id=?5,updated_at=unixepoch(),cleanup_requested=MAX(cleanup_requested,
     EXISTS(SELECT 1 FROM json_each(?3) x WHERE NOT ${privacyGenerationExpressionFenceSql("x.value->>'id'","x.value->>'g'")}))
   WHERE operation_id=?1 AND channel_id=?2 AND purpose='event_publication' AND state='claimed'
    AND (subjects=?3 OR subjects='[]' AND cleanup_requested=1) AND message_id IS NULL`)
   .bind(operation,channel,subjects,state,pointer).run();
 return saved.meta.changes===1?state:'unknown';
}

export async function runMoves416(env:Env){
 if(!visibilityEnabled382(env)||env.EVENT_DISCORD_DELIVERY!=='on'||!env.DISCORD_BOT_TOKEN)return 'idle';
 const db=env.DB;
 const row=await db.prepare(`SELECT key,value FROM site_settings WHERE ${moveReady416} ORDER BY updated_at,key LIMIT 1`)
   .first<{key:string;value:string}>();
 if(!row)return 'idle';
 const {key,value}=row,id=key.slice(movePrefix416.length),job=JSON.parse(value) as Job;
 const same='key=?1 AND value=?2 AND updated_by IS NULL';
 const drop=async()=>{await db.prepare('DELETE FROM site_settings WHERE '+same).bind(key,value).run();return 'closed';};
 if(!token.test(id)||!token.test(job.move)||job.cursor!==''&&!token.test(job.cursor)||
   !Number.isSafeInteger(job.start)||!Number.isSafeInteger(job.previous)||job.start===job.previous)return drop();
 const active=`e.id=?1 AND e.starts_at=?2 AND ${job.test===1?testScope416:moveScope416}`;
 const e=await db.prepare(`SELECT e.id,e.revision,e.title,e.ends_at ends,e.created_by actor,p.generation g,
   ${cutoffSql332()}>unixepoch() AS open
   FROM community_events e LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by WHERE ${active}`)
   .bind(id,job.start).first<Date416>();
 if(!e||!snow.test(e.actor))return drop();
 const advance=(next:Job)=>db.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE ${same}`)
   .bind(key,value,JSON.stringify(next));
 const later=async()=>{
   await advance({...job,due:now()+Math.min(600,60*(job.attempt+1)),attempt:job.attempt+1}).run();
   return 'held';
 };
 if(!e.open)return later();
 // A new RSVP always records the current start, so it can never enter this
 // set. The stable opaque reference orders pages even if someone withdraws.
 const {results}=await db.prepare(`SELECT s.discord_id id,r.ref,p.generation g,s.write_nonce nonce
   FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
   JOIN community_refs r ON r.discord_id=s.discord_id LEFT JOIN privacy_subjects p ON p.subject_id=s.discord_id
   WHERE ${active} AND ${eligible(env)} AND r.ref>?3 ORDER BY r.ref LIMIT ${batchSize+1}`)
   .bind(id,job.start,job.cursor).all<Answer>();
 if(!results.length)return drop();
 const page=results.slice(0,batchSize),audience=moveAudience416(env);
 if(job.test===1){
   if(!discordCommandOwner225(env,e.actor,env.GUILD_ID)||results.length!==1||page[0]?.id!==e.actor)return drop();
   const server=await discord(env,'GET','/guilds/'+guild).catch(()=>null);
   const owner=server?.value as {id?:string;owner_id?:string}|null;
   if(server?.status!==200||owner?.id!==guild||owner?.owner_id!==e.actor)return later();
 }else if(!await autoAuthority384(env,{...e,community:false}).catch(()=>false))return later();
 const keys=await Promise.all(page.map(p=>privacySubjectKey(env,p.id)));
 const denied=new Set((await db.prepare(`SELECT subject_key FROM privacy_denial_markers
   WHERE subject_key IN (SELECT value FROM json_each(?1)) AND retain_until>unixepoch()`)
   .bind(JSON.stringify(keys)).all<{subject_key:string}>()).results.map(r=>r.subject_key));
 const allowed:Answer[]=[];
 let unavailable=false;
 for(let i=0;i<page.length;i+=3){
   const checked=await Promise.all(page.slice(i,i+3).map(async (p,j)=>{
     if(denied.has(keys[i+j]!))return null;
     try{return snow.test(p.id)&&token.test(p.ref)&&token.test(p.nonce)&&await audience(p.id)&&await currentRaidSource416(env,p.id)?p:null;}
     catch{unavailable=true;return null;}
   }));
   for(const p of checked)if(p)allowed.push(p);
 }
 // No Discord write yet. Retry transient provider reads without skipping
 // anyone. Explicit absences and privacy exclusions do not block peers.
 if(unavailable)return later();
 const next={...job,cursor:page[page.length-1]!.ref,due:now(),attempt:0};
 const progress=results.length>batchSize?advance(next):db.prepare('DELETE FROM site_settings WHERE '+same).bind(key,value);
 if(!allowed.length){await progress.run();return 'unavailable';}
 const users=allowed.map(p=>p.id);
 const subjects=JSON.stringify([{id:e.actor,g:e.g},...allowed.filter(p=>p.id!==e.actor).map(({id,g})=>({id,g}))]);
 const nonce=(await sign(env.COOKIE_SECRET,'raid-move416',JSON.stringify([id,job.move,job.cursor]))).slice(0,22);
 const operation=job.test===1?'raid-test416:'+id:movePrefix416+id+':'+nonce;
 const blockers=JSON.stringify(await Promise.all([e.actor,...users].map(user=>privacySubjectKey(env,user))));
 // Guard the complete page again at the write boundary. An edit, Hide,
 // newer answer or privacy request cancels the entire unclaimed attempt.
 const guard=db.prepare(`INSERT INTO privacy_provider_messages
   (operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
   SELECT ?3,'event_publication',?4,?5,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
   FROM community_events e WHERE ${active} AND e.created_by=?6 AND e.revision=?7 AND e.title=?8 AND e.ends_at=?9
    AND ${cutoffSql332()}>unixepoch() AND ${privacyGenerationExpressionFenceSql('?6','?10')}
    AND EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=?6 AND u.in_server=1 AND u.denied=0)
    AND NOT EXISTS(SELECT 1 FROM members b WHERE b.discord_id=?6 AND b.banned=1)
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?6 AND j.state<>'complete')
    AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key IN (SELECT value FROM json_each(?11)) AND retain_until>unixepoch())
    AND EXISTS(SELECT 1 FROM site_settings WHERE key=?12 AND value=?13 AND updated_by IS NULL)
    AND (SELECT count(*) FROM json_each(?14) x JOIN community_event_signups s
       ON s.event_id=e.id AND s.discord_id=x.value->>'id' AND s.write_nonce=x.value->>'nonce'
       WHERE ${eligible(env)} AND ${privacyGenerationExpressionFenceSql('s.discord_id',"x.value->>'g'")})=json_array_length(?14)
    ON CONFLICT DO NOTHING`).bind(id,job.start,operation,subjects,channel,e.actor,e.revision,e.title,e.ends,e.g,blockers,key,value,JSON.stringify(allowed));
 const [claimed,moved]=await db.batch([guard,results.length>batchSize?
   db.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE ${same} AND changes()=1`).bind(key,value,JSON.stringify(next)):
   db.prepare(`DELETE FROM site_settings WHERE ${same} AND changes()=1`).bind(key,value)]);
 if(claimed.meta.changes!==1||moved.meta.changes!==1){await later();return 'raced';}
 return send(env,e,job,users,operation,subjects,nonce);
}
