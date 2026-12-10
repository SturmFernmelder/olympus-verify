import type { Env } from './env';
import { rest, type Interaction } from './discord';
import { OLYMPUS_FOREVER_ID, validForeverInstall } from './forever-discord';
import { guildReaderUnavailableSql } from './guild-roster-directory';
import { heldBlockingRole } from './roles';
import { privacyGenerationFenceSql, privacySubjectKey } from './privacy-serving-authority';
import { discordCommandOwner225 } from './discord-command-owner225';
import { hasCanonicalMemberAccess233 } from './canonical-ranks233';
import { snowflakeTime } from './site-data';

interface DiscordMember {user:{id:string;username:string;bot?:boolean}; roles:string[]; pending?:boolean; joined_at?:string}
async function currentMember(env:Env,guild:string,id:string){
  const m=await rest<DiscordMember>(env,'GET',`/guilds/${guild}/members/${id}`,undefined,1);
  return m?.user?.id===id && typeof m.user.username==='string' && m.user.username.length>0 &&
    (m.user.bot===undefined||m.user.bot===false) && (m.pending===undefined||m.pending===false) &&
    Array.isArray(m.roles) && m.roles.every(v=>typeof v==='string' && /^[1-9][0-9]{16,19}$/.test(v)) ? m:null;
}
export async function presentInForever(env:Env,id:string):Promise<boolean>{
  if(!validForeverInstall(env)||!/^\d{17,20}$/.test(id))return false;
  return !!await currentMember(env,OLYMPUS_FOREVER_ID,id);
}
/** An original signed Forever interaction establishes the member in that room; only the source
 * guild attests the Olympus roles. First-use account enrollment never mints a website session. */
export async function ensureRaidParticipant(env:Env,i:Interaction):Promise<void>{
  const id=i.member?.user?.id;
  if(!validForeverInstall(env)||i.guild_id!==OLYMPUS_FOREVER_ID||!id||!/^\d{17,20}$/.test(id)||
     (i.member as {pending?:boolean}).pending===true)throw Error('forever_member_held');
  const m=await currentMember(env,env.GUILD_ID,id),owner=discordCommandOwner225(env,id,env.GUILD_ID);
  if(!m || heldBlockingRole(env,m.roles) || (!owner && !hasCanonicalMemberAccess233(env,m.roles)))throw Error('source_member_held');
  const marker=await privacySubjectKey(env,id);
  const guard=`NOT (${guildReaderUnavailableSql('?1')}) AND NOT EXISTS
    (SELECT 1 FROM privacy_denial_markers WHERE subject_key=?2 AND retain_until>unixepoch())
    AND (?3=1 OR EXISTS(SELECT 1 FROM characters WHERE discord_id=?1 AND verified_at IS NOT NULL AND status='member'))`;
  const row=await env.DB.prepare(`SELECT (SELECT account_incarnation FROM site_users WHERE discord_id=?1) AS birth,
    (SELECT generation FROM privacy_subjects WHERE subject_id=?1) AS generation
    WHERE ${guard}`).bind(id,marker,owner?1:0).first<{birth:string|null;generation:string|null}>();
  if(!row)throw Error('raid_account_held');
  if(row.birth!==null)return;
  const version=2+crypto.getRandomValues(new Uint32Array(1))[0]!;
  const joined=Date.parse(m.joined_at??'');
  await env.DB.batch([
    env.DB.prepare(`SELECT CASE WHEN ${guard} AND ${privacyGenerationFenceSql(1,4)} AND
      NOT EXISTS(SELECT 1 FROM site_users WHERE discord_id=?1) THEN 1 ELSE json_extract('raid_account_changed','$') END`)
      .bind(id,marker,owner?1:0,row.generation),
    env.DB.prepare(`INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)
      SELECT ?1,lower(hex(randomblob(16))),'active',1,unixepoch(),unixepoch() WHERE ${guard}
      ON CONFLICT(subject_id) DO NOTHING`).bind(id,marker,owner?1:0),
    env.DB.prepare(`INSERT INTO site_users(discord_id,username,account_created,server_joined,first_login,last_login,checked_at,in_server,session_version)
      SELECT ?1,?4,?5,?6,unixepoch(),unixepoch(),unixepoch(),1,?7 WHERE ${guard}
      ON CONFLICT(discord_id) DO NOTHING`).bind(id,marker,owner?1:0,m.user.username.slice(0,64),snowflakeTime(id),Number.isFinite(joined)?Math.floor(joined/1000):null,version)
  ]);
}
