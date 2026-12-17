/** Only current eligible answers without a hide preference can show a name.
 * Store a keyed rendering digest in receipts, never names or a second roster. */
import type {Env} from './env';
import {sign} from './site-core';
import {linksNotBefore} from './db';
import {captureLaunchVerification} from './launch-verification227';
import {nativeMembershipSourceSql} from './native-rank-schemes';
import {directoryOptOutsSql} from './community-discord-directory';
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
export async function raidSnapshot382(env:Env,id:string,revision:number,fieldBudget=budget):Promise<Snapshot382|null>{
 const launch=captureLaunchVerification(env);
 const scope=launch.mode==='members-only'&&launch.current()?launch.scope?.provenance??null:null;
 // Only the character chosen for this RSVP can supply an undeclared class.
 // A private reply never reads that character. No guild rank, notes, GUID,
 // character name or other linked characters enter the rendered card.
 const q=await env.DB.prepare(`WITH ${currentGroups376(env)},
   directory384 AS MATERIALIZED (${directoryOptOutsSql()}),
   roster384 AS MATERIALIZED (
     SELECT snap.id FROM roster_snapshots snap WHERE ?3 IS NOT NULL
       AND snap.id=(SELECT MAX(id) FROM roster_snapshots)
       AND snap.trusted=1 AND snap.complete=1 AND snap.exported_at BETWEEN 1 AND unixepoch()+5
       AND snap.member_count=(SELECT COUNT(*) FROM roster_members WHERE snapshot_id=snap.id)
       AND ${nativeMembershipSourceSql('snap.source','?3')}
   ),
   active382 AS MATERIALIZED (
     SELECT e.id FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND e.starts_at>unixepoch()
     AND e.status='scheduled' AND e.publication_closed=0 AND e.retain_until>unixepoch()
     AND (e.op_id=e.id OR e.op_id GLOB 'series336:*') AND ${cutoffSql332()}>unixepoch()
     AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
     AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
   ), admitted382 AS MATERIALIZED (
     SELECT s.discord_id,s.status,s.decision,s.updated_at,s.character_key,${offerSql374('s','e.starts_at')} AS offered,COALESCE(${rsvpPreferenceSql219()},s.raid_role) AS role,
       ${visibleSql382()} AS shown
     FROM active382 a JOIN community_events e ON e.id=a.id JOIN community_event_signups s ON s.event_id=e.id
     WHERE s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND s.decision IS NOT 'declined'
       AND ${eventParticipantSql226(env,'s.discord_id')}
       AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
   )
   SELECT CASE WHEN s.shown THEN ${eventParticipantNameSql226(env,'u','')} END AS name,
     CASE WHEN s.shown THEN u.global_name END AS globalName,CASE WHEN s.shown THEN u.username END AS username,
     s.role,CASE WHEN s.shown THEN COALESCE(d.class_name,(
       SELECT r.class FROM roster384 rs
         JOIN roster_members r ON r.snapshot_id=rs.id AND r.name_key=s.character_key
         JOIN characters c ON c.name_key=r.name_key AND c.guid=r.guid AND c.discord_id=s.discord_id
       WHERE c.status='member' AND c.verified_at BETWEEN MAX(1,?4) AND unixepoch()
         AND r.guid IS NOT NULL AND r.guid<>''
         AND NOT EXISTS(SELECT 1 FROM roster_members other WHERE other.snapshot_id=rs.id AND other.guid=r.guid AND other.name_key<>r.name_key)
         AND NOT EXISTS(SELECT 1 FROM directory384 hidden,json_each(hidden.value) h
           WHERE h.key=s.discord_id AND (h.value='discord-only-optout-v1' OR h.value=u.account_incarnation))
     )) END AS cls,CASE WHEN s.shown THEN g.party END AS party,
     CASE WHEN s.status IS NULL THEN NULL WHEN NOT s.shown THEN 'available'
          WHEN g.discord_id IS NOT NULL THEN 'confirmed' WHEN s.offered THEN 'offered'
          WHEN s.decision='bench' OR s.role='bench' THEN 'waitlist'
          WHEN s.status='tentative' THEN 'tentative' ELSE 'available' END AS state
   FROM active382 a LEFT JOIN admitted382 s ON 1
     LEFT JOIN site_users u ON s.shown AND u.discord_id=s.discord_id
     LEFT JOIN groups376 g ON s.shown AND g.discord_id=s.discord_id
     LEFT JOIN raid_signup_details333 d ON s.shown AND d.event_id=a.id AND d.discord_id=s.discord_id
   ORDER BY g.party IS NULL,g.party,s.decision IS NOT 'accepted',s.updated_at,s.discord_id`)
   .bind(id,revision,scope,linksNotBefore(env)).all<PublicSeat382>();
 if(!q.success||!q.results.length||!launch.current())return null;
 const rows=q.results.filter(r=>r.state!==null);
 const fields=rosterFields382(rows,Math.min(budget,fieldBudget),rows.some(r=>r.cls)?await raidIcons382(env):{});
 if(!validFields382(fields,fields))throw Error('raid_card_render_invalid');
 return {fields,digest:await fieldsDigest382(env,id,revision,fields)};
}
