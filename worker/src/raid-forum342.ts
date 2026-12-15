/** Explicit consent for one guild event, or a signed rule on a guild series.
 * No synthetic session, personal data in the timer or private charter posting.
 * A durable claim is terminal for posting, including a crash after the claim. */
import type {Env} from './env';
import {alertQueue370} from './raid-alerts370';
import {now} from './db';
import {sign} from './site-core';
import {randomToken,communityFeatures} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_SIGNUPS} from './forever-discord';
import {guildActorBatch219,guildActorFence219,guildStaffNow219,guildOrganizerMemberNow219,type GuildActor219} from './guild-command-authority219';
import {discordMemberFenceSql} from './discord-member-fence219';
import {discordCommandOwner225} from './discord-command-owner225';
import {cutoffSql332} from './raid-signup-deadline332';
import {forumIdle348,forumDefaultsSql348} from './raid-preferences348';
import {forumPreview342,sendForum342,type ForumEvent342} from './raid-forum-provider342';

const prefix='raid-forum342:',idPattern=/^[A-Za-z0-9_-]{22}$/,snow=/^[1-9][0-9]{16,19}$/;
type Source=ForumEvent342&{status:string;cutoff:number;retain:number;closed:number;actor:string;birth:string;version:number;generation:string|null};
type Identity=Pick<Source,'actor'|'birth'|'version'|'generation'>;
type State='none'|'queued'|'stale'|'claimed'|'posted'|'unknown'|'refused';
type Entry={state:State;due:number;nonce:string;revision:number;starts:number;token:string;proof:string;retain:number;threadId?:string;messageId?:string;series?:string;seal?:string};
type Operation={action:'forumPreview'|'forumSchedule'|'forumCancel';due?:number;token?:string};
type View={state:State;paired?:boolean;due?:number;url?:string;token:string;name:string;content:string};
export class ForumInput342 extends Error {}
const closed=()=>new Error('Reopen the current raid as its original organizer in Olympus Forever.');
export const forumEnabled342=(env:Env)=>env.EVENT_DISCORD_DELIVERY==='on'&&communityFeatures(env).has('events')&&destination(env)?.guild===OLYMPUS_FOREVER_ID;
const eventSql=`SELECT e.id,e.title,e.revision,e.starts_at,e.duration_min,e.status,e.publication_closed closed,
  ${cutoffSql332()} cutoff,e.retain_until retain,e.created_by actor,u.account_incarnation birth,u.session_version version,p.generation
  FROM community_events e JOIN site_users u ON u.discord_id=e.created_by LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
  WHERE e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()`;
const pending=(e:Source)=>e.status==='scheduled'&&!e.closed&&e.starts_at>now()&&e.cutoff>now();
const parse=(s:string):Entry=>{
 const v=JSON.parse(s);
 if(!v||!['none','queued','stale','claimed','posted','unknown','refused'].includes(v.state)||
    ![v.due,v.starts,v.revision,v.retain].every(Number.isSafeInteger)||!idPattern.test(v.nonce)||
    typeof v.token!=='string'||typeof v.proof!=='string')throw closed();
 return v;
};
const consent=(env:Env,id:string,x:Identity,v:Entry)=>sign(env.COOKIE_SECRET,'raid-forum342',
 JSON.stringify([id,x.actor,x.birth,x.generation,x.version,v.revision,v.starts,v.due,v.nonce,v.token,
   ...(v.series===undefined?[]:[v.series,v.seal])]));
const payload=(env:Env,e:ForumEvent342&{retain:number})=>sign(env.COOKIE_SECRET,'raid-forum-payload342',
  JSON.stringify([e.id,e.revision,e.starts_at,e.retain,FOREVER_RAID_SIGNUPS,forumPreview342(e)]));
export const forumPayload342=payload;
const eligible=(e:Source,q:Entry)=>pending(e)&&q.revision===e.revision&&q.starts===e.starts_at&&q.retain===e.retain&&
 q.due<e.cutoff&&q.due<=e.starts_at-300&&now()-q.due<1800;
const approved=async(env:Env,e:Source,q:Entry)=>{
 try{return q.token===await payload(env,e)&&q.proof===await consent(env,e.id,e,q);}
 catch{return false;}
};
export {approved as forumApproval349};
const stillValid=async(env:Env,e:Source,q:Entry)=>eligible(e,q)&&await approved(env,e,q);

// Rebuild the signed content from the current database row, never from a
// client-supplied event or a previous preview. Only return a status and, for
// a valid queue, its approved time. No receipt IDs, proofs or actor details.
export type ForumSnapshot344=Source&{signup:string|null;activeRule:number};
export async function forumReceipt344(env:Env,e:ForumSnapshot344,historical=false):Promise<
  {state:Exclude<State,'queued'>|'damaged'|'window'|'late'}|{state:'queued';due:number}>{
 if(e.signup===null)return {state:'none'};
 let q:Entry;
 try{q=parse(e.signup);}catch{return {state:'damaged'};}
 if(q.state!=='queued'&&q.state!=='posted')return {state:q.state};
 if(!e.actor||!e.birth||!Number.isSafeInteger(e.version)||q.revision!==e.revision||
    q.starts!==e.starts_at||q.retain!==e.retain||q.due<=0||q.due>e.starts_at-300)return {state:'stale'};
 const recorded=historical&&e.starts_at<=now()&&q.state==='posted';
 if(!recorded&&(!pending(e)||q.due>=e.cutoff))return {state:'window'};
 if(q.state==='posted'){
   // The timer's lateness limit applies to new deliveries, not a retained post.
   return {state:q.due<=now()&&typeof q.threadId==='string'&&snow.test(q.threadId)&&
      q.threadId===q.messageId&&await approved(env,e,q)?'posted':'stale'};
 }
 if(q.due<=now()-1800)return {state:'late'};
 if(q.threadId!==undefined||q.messageId!==undefined||q.series!==undefined&&!e.activeRule||
    !await stillValid(env,e,q))return {state:'stale'};
 return {state:'queued',due:q.due};
}
// A connected source owns the signup post until the organizer explicitly
// disconnects it. A malformed pairing is held as well, including at dispatch.
const noPair349=`NOT EXISTS(SELECT 1 FROM site_settings pair WHERE pair.key='raid-tools343:transfer:'||?1
  AND CASE WHEN json_valid(pair.value) THEN json_extract(pair.value,'$.data') IS NOT '' ELSE 1 END)`;
const whereEvent=(ownerIndex:number)=>`EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND e.created_by=?${ownerIndex}
  AND e.revision=?2 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()`;
const future=` AND ${noPair349} AND e.status='scheduled' AND e.publication_closed=0 AND e.starts_at>=?3+300 AND ${cutoffSql332()}>MAX(unixepoch(),?3))`;

export async function forumOperation342(env:Env,a:GuildActor219,id:string,rev:number,body:Operation):Promise<View>{
 if(!forumEnabled342(env)||a.guild!==OLYMPUS_FOREVER_ID||!idPattern.test(id)||!await guildStaffNow219(env,a))throw closed();
 const key=prefix+id,db=env.DB;
 const [events,records]=await guildActorBatch219(env,a,[db.prepare(eventSql).bind(id),db.prepare(
   `SELECT (SELECT value FROM site_settings WHERE key=?2) value,NOT ${noPair349} AS paired`).bind(id,key)]);
 const record=records?.results[0] as {value:string|null;paired:number}|undefined;
 if(!record)throw closed();
 const paired=!!record.paired;
 const e=events!.results[0] as Source|undefined;
 if(!e||e.actor!==a.id||e.revision!==rev||e.birth!==a.birth||e.version!==a.version||e.generation!==a.generation)throw closed();
 const raw=record.value;
 const prior=raw===null?null:parse(raw);
 const state:State=prior?.state==='queued'&&(paired||!await stillValid(env,e,prior))?'stale':prior?.state??'none';
 let preview;
 try{preview=forumPreview342(e);}catch(err){
   if(state==='none')throw new ForumInput342('Use a plain raid title without mentions for a forum post.');
   preview={name:'',content:''}; // An edited title must never strand an earlier cancellation.
 }
 const due=body.due;
 if(paired&&state==='none'&&(due!==undefined||body.action==='forumSchedule'))
   throw new ForumInput342('This date is paired with Raid-Helper. Keep the original signup open for personal confirmation.');
 if(state==='none'&&due!==undefined&&(!Number.isSafeInteger(due)||due<now()+300||due>e.starts_at-300||due>=e.cutoff||!pending(e)))
   throw new ForumInput342('Choose a time at least five minutes from now, before signup closes and at least five minutes before the raid.');
 if(prior&&prior.state!=='none'&&prior.revision!==rev)preview={name:'',content:''};
 const confirm=(current:string|null,time:number|null)=>sign(env.COOKIE_SECRET,'raid-forum-confirm342',
   JSON.stringify([a.id,a.birth,a.generation,a.version,id,rev,FOREVER_RAID_SIGNUPS,preview,current,time]));
 const token=await confirm(raw,state==='none'?due??null:null);
 const url=prior?.state==='posted'&&prior.threadId===prior.messageId&&snow.test(prior.threadId??'')?
   'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+prior.threadId+'/'+prior.messageId:undefined;
 if(body.action==='forumPreview')return {...preview,state,...(paired?{paired:true}:{}),token,url,due:state==='none'?due:prior?.due};
 if(token!==body.token)throw closed();
 const guard=guildActorFence219(env,a,4);
 let entry:Entry;
 if(body.action==='forumCancel'&&prior&&(state==='queued'||state==='stale')){
   // Keep a tombstone until expiry so an old confirmation cannot re-arm a cancelled timer.
   entry={...prior,state:'none',nonce:randomToken(),token:'',proof:'',retain:e.retain};
 }else if(body.action==='forumSchedule'&&state==='none'&&due!==undefined&&Number.isSafeInteger(due)&&due>=now()+300&&
           due<=e.starts_at-300&&due<e.cutoff&&pending(e)){
   entry={state:'queued',revision:rev,starts:e.starts_at,due,nonce:randomToken(),token:await payload(env,e),proof:'',retain:e.retain};
   entry.proof=await consent(env,id,e,entry);
 }else throw Error('Choose an open raid. Leave at least five minutes before publication and before the raid. Post before signup closes.');
 const schedule=entry.state==='queued';
 const test=schedule?future+' AND ?3>=unixepoch()+300':') AND ?3>=0';
 const [changed]=await guildActorBatch219(env,a,[db.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT ?5,?6,unixepoch() WHERE ${guard} AND ${whereEvent(4)}${test}
   AND (SELECT value FROM site_settings WHERE key=?5) IS ?7
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,updated_by=NULL WHERE site_settings.value=?7`)
   .bind(id,rev,entry.due,a.id,key,JSON.stringify(entry),raw)]);
 if(changed?.meta.changes!==1)throw closed();
 return {...preview,token:await confirm(JSON.stringify(entry),null),state:entry.state,...(schedule?{due:entry.due}:{})};
}

/** Called only inside a signed series advance. Bind to the new occurrence's
 * random nonce in the same D1 batch, so a losing advance cannot queue anything.
 * Never replace an existing receipt, including a cancelled or uncertain send. */
export async function queueSeriesPost343(env:Env,e:ForumEvent342&Identity&{retain:number},nonce:string,
  series:string,seal:string,due:number){
 const row:Entry={state:'queued',starts:e.starts_at,revision:e.revision,due,retain:e.retain,nonce:randomToken(),
   series,seal,token:await payload(env,e),proof:''};
 row.proof=await consent(env,e.id,e,row);
 return env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT ?1,?2,unixepoch() WHERE EXISTS (SELECT 1 FROM community_events e WHERE e.id=?3 AND e.nonce=?4
     AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.publication_closed=0
     AND ?5>=unixepoch()+300 AND e.starts_at>=?5+300 AND ${cutoffSql332()}>?5)
     AND EXISTS (SELECT 1 FROM site_settings WHERE key=?6 AND json_extract(value,'$.publication.seal')=?7)
   ON CONFLICT DO NOTHING`).bind(prefix+e.id,JSON.stringify(row),e.id,nonce,due,'raid-series336:'+series,seal);
}

// Shared with the single existing signed five-minute hint. Expiry also runs
// for a cancelled or uncertain delivery. Neither the hint nor expiry can post.
export const forumDue342=`key GLOB 'raid-forum342:*' AND CASE WHEN json_valid(value) THEN
  (json_extract(value,'$.state')='queued' AND json_extract(value,'$.due')<=unixepoch())
  OR json_extract(value,'$.retain')<=unixepoch() END`;
export async function advanceForum342(env:Env){
 if(!forumEnabled342(env))return 'disabled';
 const db=env.DB;
 const raw=await db.prepare('SELECT key,value FROM site_settings WHERE '+forumDue342+' ORDER BY updated_at,key LIMIT 1').first<{key:string;value:string}>();
 if(!raw)return 'idle';
 const id=raw.key.slice(prefix.length);
 const cas=async(old:string,next:Entry)=>db.prepare('UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?2')
   .bind(raw.key,old,JSON.stringify(next)).run();
 let entry:Entry;
 try{entry=parse(raw.value);}catch{
   // A damaged pointer is not permission to repost. Retain it in place and
   // take it out of the due index so unrelated dates keep moving.
   await db.prepare(`UPDATE site_settings SET value=json_set(value,'$.state','damaged','$.retain',NULL),
     updated_at=unixepoch() WHERE key=?1 AND value=?2`).bind(raw.key,raw.value).run();
   return 'held';
 }
 if(entry.retain<=now()){
   // A rescheduled event can outlive its first retention deadline. Keep the
   // terminal receipt in that case, but remove this row from the due queue.
   await db.batch([
     db.prepare('DELETE FROM site_settings WHERE key=?1 AND value=?2 AND NOT EXISTS(SELECT 1 FROM community_events WHERE id=?3 AND retain_until>unixepoch())')
      .bind(raw.key,raw.value,id),
     db.prepare(`UPDATE site_settings SET value=json_set(value,'$.retain',(SELECT retain_until FROM community_events WHERE id=?3),
       '$.state',CASE WHEN json_extract(value,'$.state')='queued' THEN 'stale' ELSE json_extract(value,'$.state') END),
       updated_at=unixepoch() WHERE key=?1 AND value=?2 AND EXISTS(SELECT 1 FROM community_events WHERE id=?3 AND retain_until>unixepoch())`)
      .bind(raw.key,raw.value,id)
   ]);
   return 'expired';
 }
 if(entry.state!=='queued'||entry.due>now())return 'idle';
 const e=await db.prepare(eventSql).bind(id).first<Source>();
 if(!idPattern.test(id)||!e||!await stillValid(env,e,entry)||!await guildOrganizerMemberNow219(env,e.actor,OLYMPUS_FOREVER_ID)){
   await cas(raw.value,{...entry,state:'stale'});return 'stale';
 }
 const claimed:Entry={...entry,state:'claimed'},wire=JSON.stringify(claimed);
 const fence=discordMemberFenceSql(4,e.generation,e.birth,discordCommandOwner225(env,e.actor,env.GUILD_ID));
 // A changed, stopped or held rule must invalidate an automatic post even
 // between the durable claim and the last preflight before the Discord write.
 const publication=entry.series===undefined?'1':`EXISTS(SELECT 1 FROM site_settings s
   WHERE s.key='raid-series336:'||json_extract(?7,'$.series') AND json_valid(s.value)
     AND json_extract(s.value,'$.publication.seal')=json_extract(?7,'$.seal')
     AND json_extract(s.value,'$.status')='active')`;
 const guard=`${publication} AND ${fence} AND EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=?4 AND u.session_version=?5)
   AND unixepoch() BETWEEN ?3 AND ?3+1799 AND ${whereEvent(4)}${future}`;
 const args=[id,e.revision,entry.due,e.actor,e.version,raw.key] as const;
 const claim=await db.prepare(`UPDATE site_settings SET value=?8,updated_at=unixepoch()
   WHERE key=?6 AND value=?7 AND ${guard}`).bind(...args,raw.value,wire).run();
 if(!claim.meta.changes){await cas(raw.value,{...entry,state:'stale'});return 'held';}
 const recheck=async()=>{
   if(!await guildOrganizerMemberNow219(env,e.actor,OLYMPUS_FOREVER_ID))return null;
   // Read the current archive interval in the final authorization snapshot.
   const row=await db.prepare(`SELECT ${forumDefaultsSql348} AS settings FROM site_settings WHERE key=?6 AND value=?7 AND ${guard}`).bind(...args,wire).first<{settings:string|null}>();
   return row?{idle:forumIdle348(row.settings)}:null;
 };
 // No catch-and-retry. A lost settlement leaves the claim blocking further attempts.
 const result=await sendForum342(env,e,recheck).catch(()=>({state:'unknown' as const}));
 if(result.state==='posted'){
   if(result.threadId&&result.threadId===result.messageId&&snow.test(result.threadId)&&
      await guildOrganizerMemberNow219(env,e.actor,OLYMPUS_FOREVER_ID).catch(()=>false)){
     const receipt=JSON.stringify({...claimed,...result});
     const mark=db.prepare(`UPDATE site_settings SET value=?8,updated_at=unixepoch()
       WHERE key=?6 AND value=?7 AND ${guard}`).bind(...args,wire,receipt);
     const alerts=alertQueue370(env,id,receipt);
     const saved=alerts.length?(await db.batch([mark,...alerts]))[0]!:await mark.run();
     if(saved.meta.changes===1)return 'posted';
   }
   await cas(wire,{...claimed,...result,state:'unknown'});return 'unknown';
 }
 await cas(wire,{...claimed,...result});
 return result.state;
}

// A reaction source must be the signed post for this exact guild raid.
// Keep it usable during the raid, even after the RSVP deadline.
export async function reactionPost348(env:Env,id:string,revision:number){
 if(!forumEnabled342(env)||!idPattern.test(id))return null;
 const s=await env.DB.prepare('SELECT * FROM ('+eventSql+') LEFT JOIN site_settings t ON t.key=?2 WHERE NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=?1)')
   .bind(id,prefix+id).first<Source&{value:string|null}>();
 if(!s?.value||s.status!=='scheduled'||s.closed||s.revision!==revision||s.starts_at+s.duration_min*60<=now())return null;
 const q=parse(s.value);
 if(q.state!=='posted'||q.revision!==revision||q.starts!==s.starts_at||q.retain!==s.retain||
    q.due<=0||q.due>now()||q.due>s.starts_at-300||!q.threadId||!snow.test(q.threadId)||q.threadId!==q.messageId||
    !await approved(env,s,q))return null;
 return {thread:q.threadId,event:{id:s.id,title:s.title,revision:s.revision,starts_at:s.starts_at,duration_min:s.duration_min}};
}

export async function forumButton342(env:Env,id:string,rev:number,thread:string,message:string){
 if(!forumEnabled342(env)||!idPattern.test(id)||!snow.test(thread)||thread!==message)return false;
 const record=await env.DB.prepare(`SELECT s.value FROM site_settings s JOIN community_events e ON s.key=?1||e.id
   WHERE e.id=?2 AND e.revision=?3 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
   AND e.status='scheduled' AND e.publication_closed=0 AND e.starts_at>unixepoch()`).bind(prefix,id,rev).first<{value:string}>();
 if(!record)return false;
 const q=parse(record.value);
 return q.state==='posted'&&q.revision===rev&&q.retain>now()&&q.threadId===thread&&q.messageId===message;
}
