import {discordDate397} from './raid-server-time394';
import type { Env } from './env';
import { communityFeatures, DB_NOW } from './community-context';
import { guildActorBatch219, type GuildActor219 } from './guild-command-authority219';
import { safeDiscordText219 } from './guild-utilities219';
import { raidIncludesGroup316 } from './raid-teams316';
import { OLYMPUS_FOREVER_ID } from './forever-discord';
import type { HubAnswer222 } from './raid-hub222';

type Booking = { id: string; title: string; begins: number; ends: number };
const horizon = 30 * 86400;
const limit = 100;

/** The shared RSVP and the exact currently active, invited seat must agree. A
 * previously invited character grants no access after a transfer, erasure or
 * withdrawal, even if its owner still has another seat in the same team. */
export async function personalConflicts340(env: Env, actor: GuildActor219) {
  if (actor.guild !== OLYMPUS_FOREVER_ID || !communityFeatures(env).has('events')) throw Error('Open the raid calendar in Olympus Forever.');
  const rows = await guildActorBatch219(env, actor, [env.DB.prepare(`
    SELECT e.id, CASE WHEN x.event_id IS NULL THEN e.title ELSE x.title END title,
      e.starts_at - COALESCE(x.assembly_minutes,0)*60 begins, e.ends_at ends
    FROM community_event_signups r JOIN community_events e ON e.id=r.event_id
    LEFT JOIN raid_team_events316 x ON x.event_id=e.id
    WHERE r.discord_id=?1 AND r.status='yes' AND r.rsvp_starts_at=e.starts_at
      AND (r.decision IS NULL OR r.decision='accepted')
      AND e.status='scheduled' AND e.retain_until>${DB_NOW} AND e.ends_at>${DB_NOW} AND e.starts_at<=${DB_NOW}+?3
      AND ((e.op_id NOT LIKE 'team316:%' AND x.event_id IS NULL) OR (e.op_id LIKE 'team316:%' AND EXISTS(
        SELECT 1 FROM raid_team_invites316 i JOIN raid_team_seats316 s ON s.id=i.seat_id
        JOIN raid_teams316 t ON t.id=s.team_id JOIN characters c ON c.guid=s.character_guid AND c.discord_id=s.discord_id
        WHERE i.event_id=e.id AND s.team_id=x.team_id AND s.discord_id=?1 AND s.account_birth=?2
          AND c.status='member' AND NOT EXISTS(SELECT 1 FROM characters dup WHERE dup.guid=c.guid AND dup.name_key<>c.name_key)
          AND s.state IN ('primary','reserve') AND t.status<>'inactive' AND s.character_guid=i.character_guid
          AND i.answer IN ('confirmed','late') AND ${raidIncludesGroup316('x.group_mask','s.group_number')})))
    ORDER BY begins,e.id LIMIT ?4`).bind(actor.id,actor.birth,horizon,limit+1)]);
  const bookings = rows[0]!.results as Booking[];
  const truncated=bookings.length>limit;
  const conflicts:{begins:number;first:string;second:string}[]=[];
  let total=0;
  for(let k=0;k<Math.min(bookings.length,limit);k++) {
    const a=bookings[k]!;
    for(let j=k+1;j<Math.min(bookings.length,limit);j++) {
      const b=bookings[j]!;
      if (b.begins>=a.ends) break;
      total++;
      if(conflicts.length<10) conflicts.push({begins:b.begins,first:a.title,second:b.title});
    }
  }
  return {conflicts,total,truncated,checked:Math.min(bookings.length,limit),days:30};
}
export async function raidConflicts330(env: Env, actor: GuildActor219): Promise<HubAnswer222> {
  const {conflicts,total,truncated}=await personalConflicts340(env,actor);
  const notes=[conflicts.length?conflicts.map(c=>`${discordDate397(c.begins,'f')} · ${safeDiscordText219(c.first,75)} / ${safeDiscordText219(c.second,75)}`).join('\n'):'No overlapping commitments found.'];
  if(total>conflicts.length) notes.push(`Showing the first ${conflicts.length} of ${total} overlaps checked.`);
  if(truncated) notes.push(`The first ${limit} bookings were checked. Additional bookings exist.`);
  return {embeds:[{title:'Your raid schedule conflicts',description:notes.join('\n'),footer:{text:'Next 30 days. Includes confirmed team assembly time. Tentative, benched and declined signups are excluded.'}}],
    components:[{type:1,components:[{type:2,style:2,label:'Raid hub',custom_id:['r222',actor.id,actor.deadline,'hub','-',0,1].join(':')}]}]};
}
