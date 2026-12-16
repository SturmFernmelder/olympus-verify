/** Only maintain an announcement previously published to Forever on this
 * particular event. No create, delete, role write, session or signup mutation.
 * The original publication's nonce, operation, sender and message stay put. */
import {officerRoles,type Env} from './env';
import {organizerIds,qualifiesSql,randomToken} from './community-context';
import {closedAnnouncement375,componentsOf,discord,exactPayload,hashOf,ownMessage,refreshIdle375,type Payload} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot} from './forever-discord';
import {discordCommandOwner225} from './discord-command-owner225';
import {discordMemberFenceSql} from './discord-member-fence219';
import {guildReaderUnavailableSql} from './guild-roster-directory';
import {deliveryOrganizer350} from './guild-command-authority219';
import {isSiteAdmin} from './site-core';
import {assistant373,assistantSql373} from './raid-assistants373';
import {boardRoom355} from './raid-board343';
import {forumEnabled342} from './raid-forum342';
import {forumPreview342} from './raid-forum-provider342';
import {deliveryRoles350,snow343} from './raid-resources343-provider';
import {cutoffSql332} from './raid-signup-deadline332';

type Notice = {
  id:string; revision:number; title:string; starts_at:number; duration_min:number; created_by:string;
  status:'scheduled'|'cancelled'; closed:number; actor:string; actor_account_incarnation:string;
  session_version:number; generation:string|null; message_id:string; event_revision:number;
  claim_nonce:string; op_id:string; frozen_content:string; payload_hash:string; result_code:string|null; updated_at:number;
};
const venue={guild,channel,host:''};
const cutoff=`(${cutoffSql332()}<=unixepoch())`;
const source=`FROM community_event_deliveries d JOIN community_events e ON e.id=d.event_id
  JOIN site_users u ON u.discord_id=d.actor AND u.account_incarnation=d.actor_account_incarnation AND u.session_version=d.session_version
  LEFT JOIN privacy_subjects p ON p.subject_id=d.actor`;
const eligible=`d.purpose='publication' AND d.guild_id='${guild}' AND d.channel_id='${channel}'
  AND d.state='posted' AND d.message_id IS NOT NULL AND d.frozen_content IS NOT NULL AND d.payload_hash IS NOT NULL
  AND d.retain_until>unixepoch() AND e.retain_until>unixepoch() AND e.publication_closed=0
  AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
  AND e.starts_at>unixepoch() AND e.starts_at<=e.created_at+366*86400 AND e.revision BETWEEN d.event_revision AND 999999999
  AND ((d.cleanup_requested=0 AND e.status='scheduled') OR (d.cleanup_requested=1 AND e.status='cancelled'))
  AND e.created_by IS NOT NULL AND u.in_server=1 AND u.denied=0 AND (p.subject_id IS NULL OR p.state='active')`;
const due=`${eligible} AND ${refreshIdle375('d.')} AND (e.revision>d.event_revision
  OR (e.status='scheduled' AND d.result_code IS NOT 'closed375' AND ${cutoff}))`;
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

const empty=(v:unknown)=>Array.isArray(v)&&!v.length;
function matches(m:unknown,e:Notice,body:Payload){
  if(!ownMessage(m,venue,bot)||m.id!==e.message_id)return false;
  const extra=m as Record<string,unknown>&typeof m;
  return (extra.guild_id===undefined||extra.guild_id===guild)&&(extra.application_id==null||extra.application_id===bot)
    &&m.mention_everyone===false&&empty(m.mention_roles)&&empty(m.mentions)
    &&(extra.mention_channels===undefined||empty(extra.mention_channels))&&(extra.sticker_items===undefined||empty(extra.sticker_items))
    &&extra.poll==null&&extra.message_reference==null&&Array.isArray(m.components)&&exactPayload(m,body.content,body.components);
}

// A timed-out PATCH could have taken effect even if a subsequent edit has
// already advanced the calendar again. The short lease records only the two
// exact possible wire digests. A later pass always GETs the original message
// and proves one of those bodies before settling or replacing it.
const pending=/^refresh375:[\w-]{22}:(\d{1,9}):([a-f0-9]{64}):(\d{1,9}):([a-f0-9]{64})$/;
async function observed(e:Notice,m:unknown){
  if(!ownMessage(m,venue,bot)||typeof m.content!=='string'||!Array.isArray(m.components))return null;
  const held=pending.exec(e.result_code??'');
  if(!held&&e.result_code?.startsWith('refresh375:'))return null;
  const proofs=held?[[Number(held[1]),held[2]!],[Number(held[3]),held[4]!]] as const:[[e.event_revision,e.payload_hash]] as const;
  if(!held&&e.frozen_content!==m.content)return null;
  for(const [revision,hash] of proofs){
    const body:Payload={content:m.content,components:m.components.length?componentsOf(e.id,revision,'',false,true):[],allowed_mentions:{parse:[]}};
    if(matches(m,e,body)&&await hashOf(body)===hash)return {revision,hash};
  }
  return null;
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
    const body=payload(e),target=await hashOf(body);
    const path='/channels/'+channel+'/messages/'+e.message_id;
    if(!await boardRoom355(env,e.actor))return;
    const before=await discord(env,'GET',path);
    const seen=before.status===200&&await observed(e,before.value);
    if(!seen)return;
    const permit=await authority(env,e);
    if(!permit||!forumEnabled342(env))return;
    const member=discordMemberFenceSql(2,e.generation,e.actor_account_incarnation,discordCommandOwner225(env,e.actor,env.GUILD_ID));
    const guard=`${receipt} AND ${member} AND (${permit}) AND EXISTS(SELECT 1 ${source} WHERE ${eligible}
      AND e.id=?1 AND e.revision=?11 AND e.starts_at=?12 AND e.duration_min=?13 AND e.title=?14
      AND e.status=?15 AND e.created_by=?16 AND ${cutoff}=?17 AND ${qualifiesSql('e.created_by')}
      AND NOT (${guildReaderUnavailableSql('e.created_by')}))`;
    const version=[e.revision,e.starts_at,e.duration_min,e.title,e.status,e.created_by,e.closed];
    const token=`refresh375:${randomToken()}:${seen.revision}:${seen.hash}:${e.revision}:${target}`;
    const claim=await db.prepare(`UPDATE community_event_deliveries SET result_code=?18,updated_at=unixepoch()
      WHERE ${guard} AND updated_at=?19 AND ${refreshIdle375('')}`).bind(...args,e.result_code,...version,token,e.updated_at).run();
    leased=claim.meta.changes===1;
    if(!leased)return;
    if(seen.hash!==target){
      const reply=await discord(env,'PATCH',path,{...body,attachments:[]});
      if(reply.status!==200||!matches(reply.value,e,body))return;
    }
    // A new edit, erasure or assistant revocation leaves the lease for a
    // later exact read. Never mark the superseded revision current.
    const result=e.status==='cancelled'?'cancelled375':e.closed?'closed375':'published';
    await db.prepare(`UPDATE community_event_deliveries SET event_revision=?11,starts_at=?12,
      frozen_content=?18,payload_hash=?19,result_code=?20,updated_at=unixepoch() WHERE ${guard}`)
      .bind(...args,token,...version,body.content,target,result).run();
  } finally {
    // A blocked venue, a rate limit or a mismatched message must not hold
    // another date behind it. No failed preflight changes the receipt.
    if(!leased)await db.prepare(`UPDATE community_event_deliveries SET updated_at=unixepoch()
      WHERE ${receipt} AND updated_at=?11`).bind(...args,e.result_code,e.updated_at).run();
  }
}
