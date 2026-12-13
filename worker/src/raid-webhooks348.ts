/** One opt-in, aggregate snapshot feed per Forever raid. The organizer can
 * authorize this event only. The receiver URL and root signing key live only
 * in operator configuration, never in a command, receipt or browser reply. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {sign,verify} from './site-core';
import {communityFeatures,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild,validForeverInstall} from './forever-discord';
import {deliveryOrganizer350,guildActorBatch219,guildOrganizerMemberNow219,type GuildActor219} from './guild-command-authority219';
import {foreverMember343,sourceAccess343} from './raid-resources343-provider';
import {eventParticipantSql226} from './guild-event-owner226';
import {discordCommandOwner225} from './discord-command-owner225';
import {privacySubjectKey} from './privacy-serving-authority';
import {cutoffSql332} from './raid-signup-deadline332';
import {OpsInput343,type OpsView343} from './raid-ops-types343';
import {receiver348,dispatch348,testVector355} from './raid-webhook-provider348';

const prefix='raid-tools343:webhook:',title='Signed raid webhook';
const changed=()=>new OpsInput343('The raid, connection or access changed. Reopen the webhook as the original organizer.');
const validEvent=/^[\w-]{22}$/;
const enabled=(env:Env)=>validForeverInstall(env)&&destination(env)?.guild===guild&&communityFeatures(env).has('events');
const scope=`e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const admitted=(env:Env,id:string)=>`${eventParticipantSql226(env,id)}
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=${id} AND j.state<>'complete')`;

// The server gate is independent of the short-lived event receipts. No
// identities, endpoints, root secrets or externally supplied text are stored.
const policyKey='raid-webhook355:forever',serverTitle='Forever webhooks';
type Server355={mode:'prepared'|'enabled'|'off';epoch:string;target:string;seal:string};
const serverSeal=(env:Env,p:Omit<Server355,'seal'>)=>sign(env.COOKIE_SECRET,'raid-webhook-server355',
  JSON.stringify([guild,p.mode,p.epoch,p.target]));
async function policy355(env:Env,raw:string|null){
  if(raw===null)return null;
  const p=JSON.parse(raw) as Server355;
  if(!p||!['prepared','enabled','off'].includes(p.mode)||!validEvent.test(p.epoch)||p.seal!==await serverSeal(env,p))throw changed();
  return p;
}
async function approved355(env:Env,raw:string|null){
  const p=await policy355(env,raw);
  if(p?.mode!=='enabled')return null;
  const to=await receiver348(env);
  if(!to||p.target!==to.tag)return null;
  return {...to,epoch:p.epoch,tag:await sign(env.COOKIE_SECRET,'raid-webhook-target355',JSON.stringify([p.epoch,to.tag]))};
}

export async function serverHooks355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!enabled(env)||a.guild!==guild||!validEvent.test(e.id)||Object.keys(fields).length||
    !discordCommandOwner225(env,a.id,env.GUILD_ID)||!await deliveryOrganizer350(env,a.id,guild))throw changed();
  const [row]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT (SELECT value FROM site_settings WHERE key=?2) raw
    FROM community_events e WHERE ${scope} AND e.revision=?3`).bind(e.id,policyKey,e.revision)]);
  const record=row?.results[0] as {raw:string|null}|undefined;
  if(!record)throw changed();
  const raw=record.raw,p=await policy355(env,raw),to=await receiver348(env);
  const on=!!to&&p?.mode==='enabled'&&p.target===to.tag;
  const back={label:'Show server status',value:'view'};
  const actions=[{label:to?'Set approved receiver':'Prepare with delivery off',value:'set'},
    ...(p&&p.mode!=='off'?[{label:'Refresh signing generation',value:'refresh-key'},{label:'Reset server webhooks',value:'reset'}]:[])];
  const report={version:1,delivery:on?'enabled':'off',review:p?.mode??'unset',receiverConfigured:!!to,
    generation:p?.epoch.slice(-8)??null,scope:'Forever · individual organizer approval',schema:'raid.snapshot v1'};
  if(value==='view')return {title:serverTitle,lines:[
    on?'Approved receiver active. Each raid still needs organizer consent.':'Delivery is off. Setup alone never authorizes a raid.',
    to?'Deployment has an eligible receiver. Review its configuration before setting it.':'Only an owner-approved HTTPS receiver and signing secret in deployment configuration can enable delivery.',
    'Set or refresh replaces the signing generation. Older approvals pause until every organizer reviews the new setup.',
    'No free-text addresses, player names, notes or Discord IDs. The sample signs fictitious data offline.'
  ],copy:JSON.stringify(report),actions:[...actions,{label:'Export offline signature test',value:'vector'}]};
  if(value==='vector')return {title:'Webhook test vector',lines:[
    'Offline fixture only. The 32-byte all-zero test root is prohibited in production. No request was sent.',
    'Derive HMAC-SHA256(root, olympus.raid.v1.EVENT.KEY_ID). Sign TIMESTAMP.DELIVERY.BODY with the raw result. Use unpadded base64url.'
  ],copy:await testVector355(),actions:[back]};
  const m=/^(set|reset|refresh-key)(?::([0-9]{10}):([a-zA-Z0-9_-]{43}))?$/.exec(value);
  const option=actions.find(x=>x.value===m?.[1]);
  if(!option||!m)throw changed();
  const op=m[1],until=m[2]?Number(m[2]):Math.min(now()+120,a.deadline);
  // Refresh can't silently enable a prepared deployment or approve a changed target.
  const mode=op==='reset'?'off':op==='set'?to?'enabled':'prepared':on?'enabled':'prepared';
  const context=JSON.stringify([guild,e.id,e.revision,a.id,a.birth,a.version,a.generation,op,raw,to?.tag,mode,until]);
  const token=await sign(env.COOKIE_SECRET,'raid-webhook-intent355',context);
  if(!m[2])return {title:serverTitle,lines:[option.label+'?',
    mode==='enabled'?'Use only the reviewed, fixed deployment receiver. Each event needs new consent.':
      'Delivery will remain off, even if deployment credentials change. Set an eligible receiver separately.',
    'Existing authorizations stop. Requests already in flight may still arrive.'
  ],actions:[{label:'Confirm · '+option.label,value:op+':'+until+':'+token},back]};
  if(m[3]!==token||until<=now())throw changed();
  const next:Omit<Server355,'seal'>={mode,epoch:randomToken(),target:mode==='enabled'?to!.tag:''};
  const data=JSON.stringify({...next,seal:await serverSeal(env,next)});
  const [save]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?2,?3,unixepoch() FROM community_events e WHERE ${scope} AND e.revision=?4 AND unixepoch()<?5
      AND (SELECT value FROM site_settings WHERE key=?2) IS ?6
    ON CONFLICT(key) DO UPDATE SET value=?3,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?6`)
    .bind(e.id,policyKey,data,e.revision,until,raw)]);
  if(save?.meta.changes!==1)throw changed();
  return {title:serverTitle,lines:[mode==='enabled'?'Server setup saved. Organizers must approve each event.':
    mode==='prepared'?'Prepared offline. Delivery remains off.':'Server authorizations reset. Delivery is off.'],actions:[back]};
}

type Source={
  id:string;actor:string;birth:string;version:number;generation:string|null;revision:number;
  starts:number;ends:number;cutoff:number;capacity:number|null;accepted:number;bench:number;
  status:'cancelled'|'scheduled';retain:number;raw:string|null;policy:string|null;
};
const snapshot=(env:Env,id:string,owner?:string,marker?:string)=>env.DB.prepare(`SELECT e.id,e.created_by actor,u.account_incarnation birth,
  u.session_version version,p.generation,e.revision,e.status,e.starts_at starts,e.ends_at ends,
  ${cutoffSql332()} cutoff,e.capacity,MIN(e.retain_until,e.ends_at+86400) retain,
  COUNT(CASE WHEN s.decision='accepted' THEN 1 END) accepted,COUNT(CASE WHEN s.decision='bench' THEN 1 END) bench,
  (SELECT value FROM site_settings WHERE key=?2) raw,(SELECT value FROM site_settings WHERE key='${policyKey}') policy
  FROM community_events e JOIN site_users u ON e.created_by=u.discord_id
  LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
  LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.status='yes' AND s.rsvp_starts_at=e.starts_at
    AND ${admitted(env,'s.discord_id')}
  WHERE ${scope} AND ${admitted(env,'e.created_by')}
    AND (?3 IS NULL OR (e.created_by=?3
      AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key=?4 AND retain_until>unixepoch())
      AND (?5=1 OR EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=?3 AND c.status='member' AND c.verified_at IS NOT NULL))))
  GROUP BY e.id`).bind(id,prefix+id,owner??null,marker??null,owner&&discordCommandOwner225(env,owner,env.GUILD_ID)?1:0);
const checkedSnapshot=async(env:Env,id:string,owner:string)=>snapshot(env,id,owner,await privacySubjectKey(env,owner));
const running=(s:Source)=>s.status==='scheduled'&&s.ends>now();
function payload(s:Source){
  // SQLite affinities are not a serialization contract. Never forward a
  // malformed projection as text, even if an old table accepted it.
  if(!validEvent.test(s.id)||!['scheduled','cancelled'].includes(s.status)||
     ![s.revision,s.starts,s.ends,s.cutoff,s.accepted,s.bench,s.retain].every(Number.isSafeInteger)||
     s.capacity!==null&&!Number.isSafeInteger(s.capacity))return null;
  const status=s.status==='cancelled'?'cancelled':running(s)?'scheduled':'ended';
  return {status,body:JSON.stringify({version:1,type:'raid.snapshot',eventId:s.id,revision:s.revision,
    status,startsAt:s.starts,endsAt:s.ends,signupClosesAt:s.cutoff,capacity:s.capacity,accepted:s.accepted,bench:s.bench})};
}
const approval=(env:Env,s:Source,kid:string,tag:string)=>sign(env.COOKIE_SECRET,'raid-webhook-authority348',
  JSON.stringify([guild,s.id,s.actor,s.birth,s.version,s.generation,kid,tag]));
async function organizer(env:Env,id:string){
  const [staff,member,source]=await Promise.all([guildOrganizerMemberNow219(env,id,guild),
    foreverMember343(env,id),sourceAccess343(env,id)]);
  return staff&&member?.ok&&source;
}

type Receipt={
  mode:'watching'|'pending'|'held'|'revoked'|'ended';kid:string;approval:string;nonce:string;
  next:number;retain:number;digest:string;delivery:string;last:'none'|'uncertain'|'acknowledged';at:number;seal?:string;
};
const seal=(env:Env,id:string,q:Receipt)=>sign(env.COOKIE_SECRET,'raid-webhook-receipt348',
  JSON.stringify([id,{...q,seal:undefined}]));
async function parse(env:Env,id:string,raw:string){
  let q:Receipt;
  try{q=JSON.parse(raw);}catch{throw changed();}
  if(!q||!validEvent.test(id)||q.seal!==await seal(env,id,q))throw changed();
  return q;
}
async function save(env:Env,id:string,q:Receipt,old:string|null,actor?:{a:GuildActor219;s:Source;until:number}){
  const raw=JSON.stringify({...q,seal:await seal(env,id,q)});
  const statement=actor?env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?2,?3,unixepoch() FROM community_events e WHERE ${scope} AND e.created_by=?4 AND e.revision=?5
      AND unixepoch()<?6 AND (SELECT value FROM site_settings WHERE key=?2) IS ?7
      AND (SELECT value FROM site_settings WHERE key='${policyKey}') IS ?8
    ON CONFLICT(key) DO UPDATE SET value=?3,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?7`)
    .bind(id,prefix+id,raw,actor.a.id,actor.s.revision,actor.until,old,actor.s.policy):
    env.DB.prepare('UPDATE site_settings SET value=?,updated_at=unixepoch() WHERE key=? AND value=?')
      .bind(raw,prefix+id,old);
  const result=actor?(await guildActorBatch219(env,actor.a,[statement]))[0]:await statement.run();
  return result?.meta.changes===1?raw:null;
}

const back={label:'Back to status',value:'view'};
export async function webhooks348(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!enabled(env)||a.guild!==guild||!validEvent.test(e.id)||Object.keys(fields).length)throw changed();
  const [row]=await guildActorBatch219(env,a,[await checkedSnapshot(env,e.id,a.id)]);
  const s=row?.results[0] as Source|undefined;
  if(!s||s.actor!==a.id||s.revision!==e.revision)throw changed();
  const to=await approved355(env,s.policy),q=s.raw===null?null:await parse(env,s.id,s.raw);
  const active=q?.mode==='watching'&&to&&q.approval===await approval(env,s,q.kid,to.tag);
  const actions:NonNullable<OpsView343['actions']>=[];
  if(to&&running(s)&&q?.mode!=='pending'){
    if(!q||q.mode==='revoked')actions.push({label:'Enable for this raid',value:'enable'});
    else if(active)actions.push({label:'Rotate event key',value:'rotate'});
    else actions.push({label:'Review & resume',value:'resume'});
  }
  if(q&&q.mode!=='revoked')actions.push({label:'Revoke webhook',value:'revoke'});
  if(value==='view'){
    const lines=[to?'Owner receiver configured.':'Off. Ask the owner to configure a secure receiver and signing secret.'];
    if(q?.mode==='pending')lines.push('A dispatch is in progress or its result is unknown. Check the receiver before revoking.');
    else if(!q||q.mode==='revoked')lines.push('This raid has no active subscription.');
    else if(q.mode==='ended')lines.push('Final snapshot delivered. Monitoring ended.');
    else if(active)lines.push('Watching this raid. Next check at or after <t:'+q.next+':R>.');
    else lines.push('Paused. Check organizer access and receiver settings before resuming.');
    if(q&&q.last!=='none')lines.push((q.last==='acknowledged'?'Receiver acknowledged':'Delivery uncertain. Check the receiver for')+
      ' '+q.delivery+' · <t:'+q.at+':F>.');
    lines.push('Only changed snapshots are sent. An uncertain delivery is never automatically repeated.');
    const sample=payload(s);
    if(sample)lines.push('Snapshot preview · local JSON export only. No signing key, delivery or acknowledgment is created.');
    if(q)lines.push('Event key version · '+q.kid.slice(-8)+' · '+q.mode+'.');
    return {title,lines,actions,...(sample?{copy:sample.body}:{})};
  }
  const [op,ts,mac,...extra]=value.split(':');
  const action=actions.find(x=>x.value===op);
  if(!action||extra.length)throw changed();
  const intent=(until:number)=>JSON.stringify([s.id,s.revision,s.raw,a.id,a.birth,a.version,a.generation,to?.tag,op,until]);
  if(ts===undefined){
    const until=now()+180;
    const lines=op==='revoke'?['Stop this raid’s webhook. A request already in flight may still arrive.']:[
      'Send this raid’s schedule, status, capacity and accepted and bench totals to the owner’s fixed receiver until it ends.',
      'The receiver gets an event ID and revision. Names, Discord IDs, titles, notes and links stay private.',
      'This creates a new event signing key. Previously attempted snapshots will not be replayed.'
    ];
    return {title,lines,actions:[{label:'Confirm · '+action.label,value:op+':'+until+':'+await sign(env.COOKIE_SECRET,'raid-webhook-intent348',intent(until))},back]};
  }
  const until=Number(ts);
  if(!mac||!/^\d{10}$/.test(ts)||until<=now()||
     !await verify(env.COOKIE_SECRET,'raid-webhook-intent348',intent(until),mac))throw changed();
  const revoke=op==='revoke';
  if(!revoke&&(!to||!await organizer(env,a.id)))throw changed();
  // Include the server generation in the opaque event key ID, keeping
  // the receiver's existing v1 per-event derivation format.
  const kid=revoke?randomToken():(await sign(env.COOKIE_SECRET,'raid-webhook-kid355',JSON.stringify([to!.epoch,s.id,randomToken()]))).slice(0,22);
  const next:Receipt={mode:revoke?'revoked':'watching',kid,nonce:randomToken(),next:revoke?0:now(),retain:s.retain,
    approval:revoke?'':await approval(env,s,kid,to!.tag),digest:q?.digest??'',delivery:q?.delivery??'',
    last:q?.last??'none',at:q?.at??0};
  if(!await save(env,s.id,next,s.raw,{a,s,until}))throw changed();
  return {title,lines:[revoke?'Webhook revoked. An in-flight dispatch may still arrive.':
    'Event key updated. The background check will send the next changed snapshot.'],actions:[back]};
}

export const webhooksDue348=`key GLOB '${prefix}*' AND CASE WHEN json_valid(value) THEN
  json_extract(value,'$.mode')='watching' AND json_extract(value,'$.next')<=unixepoch()
  AND json_extract(value,'$.retain')>unixepoch() END`;

/** One due raid per continuation. Claim before the only POST. Crashes and
 * ambiguous responses stay visible and cannot be retried by the scheduler. */
export async function advanceWebhooks348(env:Env){
  const row=await env.DB.prepare(`SELECT key,value FROM site_settings WHERE ${webhooksDue348}
    ORDER BY json_extract(value,'$.next'),key LIMIT 1`).first<{key:string;value:string}>();
  if(!row)return;
  const id=row.key.slice(prefix.length),raw=row.value;
  let q:Receipt;
  try{q=await parse(env,id,raw);}catch{
    await env.DB.prepare("UPDATE site_settings SET value=json_set(value,'$.mode','damaged') WHERE key=? AND value=?")
      .bind(row.key,raw).run();
    return;
  }
  const hold=()=>save(env,id,{...q,mode:'held',next:0},raw);
  const s=await snapshot(env,id).first<Source>();
  const to=s&&enabled(env)?await approved355(env,s.policy):null;
  if(!to){await hold();return;}
  if(!s||s.raw!==raw||q.approval!==await approval(env,s,q.kid,to.tag)){await hold();return;}
  const data=payload(s);
  if(!data){await hold();return;}
  const {body,status}=data,digest=await sign(env.COOKIE_SECRET,'raid-webhook-body348',body);
  const watch={...q,retain:s.retain,next:now()+300};
  if(q.digest===digest){await save(env,id,watch,raw);return;}
  if(!await organizer(env,s.actor).catch(()=>false)){await hold();return;}
  const pending:Receipt={...watch,mode:'pending',next:0,digest,delivery:randomToken(),last:'uncertain',at:now()};
  const claim=await save(env,id,pending,raw);
  if(!claim)return;
  const fresh=await (await checkedSnapshot(env,id,s.actor)).first<Source>();
  if(!fresh||fresh.policy!==s.policy||fresh.raw!==claim||q.approval!==await approval(env,fresh,q.kid,to.tag)){
    await save(env,id,{...q,mode:'held',next:0},claim);
    return;
  }
  if(payload(fresh)?.body!==body){
    // Another RSVP landed while checking Discord. No delivery was attempted.
    await save(env,id,{...q,next:now()+60},claim);
    return;
  }
  const ok=await dispatch348(to,id,q.kid,pending.delivery,body).catch(()=>false);
  await save(env,id,{...pending,mode:!ok?'held':status==='scheduled'?'watching':'ended',next:now()+300,
    last:ok?'acknowledged':'uncertain'},claim);
}
