/** Only committed, opted-in answers can contribute identifiable data.
 * Store a keyed rendering digest in receipts, never names or a second roster. */
import type {Env} from './env';
import {sign} from './site-core';
import {eventParticipantSql226,eventParticipantNameSql226} from './guild-event-owner226';
import {currentGroups376} from './raid-groups376';
import {offerSql374} from './raid-offers374';
import {cutoffSql332} from './raid-signup-deadline332';
import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {visibleSql382} from './raid-visibility382';
import {raidIcons382} from './raid-icons382';
import {rosterFields382,readRosterFields382,type PublicSeat382,type RosterField382} from './raid-roster-view382';

export type Snapshot382={digest:string;fields:RosterField382[]};
const budget=5200;
export function fieldsDigest382(env:Env,id:string,revision:number,fields:RosterField382[]){
 return sign(env.COOKIE_SECRET,'raid-signup-fields382',
   JSON.stringify([id,revision,fields.map(f=>[f.name,f.value,f.inline])]));
}
export function validFields382(raw:unknown,expected:RosterField382[]){
 const read=readRosterFields382(raw,budget);
 return !!read&&read.length===expected.length&&read.every((f,i)=>
   f.name===expected[i]!.name&&f.value===expected[i]!.value&&f.inline===expected[i]!.inline);
}
export async function raidSnapshot382(env:Env,id:string,revision:number):Promise<Snapshot382|null>{
 const q=await env.DB.prepare(`WITH ${currentGroups376(env)},
   active382 AS MATERIALIZED (
     SELECT e.id FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND e.starts_at>unixepoch()
     AND e.status='scheduled' AND e.publication_closed=0 AND e.retain_until>unixepoch()
     AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND ${cutoffSql332()}>unixepoch()
     AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
     AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
   ), admitted382 AS MATERIALIZED (
     SELECT s.discord_id,s.status,s.decision,s.updated_at,${offerSql374('s','e.starts_at')} AS offered,COALESCE(${rsvpPreferenceSql219()},s.raid_role) AS role,
       ${visibleSql382()} AS shown
     FROM active382 a JOIN community_events e ON e.id=a.id JOIN community_event_signups s ON s.event_id=e.id
     WHERE s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND s.decision IS NOT 'declined'
       AND ${eventParticipantSql226(env,'s.discord_id')}
       AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
   )
   SELECT CASE WHEN s.shown THEN ${eventParticipantNameSql226(env,'u')} END AS name,
     s.role,CASE WHEN s.shown THEN d.class_name END AS cls,CASE WHEN s.shown THEN g.party END AS party,
     CASE WHEN s.status IS NULL THEN NULL WHEN NOT s.shown THEN 'available'
          WHEN g.discord_id IS NOT NULL THEN 'confirmed' WHEN s.offered THEN 'offered'
          WHEN s.decision='bench' OR s.role='bench' THEN 'waitlist'
          WHEN s.status='tentative' THEN 'tentative' ELSE 'available' END AS state
   FROM active382 a LEFT JOIN admitted382 s ON 1
     LEFT JOIN site_users u ON s.shown AND u.discord_id=s.discord_id
     LEFT JOIN groups376 g ON s.shown AND g.discord_id=s.discord_id
     LEFT JOIN raid_signup_details333 d ON s.shown AND d.event_id=a.id AND d.discord_id=s.discord_id
   ORDER BY g.party IS NULL,g.party,s.decision IS NOT 'accepted',s.updated_at,s.discord_id`)
   .bind(id,revision).all<PublicSeat382>();
 if(!q.success||!q.results.length)return null;
 const rows=q.results.filter(r=>r.state!==null);
 const fields=rosterFields382(rows,budget,rows.some(r=>r.cls)?await raidIcons382(env):{});
 if(!validFields382(fields,fields))throw Error('raid_card_render_invalid');
 return {fields,digest:await fieldsDigest382(env,id,revision,fields)};
}
