import {serverSlot397} from './raid-server-time394';
/** Only maintain an announcement previously published to Forever on this
 * particular event. No create, delete, role write, session or signup mutation.
 * The original publication's nonce, operation, sender and message stay put. */
import {officerRoles,type Env} from './env';
import {organizerIds,qualifiesSql,randomToken} from './community-context';
import {closedAnnouncement375,componentsOf,discord,exactPayload,hashOf,ownMessage,refreshIdle375,type Payload} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,holdsForeverQuarantine338} from './forever-discord';
import {memberAllows} from './raid-poll-audience340';
import {discordCommandOwner225} from './discord-command-owner225';
import {discordMemberFenceSql} from './discord-member-fence219';
import {guildReaderUnavailableSql} from './guild-roster-directory';
import {deliveryOrganizer350} from './guild-command-authority219';
import {isSiteAdmin,sign} from './site-core';
import {assistant373,assistantSql373} from './raid-assistants373';
import {boardAccess391} from './raid-board343';
import {handoff391,handoffRaw391,recordHandoff391} from './raid-handoff391';
import {forumEnabled342} from './raid-forum342';
import {forumPreview342} from './raid-forum-provider342';
import {deliveryRoles350,snow343} from './raid-resources343-provider';
import {cutoffSql332} from './raid-signup-deadline332';

import {raidSnapshot382,fieldsDigest382,type Snapshot382} from './raid-snapshot382';
import {raidEmbedKeys383,readRosterFields382} from './raid-roster-view382';
import {autoKind384} from './event-scope384';
import {creatorVisible386} from './event-creator386';
import {activityLines388} from './event-description387';

type Notice = {
  public_details:string|null;
  publisher:number;
  id:string; revision:number; title:string; starts_at:number; duration_min:number; roster_version:string; scoped:number; created_by:string;
  status:'scheduled'|'cancelled'; closed:number; actor:string; actor_account_incarnation:string;
  session_version:number; generation:string|null; message_id:string; event_revision:number;
  claim_nonce:string; op_id:string; frozen_content:string; payload_hash:string; result_code:string|null; updated_at:number;
};
const venue={guild,channel,host:''};
const cutoff=`(${cutoffSql332()}<=unixepoch())`;
const source=`FROM community_event_deliveries d JOIN community_events e ON e.id=d.event_id
  LEFT JOIN site_users u ON u.discord_id=d.actor AND u.account_incarnation=d.actor_account_incarnation AND u.session_version=d.session_version
  LEFT JOIN privacy_subjects p ON p.subject_id=d.actor`;
const custody=`d.purpose='publication' AND d.guild_id='${guild}' AND d.channel_id='${channel}'
  AND d.state='posted' AND d.message_id IS NOT NULL AND d.frozen_content IS NOT NULL AND d.payload_hash IS NOT NULL
  AND d.retain_until>unixepoch() AND e.retain_until>unixepoch() AND e.publication_closed=0
  AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
  AND (e.starts_at>unixepoch() OR d.result_code GLOB 'published382:*' OR d.result_code GLOB 'refresh375:*')
  AND e.starts_at<=e.created_at+366*86400 AND e.revision BETWEEN d.event_revision AND 999999999
  AND ((d.cleanup_requested=0 AND e.status='scheduled') OR (d.cleanup_requested=1 AND e.status='cancelled'))
  AND e.created_by IS NOT NULL`;
const publisher=`u.discord_id IS NOT NULL AND u.in_server=1 AND u.denied=0 AND (p.subject_id IS NULL OR p.state='active')
  AND ${qualifiesSql('e.created_by')} AND NOT (${guildReaderUnavailableSql('e.created_by')})
  AND NOT (${guildReaderUnavailableSql('d.actor')})`;
const eligible=`${custody} AND ${publisher}`;
// A lost publisher is never used to add, change or restore information.
// A pending receipt can prove either of two rosters. A pair of dashes
// represents an already text-only post and needs no privacy work.
const projected=`(d.result_code GLOB 'published382:*' OR
  (d.result_code GLOB 'refresh375:*:*:*:*:*:*:*' AND d.result_code NOT GLOB '*:-:-'))`;
// An unchanged calendar revision can still have a new answer, grouping,
// visibility grant or withdrawal. Periodically re-evaluate other standing
// changes and rotate a single eligible announcement per sweep.
const rosterScope="(e.op_id=e.id OR e.op_id GLOB 'series336:*')";
// An existing button announcement may be paired with a Raid-Helper thread.
// Project the same public itinerary without borrowing its signup authority.
const publicDetails=()=>`CASE WHEN ${rosterScope} AND ${autoKind384} AND ${creatorVisible386('e')}
  AND e.status='scheduled' AND NOT ${cutoff} THEN e.details END`;
const rosterVersion=`(e.signup_generation||'.'||COALESCE((SELECT MAX(j.id) FROM community_event_changes j WHERE j.event_id=e.id),0))`;
const due=`${custody} AND ${refreshIdle375('d.')} AND CASE WHEN ${publisher} THEN (e.revision>d.event_revision
  OR d.result_code GLOB 'refresh375:*'
  OR (e.status='scheduled' AND d.result_code IS NOT 'closed375' AND ${cutoff})
  OR (e.status='scheduled' AND NOT ${cutoff} AND ${rosterScope} AND (
    COALESCE(d.result_code,'') NOT GLOB ('published382:'||${rosterVersion}||':*') OR d.updated_at<=unixepoch()-300)))
   ELSE ${projected} END`;
export const announcementDue375=`EXISTS(SELECT 1 ${source} WHERE ${due})`;

function payload(e:Notice):Payload {
  if(e.status==='cancelled') return {
    content:`**Raid cancelled** · <t:${e.starts_at}:F>\nOpen /raid hub for the current calendar.`,
    components:[],allowed_mentions:{parse:[]}
  };
  const {content}=forumPreview342(e);
  if(e.closed)return closedAnnouncement375(e);
  return {content,components:componentsOf(e.id,e.revision,'',false,true),allowed_mentions:{parse:[]}};
}

type Receipt382 = Pick<Notice,'id'|'message_id'|'event_revision'|'frozen_content'|'payload_hash'|'result_code'>;
type Proof382 = {revision:number; hash:string; roster:string};
const title382='Raid roster';
const color382=0xd9a84c;
const footer382='Choose this date in /raid hub to manage your signup and visibility.';
const empty=(v:unknown)=>Array.isArray(v)&&!v.length;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(r:Record<string,unknown>,allowed:string[])=>Object.keys(r).every(k=>allowed.includes(k));
const embeds382=(snapshot:Snapshot382|null,description:string)=>snapshot?[{
  title:title382,color:color382,...(description?{description}:{}),fields:snapshot.fields,footer:{text:footer382}
}]:[];

// Keep the organizer-approved content hash intact. A separate signed receipt
// binds the roster to this one Discord message without storing names in D1.
const proof382=(env:Env,e:Receipt382,revision:number,hash:string,digest:string,description:string)=>
  sign(env.COOKIE_SECRET,'announcement-roster382',JSON.stringify([guild,channel,e.id,e.message_id,revision,hash,digest,
    ...(description?[description]:[])]));

function matches(m:unknown,e:Receipt382,body:Payload){
  if(!ownMessage(m,venue,bot)||m.id!==e.message_id)return false;
  const extra=m as Record<string,unknown>&typeof m;
  return (extra.guild_id===undefined||extra.guild_id===guild)&&(extra.application_id==null||extra.application_id===bot)
    &&m.mention_everyone===false&&empty(m.mention_roles)&&empty(m.mentions)
    &&(extra.mention_channels===undefined||empty(extra.mention_channels))&&(extra.sticker_items===undefined||empty(extra.sticker_items))
    &&extra.poll==null&&extra.message_reference==null&&Array.isArray(m.components)&&Array.isArray(m.embeds)
    &&exactPayload({...m,embeds:[]},body.content,body.components);
}

// Only the expected rich embed can be stripped for the legacy payload check.
// A structurally valid name change must also prove its signed field digest.
async function rosterMatches382(env:Env,e:Receipt382,m:unknown,p:Proof382) {
  if(!record(m)||!Array.isArray(m.embeds))return false;
  if(p.roster==='-')return empty(m.embeds);
  if(m.flags!==undefined&&(typeof m.flags!=='number'||!Number.isSafeInteger(m.flags)||m.flags<0||(m.flags&4)))return false;
  const b=m.embeds[0];
  if(m.embeds.length!==1||!record(b)||!raidEmbedKeys383(b,['type','flags','title','color','fields','footer','description'])||
    b.description!==undefined&&(typeof b.description!=='string'||!b.description.length||b.description.length>1024)||
    b.type!==undefined&&b.type!=='rich'||b.flags!==undefined&&b.flags!==0||b.title!==title382||b.color!==color382||
    !record(b.footer)||!keys(b.footer,['text','id'])||b.footer.text!==footer382||
    (b.footer.id!==undefined&&(!Number.isSafeInteger(b.footer.id)||(b.footer.id as number)<0)))return false;
  const fields=readRosterFields382(b.fields,5200);
  if(!fields)return false;
  const digest=await fieldsDigest382(env,e.id,p.revision,fields);
  return p.roster===await proof382(env,e,p.revision,p.hash,digest,typeof b.description==='string'?b.description:'');
}

// Until the PATCH settles, accept exactly the last verified body or the
// intended one. Older text-only leases do not carry the optional proof pair.
const pending=/^refresh375:[\w-]{22}:(\d{1,9}):([a-f0-9]{64}):(\d{1,9}):([a-f0-9]{64})(?::([\w-]{43}|-):([\w-]{43}|-))?$/;
const published=/^published382:\d{1,16}\.\d{1,19}:([\w-]{43})$/;
async function observed(env:Env,e:Receipt382,m:unknown):Promise<Proof382|null>{
  if(!ownMessage(m,venue,bot)||typeof m.content!=='string'||!Array.isArray(m.components))return null;
  const held=pending.exec(e.result_code??''), prior=published.exec(e.result_code??'');
  if(!held&&e.result_code?.startsWith('refresh375:')||!prior&&e.result_code?.startsWith('published382:'))return null;
  const proofs=held?[
    {revision:Number(held[1]),hash:held[2]!,roster:held[5]??'-'},
    {revision:Number(held[3]),hash:held[4]!,roster:held[6]??'-'}
  ]:[{revision:e.event_revision,hash:e.payload_hash,roster:prior?.[1]??'-'}];
  if(!held&&e.frozen_content!==m.content)return null;
  for(const p of proofs){
    const body:Payload={content:m.content,components:m.components.length?componentsOf(e.id,p.revision,'',false,true):[],allowed_mentions:{parse:[]}};
    if(matches(m,e,body)&&await hashOf(body)===p.hash&&await rosterMatches382(env,e,m,p))return p;
  }
  return null;
}

// A publisher signing out, leaving or losing access must not keep an old
// roster visible. This branch can only clear a verified roster on this exact
// message. It never publishes, borrows a session, edits text or touches
// controls. Erased creators use the existing deletion-custody workflow.
async function scrub382(env:Env,e:Notice,receipt:string,args:(string|number)[]){
  const held=pending.exec(e.result_code??'');
  if(!published.test(e.result_code??'')&&(!held||!held[5]||held[5]==='-'&&held[6]==='-'))return false;
  const room='/channels/'+channel,path=room+'/messages/'+e.message_id,server='/guilds/'+guild;
  const [self,g,m,c]=await Promise.all(['/users/@me',server,server+'/members/'+bot,room].map(async endpoint=>{
    const r=await discord(env,'GET',endpoint);
    return r.status===200?r.value:null;
  }));
  const permissions=(1n<<10n)|(1n<<11n)|(1n<<16n);
  if(!record(self)||self.id!==bot||self.bot!==true||!record(c)||c.id!==channel||c.guild_id!==guild||
    (c.type!==0&&c.type!==5)||!record(m)||!record(m.user)||m.user.id!==bot||m.user.bot!==true||
    m.communication_disabled_until!=null||!Array.isArray(m.roles)||holdsForeverQuarantine338(m.roles)||
    !memberAllows(bot,g,m,c,permissions))return false;
  const before=await discord(env,'GET',path);
  const seen=before.status===200&&await observed(env,e,before.value);
  if(!seen||!forumEnabled342(env))return false;
  const pair=`refresh375:${randomToken()}:${seen.revision}:${seen.hash}:${seen.revision}:${seen.hash}`;
  const token=pair+':'+seen.roster+':-';
  const claim=await env.DB.prepare(`UPDATE community_event_deliveries SET result_code=?11,updated_at=unixepoch()
    WHERE ${receipt} AND updated_at=?12 AND ${refreshIdle375('')}
    AND EXISTS(SELECT 1 ${source} WHERE e.id=?1 AND ${custody} AND ${projected})`)
    .bind(...args,e.result_code,token,e.updated_at).run();
  if(claim.meta.changes!==1)return false;
  if(seen.roster!=='-'){
    const clear=async(m:unknown)=>(await observed(env,{...e,result_code:token},m))?.roster==='-';
    const response=await discord(env,'PATCH',path,{embeds:[],allowed_mentions:{parse:[]}});
    if(response.status!==200||!await clear(response.value))return true;
    const after=await discord(env,'GET',path);
    if(after.status!==200||!await clear(after.value))return true;
  }
  // If a previous uncertain PATCH changed the title, preserve its proof
  // for reconciliation by an authorized publisher. Never adopt its text here.
  const next=seen.revision===e.event_revision&&seen.hash===e.payload_hash?'published':pair+':-:-';
  await env.DB.prepare(`UPDATE community_event_deliveries SET result_code=?11,updated_at=unixepoch()
    WHERE ${receipt}`).bind(...args,token,next).run();
  return true;
}

// Resolve fresh publishing authority without borrowing a web session. A
// delegate's grant is repeated inside the final database guard.
async function authority(env:Env,e:Notice){
  if(e.actor===e.created_by&&!organizerIds(env).has(e.actor)){
    return await deliveryOrganizer350(env,e.actor,guild)?'1':null;
  }
  const roles=await deliveryRoles350(env,e.actor);
  if(!roles)return null;
  if(e.actor===e.created_by||isSiteAdmin(env,e.actor)||officerRoles(env).some(r=>r!==env.ROLE_OFFICER&&roles.includes(r)))return '1';
  return await assistant373(env,e.actor,e.id)?assistantSql373('?1','?2'):null;
}

export async function advanceRaidAnnouncement375(env:Env):Promise<void>{
  if(!forumEnabled342(env)||!env.DISCORD_BOT_TOKEN)return;
  const db=env.DB;
  const e=await db.prepare(`SELECT e.id,e.revision,e.title,e.starts_at,e.duration_min,e.created_by,e.status,${cutoff} closed,
    ${rosterVersion} roster_version,${rosterScope} scoped,(${publisher}) publisher,${publicDetails()} public_details,
    d.actor,d.actor_account_incarnation,d.session_version,p.generation,d.message_id,d.event_revision,d.claim_nonce,d.op_id,
    d.frozen_content,d.payload_hash,d.result_code,d.updated_at ${source} WHERE ${due} ORDER BY d.updated_at,d.event_id LIMIT 1`).first<Notice>();
  if(!e)return;
  const receipt=`event_id=?1 AND actor=?2 AND actor_account_incarnation=?3 AND session_version=?4 AND message_id=?5
    AND event_revision=?6 AND claim_nonce=?7 AND op_id=?8 AND payload_hash=?9 AND result_code IS ?10
    AND purpose='publication' AND state='posted' AND guild_id='${guild}' AND channel_id='${channel}'`;
  const args=[e.id,e.actor,e.actor_account_incarnation,e.session_version,e.message_id,e.event_revision,e.claim_nonce,e.op_id,e.payload_hash];
  let leased=false;
  try {
    if(!/^[\w-]{22}$/.test(e.id)||!snow343(e.message_id)||!snow343(e.actor)||!snow343(e.created_by))return;
    const member=discordMemberFenceSql(2,e.generation,e.actor_account_incarnation,discordCommandOwner225(env,e.actor,env.GUILD_ID));
    if(!e.publisher||!await db.prepare('SELECT 1 WHERE ?1 IS NOT NULL AND '+member).bind(e.id,e.actor).first()){
      leased=await scrub382(env,e,receipt,args);
      return;
    }
    const body=payload(e),target=await hashOf(body);
    const path='/channels/'+channel+'/messages/'+e.message_id;
    const projecting=!!e.scoped&&e.status==='scheduled'&&!e.closed;
    const access=await boardAccess391(env,e.actor,projecting);
    if(!access){
      leased=await scrub382(env,e,receipt,args);
      return;
    }
    const before=await discord(env,'GET',path);
    const seen=before.status===200&&await observed(env,e,before.value);
    if(!seen)return;
    const permit=await authority(env,e);
    if(!forumEnabled342(env))return;
    if(!permit){leased=await scrub382(env,e,receipt,args);return;}
    const handoff=projecting&&e.public_details!==null?await handoff391(env,e,access):null;
    // Keep Discord's 6,000 character cap even at full roster size. The
    // source summary is part of the same signed embed as the local roster.
    const budget=handoff?4850:5200;
    const snapshot=projecting?await raidSnapshot382(env,e.id,e.revision,budget):null;
    if(projecting&&(!snapshot||!readRosterFields382(snapshot.fields,5200)))return;
    // Keep the organizer's sealed message content intact. The server clock
    // belongs to the separately authenticated, silently updated roster embed.
    const slot=snapshot?serverSlot397(e.starts_at,e.starts_at+60*e.duration_min):'';
    const budgetText=(handoff?1024:600)-(handoff?.copy.length??0)-(handoff?2:0);
    const itinerary=snapshot&&e.public_details?activityLines388(e.public_details,false,budgetText-slot.length-2):'';
    const description=[itinerary.length+slot.length+2<=budgetText?slot:'',itinerary,handoff?.copy].filter(Boolean).join('\n\n');
    if(description.length>(handoff?1024:600))return;
    const roster=snapshot?await proof382(env,e,e.revision,target,snapshot.digest,description):'-';
    const intended={revision:e.revision,hash:target,roster};
    // Sibling predicates retain one atomic check without nesting the creator
    // privacy condition below D1's already deep delivery permission tree.
    const guard=`(${receipt}) AND (${member}) AND (${permit})
      AND (?21 IS NULL OR (${handoffRaw391}=?21 AND unixepoch()<?22))
      AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND (${publicDetails()}) IS ?20)
      AND EXISTS(SELECT 1 ${source} WHERE (${eligible})
        AND (e.id=?1 AND e.revision=?11 AND e.starts_at=?12 AND e.duration_min=?13 AND e.title=?14)
        AND (e.status=?15 AND e.created_by=?16 AND ${cutoff}=?17)
        AND (${rosterVersion}=?18 AND ${rosterScope}=?19))`;
    const version=[e.revision,e.starts_at,e.duration_min,e.title,e.status,e.created_by,e.closed,e.roster_version,e.scoped,e.public_details,
      handoff?.raw??null,handoff?.retain??null];
    const token=`refresh375:${randomToken()}:${seen.revision}:${seen.hash}:${e.revision}:${target}:${seen.roster}:${roster}`;
    const claim=await db.prepare(`UPDATE community_event_deliveries SET result_code=?23,updated_at=unixepoch()
      WHERE ${guard} AND updated_at=?24 AND ${refreshIdle375('')}`)
      .bind(...args,e.result_code,...version,token,e.updated_at).run();
    leased=claim.meta.changes===1;
    if(!leased)return;
    if(seen.hash!==target||seen.roster!==roster){
      const reply=await discord(env,'PATCH',path,{...body,embeds:embeds382(snapshot,description),attachments:[]});
      if(reply.status!==200||!matches(reply.value,e,body)||!await rosterMatches382(env,e,reply.value,intended))return;
      const readback=await discord(env,'GET',path);
      if(readback.status!==200||!matches(readback.value,e,body)||!await rosterMatches382(env,e,readback.value,intended))return;
    }
    // A new edit, erasure or assistant revocation leaves the lease for a
    // later exact read. Never mark the superseded revision current.
    if(snapshot&&(await raidSnapshot382(env,e.id,e.revision,budget))?.digest!==snapshot.digest)return;
    const result=e.status==='cancelled'?'cancelled375':e.closed?'closed375':snapshot?`published382:${e.roster_version}:${roster}`:'published';
    const saved=await db.prepare(`UPDATE community_event_deliveries SET event_revision=?11,starts_at=?12,
      frozen_content=?23,payload_hash=?24,result_code=?25,updated_at=unixepoch() WHERE ${guard}`)
      .bind(...args,token,...version,body.content,target,result).run();
    if(handoff&&saved.meta.changes===1)await recordHandoff391(env,e,handoff,result);
  } finally {
    // A blocked venue, a rate limit or a mismatched message must not hold
    // another date behind it. No failed preflight changes the receipt.
    if(!leased)await db.prepare(`UPDATE community_event_deliveries SET updated_at=unixepoch()
      WHERE ${receipt} AND updated_at=?11`).bind(...args,e.result_code,e.updated_at).run();
  }
}
