/** Three approved existing listings only. No POST, cancellation, channel
 * message or participant API. Keep inherited native and transfer receipts
 * intact. A pending PATCH can be reconciled by exact readback only. */
import type {Env} from './env';
import {now} from './db';
import {sign,verify} from './site-core';
import {DISCORD_BOT_OWNER_225 as owner} from './discord-command-owner225';
import {OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_CHANNEL as channel,validForeverInstall} from './forever-discord';
import {discord,knownRefusal} from './community-event-delivery';
import {autoAuthority384,autoScope384} from './event-scope384';
import {creatorVisible386} from './event-creator386';
import {externalDescription387} from './event-description387';
import {forumEnabled342} from './raid-forum342';
import {privacySubjectKey,privacySubjectWritableSql} from './privacy-serving-authority';
import {eventsPath349,nativeBot349} from './raid-native349-provider';
import {links389,linkedDates389,isLinked389} from './raid-linked-config389';
import {linkedInventory390,exactLinked389,linkedResponse389,LinkedReadError389} from './raid-linked-provider389';

const prefix='raid-linked389:';
const enabled=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===channel&&forumEnabled342(env)&&!!env.DISCORD_BOT_TOKEN;
const concealed=()=>`(e.created_by IS NULL OR (e.created_by='${owner}' AND NOT ${creatorVisible386('e')}))`;
const due=()=>`FROM community_events e LEFT JOIN site_settings l ON l.key='${prefix}'||e.id
 WHERE e.id IN (${linkedDates389}) AND ((${autoScope384} AND e.created_by='${owner}') OR
  (e.retain_until>unixepoch() AND e.ends_at>unixepoch() AND CASE WHEN json_valid(l.value)
    THEN json_extract(l.value,'$.named')=1 END AND ${concealed()}))
 AND l.updated_by IS NULL AND (l.value IS NULL OR CASE WHEN json_valid(l.value) THEN
   json_extract(l.value,'$.after')<=unixepoch() OR
   (json_extract(l.value,'$.state')='synced' AND json_extract(l.value,'$.revision')<>e.revision) END)`;
const expired=`key GLOB '${prefix}*' AND NOT EXISTS(SELECT 1 FROM community_events ce
 WHERE ce.id=substr(site_settings.key,${prefix.length+1}) AND ce.retain_until>unixepoch())`;
export const linkedSignal389=()=>`(EXISTS(SELECT 1 ${due()}) OR EXISTS(SELECT 1 FROM site_settings WHERE ${expired}))`;

type Receipt={
 state:'synced'|'checking'|'pending'|'held';revision:number;after:number;nonce:string;
 native?:string;issuer?:string;venue?:string;digest?:string;pending?:string;reason?:string;named?:boolean;
};
const mac=(env:Env,id:string,data:unknown)=>sign(env.COOKIE_SECRET,'linked-projection389',JSON.stringify([guild,id,data]));
async function parse(env:Env,id:string,raw:string){
 const {seal,...q}=JSON.parse(raw);
 if(!isLinked389(id)||typeof seal!=='string'||!await verify(env.COOKIE_SECRET,'linked-receipt389',JSON.stringify([guild,id,q]),seal))
   throw Error('invalid_linked_receipt');
 return q as Receipt;
}
async function save(env:Env,id:string,old:string|null,q:Receipt){
 const seal=await sign(env.COOKIE_SECRET,'linked-receipt389',JSON.stringify([guild,id,q]));
 const raw=JSON.stringify({...q,seal});
 const hit=await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at) SELECT ?1,?2,unixepoch()
   WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3 AND EXISTS(
    SELECT 1 FROM community_events WHERE id=?4 AND retain_until>unixepoch())
   ON CONFLICT(key) DO UPDATE SET value=?2,updated_at=unixepoch()
   WHERE site_settings.updated_by IS NULL AND site_settings.value=?3`)
  .bind(prefix+id,raw,old,id).run();
 if(hit.meta.changes!==1)throw Error('linked_race');
 return raw;
}

type Source={id:string;actor:string;birth:string;version:number;generation:string|null;revision:number;
 name:string;details:string;capacity:number|null;starts:number;ends:number;creator:string|null;handle:string;
 transfer:string|null;legacy:string|null;created:number};
async function source(env:Env,id:string,raw:string){
 return env.DB.prepare(`SELECT e.id,e.revision,e.created_by actor,e.created_at created,e.title name,e.details,e.capacity,
   e.starts_at starts,e.ends_at ends,u.account_incarnation birth,u.session_version version,p.generation,u.username handle,
   CASE WHEN ${creatorVisible386('e')} THEN COALESCE(NULLIF(TRIM(u.global_name),''),NULLIF(TRIM(u.nick),''),'') END creator,
   (SELECT value FROM site_settings WHERE key='raid-tools343:transfer:'||e.id) transfer,
   (SELECT value FROM site_settings WHERE key='raid-native349:'||e.id) legacy
  FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
   LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
  WHERE e.id=?1 AND e.created_by=?2 AND (e.op_id=e.id OR e.op_id GLOB 'series336:*')
    AND ${autoScope384} AND u.in_server=1 AND u.denied=0 AND ${privacySubjectWritableSql('e.created_by')}
    AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=e.created_by AND m.banned=1)
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
    AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers m WHERE m.subject_key=?3 AND m.retain_until>unixepoch())
    AND EXISTS(SELECT 1 FROM site_settings r WHERE r.key='${prefix}'||e.id AND r.value=?4 AND r.updated_by IS NULL)`)
  .bind(id,owner,await privacySubjectKey(env,owner),raw).first<Source>();
}

function valid(s:Source){
 const link=links389[s.id],t=s.transfer===null?null:JSON.parse(s.transfer);
 if(!s.birth||!Number.isSafeInteger(s.version)||!s.name||s.name.length>80||s.name.trim()!==s.name||
    /[@<>\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]|https?:|discord\.gg|:\/\/|(?:[\p{L}\d-]+\.)+[\p{L}]{2,}/iu.test(s.name.normalize('NFKC')))return false;
 if(link.signup)return s.legacy===null&&t?.data===link.signup&&typeof t.nonce==='string'&&/^[\w-]{22}$/.test(t.nonce)&&
   Number.isSafeInteger(t.retain)&&t.retain>now()&&(t.starts===link.starts||t.starts===s.starts);
 // The old, unresolved Jan 1 creation is never retried, cleared or adopted.
 const q=s.legacy===null?null:JSON.parse(s.legacy);
 return s.transfer===null&&(s.legacy===null||q?.mode==='sending'&&q.id===null);
}

function planFor(s:Source){
 const link=links389[s.id];
 const notice=link.notice?'\n🔗 https://discord.com/channels/'+guild+'/'+channel+'/'+link.notice:'';
 const voice=link.voice?'\n🎙️ <#'+link.voice+'> · Check your lockout.':'';
 const body=externalDescription387({id:s.id,starts:s.starts,community:false,creator:s.creator??'',handle:s.creator===null?undefined:s.handle,
   capacity:s.capacity,duration:(s.ends-s.starts)/60,details:s.details,
   signupUrl:link.signup?'https://raid-helper.xyz/event/'+link.signup:undefined},1000-notice.length-voice.length);
 const description=body+voice+notice;
 if(description.length>1000||description.includes('@'))throw Error('linked_copy');
 return {name:s.name,starts:s.starts,ends:s.ends,description};
}
type Plan=ReturnType<typeof planFor>;
const projection=(env:Env,id:string,p:Plan)=>mac(env,id,['copy',p.name,p.starts,p.ends,p.description]);
const issuer=(env:Env,s:Source)=>mac(env,s.id,['issuer',s.actor,s.birth,s.generation,s.created,s.transfer,s.legacy]);
const iso=(at:number)=>new Date(at*1000).toISOString();

// After erasure, only remove previously published copy from the exact
// authenticated object. Never reconstruct it from a cached profile.
async function concealedNow(env:Env,id:string,raw:string){
 return !!await env.DB.prepare(`SELECT 1 FROM community_events e
   JOIN site_settings l ON l.key='${prefix}'||e.id AND l.value=?2 AND l.updated_by IS NULL
   WHERE e.id=?1 AND e.retain_until>unixepoch() AND e.ends_at>unixepoch() AND ${concealed()}`)
   .bind(id,raw).first();
}
function anonymous(id:string){
 const link=links389[id];
 return ['See the Olympus calendar for details. Interested in Discord does not reserve a seat.',
   'https://olympus.roachcouncil.com/#/community/calendar/'+id,
   ...(link.signup?['https://raid-helper.xyz/event/'+link.signup,
     'https://discord.com/channels/'+guild+'/'+channel+'/'+link.notice]:[])].join('\n');
}

export async function linkedStatus389(env:Env,id:string,revision:number){
 const row=await env.DB.prepare('SELECT value FROM site_settings WHERE key=? AND updated_by IS NULL').bind(prefix+id).first<{value:string}>();
 const q=row?await parse(env,id,row.value):null;
 const current=q?.state==='synced'&&q.revision===revision;
 const line=current?'Olympus checked the original Discord event. Calendar edits sync here automatically.':
   q?.pending?'Waiting for Discord to confirm the original edit. Do not repost.':
   q?.state==='held'?'Check the original event, signup links and Manage Events access. Olympus will recheck without reposting.':
   'Olympus will check the original listing on its next pass. No new event will be posted.';
 return {line,native:current?q.native:null};
}

export async function advanceLinked389(env:Env){
 if(!enabled(env))return 'disabled';
 const candidate=await env.DB.prepare(`SELECT e.id,e.revision,l.value raw ${due()}
   ORDER BY COALESCE(l.updated_at,0),e.starts_at,e.id LIMIT 1`).first<{id:string;revision:number;raw:string|null}>();
 if(!candidate){
   await env.DB.prepare(`DELETE FROM site_settings WHERE ${expired}`).run();
   return 'idle';
 }
 const {id,revision}=candidate;
 let q:Receipt,raw:string,prior:Receipt|null;
 try{prior=candidate.raw===null?null:await parse(env,id,candidate.raw);}
 catch{
   // Leave an unreadable receipt intact. Rotate it behind the other dates.
   await env.DB.prepare('UPDATE site_settings SET updated_at=unixepoch() WHERE key=? AND value=? AND updated_by IS NULL')
      .bind(prefix+id,candidate.raw).run();
   return 'held';
 }
 try{
   q={...prior,state:'checking',revision,after:now()+120,nonce:crypto.randomUUID(),reason:undefined};
   raw=await save(env,id,candidate.raw,q);
 }catch{return 'raced';}
 const finish=async(state:'held'|'synced'|'pending',reason?:string)=>{
   try{
     await save(env,id,raw,{...q,state,reason,after:now()+(state==='pending'?90:300)});
     return state;
   }catch{return 'raced';}
 };
 let stage='source';
 try{
   const s=await source(env,id,raw);
   const redact=!!(q.named&&q.native&&q.digest&&q.venue)&&await concealedNow(env,id,raw);
   if(!redact&&(!s||s.revision!==revision||!valid(s)))return finish('held',stage);
   const identity=redact?q.issuer:await issuer(env,s!);
   if(q.issuer&&q.issuer!==identity)return finish('held','organizer');
   const desired=redact?null:planFor(s!);
   const authorize=()=>autoAuthority384(env,{id,actor:owner,revision,community:false});
   stage='access';
   if(!redact&&!await authorize())return finish('held',stage);
   stage='permission';
   await nativeBot349(env,false,true);
   stage='inventory';
   const original=await linkedInventory390(env,id,q.native??null,desired??{name:'',starts:0,ends:0},redact);
   const plan=desired??{...original,description:anonymous(id)};
   const target=await projection(env,id,plan);
   const venue=await mac(env,id,['venue',original.native,original.venue]);
   if(q.venue&&q.venue!==venue)return finish('held','venue');
   const digest=await projection(env,id,original);
   if(q.pending&&q.pending!==digest)return finish('pending','readback');
   if(!q.pending&&q.digest&&digest!==q.digest&&digest!==target)return finish('held','external_edit');
   // Reserve the second pre-edit read for the last possible moment. Discord
   // held all three originals on the third read in .389. A lost response is
   // reconciled on its own pass, never followed by a second edit in that pass.
   const unchanged=async()=>JSON.stringify(await exactLinked389(env,id,original.native,redact))===JSON.stringify(original);
   if((digest===target||q.pending)&&!await unchanged())return finish(q.pending?'pending':'held','changed');
   if(q.pending&&digest!==target){
     q={...q,digest,pending:undefined};
     return finish('held','current');
   }
   // Only a positively identified listing can acquire a binding. Subsequent
   // checks keep the same ID and venue and never adopt a replacement.
   const matched={...q,native:original.native,venue,issuer:identity,digest,pending:undefined};
   stage='current';
   const current=async()=>enabled(env)&&(redact?original.ends:original.starts)>now()&&(redact?await concealedNow(env,id,raw):
     !!s&&s.starts>now()&&JSON.stringify(await source(env,id,raw))===JSON.stringify(s)&&valid(s));
   const named=plan.description.startsWith('👤');
   const confirm=async()=>{
     q={...matched,digest:target,named};
     if(redact)return finish('held','redacted');
     return await current()?finish('synced'):finish('held','current');
   };
   if(digest===target)return confirm();
   // Defer concurrent organizer changes. The pending intent reaches D1
   // before the only remote mutation, even if the process dies in flight.
   if(!redact&&!await authorize())return finish('held','access');
   const intent:Receipt={...matched,state:'pending',pending:target,after:now()+180,named:q.named||named};
   raw=await save(env,id,raw,intent);
   if(!await unchanged())return finish('held','changed');
   if(!await current())return finish('held',stage);
   const body={
     ...(original.name!==plan.name?{name:plan.name}:{}),
     ...(original.description!==plan.description?{description:plan.description}:{}),
     ...(original.starts!==plan.starts||original.ends!==plan.ends?
       {scheduled_start_time:iso(plan.starts),scheduled_end_time:iso(plan.ends)}:{})
   };
   q=intent;
   stage='response';
   const sent=await discord(env,'PATCH',eventsPath349+'/'+original.native,body);
   if(knownRefusal(sent.status)){
     q={...q,pending:undefined};
     return finish('held',sent.status===403?'permission':sent.status===429?'rate_limit':'refused');
   }
   if(sent.status!==200)return finish('pending',stage);
   stage='readback';
   const reply=linkedResponse389(id,original.native,sent.value,redact);
   if(reply.venue!==original.venue||await projection(env,id,reply)!==target)return finish('pending',stage);
   const read=await exactLinked389(env,id,original.native,redact);
   if(JSON.stringify(reply)!==JSON.stringify(read))return finish('pending',stage);
   return confirm();
 }catch(err){
   return finish(q.pending?'pending':'held',err instanceof LinkedReadError389?err.stage:stage);
 }
}
