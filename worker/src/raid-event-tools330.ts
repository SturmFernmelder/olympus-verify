import {OLYMPUS_FOREVER_ID} from './forever-discord';
import { DB_NOW, communityFeatures, randomToken } from './community-context';
import {carryReminderRole417} from './guild-calendar-metadata219';
import {guildSeatStatements335} from './raid-seat-policy335';
import { communityKey } from './community-names';
import {reserveKey343,retireReserve343} from './raid-reserve-intent343';
import { guildActorBatch219, type GuildActor219 } from './guild-command-authority219';
import { eventParticipantSql226 } from './guild-event-owner226';
import {cutoffSql332} from './raid-signup-deadline332';
import type { CalendarEvent219 } from './guild-calendar219';
import type { Env } from './env';

const verifiedCharacter=`c.status='member' AND c.guid IS NOT NULL AND NOT EXISTS(
  SELECT 1 FROM characters d WHERE d.guid=c.guid AND d.name_key<>c.name_key)`;
const ordinaryEvent=`e.op_id NOT LIKE 'team316:%' AND e.retain_until>${DB_NOW}`;
export async function ownSignup330(env:Env,actor:GuildActor219,e:CalendarEvent219,page:number) {
  const out=await guildActorBatch219(env,actor,[
    env.DB.prepare(`SELECT s.revision,s.remind_mention,s.character_name FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
      WHERE e.id=?1 AND e.revision=?2 AND s.discord_id=?3 AND ${ordinaryEvent}`).bind(e.id,e.revision,actor.id),
    env.DB.prepare(`SELECT c.guid,c.name FROM characters c WHERE c.discord_id=?1 AND ${verifiedCharacter}
      ORDER BY c.name COLLATE NOCASE,c.guid LIMIT 26 OFFSET ?2`).bind(actor.id,(page-1)*25)]);
  return {signup:out[0]!.results[0] as {revision:number;remind_mention:number;character_name:string|null}|undefined,
    characters:out[1]!.results as {guid:string;name:string}[]};
}

/** A changed nickname or reminder opt-in must not reconfirm a rescheduled raid or disturb the seat decision. */
export async function changeOwnSignup330(env:Env,actor:GuildActor219,e:CalendarEvent219,signupRevision:number,
  setting:{guid:string}|{mention:boolean}):Promise<boolean>{
  if(!Number.isSafeInteger(signupRevision)||signupRevision<1||!communityFeatures(env).has('events'))return false;
  const nonce=randomToken(),base=[actor.id,e.id,e.revision,signupRevision,nonce];
  let statement:D1PreparedStatement;
  let reserveKey:string|undefined;
  let reminder:D1PreparedStatement|undefined;
  let recalculate=false;
  const write=(set:string,scope='')=>`UPDATE community_event_signups AS s SET ${set},revision=revision+1,write_nonce=?5,updated_at=${DB_NOW}
    WHERE s.discord_id=?1 AND s.event_id=?2 AND s.revision=?4 AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?2
      AND e.revision=?3 AND ${ordinaryEvent} AND e.status='scheduled' AND e.starts_at>${DB_NOW} ${'guid' in setting?'AND '+cutoffSql332()+'>'+DB_NOW:''}) ${scope} RETURNING write_nonce AS confirmed_nonce`;
  if('guid' in setting){
    const rows=await guildActorBatch219(env,actor,[env.DB.prepare(`SELECT c.name,(SELECT s.character_key FROM community_event_signups s WHERE s.event_id=?3 AND s.discord_id=?1 AND s.revision=?4) current_character
      FROM characters c WHERE c.discord_id=?1 AND c.guid=?2 AND ${verifiedCharacter} LIMIT 2`).bind(actor.id,setting.guid,e.id,signupRevision)]);
    const pick=rows[0]!.results[0] as {name?:string;current_character:string|null}|undefined,name=pick?.name;
    if(rows[0]!.results.length!==1||typeof name!=='string'||name.length>40)return false;
    if(e.guild_raid&&actor.guild===OLYMPUS_FOREVER_ID&&pick?.current_character!==communityKey(name))return false;
    recalculate=!!e.seat_policy&&pick?.current_character!==communityKey(name);
    reserveKey=await reserveKey343(env,e.id,actor.id,communityKey(name));
    statement=env.DB.prepare(write('character_name=?6,character_key=?7',`AND EXISTS(SELECT 1 FROM characters c
      WHERE c.discord_id=?1 AND c.name=?6 AND c.guid=?8 AND ${verifiedCharacter})`)).bind(...base,name,communityKey(name),setting.guid);
  }else{
    const previous=await env.DB.prepare('SELECT write_nonce FROM community_event_signups WHERE event_id=?1 AND discord_id=?2 AND revision=?3').bind(e.id,actor.id,signupRevision).first<string>('write_nonce');
    statement=env.DB.prepare(write('remind_mention=?6','AND s.write_nonce IS ?7')).bind(...base,setting.mention?1:0,previous);
    reminder=carryReminderRole417(env,e.id,actor.id,previous,nonce);
  }
  const ok='EXISTS(SELECT 1 FROM community_event_signups WHERE event_id=?2 AND discord_id=?1 AND write_nonce=?3)';
  const out=await guildActorBatch219(env,actor,[statement,
    ...(reminder?[reminder]:[]),
    ...(reserveKey?[retireReserve343(env,e.id,actor.id,nonce,reserveKey)]:[]),
    ...(recalculate?guildSeatStatements335(env,e.id,actor.id,nonce,'maintain'):[]),
    env.DB.prepare('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?2 AND '+ok).bind(actor.id,e.id,nonce),
    env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ${DB_NOW},?1,'community.rsvp',?2,NULL WHERE ${ok}`).bind(actor.id,e.id,nonce)]);
  return (out[0]?.results[0] as {confirmed_nonce?:string}|undefined)?.confirmed_nonce===nonce;
}

export async function raidDetails330(env:Env,a:GuildActor219,e:CalendarEvent219) {
  const out=await guildActorBatch219(env,a,[
    env.DB.prepare(`SELECT COALESCE(s.raid_role,'unassigned') role,COUNT(*) signed,SUM(s.decision='accepted') accepted
      FROM community_events e JOIN community_event_signups s ON s.event_id=e.id AND s.status='yes'
      WHERE e.id=?1 AND e.revision=?2 AND ${ordinaryEvent} AND ${eventParticipantSql226(env,'s.discord_id')} GROUP BY role ORDER BY role`).bind(e.id,e.revision),
    env.DB.prepare(`SELECT e.role_targets FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND ${ordinaryEvent}`).bind(e.id,e.revision),
    // Never render internal marker payloads, private attendance, actor IDs or opt-in history.
    env.DB.prepare(`SELECT h.action,h.at FROM community_event_changes h JOIN community_events e ON e.id=h.event_id
      WHERE e.id=?1 AND e.revision=?2 AND ${ordinaryEvent} AND (h.action IN ('created','cancelled') OR (h.action='updated'
      AND json_array_length(h.fields)>0 AND NOT EXISTS(SELECT 1 FROM json_each(h.fields) f WHERE f.value NOT IN
      ('title','startsAt','durationMin','details','capacity','roleTargets','signupDeadline')))) ORDER BY h.at DESC,h.id DESC LIMIT 8`).bind(e.id,e.revision)]);
  const raw=(out[1]!.results[0] as {role_targets?:string}|undefined)?.role_targets;
  return {roles:out[0]!.results as {role:string;signed:number;accepted:number}[], targets:typeof raw==='string'?JSON.parse(raw) as Record<string,number>:null,
    history:out[2]!.results as {action:string;at:number}[]};
}
export async function personalRaidStats330(env:Env,a:GuildActor219) {
  if(!communityFeatures(env).has('attendance'))throw Error('Attendance is switched off.');
  const out=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.state,COUNT(*) n FROM community_event_attendance s JOIN community_events e ON e.id=s.event_id
    WHERE s.discord_id=?1 AND e.starts_at<=${DB_NOW} AND ${ordinaryEvent} GROUP BY s.state ORDER BY s.state`).bind(a.id)]);
  return out[0]!.results as {state:string;n:number}[];
}
