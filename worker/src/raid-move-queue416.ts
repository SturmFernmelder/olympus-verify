/** 22 Dec 2026. A move belongs to the occurrence, never to its series.
 * Coalesce rapid edits before dispatch. Nothing scans old changes for delivery. */
import type {Env} from './env';
import {raidStaffPreview381} from './guild-calendar-metadata219';
import {DISCORD_BOT_OWNER_225 as owner,discordCommandOwner225} from './discord-command-owner225';
import {autoScope384} from './event-scope384';
import {validForeverInstall,FOREVER_RAID_CHANNEL} from './forever-discord';
import {communityFeatures} from './community-context';

export const movePrefix416='raid-move416:';
export const moveReady416=`key GLOB '${movePrefix416}*' AND updated_by IS NULL
 AND CASE WHEN json_valid(value) THEN value->>'due'<=unixepoch() END`;
export const moveScope416=`(e.op_id=e.id OR e.op_id GLOB 'series336:*') AND ${autoScope384} AND e.created_by IS NOT NULL`;

// Keep site forms without a revision working only on unmoved dates. A first
// publication delayed until after a move must also stay free of broad pings.
export const movedRaid416=`((e.op_id=e.id OR e.op_id GLOB 'series336:*') AND EXISTS(
 SELECT 1 FROM community_event_changes t416 WHERE t416.event_id=e.id AND t416.action='updated'
 AND instr(t416.fields,'"startsAt"')>0))`;

// Like .396, only an explicit owner self-test may exercise a staff preview.
// Require the original card, one owner RSVP, no deliveries, and no other
// participant. The self-test uses a fixed public label and one receipt per date.
export const testScope416=`e.op_id=e.id AND e.created_by='${owner}' AND e.title='TEST ONLY · RSVP check'
 AND e.status='scheduled' AND e.publication_closed=0 AND e.starts_at>unixepoch() AND e.retain_until>unixepoch()
 AND EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND h.actor=e.created_by
   AND h.action='updated' AND h.fields->>0='raidCard381' AND h.fields->>3='organizer' AND h.fields->>4='${raidStaffPreview381}')
 AND NOT EXISTS(SELECT 1 FROM community_event_signups r WHERE r.event_id=e.id AND r.discord_id<>e.created_by)
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM community_event_deliveries d WHERE d.event_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM site_settings k WHERE k.key IN
  ('event-announce384:'||e.id,'raid-native349:'||e.id,'raid-forum342:'||e.id,'raid-mirror355:'||e.id,'raid-tools343:transfer:'||e.id))
 AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages p WHERE p.operation_id='raid-test416:'||e.id)`;

export function queueMove416(env:Env,id:string,nonce:string,previous:number,editor:string){
 if(!validForeverInstall(env)||env.EVENT_DISCORD_DELIVERY!=='on'||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||
   !communityFeatures(env).has('events'))return [];
 // Same transaction as the authorized edit. Replace even an older pending
 // generation. No Discord IDs, user text or copy of the roster in settings.
 return [env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT ?1,json_object('move',?2,'previous',?3,'start',e.starts_at,'test',e.title='TEST ONLY · RSVP check','cursor','','due',unixepoch(),'attempt',0),unixepoch()
   FROM community_events e WHERE e.id=?4 AND e.nonce=?2 AND e.starts_at<>?3 AND ((${moveScope416}) OR (?5=1 AND ${testScope416}))
   AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id)
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by IS NULL`)
   .bind(movePrefix416+id,nonce,previous,id,discordCommandOwner225(env,editor,env.GUILD_ID)?1:0)];
}
