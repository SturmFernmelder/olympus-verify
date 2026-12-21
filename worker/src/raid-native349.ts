/** One external Discord event per retained guild occurrence. The
 * authority, native ID and approved field digests are sealed per raid. No
 * title, account identifier, signup, attendance or private details in D1. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {sign,verify} from './site-core';
import {randomToken,qualifiesSql} from './community-context';
import {discord,knownRefusal} from './community-event-delivery';
import {guildActorBatch219,deliveryOrganizer350,type GuildActor219} from './guild-command-authority219';
import {OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot} from './forever-discord';
import {privacySubjectKey,privacySubjectWritableSql} from './privacy-serving-authority';
import {SeatRead344,snow343} from './raid-resources343-provider';
import {forumEnabled342} from './raid-forum342';
import {autoKind384,autoScope384,autoAuthority384,noTransfer384} from './event-scope384';
import {OpsInput343,type OpsView343} from './raid-ops-types343';
import {creatorVisible386} from './event-creator386';
import {isLinked389} from './raid-linked-config389';
import {linkedStatus389} from './raid-linked389';
import {describe387} from './event-description387';
import {nativeCopy387,eventsPath349,inventory349,NativeCollision384,nativeBot349,nativeDigest349,nativePayload349,ownedNative349,readNative349,
  type NativePlan349} from './raid-native349-provider';

const title='Discord Scheduled Event',prefix='raid-native349:';
const valid=/^[\w-]{22}$/;
const enabled=(env:Env)=>forumEnabled342(env)&&!!env.DISCORD_BOT_TOKEN;
const changed=()=>new OpsInput343('Reopen this guild raid as its verified creator. Check the current schedule and review again before confirming.');
const blocked=()=>new OpsInput343('The Discord event no longer matches the approved copy. Check its original title, times, creator and description with a moderator.');
const refresh={label:'Check current status',value:'view'};
const url=(id:string)=>'https://discord.com/events/'+guild+'/'+id;
const links=(id:string|null)=>id?[{label:'Open Discord event',url:url(id)}]:undefined;
const stamp=(n:number)=>new Date(n*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
const when=(p:NativePlan349)=>stamp(p.starts)+' · '+(p.ends-p.starts)/60+' minutes';

type Source=NativePlan349&{id:string;revision:number;edit:number;actor:string;birth:string;generation:string|null;version:number;
  closed:number;status:string;paired:number;raw:string|null;automatic:number;community:number;transfer:string|null;
  details?:string;capacity?:number|null;creator?:string|null;handle?:string|null;shared?:number};
// Only a fixed stage is sealed with a refused/held receipt. Neither response
// bodies nor the organizer's identity, error text or credentials are retained.
const checks350={
  read:'The organizer check was unavailable. No change was sent. Wait, then review the original event again.',
  access:'Could not confirm current organizer access in both servers. Check your membership and organizer role.',
  bot:'Check Create Events on Olympus Verify in Forever and ask a moderator to check for a hold.',
  inventory:'Could not clear the Events list. Compare the reference and start there before reviewing again.',
  original:'The existing listing could not be matched. Check the original Discord event with a moderator.',
  changed:'The date or review changed. Reopen the raid and compare the current start before reviewing again.',
  rejected:'Discord refused the request. Compare the title, date and location with the original before trying again.',
  forbidden:'Discord denied publication. Ask a moderator to check the bot’s current event permissions.'
};
type Receipt={terminalAttempts?:number;terminalRetryAt?:number;retryAt?:number;copy?:string;draft?:string;formatted?:true;reservedStart?:number;automatic?:true;pendingEdit?:number;pendingStatus?:1|3|4;issue?:keyof typeof checks350;mode:'live'|'held'|'sending'|'unknown'|'closed'|'refused';revision:number;at:number;
  issuer:string;authority:string;id:string|null;mark:string;digest:string;target:string;nonce:string;seal?:string};
type Review={a:GuildActor219;until:number};
const scope=`e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
// A public calendar date can be scheduled by an officer without an in-game
// character. That grants no access to a roster or manual publishing tools.
const scheduledActor=`(${autoKind384}) AND u.in_server=1 AND u.denied=0
  AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=e.created_by AND m.banned=1)`;
const manualActor=`${qualifiesSql('e.created_by')}
  AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=e.created_by AND c.status='member' AND c.verified_at IS NOT NULL)`;
// Only organizer edits that advance the date revision count. RSVP, seat,
// reminder and other metadata records in this same table cannot qualify.
const source=(env:Env,id:string,marker:string|null=null,automatic=false)=>env.DB.prepare(`SELECT e.id,e.title name,e.revision,e.starts_at starts,e.ends_at ends,
  COALESCE((SELECT c.id FROM community_event_changes c WHERE c.event_id=e.id AND c.action='updated' AND c.actor IS NOT NULL
    AND json_extract(c.fields,'$[0]') IN ('title','details','startsAt','durationMin','capacity','roleTargets',
       'signupDeadline','compositionTargets','attendanceTags339','status') ORDER BY c.id DESC LIMIT 1),0) edit,
  e.created_by actor,e.status,e.publication_closed closed,u.account_incarnation birth,u.session_version version,p.generation,
  ${automatic?1:0} automatic,e.op_id='community370:'||e.id community,
  e.details,e.capacity,(${autoKind384}) shared,u.username handle,
  CASE WHEN ${creatorVisible386('e')} THEN COALESCE(NULLIF(TRIM(u.global_name),''),NULLIF(TRIM(u.nick),''),'') END creator,
  (SELECT value FROM site_settings WHERE key='raid-tools343:transfer:'||e.id) transfer,
  EXISTS(SELECT 1 FROM site_settings x WHERE x.key='raid-tools343:transfer:'||e.id
    AND CASE WHEN json_valid(x.value) THEN json_extract(x.value,'$.data') IS NOT '' ELSE 1 END) paired,
  (SELECT value FROM site_settings WHERE key=?2) raw
  FROM community_events e JOIN site_users u ON u.discord_id=e.created_by LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
  WHERE ${scope} AND ${automatic?scheduledActor:manualActor} AND ${privacySubjectWritableSql('e.created_by')}
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
  AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers m WHERE m.subject_key=?3 AND m.retain_until>unixepoch())`)
  .bind(id,prefix+id,marker);
const plainName=(name:string)=>name.trim()===name&&name.length>0&&name.length<=80&&
  !/[@<>\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]|https?:|discord\.gg|:\/\/|(?:[\p{L}\d-]+\.)+[\p{L}]{2,}/iu.test(name);
function transfer384(s:Source):string|undefined{
  if(!s.paired)return;
  // A transferred signup is never an RSVP or native publisher grant.
  // Use only its validated external ID to block duplicate listings.
  if(!s.automatic||s.community||!s.transfer)throw changed();
  const entry=JSON.parse(s.transfer);
  if(!entry||!snow343(entry.data)||typeof entry.nonce!=='string'||!valid.test(entry.nonce)||
     entry.starts!==s.starts||!Number.isSafeInteger(entry.retain)||entry.retain<=now())throw changed();
  return entry.data;
}
const canPublish=(s:Source)=>!isLinked389(s.id)&&s.status==='scheduled'&&!s.closed&&!s.paired&&
  s.starts>now()&&s.starts<=now()+366*86400&&[s.starts,s.ends].every(Number.isSafeInteger)&&
  s.ends-s.starts>=900&&s.ends-s.starts<=43200&&plainName(s.name);
const identity=(s:Source)=>[guild,bot,s.id,s.actor,s.birth,s.generation];
const issuer=(env:Env,s:Source)=>sign(env.COOKIE_SECRET,'raid-native-organizer349',JSON.stringify(identity(s)));
const authority=(env:Env,s:Source)=>sign(env.COOKIE_SECRET,'raid-native-consent349',JSON.stringify([...identity(s),s.version]));
const seal=(env:Env,id:string,q:Receipt)=>sign(env.COOKIE_SECRET,'raid-native-receipt349',JSON.stringify([guild,bot,id,{...q,seal:undefined}]));
async function parse(env:Env,id:string,raw:string){
  const q:Receipt=JSON.parse(raw);
  if(!q||!valid.test(id)||q.seal!==await seal(env,id,q)||q.id!==null&&!snow343(q.id))throw changed();
  return q;
}

type Stage385='source'|'claim'|'access'|'bot'|'inventory'|'current'|'read'|'receipt';
class Preflight385 extends Error {
  constructor(readonly stage:Stage385){super('native_preflight');}
}

async function save(env:Env,id:string,old:string|null,q:Receipt,review?:Review,start?:Source){
  const raw=JSON.stringify({...q,seal:await seal(env,id,q)});
  // A simultaneous callback for the same occurrence loses the key CAS.
  // Serialize all original POSTs at one start, including manual ones. The
  // post-claim inventory must see the first completed write even for different
  // names of the same raid. Pin the instant in the sealed claim so that a
  // concurrent calendar edit cannot move the lock. Unknown writes stay held.
  const serial=q.mode==='sending'&&q.id===null?`AND NOT EXISTS (
    SELECT 1 FROM site_settings locked WHERE locked.key GLOB 'raid-native349:*' AND locked.key<>?1
    AND CASE WHEN json_valid(locked.value) THEN
      json_extract(locked.value,'$.mode') IN ('sending','unknown')
      AND json_extract(locked.value,'$.reservedStart')=json_extract(?2,'$.reservedStart')
      ELSE 1 END)`:'';
  const free=start?`AND EXISTS (SELECT 1 FROM community_events e WHERE e.id=?5 AND e.revision=?6
      AND e.starts_at=?7 AND e.title=?8 AND (${autoScope384}))
    AND NOT EXISTS(SELECT 1 FROM community_events twin JOIN site_settings busy ON busy.key='raid-native349:'||twin.id
      WHERE twin.id<>?5 AND twin.starts_at=?7 AND lower(trim(twin.title))=lower(trim(?8))
      AND CASE WHEN json_valid(busy.value) THEN COALESCE(json_extract(busy.value,'$.mode'),'') NOT IN('closed','refused') ELSE 1 END)`:'';
  const stmt=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?1,?2,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3
      AND (?4 IS NULL OR unixepoch()<?4) ${serial} ${free}
    ON CONFLICT(key) DO UPDATE SET value=?2,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?3`)
    .bind(prefix+id,raw,old,review?.until??null,...(start?[start.id,start.revision,start.starts,start.name]:[]));
  const result=review?(await guildActorBatch219(env,review.a,[stmt]))[0]:await stmt.run();
  if(result?.meta.changes!==1)throw changed();
  return raw;
}

async function authorize(env:Env,s:Source,trackRead=false){
  const ok=s.automatic?await autoAuthority384(env,{id:s.id,actor:s.actor,revision:s.revision,community:!!s.community},trackRead):
    await deliveryOrganizer350(env,s.actor,guild);
  if(!ok)throw changed();
}
// The last check runs after the provider inventory and claim. Recheck the
// exact event and the account incarnation, including the web session witness.
async function current(env:Env,s:Source,claim:string,review?:Review){
  const stmt=source(env,s.id,await privacySubjectKey(env,s.actor),!!s.automatic);
  const check=review?(await guildActorBatch219(env,review.a,[stmt]))[0]?.results[0] as Source|undefined:await stmt.first<Source>();
  if(!check||!enabled(env)||review&&review.until<=now()||check.raw!==claim||
     (Object.keys(s) as (keyof Source)[]).some(k=>k!=='raw'&&check[k]!==s[k]))throw changed();
}

// Shared calendar text only. Signup notes, attendance, team dates and
// staff previews stay outside this projection. The preview uses it too.
async function description387(env:Env,s:Source,mark:string){
  const original=nativePayload349(s,s.id,mark).description;
  if(!s.shared||s.creator==null||s.paired)return {text:original,copy:undefined};
  const text=describe387({id:s.id,mark,starts:s.starts,community:!!s.community,details:s.details??'',
    capacity:s.capacity??null,duration:(s.ends-s.starts)/60,creator:s.creator,handle:s.handle??undefined});
  return {text,copy:await nativeCopy387(env,s.id,mark,text)};
}

async function owned(env:Env,s:Source,q:Receipt){
  if(!q.id)throw changed();
  const event=await readNative349(env,s.id,q.mark,q.id,q.copy);
  if(event.digest!==q.digest)throw blocked();
  return event;
}

// 'sending' survives process death. Neither it nor 'unknown' can authorize
// another POST. An attended exact readback is the only way out of that state.
async function publish(env:Env,s:Source,q:Receipt|null,mark:string,stop:boolean,expectedStatus:number|undefined,review?:Review){
  const id=q?.id??null;
  if(!enabled(env)||(!id&&(!review&&!s.automatic||stop))||!stop&&!canPublish(s))throw changed();
  const target=stop?'':await nativeDigest349(env,s);
  const copy=stop?{text:'',copy:q?.copy}:await description387(env,s,mark);
  const writtenCopy={copy:copy.copy,draft:undefined,formatted:true as const};
  const next:Receipt={copy:q?.copy,draft:copy.copy,formatted:q?.formatted,mode:'sending',revision:s.revision,at:now(),mark,id,issuer:await issuer(env,s),
    authority:await authority(env,s),digest:q?.digest??'',target,nonce:randomToken(),...(!id?{reservedStart:s.starts}:{}),...(s.automatic?{automatic:true}:{})};
  const claim=await save(env,s.id,s.raw,next,review,!id&&s.automatic?s:undefined);
  let result:Receipt={...next,mode:id?'held':'refused'};
  let attempted=false;
  let stage:Stage385='access',collision:NativeCollision384|undefined;
  try{
    const [access,botAccess]=await Promise.allSettled([authorize(env,s),nativeBot349(env,!id)]);
    if(access.status==='rejected'||botAccess.status==='rejected'){
      stage=access.status==='rejected'?(access.reason instanceof SeatRead344?'read':'access'):'bot';
      result.issue=stage;
      throw changed();
    }
    stage='inventory';
    result.issue='inventory';
    // The opening detail read and the fresh list after the claim must
    // independently agree. Do not repeat a detail GET before PATCH. The
    // post-write detail read below is still required for confirmation.
    const {original:event}=await inventory349(env,s.id,mark,stop?undefined:s,id??undefined,
      !stop&&(s.automatic||!id)?{}:undefined,q?.copy);
    result.issue='original';
    if(id&&(!event||event.id!==id||event.digest!==q?.digest||
       event.status!==expectedStatus||event.status!==1&&!(stop&&event.status===2)))throw blocked();
    result.issue='changed';
    stage='current';
    await current(env,s,claim,review);
    if(stop||canPublish(s)){
      if(event&&!stop&&event.digest===target&&event.copy===copy.copy){
        result={...next,...writtenCopy,mode:'live',target:''};
      }else{
        const plan={...nativePayload349(s,s.id,mark),description:copy.text};
        const terminal=event?.status===2?3:4;
        // Preserve attendance, interested users and notification settings.
        // In particular an upgrade only sends the description field.
        const body=stop?{status:terminal}:id?{
          ...(event?.digest!==target?{name:plan.name,scheduled_start_time:plan.scheduled_start_time,scheduled_end_time:plan.scheduled_end_time}:{}),
          ...(event?.copy!==copy.copy?{description:copy.text}:{})
        }:plan;
        result={...next,mode:'unknown'};
        attempted=true;
        const sent=await discord(env,id?'PATCH':'POST',eventsPath349+(id?'/'+id:''),body);
        if(knownRefusal(sent.status)&&sent.status!==429)
          result={...next,mode:id?'held':'refused',issue:sent.status===403||sent.status===401?'forbidden':'rejected'};
        else if(sent.status===200||sent.status===201){
          const written=await ownedNative349(env,s.id,mark,id,sent.value,copy.copy);
          if(written.status===(stop?terminal:1)&&written.digest===(stop?next.digest:target)){
            result.id=written.id;
            // Only a verified successful response grants delayed GETs.
            // An ambiguous write never authorizes a retry.
            const pending:Receipt={...result,pendingEdit:s.edit,pendingStatus:stop?terminal:1};
            try{
              const read=await readNative349(env,s.id,mark,written.id,copy.copy,id&&q?q:undefined);
              if(read.status===written.status&&read.digest===written.digest&&read.copy===written.copy)
                result={...next,...writtenCopy,id:read.id,mode:stop?'closed':'live',digest:read.digest,target:''};
              else if(id&&read.status===event?.status&&read.digest===next.digest)
                result=pending; // the provider still serves the exact prior version
            }catch(error){
              if(error instanceof SeatRead344)result=pending;
            }
          }
        }
      }
    }
  }catch(error){
    if(stage==='inventory'&&error instanceof NativeCollision384)collision=error;
    // Keep the point of uncertainty. A write never authorizes a second POST.
  }
  // A failed preflight has made only GETs. Release only our newly acquired
  // claim so a later pass can check again. A crash or even one attempted
  // POST permanently disqualifies this branch, including 429 and timeouts.
  if(s.automatic&&s.raw===null&&!attempted&&result.mode==='refused'){
    const released=await env.DB.prepare('DELETE FROM site_settings WHERE key=? AND value=?').bind(prefix+s.id,claim).run();
    if(released.meta.changes!==1)throw changed();
    throw collision??new Preflight385(stage);
  }
  if(!attempted&&q?.mode==='live'&&!q.formatted&&q.revision===s.revision&&result.mode==='held'&&
     !collision&&['bot','inventory','read','changed'].includes(result.issue??'')){
    // A transient preflight read cannot strand an existing live receipt.
    result={...q,retryAt:now()+300};
  }
  await save(env,s.id,claim,result);
  return result;
}

async function recover(env:Env,s:Source,q:Receipt,a:GuildActor219){
  if(q.mode!=='unknown'&&!(q.mode==='sending'&&q.at<=now()-180))throw changed();
  await authorize(env,s);
  const id=q.id??(await inventory349(env,s.id,q.mark,undefined,undefined,undefined,q.draft)).found;
  if(!id)throw blocked();
  const record=await readNative349(env,s.id,q.mark,id,q.draft,q.id?q:undefined);
  if(!(record.copy===q.draft&&record.digest===(q.target||q.digest))&&
     !(q.id&&record.copy===q.copy&&record.digest===q.digest))throw blocked();
  const next:Receipt={...q,copy:record.copy,draft:undefined,pendingStatus:undefined,id,digest:record.digest,mode:record.status>=3?'closed':'held',target:'',nonce:randomToken()};
  await save(env,s.id,s.raw,next,{a,until:a.deadline});
  return next;
}

const messages={
  live:'Confirmed in Discord. This listing follows the title, time, duration, public details and cancellation in Olympus.',
  closed:'The Discord event ended or was cancelled. Its receipt is retained. The Olympus signup is separate.',
  held:'Automatic updates paused. Compare the original event with this date and review the change to resume.',
  sending:'A request is still pending. Check the original Discord event. Readback becomes available after three minutes.',
  unknown:'Delivery is uncertain. Check the original Discord event. Use readback before taking any further action.',
  refused:'No event confirmed. Check the original date in Forever before reviewing again.'
};
const issue350=(q:Receipt|null)=>q?.issue&&(q.mode==='held'||q.mode==='refused')?[checks350[q.issue]]:[];
const confirming405=(q:Receipt)=>q.mode==='unknown'&&(q.pendingStatus===3||q.pendingStatus===4);
const message352=(q:Receipt)=>confirming405(q)
  ?'Discord accepted the '+(q.pendingStatus===4?'cancellation':'end of the event')+'. Olympus is checking the original listing automatically. No action is needed.'
  :q.mode==='unknown'&&q.pendingStatus
  ?'Discord accepted the change. Olympus will check this exact listing again on the next scheduled pass. No change will be sent twice.'
  :messages[q.mode];
const statusView=(q:Receipt):OpsView343=>({title,lines:[message352(q),...issue350(q)],actions:[refresh],links:links(q.id)});

// This is a signed local receipt, never fresh evidence of provider access.
export async function listingSummary350(env:Env,id:string,revision:number,raw:string|null){
  if(isLinked389(id))return (await linkedStatus389(env,id,revision)).line;
  if(!raw)return 'No listing receipt. Preview an unpaired date in Discord Scheduled Event.';
  const q=await parse(env,id,raw);
  if(q.mode==='live')return q.revision===revision?'Linked receipt. Open Discord Scheduled Event to verify the original.':
    'The calendar changed. Check Discord Scheduled Event after the next scheduler run.';
  return [message352(q),...issue350(q)].join(' ');
}

export async function native349(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(a.guild!==guild||!enabled(env)||!valid.test(e.id)||Object.keys(fields).length)throw changed();
  const [row]=await guildActorBatch219(env,a,[source(env,e.id,await privacySubjectKey(env,a.id))]);
  const s=row?.results[0] as Source|undefined;
  if(!s||s.actor!==a.id||s.birth!==a.birth||s.version!==a.version||s.generation!==a.generation||s.revision!==e.revision)throw changed();
  if(isLinked389(s.id)){
    if(value!=='view')throw changed();
    const linked=await linkedStatus389(env,s.id,s.revision);
    return {title,lines:[linked.line],actions:[refresh],links:links(linked.native??null)};
  }
  const q=s.raw===null?null:await parse(env,s.id,s.raw);
  if(q&&q.issuer!==await issuer(env,s))throw changed();
  if(value==='recover'&&q&&!confirming405(q))return statusView(await recover(env,s,q,a));
  if(q&&['sending','unknown','closed'].includes(q.mode)){
    if(value!=='view')throw changed();
    const view=statusView(q);
    if(q.mode==='unknown'&&!confirming405(q)||q.mode==='sending'&&q.at<=now()-180)
      view.actions!.unshift({label:'Read back original Discord event',value:'recover'});
    return view;
  }
  const mark=q?.mark??(await sign(env.COOKIE_SECRET,'raid-native-mark349',JSON.stringify(identity(s)))).slice(0,12);
  const event=q?.id?await owned(env,s,q):null;
  const watching=q?.mode==='live'&&q.authority===await authority(env,s);
  const apply=event?'update':'create';
  const actions:NonNullable<OpsView343['actions']>=[];
  const lines=[event?'Discord · '+event.name+' · '+when(event):q?messages[q.mode]:'Off for this occurrence.',...issue350(q)];
  if(event&&event.status>2){
    lines.push('The original event has ended. It cannot be reopened.');
  }else{
    if(event)lines.push((event.status===2?'In progress. ':'Scheduled. ')+(watching?
      (!plainName(s.name)?'Use a plain raid title without links or mentions. Review the corrected event to resume updates.':
       event.name!==s.name?'Title change pending. Check after the next scheduler run.':
       event.digest!==await nativeDigest349(env,s)?'Time change pending. Check after the next scheduler run.':
      'Automatic title, time, duration, description and cancellation updates are on.'):messages.held));
    if(s.paired)lines.push('This date is paired with Raid-Helper. Use an unpaired guild date for native publication.');
    else if(canPublish(s)&&(!event||event.status===1)){
      lines.push('Olympus · '+s.name+' · '+when(s));
      if(!watching||!event||event.digest!==await nativeDigest349(env,s))
        actions.push({label:event?'Review update and resume':'Preview Discord event',value:apply});
    }else if(!event)lines.push('Choose a future, open guild raid. Use a plain title without links or mentions.');
    if(event)actions.push({label:event.status===1?'Review cancellation in Discord':'Review ending the active event',value:'stop'});
  }
  if(value==='view')return {title,lines,actions:[...actions,refresh],links:links(q?.id??null)};
  const [op,time,mac,...extra]=value.split(':');
  if(!op||extra.length||!actions.some(item=>item.value===op))throw changed();
  const stop=op==='stop';
  const until=time===undefined?Math.min(now()+180,a.deadline):Number(time);
  const preview=await description387(env,s,mark);
  const intent=JSON.stringify([identity(s),s.version,s.revision,s.raw,s.status,s.closed,s.paired,s.name,s.starts,s.ends,mark,op,event?.status,until,preview.copy]);
  if(time===undefined){
    await nativeBot349(env,!event);
    // The preview already read the exact original. Reserve the inventory
    // request for the separate post-claim check when it is already linked.
    if(!event)await inventory349(env,s.id,mark,s);
    const details=stop?['End only the Discord listing. The Olympus raid, signups and seats will stay in place. This listing cannot be reopened.']:[
      'Visible to the Forever server. Discord may notify interested users. Interested does not grant an RSVP, seat or role.',
      'Location · World of Warcraft · Olympus Forever',preview.text,
      'Shared listings show the creator and public event details. Schedule, details and cancellation updates follow Olympus. Leave private information out.'
    ];
    const sig=await sign(env.COOKIE_SECRET,'raid-native-intent349',intent);
    return {title,lines:[...lines,...details],links:links(q?.id??null),actions:[
      {label:stop?'Confirm ending in Discord':event?'Confirm update and resume':'Confirm publishing in Forever',value:op+':'+until+':'+sig},
      {label:'Back without changes',value:'view'}]};
  }
  if(!mac||!/^[-\w]{42}[AEIMQUYcgkosw048]$/.test(mac)||!/^\d{10}$/.test(time)||until<=now()||until>now()+180||
    !await verify(env.COOKIE_SECRET,'raid-native-intent349',intent,mac))throw changed();
  return statusView(await publish(env,s,q,mark,stop,event?.status,{a,until}));
}

// A moved occurrence may outlive its first retention deadline. Never sweep a
// receipt on the original clock. Check the retained event in the DELETE itself.
const retained=`EXISTS(SELECT 1 FROM community_events e
  WHERE e.id=substr(site_settings.key,${prefix.length+1}) AND e.retain_until>unixepoch()`;
const delayedTerminal405=`json_extract(value,'$.mode')='unknown' AND json_extract(value,'$.pendingStatus') IN (3,4)
  AND json_extract(value,'$.at')<=unixepoch()-30
  AND COALESCE(json_extract(value,'$.terminalRetryAt'),0)<=unixepoch()`;
const terminalDue405=`key GLOB '${prefix}*' AND CASE WHEN json_valid(value) THEN ${delayedTerminal405} END`;
export const terminalSignal405=`EXISTS(SELECT 1 FROM site_settings WHERE ${terminalDue405})`;
export const nativeDue349=`key GLOB '${prefix}*' AND (NOT ${retained}) OR
  CASE WHEN json_valid(value) THEN
    (${delayedTerminal405})
    OR (json_extract(value,'$.mode')='unknown' AND json_extract(value,'$.pendingStatus')=1
      AND json_extract(value,'$.at')<=unixepoch()-30)
    OR json_extract(value,'$.mode')='live' AND ${retained}
    AND (e.revision<>json_extract(site_settings.value,'$.revision') OR e.status='cancelled'
      OR e.publication_closed=1 OR e.created_by IS NULL OR e.ends_at<=unixepoch())) END)`;

// Backfill only the exact still-scheduled original. A calendar change is
// left to the normal revision/cancellation queue. Redaction may remove public
// text even if the author no longer has permission to operate the event.
const redact387=()=>`(e.created_by IS NULL OR NOT ${creatorVisible386('e')})`;
export const nativeFormatDue387=()=>`key GLOB '${prefix}*' AND CASE WHEN json_valid(value) THEN
  COALESCE(json_extract(value,'$.retryAt'),0)<=unixepoch()
  AND ((json_extract(value,'$.mode')='live' AND json_extract(value,'$.id') IS NOT NULL AND json_extract(value,'$.formatted') IS NULL
    AND ${retained} AND e.revision=json_extract(site_settings.value,'$.revision') AND ${autoScope384} AND ${noTransfer384}))
   OR (((json_extract(value,'$.mode') IN ('live','held') AND json_extract(value,'$.copy') IS NOT NULL)
      OR (json_extract(value,'$.mode') IN ('unknown','sending') AND json_extract(value,'$.draft') IS NOT NULL
       AND json_extract(value,'$.at')<=unixepoch()-180))
    AND ${retained} AND e.ends_at>unixepoch() AND ${redact387()}))) END`;

const concealed387=(env:Env,id:string,raw:string)=>env.DB.prepare(`SELECT 1 FROM community_events e
 WHERE e.id=?1 AND e.retain_until>unixepoch() AND e.ends_at>unixepoch() AND ${redact387()}
 AND (SELECT value FROM site_settings WHERE key=?2)=?3`).bind(id,prefix+id,raw).first();

// If the provider accepted a write just before erasure, the named copy
// may still be a draft. A delayed exact read may identify it for removal
// only. It cannot resume publishing, infer ownership from the title or retry
// an uncertain redaction (a redaction never carries a named draft).
async function pendingRedaction387(env:Env,id:string,raw:string,q:Receipt){
  if(!q.draft||q.at>now()-180||!['sending','unknown'].includes(q.mode))return 'idle';
  let record;
  try{
    const match=q.id??(await inventory349(env,id,q.mark,undefined,undefined,undefined,q.draft)).found;
    if(!match)throw blocked();
    record=await readNative349(env,id,q.mark,match,q.draft,q.id?q:undefined);
    if(!record.copy||record.status>2||!(record.copy===q.draft&&record.digest===(q.target||q.digest)||
       q.id&&record.copy===q.copy&&record.digest===q.digest))throw blocked();
  }catch{
    await save(env,id,raw,{...q,retryAt:now()+900});
    return 'unknown';
  }
  const held:Receipt={...q,id:record.id,mode:'held',digest:record.digest,copy:record.copy,target:'',
    pendingStatus:undefined,draft:undefined,retryAt:undefined};
  return redactNative387(env,id,raw,held);
}

// No organizer permission fallback. This path has exactly one possible
// payload, the anonymous legacy description, and cannot post a new event.
async function redactNative387(env:Env,id:string,raw:string,q:Receipt){
  if(!q.copy||!q.id||!['live','held'].includes(q.mode))return 'held';
  const next:Receipt={...q,mode:'sending',at:now(),target:q.digest,draft:undefined,nonce:randomToken()};
  const claim=await save(env,id,raw,next);
  let attempted=false;
  try{
    await nativeBot349(env,false);
    const before=await readNative349(env,id,q.mark,q.id,q.copy);
    if(before.digest!==q.digest||before.status>2||!await concealed387(env,id,claim))throw changed();
    const body={description:nativePayload349(before,id,q.mark).description};
    attempted=true;
    const sent=await discord(env,'PATCH',eventsPath349+'/'+q.id,body);
    if(sent.status!==200)throw blocked();
    const written=await ownedNative349(env,id,q.mark,q.id,sent.value);
    if(written.digest!==q.digest||written.status!==before.status)throw blocked();
    const read=await readNative349(env,id,q.mark,q.id);
    if(read.status!==before.status||read.digest!==q.digest)throw blocked();
    await save(env,id,claim,{...q,copy:undefined,draft:undefined,retryAt:undefined,formatted:true});
    return q.mode;
  }catch{
    const result:Receipt=attempted?{...next,mode:'unknown'}:{...q,retryAt:now()+300};
    await save(env,id,claim,result);
    return result.mode;
  }
}

// A verified terminal PATCH may briefly read back as the exact prior
// listing. Reserve each read before I/O so the minute and series passes
// cannot spend the same attempt. The original clock never moves. No
// missing listing, edited copy or failed permission check proves closure.
async function confirmTerminal405(env:Env,id:string,raw:string,q:Receipt){
  if(!confirming405(q)||q.at>now()-30||(q.terminalRetryAt??0)>now())return 'idle';
  const held:Receipt={...q,pendingStatus:undefined,pendingEdit:undefined,terminalAttempts:undefined,terminalRetryAt:undefined};
  const attempt=(q.terminalAttempts??0)+1;
  if(!q.id||isLinked389(id)||q.target!==''||q.copy!==q.draft||q.at<now()-5400||
     !Number.isSafeInteger(attempt)||attempt<1||attempt>4){
    await save(env,id,raw,held);
    return 'unknown';
  }
  const next=now()+60*2**(attempt-1);
  const retry=attempt<4&&next<=q.at+5400;
  const claim=await save(env,id,raw,retry?{...q,terminalAttempts:attempt,terminalRetryAt:next}:held)
    .catch(error=>{if(error instanceof OpsInput343)return null;throw error;});
  if(!claim)return 'raced';
  try{
    const s=await source(env,id,null,q.automatic).first<Source>();
    if(!s||s.raw!==claim||s.paired||s.revision!==q.revision||
       q.issuer!==await issuer(env,s)||q.authority!==await authority(env,s))throw changed();
    await authorize(env,s,true);
    await nativeBot349(env,false,false,true);
    const event=await readNative349(env,id,q.mark,q.id,q.draft);
    if(event.digest!==q.digest||event.copy!==q.draft)throw blocked();
    await current(env,s,claim);
    if(event.status===q.pendingStatus){
      await save(env,id,claim,{...held,mode:'closed',draft:undefined,formatted:true});
      return 'closed';
    }
    if(event.status===(q.pendingStatus===4?1:2))return 'unknown';
  }catch(error){
    if(error instanceof SeatRead344)return 'unknown';
  }
  if(retry)await save(env,id,claim,held);
  return 'unknown';
}

// Creation and edit receipts still have just one delayed read. A crash,
// moderator hold, expired authority or second outage leaves the receipt
// available for manual inspection only. No delivery here.
async function confirm352(env:Env,id:string,raw:string,q:Receipt){
  if(!q.pendingStatus||q.mode!=='unknown'||q.at>now()-30)return 'idle';
  if(confirming405(q))return confirmTerminal405(env,id,raw,q);
  if(q.pendingStatus!==1)return 'idle';
  const pending={...q,pendingStatus:undefined,pendingEdit:undefined};
  const claim=await save(env,id,raw,pending);
  if(!q.id||!snow343(q.id)||q.at<now()-5400)return 'unknown';
  try{
    const s=await source(env,id,null,q.automatic).first<Source>();
    if(!s||s.raw!==claim||s.paired||
       q.issuer!==await issuer(env,s)||q.authority!==await authority(env,s))return 'unknown';
    const newer=s.revision!==q.revision;
    if(newer){
      // A second edit may arrive before Discord serves the first one (17 Dec
      // 2026). Confirm only a signed, still-public original. Keep q.revision:
      // the new schedule needs its own inventory and approval checks next tick.
      if(!q.draft||!s.shared||s.creator==null||!canPublish(s)||
         !Number.isSafeInteger(s.revision)||s.revision<=q.revision)return 'unknown';
      // Role targets and signup rules can change without altering a single
      // Discord field. Require a new organizer edit beyond the sealed cursor
      // in that case. An unexplained revision bump remains held.
      if(q.target===await nativeDigest349(env,s)&&q.draft===(await description387(env,s,q.mark)).copy&&
         (q.pendingEdit===undefined||!Number.isSafeInteger(q.pendingEdit)||!Number.isSafeInteger(s.edit)||s.edit<=q.pendingEdit))return 'unknown';
    }else if(!canPublish(s)||q.target!==await nativeDigest349(env,s))return 'unknown';
    await Promise.all([authorize(env,s),nativeBot349(env,false)]);
    const record=await readNative349(env,id,q.mark,q.id,q.draft);
    if(record.status!==q.pendingStatus||record.digest!==q.target||record.copy!==q.draft)return 'unknown';
    await current(env,s,claim);
    if(!canPublish(s)||record.starts<=now())return 'unknown';
    const confirmed:Receipt={...pending,copy:q.draft,draft:undefined,formatted:true,mode:'live',digest:record.digest,target:''};
    await save(env,id,claim,confirmed);
    return confirmed.mode;
  }catch{return 'unknown';}
}

// Only a newer calendar revision may rename a live, opted-in occurrence.
// The prior listing still has to match the signed digest and fresh inventory.
export async function advanceNative349(env:Env,lane:boolean|'terminal'=false){
  if(!enabled(env))return 'disabled';
  const db=env.DB;
  const formatOnly=lane===true;
  const due=lane==='terminal'?terminalDue405:formatOnly?nativeFormatDue387():nativeDue349;
  const row=await db.prepare('SELECT key,value FROM site_settings WHERE '+due+' ORDER BY updated_at,key LIMIT 1')
    .first<{key:string;value:string}>();
  if(!row)return 'idle';
  const id=row.key.slice(prefix.length),raw=row.value;
  const expired=await db.prepare('DELETE FROM site_settings WHERE key=?1 AND value=?2 AND NOT '+retained+')').bind(row.key,raw).run();
  if(expired.meta.changes)return 'expired';
  let q:Receipt;
  try{q=await parse(env,id,raw);}catch{
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.mode','damaged') WHERE key=? AND value=?").bind(row.key,raw).run();
    return 'held';
  }
  if(lane==='terminal')return confirmTerminal405(env,id,raw,q);
  if(formatOnly&&q.draft&&['unknown','sending'].includes(q.mode)&&await concealed387(env,id,raw))
    return pendingRedaction387(env,id,raw,q);
  if(q.mode==='unknown'&&q.pendingStatus)return confirm352(env,id,raw,q);
  if(q.copy&&q.id&&(!q.retryAt||q.retryAt<=now())&&await concealed387(env,id,raw))
    return redactNative387(env,id,raw,q);
  if(q.mode!=='live'||!q.id)return 'idle';
  const hold=async()=>{
    // A concurrent writer may already have a pending effect. Never overwrite it.
    const held={...q,mode:'held' as const};
    const sealed=JSON.stringify({...held,seal:await seal(env,id,held)});
    const res=await db.prepare('UPDATE site_settings SET value=?,updated_at=unixepoch() WHERE key=? AND value=?')
      .bind(sealed,row.key,raw).run();
    return res.meta.changes?'held':'raced';
  };
  const s=await source(env,id,null,q.automatic).first<Source>();
  if(!s||s.raw!==raw||q.issuer!==await issuer(env,s)||q.authority!==await authority(env,s))return hold();
  const stop=s.status==='cancelled'||!!s.closed;
  if(formatOnly&&(q.formatted||s.revision!==q.revision||stop))return 'raced';
  if(formatOnly&&(!canPublish(s)||q.digest!==await nativeDigest349(env,s)))
    return hold();
  try{
    const before=await owned(env,s,q);
    if(before.status>2){
      await save(env,id,raw,{...q,mode:'closed'});
      return 'closed';
    }
    if(!stop){
      if(s.paired||s.revision<q.revision||before.name!==s.name&&s.revision===q.revision)return hold();
      if(before.name===s.name&&before.starts===s.starts&&before.ends===s.ends&&
         before.copy===(await description387(env,s,q.mark)).copy){
        if(s.ends<=now())return hold();
        await save(env,id,raw,{...q,revision:s.revision,formatted:true});
        return 'unchanged';
      }
      if(!canPublish(s)||before.status!==1)return hold();
    }
    return (await publish(env,s,q,q.mark,stop,before.status)).mode;
  }catch(error){
    if(formatOnly&&error instanceof SeatRead344){
      await save(env,id,raw,{...q,retryAt:now()+180});
      return 'delayed';
    }
    return hold();
  }
}

type NativeResult384={stage?:Stage385;state:'live'|'existing'|'held'|'unknown'|'refused'|'closed';id?:string};

async function receipt384(env:Env,s:Source):Promise<NativeResult384>{
  if(!s.raw) return {state:'held'};
  const q=await parse(env,s.id,s.raw);
  if(q.issuer!==await issuer(env,s)||q.authority!==await authority(env,s))return {state:'held'};
  if(q.mode==='live'){
    if(!q.id||q.revision!==s.revision||!canPublish(s)||q.digest!==await nativeDigest349(env,s))return {state:'held'};
    return {state:'live',id:q.id};
  }
  return {state:q.mode==='sending'?'unknown':q.mode};
}

// Calendar reads already hold the source and receipt in their admitted
// snapshot. Reuse the publisher's validation without N+1 reads or a write.
export async function calendarLink386(env:Env,e:{
  id:string; title:string; starts_at:number; ends_at:number; revision:number;
  created_by:string|null; native_raw:string|null; creator_birth:string|null;
  creator_version:number|null; creator_generation:string|null; community:number;
}):Promise<string|null>{
  if(!enabled(env)||!e.native_raw||!e.created_by||!e.creator_birth||e.creator_version===null)return null;
  try{
    const link=await receipt384(env,{
      id:e.id,name:e.title,starts:e.starts_at,ends:e.ends_at,revision:e.revision,edit:0,
      actor:e.created_by,birth:e.creator_birth,generation:e.creator_generation,version:e.creator_version,
      raw:e.native_raw,community:e.community,automatic:1,status:'scheduled',closed:0,paired:0,transfer:null
    });
    return link.state==='live'&&link.id?url(link.id):null;
  }catch{return null;}
}

// A link is safe to use only for this signed date and revision. Never
// attach another organizer's event just because a name looks similar.
export async function nativeLink384(env:Env,id:string,revision:number):Promise<string|null>{
  if(!enabled(env)||!valid.test(id))return null;
  try{
    const s=await source(env,id,null,true).first<Source>();
    if(!s||s.revision!==revision)return null;
    const link=await receipt384(env,s);
    return link.state==='live'?link.id??null:null;
  }catch{return null;}
}

// The owner's 17 December policy permits one external event per real
// calendar date. It does not override a previous manual stop, unsuccessful
// delivery, conflicting inventory or transfer to another publisher.
export async function ensureNative384(env:Env,id:string,revision:number):Promise<NativeResult384>{
  if(isLinked389(id))return {state:'existing'};
  if(!enabled(env)||!valid.test(id)||!Number.isSafeInteger(revision))return {state:'held',stage:'source'};
  let stage:Stage385='source';
  try{
    const s=await source(env,id,null,true).first<Source>();
    if(!s||s.revision!==revision||!snow343(s.actor)||!Number.isSafeInteger(s.version)||
       !s.birth||!Number.isSafeInteger(s.revision)||s.revision<1)return {state:'held'};
    if(s.raw!==null)return await receipt384(env,s);
    const mark=(s.community?'e384_':'r384_')+
      (await sign(env.COOKIE_SECRET,'raid-native-mark349',JSON.stringify(identity(s)))).slice(0,12);
    if(!canPublish(s)&&!s.paired)return {state:'held'};
    if(s.paired){
      // An external owner is always read-only. No claim or POST is allowed.
      stage='inventory';
      await inventory349(env,id,mark,s,undefined,{transfer:transfer384(s)});
      return {state:'held'};
    }
    // Check Discord's guild-wide list exactly once, UNDER the start lock.
    // An early read cannot see a competing publisher after this point and
    // can exhaust the route's read budget before the authoritative check.
    // A separate detail GET is still mandatory after a confirmed write.
    stage='claim';
    const q=await publish(env,s,null,mark,false,undefined);
    return q.mode==='live'&&q.id?{state:'live',id:q.id}:
      {state:q.mode==='refused'?'refused':'unknown'};
  }catch(error){
    if(error instanceof NativeCollision384)return {state:'existing',id:error.match};
    return {state:'held',stage:error instanceof Preflight385?error.stage:stage};
  }
}
