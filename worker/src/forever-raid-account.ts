import type { Env } from './env';
import { DiscordError, rest, type Interaction } from './discord';
import { OLYMPUS_FOREVER_ID, validForeverInstall } from './forever-discord';
import { guildReaderUnavailableSql } from './guild-roster-directory';
import { heldBlockingRole } from './roles';
import { privacyGenerationFenceSql, privacySubjectKey } from './privacy-serving-authority';
import { discordCommandOwner225 } from './discord-command-owner225';
import { hasCanonicalMemberAccess233 } from './canonical-ranks233';
import { snowflakeTime } from './site-data';

interface DiscordMember {user:{id:string;username:string;bot?:boolean}; roles:string[]; pending?:boolean; joined_at?:string; communication_disabled_until?:string|null}
async function currentMember(env:Env,guild:string,id:string,trackResourceRead=false){
  const path=`/guilds/${guild}/members/${id}`;
  const read=trackResourceRead?await (await import('./raid-resources343-provider')).resourceRead(env,path):null;
  const m=read?(read.status===200?read.value as DiscordMember|null:null):await rest<DiscordMember>(env,'GET',path,undefined,1);
  return m?.user?.id===id && typeof m.user.username==='string' && m.user.username.length>0 &&
    (m.user.bot===undefined||m.user.bot===false) && (m.pending===undefined||m.pending===false) &&
    Array.isArray(m.roles) && m.roles.every(v=>typeof v==='string' && /^[1-9][0-9]{16,19}$/.test(v)) ? m:null;
}
export async function foreverMemberRoles370(env:Env,id:string,trackResourceRead=false):Promise<readonly string[]|null>{
  if(!validForeverInstall(env)||!/^\d{17,20}$/.test(id))return null;
  const m=await currentMember(env,OLYMPUS_FOREVER_ID,id,trackResourceRead);
  if (!m) return null;
  const until = m.communication_disabled_until;
  // Timed-out members may still be present, but their roles cannot schedule.
  return until != null && !(Date.parse(until) <= Date.now()) ? [] : m.roles;
}
export async function presentInForever(env:Env,id:string,trackResourceRead=false):Promise<boolean>{
  return !!await foreverMemberRoles370(env,id,trackResourceRead);
}
/** Scheduled private team work cannot reuse an expired Discord interaction. */
export async function currentRaidParticipant338(env:Env,id:string):Promise<boolean>{
  return await presentInForever(env,id)&&await currentRaidSource416(env,id);
}
// For dispatchers that already checked the actual Forever member and channel.
export async function currentRaidSource416(env:Env,id:string){
  try{return !!await sourceParticipant(env,id,discordCommandOwner225(env,id,env.GUILD_ID));}
  catch(err){if(err instanceof DiscordError&&err.status===404)return false;throw err;}
}
async function sourceParticipant(env:Env,id:string,owner:boolean):Promise<DiscordMember|null>{
  const m=await currentMember(env,env.GUILD_ID,id);
  return m&&!heldBlockingRole(env,m.roles)&&(owner||hasCanonicalMemberAccess233(env,m.roles))?m:null;
}
/** An original signed Forever interaction establishes the member in that room; only the source
 * guild attests the Olympus roles. First-use account enrollment never mints a website session. */
export type RaidAccount330 = {birth:string; generation:string|null; version:number};
export async function ensureRaidParticipant(env:Env,i:Interaction):Promise<RaidAccount330>{
  const id=i.member?.user?.id;
  if(!validForeverInstall(env)||i.guild_id!==OLYMPUS_FOREVER_ID||!id||!/^\d{17,20}$/.test(id)||
     (i.member as {pending?:boolean}).pending===true)throw Error('forever_member_held');
  const owner=discordCommandOwner225(env,id,env.GUILD_ID);
  const m=await sourceParticipant(env,id,owner);
  if(!m)throw Error('source_member_held');
  const marker=await privacySubjectKey(env,id);
  const guard=`NOT (${guildReaderUnavailableSql('?1')}) AND NOT EXISTS
    (SELECT 1 FROM privacy_denial_markers WHERE subject_key=?2 AND retain_until>unixepoch())
    AND (?3=1 OR EXISTS(SELECT 1 FROM characters WHERE discord_id=?1 AND verified_at IS NOT NULL AND status='member'))`;
  const snapshot = env.DB.prepare(`SELECT u.account_incarnation AS birth,u.session_version AS version,u.in_server AS present,
    s.generation FROM (SELECT ?1 AS id) a LEFT JOIN site_users u ON u.discord_id=a.id
    LEFT JOIN privacy_subjects s ON s.subject_id=a.id WHERE ${guard}`).bind(id,marker,owner?1:0);
  type Observed = {birth:string|null;version:number|null;present:number|null;generation:string|null};
  const original=await snapshot.first<Observed>();
  if (!original) throw Error('raid_account_held');
  function admitted(row:Observed|null|undefined):RaidAccount330 {
    if(!row || typeof row.birth!=='string' || !Number.isSafeInteger(row.version) || row.present!==1)throw Error('raid_account_held');
    return {birth:row.birth,generation:row.generation,version:row.version!};
  }
  if(original.birth!==null && original.present===1)return admitted(original);
  const plan:D1PreparedStatement[]=[];
  if(original.birth!==null) {
    if(original.present!==0 || !Number.isSafeInteger(original.version))throw Error('raid_account_held');
    // Restoring current membership must invalidate any old browser session.
    plan.push(env.DB.prepare(`UPDATE site_users SET in_server=1,checked_at=unixepoch(),session_version=session_version+1
      WHERE discord_id=?1 AND account_incarnation=?5 AND session_version=?6 AND in_server=0 AND denied=0
      AND ${guard} AND ${privacyGenerationFenceSql(1,4)}`).bind(id,marker,owner?1:0,original.generation,original.birth,original.version));
  } else {
    plan.push(env.DB.prepare(`SELECT CASE WHEN ${guard} AND ${privacyGenerationFenceSql(1,4)} AND
      NOT EXISTS(SELECT 1 FROM site_users WHERE discord_id=?1) THEN 1 ELSE json_extract('raid_account_changed','$') END`)
      .bind(id,marker,owner?1:0,original.generation));
    if(original.generation===null)plan.push(env.DB.prepare(`INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)
      VALUES(?1,lower(hex(randomblob(16))),'active',1,unixepoch(),unixepoch())`).bind(id));
    const joined=Date.parse(m.joined_at??'');
    const version=2+crypto.getRandomValues(new Uint32Array(1))[0]!;
    plan.push(env.DB.prepare(`INSERT INTO site_users(discord_id,username,account_created,server_joined,first_login,last_login,checked_at,in_server,session_version)
      VALUES(?1,?2,?3,?4,unixepoch(),unixepoch(),unixepoch(),1,?5)`)
      .bind(id,m.user.username.slice(0,64),snowflakeTime(id),Number.isFinite(joined)?Math.floor(joined/1000):null,version));
  }
  plan.push(env.DB.prepare("SELECT CASE WHEN changes()=1 THEN 1 ELSE json_extract('raid_account_changed','$') END"),snapshot);
  const results=await env.DB.batch(plan);
  return admitted(results.at(-1)?.results[0] as Observed|undefined);
}
