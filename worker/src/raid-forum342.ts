import {movedRaid416} from './raid-move-queue416';
/** Explicit consent for one guild event, or a signed rule on a guild series.
 * No synthetic session, personal data in the timer or private charter posting.
 * A durable claim is terminal for posting, including a crash after the claim. */
import type {Env} from './env';
import {raidSnapshot382} from './raid-snapshot382';
import {setupRaidIcons382} from './raid-icons382';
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
import {clearRoster382,editStarter375,type CardDisplay375,forumPreview342,forumDisplay388,copySeal388,matchesCopy397,sendForum342,type ForumEvent342} from './raid-forum-provider342';
import {autoKind384,autoScope384,autoAuthority384,noTransfer384} from './event-scope384';
import {raidStaffPreview381} from './guild-calendar-metadata219';
import {privacyAccountIncarnationLiteralFenceSql,privacyGenerationLiteralFenceSql} from './privacy-serving-authority';
import {creatorVisible386} from './event-creator386';
import {isTargeted414} from './raid-targeted-marker414';

const prefix='raid-forum342:',idPattern=/^[A-Za-z0-9_-]{22}$/,snow=/^[1-9][0-9]{16,19}$/;
type Source=ForumEvent342&{status:string;cutoff:number;retain:number;closed:number;actor:string;birth:string;version:number;generation:string|null};
type Identity=Pick<Source,'actor'|'birth'|'version'|'generation'>;
type State='none'|'queued'|'stale'|'claimed'|'posted'|'unknown'|'refused';
type Entry={state:State;due:number;nonce:string;revision:number;starts:number;token:string;proof:string;retain:number;threadId?:string;messageId?:string;series?:string;seal?:string;display375?:CardDisplay375;refreshAfter?:number;refreshPending?:Entry;roster382?:string;clearSeal382?:string;checked382?:number;generation382?:number;marker382?:number;copy388?:string;ct388?:true;calendar417?:true};
type Operation={action:'forumPreview'|'forumSchedule'|'forumCancel';due?:number;token?:string};
type View={state:State;paired?:boolean;refreshing?:boolean;readOnly?:true;due?:number;url?:string;token:string;name:string;content:string};
export class ForumInput342 extends Error {}
const closed=()=>new Error('Reopen the current raid as its original organizer in Olympus Forever.');
export const forumEnabled342=(env:Env)=>env.EVENT_DISCORD_DELIVERY==='on'&&communityFeatures(env).has('events')&&destination(env)?.guild===OLYMPUS_FOREVER_ID;
// The same public calendar and creator policy as Discord Events. Repeat
// the check with the exact text in the last D1 guard before sending.
const publicDetails388=()=>`CASE WHEN (e.op_id=e.id OR e.op_id GLOB 'series336:*')
  AND e.status='scheduled' AND e.publication_closed=0 AND ${autoKind384}
  AND ${noTransfer384} AND ${creatorVisible386('e')} THEN e.details END`;
const eventSql=()=>`SELECT e.id,e.title,e.revision,e.starts_at,e.duration_min,e.status,e.publication_closed closed,${publicDetails388()} publicDetails388,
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
   ...(v.series===undefined?[]:[v.series,v.seal]),...(v.display375?[v.display375,v.threadId]:[]),
   ...(v.calendar417===true?['calendar417']:[])]));
const payload=(env:Env,e:ForumEvent342&{retain:number})=>sign(env.COOKIE_SECRET,'raid-forum-payload342',
  JSON.stringify([e.id,e.revision,e.starts_at,e.retain,FOREVER_RAID_SIGNUPS,forumPreview342(e)]));
export const forumPayload342=payload;
// The organizer reviews the public thread alongside the event. Only the
// winning creation nonce can authorize it. No historical scan or upsert:
// a replay cannot resurrect a cancelled, delivered or uncertain post.
export const publicRaid417=(title:string,post?:string|null)=>post!==raidStaffPreview381&&
 !/(?:^|[^a-z0-9])(?:test|pilot)(?:$|[^a-z0-9])|staff preview/i.test(title);
export async function calendarForum417(env:Env,e:ForumEvent342&Identity&{retain:number},nonce:string,post?:string|null){
 if(!forumEnabled342(env)||!publicRaid417(e.title,post))return [];
 const due=now();
 if(e.starts_at<due+300)throw new ForumInput342('Allow at least five minutes before the raid for the signup thread.');
 let token:string;
 try{token=await payload(env,e);}catch{throw new ForumInput342('Use a plain raid title without mentions.');}
 const row:Entry={calendar417:true,state:'queued',revision:e.revision,starts:e.starts_at,due,nonce:randomToken(),
   token,proof:'',retain:e.retain};
 row.proof=await consent(env,e.id,e,row);
 return [env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT ?1,?2,unixepoch() FROM community_events e WHERE e.id=?3 AND e.nonce=?4 AND e.op_id=e.id
     AND ${autoScope384} AND ${noTransfer384} AND NOT ${isTargeted414('e')}
   ON CONFLICT DO NOTHING`).bind(prefix+e.id,JSON.stringify(row),e.id,nonce)];
}

// A Forever leader may schedule their own public raid without staff access
// to other people's dates. Only a signed calendar timer uses this authority.
const forumAuthority417=(env:Env,e:Source,q:Entry)=>q.calendar417===true?
 autoAuthority384(env,{...e,community:false}):guildOrganizerMemberNow219(env,e.actor,OLYMPUS_FOREVER_ID);
const forumFence417=(env:Env,e:Source,q:Entry)=>q.calendar417!==true?
 discordMemberFenceSql(4,e.generation,e.birth,discordCommandOwner225(env,e.actor,env.GUILD_ID)):
 `(EXISTS(SELECT 1 FROM site_users fu WHERE fu.discord_id=?4 AND fu.denied=0 AND fu.in_server=1
     AND ${privacyAccountIncarnationLiteralFenceSql('fu.account_incarnation',e.birth)}
     AND ${privacyGenerationLiteralFenceSql('fu.discord_id',e.generation)})
   AND NOT EXISTS(SELECT 1 FROM members fm WHERE fm.discord_id=?4 AND fm.banned=1)
   AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs fj WHERE fj.subject_id=?4 AND fj.state<>'complete')
   AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND e.op_id=e.id AND ${autoKind384}
     AND NOT ${isTargeted414('e')}))`;
// Calendar signups are due immediately. More than six simultaneous dates
// can span the old 30-minute window at one thread per sweep. Only a signed,
// never-claimed calendar row may catch up while signups are still open.
const timerOpen417=(q:Entry)=>q.calendar417===true||now()-q.due<1800;
const eligible=(e:Source,q:Entry)=>pending(e)&&q.revision===e.revision&&q.starts===e.starts_at&&q.retain===e.retain&&
 q.due<e.cutoff&&q.due<=e.starts_at-300&&timerOpen417(q);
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
 if(!timerOpen417(q))return {state:'late'};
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

// .414 can schedule many dates in quick succession. One thread is delivered
// per five-minute tick, with a 30-minute late limit. Reserve separate slots
// for this batch, without delaying any existing thread or changing its proof.
const queuedDue414=`SELECT json_extract(value,'$.due') due FROM site_settings
 WHERE key GLOB 'raid-forum342:*' AND CASE WHEN json_valid(value) THEN json_extract(value,'$.state')='queued' END`;
export async function targetedForumSlot414(env:Env){
 const at=now(),gap=360;
 const rows=await env.DB.prepare(`SELECT due FROM (${queuedDue414}) WHERE due BETWEEN ?1 AND ?2 ORDER BY due LIMIT 64`)
   .bind(at,at+6*3600).all<{due:number}>();
 let due=at+gap;
 for(const r of rows.results){
   if(r.due>=due+gap)break;
   due=Math.max(due,r.due+gap);
 }
 return due;
}
export async function forumOperation342(env:Env,a:GuildActor219,id:string,rev:number,body:Operation,targeted414=false):Promise<View>{
 if(!forumEnabled342(env)||a.guild!==OLYMPUS_FOREVER_ID||!idPattern.test(id))throw closed();
 const readOnly=!await guildStaffNow219(env,a);
 if(readOnly&&(body.action!=='forumPreview'||body.due!==undefined||targeted414))throw closed();
 const key=prefix+id,db=env.DB;
 const [events,records]=await guildActorBatch219(env,a,[db.prepare(eventSql()).bind(id),db.prepare(
   `SELECT (SELECT value FROM site_settings WHERE key=?2) value,NOT ${noPair349} AS paired`).bind(id,key)]);
 const record=records?.results[0] as {value:string|null;paired:number}|undefined;
 if(!record)throw closed();
 const paired=!!record.paired;
 const e=events!.results[0] as Source|undefined;
 if(!e||e.actor!==a.id||e.revision!==rev||e.birth!==a.birth||e.version!==a.version||e.generation!==a.generation)throw closed();
 const raw=record.value;
 const prior=raw===null?null:parse(raw);
 // A scheduling-only lead can see the receipt for their own automatic thread.
 // Never provide a manual post token or a control to cancel it.
 if(readOnly&&(!prior?.calendar417||!await forumAuthority417(env,e,prior)))throw closed();
 const state:State=prior?.state==='queued'&&(paired||!await stillValid(env,e,prior))?'stale':prior?.state??'none';
 // A replay may observe a cancellation. It must never spend the old owner's
 // authorization on a second timer, even if its status now reads "none".
 if(targeted414&&prior)return {name:'',content:'',state,token:'',due:prior.due};
 let preview;
 try{preview=forumDisplay388(e);}catch(err){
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
 const refreshing=prior&&((prior.state==='posted'&&(prior.refreshPending||prior.revision!==rev||
    (prior.display375??'open')!==(e.status==='cancelled'?'cancelled':e.cutoff<=now()?'closed':'open')))||
    (prior.state==='queued'&&prior.revision<rev&&timerOpen417(prior)&&pending(e)&&prior.due<e.cutoff));
 if(body.action==='forumPreview')return {...preview,state,...(paired?{paired:true}:{}),...(refreshing?{refreshing:true}:{}),
   ...(readOnly?{token:'',readOnly:true as const}:{token}),url,due:state==='none'?due:prior?.due};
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
 const paced=targeted414?` AND ${isTargeted414('e')}`:'';
 const slot=targeted414?` AND NOT EXISTS(SELECT 1 FROM (${queuedDue414}) WHERE abs(due-?3)<360)`:'';
 const test=schedule?paced+future+' AND ?3>=unixepoch()+300'+slot:') AND ?3>=0';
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
  (json_extract(value,'$.state')='queued' AND json_extract(value,'$.due')<=unixepoch()
    AND COALESCE(json_extract(value,'$.refreshAfter'),0)<=unixepoch()
    AND NOT EXISTS(SELECT 1 FROM community_events p
      WHERE site_settings.key='raid-forum342:'||p.id AND p.status='scheduled'
        AND p.revision>json_extract(site_settings.value,'$.revision')
        AND (json_extract(site_settings.value,'$.due')>unixepoch()-1800
          OR (json_extract(site_settings.value,'$.calendar417')=1 AND p.starts_at>unixepoch()
            AND p.publication_closed=0 AND ${cutoffSql332('p')}>unixepoch()))))
  OR json_extract(value,'$.retain')<=unixepoch() END`;
export async function advanceForum342(env:Env){
 if(!forumEnabled342(env))return 'disabled';
 const db=env.DB;
 // Prioritize limited-window timers, then the closest calendar date.
 const raw=await db.prepare(`SELECT key,value FROM site_settings WHERE ${forumDue342}
   ORDER BY CASE WHEN json_extract(value,'$.calendar417')=1 THEN json_extract(value,'$.starts') ELSE 0 END,
   updated_at,key LIMIT 1`).first<{key:string;value:string}>();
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
 const e=await db.prepare(eventSql()).bind(id).first<Source>();
 // An edit may land between selection and this read. Leave a valid
 // timer for the refresh lane instead of burning its only publication.
 if(e&&pending(e)&&e.revision>entry.revision&&timerOpen417(entry))return 'held';
 if(!idPattern.test(id)||entry.threadId||entry.messageId||entry.refreshPending||entry.display375||
     !e||!await stillValid(env,e,entry)||!await forumAuthority417(env,e,entry)){
   await cas(raw.value,{...entry,state:'stale'});return 'stale';
 }
 const claimed:Entry={...entry,state:'claimed'},wire=JSON.stringify(claimed);
 const fence=forumFence417(env,e,entry);
 // A changed, stopped or held rule must invalidate an automatic post even
 // between the durable claim and the last preflight before the Discord write.
 const publication=entry.series===undefined?'1':`EXISTS(SELECT 1 FROM site_settings s
   WHERE s.key='raid-series336:'||json_extract(?7,'$.series') AND json_valid(s.value)
     AND json_extract(s.value,'$.publication.seal')=json_extract(?7,'$.seal')
     AND json_extract(s.value,'$.status')='active')`;
 const guard=`${publication} AND ${fence} AND EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=?4 AND u.session_version=?5)
   AND unixepoch()>=?3 ${entry.calendar417===true?'':'AND unixepoch()<?3+1800'} AND ${whereEvent(4)}${future}`;
 const args=[id,e.revision,entry.due,e.actor,e.version,raw.key] as const;
 const claim=await db.prepare(`UPDATE site_settings SET value=?8,updated_at=unixepoch()
   WHERE key=?6 AND value=?7 AND ${guard}`).bind(...args,raw.value,wire).run();
 if(!claim.meta.changes){await cas(raw.value,{...entry,state:'stale'});return 'held';}
 const recheck=async()=>{
   if(!await forumAuthority417(env,e,entry))return null;
   // Read the current archive interval in the final authorization snapshot.
   const row=await db.prepare(`SELECT ${forumDefaultsSql348} AS settings,
     (SELECT (${isTargeted414('e')} OR ${movedRaid416}) FROM community_events e WHERE e.id=?1) targeted
     FROM site_settings WHERE key=?6 AND value=?7 AND ${guard}`).bind(...args,wire).first<{settings:string|null;targeted:number}>();
   return row?{idle:forumIdle348(row.settings),targeted:row.targeted===1}:null;
 };
 // No catch-and-retry. A lost settlement leaves the claim blocking further attempts.
 const result=await sendForum342(env,e,recheck).catch(()=>({state:'unknown' as const}));
 if(result.state==='posted'){
   if(result.threadId&&result.threadId===result.messageId&&snow.test(result.threadId)&&
      await forumAuthority417(env,e,entry).catch(()=>false)){
     const posted:Entry={...claimed,...result,ct388:true};
     const receipt=JSON.stringify(posted);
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
 const s=await env.DB.prepare('SELECT * FROM ('+eventSql()+') LEFT JOIN site_settings t ON t.key=?2 WHERE NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=?1)')
   .bind(id,prefix+id).first<Source&{value:string|null}>();
 if(!s?.value||s.status!=='scheduled'||s.closed||s.revision!==revision||s.starts_at+s.duration_min*60<=now())return null;
 const q=parse(s.value);
 if(q.state!=='posted'||q.revision!==revision||q.starts!==s.starts_at||q.retain!==s.retain||
    q.due<=0||q.due>now()||q.due>s.starts_at-300||!q.threadId||!snow.test(q.threadId)||q.threadId!==q.messageId||
    !await approved(env,s,q))return null;
 if(q.copy388!==undefined&&!await matchesCopy397(env,s,q.threadId,q.display375,q.copy388))return null;
 return {thread:q.threadId,event:{id:s.id,title:s.title,revision:s.revision,starts_at:s.starts_at,duration_min:s.duration_min,display375:q.display375,roster382:q.roster382,
   ...(q.copy388?{publicDetails388:s.publicDetails388}:{})}};
}

export async function forumButton342(env:Env,id:string,rev:number,thread:string,message:string){
 if(!forumEnabled342(env)||!idPattern.test(id)||!snow.test(thread)||thread!==message)return false;
 const record=await env.DB.prepare(`SELECT s.value FROM site_settings s JOIN community_events e ON s.key=?1||e.id
   WHERE e.id=?2 AND e.revision=?3 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
   AND e.status='scheduled' AND e.publication_closed=0 AND e.starts_at>unixepoch()`).bind(prefix,id,rev).first<{value:string}>();
 if(!record)return false;
 const q=parse(record.value);
 return q.state==='posted'&&(!q.display375||q.display375==='open')&&q.revision===rev&&q.retain>now()&&q.threadId===thread&&q.messageId===message;
}

/** Owner, 15 Dec 2026. A calendar edit follows an already consented post.
 * One record per signed raid continuation. Never use this path to create a
 * thread, resend an alert, or rescue an uncertain original delivery. */
const cardMode375=`CASE WHEN e.status='cancelled' THEN 'cancelled'
  WHEN ${cutoffSql332()}<=unixepoch() THEN 'closed' ELSE 'open' END`;
const latestRoster382=`COALESCE((SELECT MAX(h.id) FROM community_event_changes h WHERE h.event_id=e.id
    AND h.action='updated' AND json_extract(h.fields,'$[0]') IN ('raidGroup376','raidVisibility382')),0)`;
const clearSeal382=(env:Env,id:string,x:Entry)=>sign(env.COOKIE_SECRET,'forum-roster-clear382',
 JSON.stringify([id,x.threadId,x.messageId,x.token,x.proof,x.nonce,x.starts,x.retain,x.revision,x.display375,x.roster382,
   ...(x.copy388?[x.copy388]:[])]));
const liveOwner382=`e.publication_closed=0 AND u.in_server=1 AND u.denied=0
    AND (p.subject_id IS NULL OR p.state='active')`;
const rosterPresent382=`CASE WHEN json_valid(f.value) THEN
      json_type(f.value,'$.copy388')='text' OR json_type(f.value,'$.refreshPending.copy388')='text' OR
      json_type(f.value,'$.roster382')='text' OR json_type(f.value,'$.refreshPending.roster382')='text' END`;
const refreshSource375=`FROM site_settings f JOIN community_events e ON f.key='raid-forum342:'||e.id
  LEFT JOIN site_users u ON u.discord_id=e.created_by LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
  WHERE f.key GLOB 'raid-forum342:*'
    AND ((e.starts_at>unixepoch() AND ${liveOwner382}) OR ${rosterPresent382})
    AND e.retain_until>unixepoch() AND (e.op_id=e.id OR e.op_id GLOB 'series336:*')
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    AND e.status IN ('scheduled','cancelled')`;
const refreshDue375=`${refreshSource375} AND CASE WHEN json_valid(f.value) THEN
  COALESCE(json_extract(f.value,'$.refreshAfter'),0)<=unixepoch()
  AND json_extract(f.value,'$.revision') BETWEEN 1 AND e.revision
  AND json_extract(f.value,'$.retain')>unixepoch()
  AND (CASE json_extract(f.value,'$.state')
    WHEN 'posted' THEN json_extract(f.value,'$.revision')<e.revision OR
      COALESCE(json_extract(f.value,'$.display375'),'open')<>${cardMode375}
      OR json_type(f.value,'$.refreshPending')='object'
      OR (e.status='scheduled' AND ${cardMode375}='open' AND (
        json_extract(f.value,'$.ct388') IS NOT 1 OR json_extract(f.value,'$.generation382') IS NOT e.signup_generation
        OR json_extract(f.value,'$.marker382') IS NOT ${latestRoster382}
        OR COALESCE(json_extract(f.value,'$.checked382'),0)<=unixepoch()-300))
    WHEN 'queued' THEN e.status='scheduled' AND json_extract(f.value,'$.revision')<e.revision
      AND (json_extract(f.value,'$.due')>unixepoch()-1800 OR json_extract(f.value,'$.calendar417')=1)
      AND ${cutoffSql332()}>unixepoch() END) END`;
export const forumRefreshDue375='EXISTS(SELECT 1 '+refreshDue375+')';
const queuedSeries375=`(json_extract(f.value,'$.series') IS NULL OR EXISTS(
  SELECT 1 FROM site_settings r WHERE r.key='raid-series336:'||json_extract(f.value,'$.series')
    AND CASE WHEN json_valid(r.value) THEN json_extract(r.value,'$.status')='active'
    AND json_extract(r.value,'$.publication.seal')=json_extract(f.value,'$.seal') END))`;
export async function advanceForumRefresh375(env:Env){
 if(!forumEnabled342(env))return 'disabled';
 const db=env.DB;
 const e=await db.prepare(`SELECT f.key,f.value,e.id,e.title,e.duration_min,e.revision,e.starts_at,e.retain_until retain,${publicDetails388()} publicDetails388,
   e.created_by actor,u.account_incarnation birth,u.session_version version,p.generation,e.status,e.publication_closed closed,
   ${cutoffSql332()} cutoff,${cardMode375} mode,COALESCE((${liveOwner382}),0) live382,e.signup_generation generation382,${latestRoster382} marker382 ${refreshDue375}
     ORDER BY CASE WHEN json_extract(f.value,'$.state')='queued' AND json_extract(f.value,'$.due')<=unixepoch()+300
       THEN json_extract(f.value,'$.due') ELSE 9007199254740991 END,
       -- An expired retry and periodic checks rotate by last attempt. Ranking
       -- every retry behind every periodic check can starve a reopened post.
       CASE WHEN json_type(f.value,'$.refreshAfter') IS NOT NULL THEN 2
         WHEN json_extract(f.value,'$.revision')<e.revision
         OR COALESCE(json_extract(f.value,'$.display375'),'open')<>${cardMode375}
         OR json_type(f.value,'$.refreshPending')='object' THEN 0
         WHEN json_extract(f.value,'$.marker382') IS NOT ${latestRoster382}
           OR json_extract(f.value,'$.generation382') IS NOT e.signup_generation THEN 1 ELSE 2 END,
       f.updated_at,f.key LIMIT 1`)
   .first<Source&{key:string;value:string;mode:CardDisplay375;live382:number;generation382:number;marker382:number}>();
 if(!e)return 'idle';
 let q:Entry;
 try{q=parse(e.value);}catch{
   // Keep the original pointer and skip a damaged record long enough to
   // process other edits. Never treat malformed metadata as a lost post.
   await db.prepare(`UPDATE site_settings SET value=json_set(value,'$.refreshAfter',unixepoch()+3600),
     updated_at=unixepoch() WHERE key=?1 AND value=?2`).bind(e.key,e.value).run();
   return 'held';
 }
 const queued=q.state==='queued';
 // Signed continuations can overlap. A temporary claim expires and a
 // competing date proceeds even if this post is locked or Discord is down.
 const retryAt=now()+180;
 let wire=JSON.stringify({...q,refreshAfter:retryAt});
 const claimed=await db.prepare(`UPDATE site_settings SET value=?3,updated_at=unixepoch()
   WHERE key=?1 AND value=?2`).bind(e.key,e.value,wire).run();
 if(!claimed.meta.changes)return 'raced';
 const original=async(x:Entry)=>idPattern.test(x.nonce)&&x.due>0&&x.starts>=x.due+300&&
   (x.display375===undefined||['open','closed','cancelled'].includes(x.display375))&&
   (x.series===undefined||typeof x.series==='string'&&typeof x.seal==='string')&&
   x.proof===await consent(env,e.id,e,x);
 if(!idPattern.test(e.id))return 'held';
 if(!e.live382||!snow.test(e.actor)||!await original(q)||
    !await forumAuthority417(env,e,q)){
   if(queued||!q.threadId||q.threadId!==q.messageId)return 'held';
   const sealed:Entry[]=[];
   for(const x of [q.refreshPending,q])if(x&&x.state==='posted'&&x.threadId===q.threadId&&x.messageId===q.threadId&&
      (x.roster382||x.copy388)&&x.clearSeal382===await clearSeal382(env,e.id,x))sealed.push(x);
   const seen=await clearRoster382(env,e.id,q.threadId,sealed,
     async(p,card)=>p.token===await payload(env,{...card,retain:p.retain}),
     async()=>!!await db.prepare('SELECT 1 FROM site_settings WHERE key=? AND value=? AND unixepoch()<?').bind(e.key,wire,retryAt).first());
   if(!seen)return 'held';
   const clean={...seen,checked382:now(),refreshAfter:now()+600};
   delete clean.refreshPending;
   delete clean.roster382;
   delete clean.copy388;
   delete clean.clearSeal382;
   return (await db.prepare('UPDATE site_settings SET value=?,updated_at=unixepoch() WHERE key=? AND value=?')
     .bind(JSON.stringify(clean),e.key,wire).run()).meta.changes?'redacted':'raced';
 }
 const fence=forumFence417(env,e,q);
 // Balance independent predicates under D1's expression depth limit. Keep
 // the projection check and all existing guards in the same atomic write.
 const guard=`EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND (${publicDetails388()}) IS ?15)
   AND EXISTS(SELECT 1 ${refreshSource375} AND (${liveOwner382}) AND (e.id=?1 AND f.value=?2 AND e.created_by=?4
   AND u.session_version=?5 AND e.revision=?6 AND e.starts_at=?7 AND e.duration_min=?8
   AND e.retain_until=?9 AND e.title=?10) AND ${cardMode375}=?11 AND (${fence}) AND ${noPair349}
   AND (e.signup_generation=?12 AND ${latestRoster382}=?13 AND unixepoch()<?14)
   ${queued?'AND '+queuedSeries375+' AND '+cutoffSql332()+'>MAX(unixepoch(),json_extract(f.value,\'$.due\'))':''})`;
 const args=()=>[e.id,wire,e.key,e.actor,e.version,e.revision,e.starts_at,e.duration_min,e.retain,e.title,e.mode,e.generation382,e.marker382,retryAt,e.publicDetails388??null];
 const save=async(next:Entry)=>{
   const json=JSON.stringify(next);
   const saved=await db.prepare(`UPDATE site_settings SET value=?16,updated_at=unixepoch()
     WHERE key=?3 AND value=?2 AND ${guard}`).bind(...args(),json).run();
   if(saved.meta.changes!==1)return false;
   wire=json;return true;
 };
 const next:Entry={...q,starts:e.starts_at,retain:e.retain,revision:e.revision,token:await payload(env,e)};
 delete next.refreshPending;
 delete next.refreshAfter;
 if(queued){
   if(q.threadId||q.messageId||q.display375||q.refreshPending||!eligible(e,next))return 'held';
   next.proof=await consent(env,e.id,e,next);
   return await save(next)?'queued':'raced';
 }
 if(!q.threadId||!snow.test(q.threadId)||q.threadId!==q.messageId||q.due>now()||q.due>e.starts_at-300)return 'held';
 // Keep the original signed calendar approval and artwork on
 // pure roster edits. The independent HMAC covers exactly the public fields.
 const keepOriginal=e.mode==='open'&&!q.display375&&e.revision===q.revision&&q.token===next.token;
 if(!keepOriginal)next.display375=e.mode;
 next.ct388=true;
 next.copy388=await copySeal388(env,e,q.threadId,next.display375);
 // Discord's 6000-character cap covers author, title, description and
 // all roster fields. Let the existing roster renderer summarize overflow.
 const snapshotNow=()=>raidSnapshot382(env,e.id,e.revision,next.copy388?4900:5200);
 if(e.mode==='open'&&(!q.checked382||q.checked382<now()-240))await setupRaidIcons382(env).catch(()=>undefined);
 const snapshot=e.mode==='open'?await snapshotNow():null;
 if(e.mode==='open'&&!snapshot)return 'held';
 next.checked382=now();
 next.generation382=e.generation382;
 next.marker382=e.marker382;
 if(snapshot)next.roster382=snapshot.digest;
 else delete next.roster382;
 if(snapshot&&q.ct388&&q.copy388===next.copy388&&q.roster382===snapshot.digest&&!q.refreshPending&&q.token===next.token&&
    q.revision===e.revision&&(q.display375??'open')==='open'){
   return await save(next)?'unchanged':'raced';
 }
 next.proof=await consent(env,e.id,e,next);
 const previous={...q};
 delete previous.refreshPending;
 delete previous.refreshAfter;
 const choices=[previous];
 const staged=q.refreshPending;
 if(staged){
   if(staged.state!=='posted'||staged.refreshPending||
      staged.threadId!==q.threadId||staged.messageId!==q.messageId||staged.nonce!==q.nonce||
      staged.revision<q.revision||staged.revision>e.revision||!await original(staged))return 'held';
   choices.push(staged);
 }
 const valid=async()=>await forumAuthority417(env,e,q);
 // Record both possible signed representations before the external effect.
 // A lost response plus another calendar edit must still be recoverable.
 const edited=await editStarter375(env,e,q.threadId,e.mode,choices,
   async(p,card)=>p.token===await payload(env,{...card,retain:p.retain}),
   async(observed,rich)=>{
     if(!await valid())return false;
     if(!rich)delete next.roster382;
     else if(!snapshot||(await snapshotNow())?.digest!==snapshot.digest)return false;
     if(rich||next.copy388)next.clearSeal382=await clearSeal382(env,e.id,next);
     else delete next.clearSeal382;
     return save({...observed,refreshPending:next,refreshAfter:retryAt});
   },
   async()=>await valid()&&!!await db.prepare('SELECT 1 WHERE ?3 IS NOT NULL AND '+guard).bind(...args()).first(),snapshot??undefined,keepOriginal);
 if(!edited||!await valid())return 'held';
 return await save(next)?'updated':'raced';
}
