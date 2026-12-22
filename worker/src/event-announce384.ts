import {movedRaid416} from './raid-move-queue416';
import {serverSlot397} from './raid-server-time394';
import {isTargeted414} from './raid-targeted-marker414';
/** The owner's 17 Dec 2026 decision applies one public mention per new
 * guild date in Forever. A date is the unit of delivery, not a revision.
 * No free text, signup records or creator IDs are copied to settings. */
import type {Env} from './env';
import {now} from './db';
import {sign} from './site-core';
import {siteMemberLink} from './site-return';
import {discord,knownRefusal,ownMessage,exactComponents,type ActionRow} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,holdsForeverQuarantine338} from './forever-discord';
import {forumEnabled342} from './raid-forum342';
import {memberAllows,raidViewerAllows341} from './raid-poll-audience340';
import {raidEmbedKeys383} from './raid-roster-view382';
import {PRIVACY_REPLAY,privacyGenerationExpressionFenceSql,privacyProviderCustodyDatabase,privacySubjectKey} from './privacy-serving-authority';
import {eventNoticeKey384 as prefix,eventNoticeFree384,expiredNoticeSql394} from './event-notice-key384';
import {autoScope384,autoKind384,noTransfer384} from './event-scope384';
import {creatorVisible386} from './event-creator386';
import {activityLines388,eventTitle388} from './event-description387';

export {eventNoticeFree384};
const news='1578862259348832431';
export const announcementChannel384=(community:boolean)=>community?news:FOREVER_RAID_CHANNEL;
const snow=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{16,19}$/.test(v);
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const empty=(v:unknown)=>Array.isArray(v)&&!v.length;
type Outcome='pinged'|'posted'|'refused'|'unknown'|'held'|'skipped';
type Event384={id:string;revision:number;actor:string;generation:string|null;title:string;details:string;starts:number;ends:number;
  community:boolean;status?:'scheduled'|'cancelled'};
type Receipt={state:'sending'|'unknown'|'refused'|'posted'|'pinged';revision:number;message:string|null;
  native:string|null;cancelled:boolean;digest:string;pending?:string;retry?:number;format?:386|388;byline?:boolean};

// A previously claimed manual publication or mirror, including an uncertain
// one, blocks automatic creation. Only the requested Tanaris date is backfilled.
const approved=`(e.created_at>=1797529800 OR (e.id='jCZAmmvY5xqx3IBbYL81iw' AND e.op_id='community370:'||e.id))`;
const isolated=`NOT EXISTS(SELECT 1 FROM community_event_deliveries d384 WHERE d384.event_id=e.id AND d384.purpose='publication')
 AND NOT EXISTS(SELECT 1 FROM site_settings f384 WHERE f384.key='raid-mirror355:'||e.id) AND ${noTransfer384}
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t384 WHERE t384.event_id=e.id)`;
const allowed=`${approved} AND ${isolated} AND e.retain_until>unixepoch()
 AND ((${autoScope384}) OR (e.status='cancelled' AND (${autoKind384})))`;
export const firstNoticeDue394=`(${allowed} AND e.status='scheduled' AND ${eventNoticeFree384('e.id')})`;
const nativeChanged=`e.status='scheduled' AND EXISTS(SELECT 1 FROM site_settings l384 WHERE l384.key='raid-native349:'||e.id
 AND CASE WHEN json_valid(l384.value) THEN json_extract(l384.value,'$.mode')='live'
  AND json_extract(l384.value,'$.revision')=e.revision
  AND json_extract(l384.value,'$.id') IS NOT json_extract(n384.value,'$.native') END)`;
// The original .384 receipts have no format field. Refresh only a known
// live pointer. The same quiet path removes attribution after an opt-out.
const refresh=`e.status='scheduled' AND (json_extract(n384.value,'$.format') IS NULL
 OR json_extract(n384.value,'$.format')=386
 OR (json_extract(n384.value,'$.byline')=1 AND NOT ${creatorVisible386('e')}))
 AND EXISTS(SELECT 1 FROM privacy_provider_messages p386 WHERE p386.operation_id=n384.key
  AND p386.state='known' AND p386.purpose='event_publication' AND p386.cleanup_requested=0
  AND p386.message_id=json_extract(n384.value,'$.message') AND p386.retain_until>unixepoch())`;
export const eventNoticeDue384=`(${allowed} AND (
  (e.status='scheduled' AND ${eventNoticeFree384('e.id')}) OR EXISTS(
   SELECT 1 FROM site_settings n384 WHERE n384.key='${prefix}'||e.id AND CASE WHEN json_valid(n384.value)
    THEN json_extract(n384.value,'$.state') IN ('posted','pinged')
     AND COALESCE(json_extract(n384.value,'$.retry'),0)<=unixepoch()
     AND (json_extract(n384.value,'$.revision')<e.revision
       OR json_extract(n384.value,'$.cancelled')<>(e.status='cancelled')
       OR json_extract(n384.value,'$.pending') IS NOT NULL OR (${nativeChanged}) OR (${refresh})) END)))`;

// Free text goes only in a plain embed. The one allowed mention is a
// literal in message content. Neither links nor @ strings are user supplied.
function plain(text:string){
 return text.normalize('NFKC').replace(/(?:https?:\/\/|www\.|discord\.gg\/)\S+|\S*@\S*|\d{17,}/giu,' ')
  .replace(/[^\p{L}\p{M}\p{N} '\-:’·|.,!+?&()]/gu,' ').replace(/\s+/g,' ').trim();
}
// Resolve the calendar author's own current account in Forever. A user
// mention would expose the snowflake. Keep only safe, non-linking text.
async function creator(env:Env,actor:string){
 const r=await discord(env,'GET','/guilds/'+guild+'/members/'+actor);
 const m=r.value;
 if(r.status!==200||!record(m)||!record(m.user)||m.user.id!==actor||
    m.user.bot!==undefined&&m.user.bot!==false||m.pending!==undefined&&m.pending!==false||
    !Array.isArray(m.roles)||!m.roles.every(snow)||holdsForeverQuarantine338(m.roles)||
    m.communication_disabled_until!=null&&(typeof m.communication_disabled_until!=='string'||
      !(Date.parse(m.communication_disabled_until)<=Date.now())))return null;
 const display=(v:unknown)=>{
  if(typeof v!=='string'||v.length>128)return '';
  const name=v.normalize('NFKC');
  if(/[@<>/:#|]|\d{17}|\.[\p{L}\p{N}]{2,}/u.test(name))return '';
  return plain(name);
 };
 const handle=m.user.username;
 const user=typeof handle==='string'&&/^[a-z0-9_.]{2,32}$/.test(handle)&&!/\d{17}/.test(handle)?handle:'';
 const name=display(m.user.global_name)||display(m.nick);
 if(!user)return name||null;
 const code='`'+user+'`';
 return name&&name.toLowerCase()!==user?name+' ('+code+')':code;
}
function links(e:Event384,native:string|null):ActionRow[]{
 const components:ActionRow['components']=[
  {type:2,style:5,label:e.community?'View on Olympus':'Sign up on Olympus',
   url:siteMemberLink('olympus.roachcouncil.com','community/calendar/'+e.id)}];
 if(native)components.push({type:2,style:5,label:'Follow in Discord',url:'https://discord.com/events/'+guild+'/'+native});
 return [{type:1,components}];
}
function body(e:Event384,native:string|null,first:boolean,name:string){
 const cancelled=e.status==='cancelled';
 const content=(first?'@everyone · ':'')+'**Olympus Forever · '+(e.community?'Guild event':'Raid')+'**';
 const title=(cancelled?'Cancelled · ':e.community?'🎉 ':'⚔️ ')+eventTitle388(e.title);
 const when=`📅 <t:${e.starts}:F> – <t:${e.ends}:t>  ·  ⏰ <t:${e.starts}:R>\n${serverSlot397(e.starts,e.ends)}`;
 // Like a native listing, a redacted post must not reintroduce its creator
 // through the public itinerary. Never include signup notes or identities.
 const details=name?activityLines388(e.details,e.community):'';
 const actions=e.community?'':(native?'🔔 Follow in Discord for updates.\n':'')+'📝 Sign up on Olympus to request a seat.';
 const description=cancelled?'This date was cancelled. Check the Olympus calendar for other dates.':
  [when+(name?'\n👤 **Created by** '+name:''),details,actions].filter(Boolean).join('\n\n');
 return {content,embeds:[{title,color:cancelled?0xed9187:0xd9a84c,description}],
  components:cancelled?[]:links(e,native),allowed_mentions:{parse:first?['everyone']:[]}};
}
type Payload=ReturnType<typeof body>;
const digest=(env:Env,id:string,channel:string,x:Payload)=>sign(env.COOKIE_SECRET,'event-announce384',
 JSON.stringify([guild,channel,id,x.content,x.embeds[0]!.title,x.embeds[0]!.color,x.embeds[0]!.description,x.components]));

type ReadPermission416=(path:string)=>Promise<unknown>;
const permissionRead=(env:Env):ReadPermission416=>async path=>{
 const r=await discord(env,'GET',path);
 return r.status===200?r.value:null;
};
// Share the room and bot lookups only within one dispatch. Each player
// still needs their own current member record and channel overwrite check.
export function moveAudience416(env:Env){
 const cache=new Map<string,Promise<unknown>>();
 const fetchOne:ReadPermission416=async path=>{
   const r=await discord(env,'GET',path);
   if(r.status===404&&path.includes('/members/')&&!path.endsWith('/'+bot))return null;
   if(r.status!==200||!record(r.value))throw Error('room access unavailable');
   return r.value;
 };
 const read:ReadPermission416=path=>{
   const pending=cache.get(path)??fetchOne(path);
   cache.set(path,pending);
   return pending;
 };
 const room=permission(env,FOREVER_RAID_CHANNEL,false,undefined,read).catch(()=>false);
 return async (id:string)=>{
   if(!await room)throw Error('room access held');
   return permission(env,FOREVER_RAID_CHANNEL,false,id,read);
 };
}
async function permission(env:Env,channel:string,first:boolean,viewer?:string,read=permissionRead(env)){
 const server='/guilds/'+guild;
 const [self,g,m,c,leader]=await Promise.all(['/users/@me',server,server+'/members/'+bot,'/channels/'+channel,
  ...(viewer?[server+'/members/'+viewer]:[])].map(read));
 const required=(1n<<10n)|(1n<<11n)|(1n<<14n)|(1n<<16n)|(first?1n<<17n:0n);
 return record(self)&&self.id===bot&&self.bot===true&&record(c)&&c.guild_id===guild&&c.id===channel&&
  (!viewer||c.name==='raid-announcements'&&record(leader)&&Array.isArray(leader.roles)&&!holdsForeverQuarantine338(leader.roles)&&
    (leader.communication_disabled_until==null||typeof leader.communication_disabled_until==='string'&&Date.parse(leader.communication_disabled_until)<=Date.now())&&
    raidViewerAllows341(viewer,g,leader,c,(1n<<10n)|(1n<<16n)))&&
  (channel===news?c.type===5&&c.name==='announcements':c.type===0||c.type===5)&&
  record(m)&&record(m.user)&&m.user.bot===true&&Array.isArray(m.roles)&&!holdsForeverQuarantine338(m.roles)&&
  m.communication_disabled_until==null&&memberAllows(bot,g,m,c,required);
}

export const fillPermission394=(env:Env,viewer:string)=>permission(env,FOREVER_RAID_CHANNEL,true,viewer);
export const invitationPermission395=(env:Env,recipient:string)=>permission(env,FOREVER_RAID_CHANNEL,false,recipient);
export {original as originalNotice384};
function original(value:unknown,channel:string){
 if(!record(value)||!ownMessage(value,{guild,channel,host:''},bot)||
    value.guild_id!==undefined&&value.guild_id!==guild||value.application_id!=null&&value.application_id!==bot||
    !empty(value.mentions)||!empty(value.mention_roles)||!empty(value.attachments)||value.message_reference!=null||
    value.poll!=null||value.sticker_items!==undefined&&!empty(value.sticker_items)||
    value.flags!==undefined&&(typeof value.flags!=='number'||(value.flags&4)!==0))return null;
 return value;
}

// On an interrupted PATCH the old and the attempted bodies are the only
// acceptable sources for a future edit. A foreign copy never grants authority.
async function observed(env:Env,e:Event384,channel:string,m:ReturnType<typeof original>){
 if(!m||!Array.isArray(m.components)||!Array.isArray(m.embeds)||m.embeds.length!==1)return null;
 const b=m.embeds[0];
 if(!record(b)||!raidEmbedKeys383(b,['type','flags','title','description','color'])||
    b.type!==undefined&&b.type!=='rich'||b.flags!==undefined&&b.flags!==0||
    typeof b.title!=='string'||typeof b.description!=='string'||typeof b.color!=='number')return null;
 const row=m.components[0];
 const last=record(row)&&Array.isArray(row.components)?row.components[1]?.url:undefined;
 const native=typeof last==='string'?last.split('/').at(-1):null;
 if(native!=null&&!snow(native))return null;
 const rows=m.components.length?links(e,native??null):[];
 if(!exactComponents(m,rows))return null;
 return digest(env,e.id,channel,{content:m.content,embeds:[{title:b.title,color:b.color,description:b.description}],
  components:rows,allowed_mentions:{parse:[]}});
}

// Claim and recipient custody share one transaction. The public receipt
// stores a digest, never the organizer's identity, note or audience.
const current=(q:Receipt)=>`EXISTS(SELECT 1 FROM community_events e JOIN site_users u384 ON u384.discord_id=e.created_by
 WHERE e.id=?1 AND e.revision=?2 AND e.created_by=?3 AND e.title=?4 AND e.starts_at=?5 AND e.ends_at=?6 AND e.status=?7
 AND (e.op_id='community370:'||e.id)=?8 AND e.details=?9
 AND u384.in_server=1 AND u384.denied=0 AND ${privacyGenerationExpressionFenceSql('?3','?10')}
 AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j384 WHERE j384.subject_id=?3 AND j384.state<>'complete')
 AND NOT EXISTS(SELECT 1 FROM members b384 WHERE b384.discord_id=?3 AND b384.banned=1)
 AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers x384 WHERE x384.subject_key=?11 AND x384.retain_until>unixepoch())
 AND ${q.byline?creatorVisible386('e'):'1'} AND ${allowed})`;
const params=async(env:Env,e:Event384)=>[e.id,e.revision,e.actor,e.title,e.starts,e.ends,e.status??'scheduled',
 e.community?1:0,e.details,e.generation,await privacySubjectKey(env,e.actor)];
const refs=(e:Event384)=>JSON.stringify([{id:e.actor,g:e.generation}]);
const custody=`EXISTS(SELECT 1 FROM privacy_provider_messages p384 WHERE p384.operation_id=?12
 AND p384.purpose='event_publication' AND p384.channel_id=?13 AND p384.subjects=?14 AND p384.state='known'
 AND p384.message_id=?15 AND p384.cleanup_requested=0 AND p384.retain_until>unixepoch())`;

async function send(env:Env,e:Event384,channel:string,payload:Payload,q:Receipt,targeted:boolean){
 const db=env.DB,key=prefix+e.id,value=JSON.stringify(q);
 const result=await db.batch([
  db.prepare(`INSERT INTO site_settings(key,value,updated_at) SELECT ?12,?13,unixepoch()
   WHERE ${current(q)} AND ${eventNoticeFree384('?1')}
   ${payload.allowed_mentions.parse.length?'AND NOT EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND ('+isTargeted414('e')+' OR '+movedRaid416+'))':''}
   ON CONFLICT(key) DO NOTHING`).bind(...await params(env,e),key,value),
  db.prepare(`INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
   SELECT ?1,'event_publication',?2,?3,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY} WHERE changes()=1`).bind(key,refs(e),channel)
 ]);
 if(result[0]?.meta.changes!==1||result[1]?.meta.changes!==1)return 'held';
 let state:'unknown'|'refused'|'pinged'|'posted'='unknown',message:string|null=null;
 try{
  const reply=await discord(env,'POST','/channels/'+channel+'/messages',{
    ...payload,...(targeted?{flags:4096}:{}),nonce:'ev'+e.id,enforce_nonce:true});
  if(knownRefusal(reply.status))state='refused';
  if(reply.status===200){
   const m=original(reply.value,channel);
   if(m&&await observed(env,e,channel,m)===q.digest){
    message=m.id;
    // An unexpected notification is not a successful targeted publication.
    // Keep the proven message ID for erasure, and never repeat the POST.
    state=targeted&&m.mention_everyone!==false?'unknown':m.mention_everyone===true?'pinged':'posted';
   }
  }
 }catch{/* The claim remains spent. No automatic second POST. */}
 // A late acknowledgement must survive a concurrent erasure. Mark the
 // original pointer for cleanup if the subject's generation has changed.
 const saved=await privacyProviderCustodyDatabase(env).prepare(`UPDATE privacy_provider_messages
  SET state=?4,message_id=?5,updated_at=unixepoch(),cleanup_requested=MAX(cleanup_requested,
    CASE WHEN ${privacyGenerationExpressionFenceSql('?6','?7')} THEN 0 ELSE 1 END)
  WHERE operation_id=?1 AND channel_id=?2 AND (subjects=?3 OR subjects='[]' AND cleanup_requested=1)
  AND purpose='event_publication' AND state='claimed' AND message_id IS NULL`)
  .bind(key,channel,refs(e),message?'known':state,message,e.actor,e.generation).run();
 if(saved.meta.changes!==1)return 'unknown';
 const final=await db.prepare('UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?2')
  .bind(key,value,JSON.stringify({...q,state,message})).run();
 return final.meta.changes===1?state:'unknown';
}

// A stale lock rotates after three minutes. The new editor always reads
// the original first, so losing a PATCH response cannot cause a second ping.
async function edit(env:Env,e:Event384,channel:string,payload:Payload,q:Receipt,raw:string,authorize:()=>Promise<boolean>){
 const prior=JSON.parse(raw) as Receipt;
 if(!prior||!snow(prior.message)||!['pinged','posted'].includes(prior.state)||prior.revision>e.revision||
    (prior.retry??0)>now())return 'held';
 // Logging out can invalidate publishing authority for the native listing.
 // A privacy edit may preserve its existing button only after validating
 // the old message, digest and exact URL. It can never add a new button.
 const retainLink=!q.cancelled&&prior.revision===e.revision&&prior.native&&!q.native;
 if(retainLink&&(!prior.byline||q.byline||!snow(prior.native)))return 'held';
 if(!prior.pending&&prior.revision===e.revision&&prior.cancelled===q.cancelled&&prior.native===q.native&&
    prior.format===q.format&&prior.byline===q.byline)return 'posted';
 const db=env.DB,path='/channels/'+channel+'/messages/'+prior.message,key=prefix+e.id;
 const source=[...await params(env,e),key,channel,refs(e),prior.message];
 const read=async()=>{
  const reply=await discord(env,'GET',path);
  const m=reply.status===200?original(reply.value,channel):null;
  if(!m||m.id!==prior.message||retainLink&&!exactComponents(m,links(e,prior.native)))return null;
  return observed(env,e,channel,m);
 };
 const seen=await read();
 if(seen===null||(seen!==prior.digest&&seen!==prior.pending))return 'held';
 if(retainLink){
   payload=body(e,prior.native,false,'');
   q={...q,native:prior.native,digest:await digest(env,e.id,channel,payload)};
 }
 const next=JSON.stringify({...q,state:prior.state,message:prior.message});
 const save=async(from:string,to:string)=>(await db.prepare(`UPDATE site_settings SET value=?17,updated_at=unixepoch()
  WHERE key=?12 AND value=?16 AND ${current(q)} AND ${custody}`).bind(...source,from,to).run()).meta.changes===1;
 if(!await authorize())return 'held';
 if(seen===q.digest)return await save(raw,next)?'posted':'held';
 const editing=JSON.stringify({...prior,digest:seen,pending:q.digest,retry:now()+180});
 if(!await save(raw,editing))return 'held';
 const response=await discord(env,'PATCH',path,{...payload,attachments:[]});
 const m=response.status===200?original(response.value,channel):null;
 if(!m||m.id!==prior.message||m.mention_everyone!==false||await observed(env,e,channel,m)!==q.digest||
    await read()!==q.digest)return 'held';
 return await save(editing,next)?'posted':'held';
}

export async function announceEvent384(env:Env,e:Event384,native:string|null,authorize:()=>Promise<boolean>,expected?:string|null):Promise<Outcome>{
 if(!forumEnabled342(env)||!env.DISCORD_BOT_TOKEN||!/^[\w-]{22}$/.test(e.id)||!snow(e.actor)||
    native!==null&&!snow(native))return 'skipped';
 const key=prefix+e.id,channel=announcementChannel384(e.community);
 const source=await env.DB.prepare(`SELECT (SELECT value FROM site_settings WHERE key=?1) previous,(${isTargeted414('e')} OR ${movedRaid416}) targeted,
   CASE WHEN e.status='scheduled' THEN ${creatorVisible386('e')} ELSE 0 END visible
   FROM community_events e WHERE e.id=?2 AND e.created_by=?3 AND e.revision=?4`)
  .bind(key,e.id,e.actor,e.revision).first<{previous:string|null;visible:number;targeted:number}>();
 // A dispatched edit cannot become an initial POST if custody disappears
 // while checking the native listing or organizer.
 if(!source||expected!==undefined&&source.previous!==expected)return 'held';
 const {previous}=source;
 const cancelled=e.status==='cancelled';
 const first=previous===null;
 if(first&&(cancelled||e.starts<=now()))return 'skipped';
 if(cancelled)native=null;
 // A targeted date keeps the calendar link and the silent edit/cancellation
 // path. Only an ordinary first notice may request @everyone permission.
 const mention=first&&source.targeted===0;
 if(!await permission(env,channel,mention)||!await authorize())return 'held';
 const name=!cancelled&&source.visible?await creator(env,e.actor):'';
 if(name===null)return 'held';
 const payload=body(e,native,mention,name);
 const q:Receipt={state:'sending',revision:e.revision,message:null,native,cancelled,format:388,byline:!!name,
  digest:await digest(env,e.id,channel,payload)};
 if(!first)return edit(env,e,channel,payload,q,previous,authorize);
 return send(env,e,channel,payload,q,source.targeted===1);
}

// Once the source event expires, ask the normal privacy lane to clean up
// its one owned message. Never guess an ID from a channel or an embed.
export async function eventNoticeExpiry384(env:Env){
 const stale=expiredNoticeSql394('site_settings');
 const db=env.DB;
 await db.batch([
  db.prepare(`UPDATE privacy_provider_messages SET cleanup_requested=1,updated_at=unixepoch()
   WHERE purpose='event_publication' AND operation_id IN (SELECT key FROM site_settings WHERE ${stale}
    AND EXISTS(SELECT 1 FROM privacy_provider_messages p WHERE p.operation_id=site_settings.key
     AND p.state NOT IN('removed','refused') AND p.cleanup_requested=0) LIMIT 1)`),
  db.prepare(`DELETE FROM site_settings WHERE key IN (SELECT key FROM site_settings WHERE ${stale}
   AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages p WHERE p.operation_id=site_settings.key
    AND p.state NOT IN('removed','refused')) LIMIT 1)`)
 ]);
}
