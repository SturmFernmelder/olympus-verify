import { DB_NOW, communityFeatures, organizerIds, qualifiesSql } from './community-context';
import { eventWarHeadForAccount } from './community-event-delivery';
import { rosterDecisionSql } from './community-events';
import {queueApproval417} from './raid-approval-queue417';
import { offerJournal374 } from './raid-offers374';
import { eventParticipantNameSql226, eventParticipantSql226 } from './guild-event-owner226';
import { guildActorBatch219, guildActorFence219, guildCalendarRolesNow219, type GuildActor219 } from './guild-command-authority219';
import { type CalendarEvent219, eventId219 } from './guild-calendar219';
import { now } from './db';
import { siteAdmins } from './site-core';
import { OLYMPUS_FOREVER_ID } from './forever-discord';
import { assistant373, assistantSql373 } from './raid-assistants373';
import { creatorKind394, creatorKindSql394 } from './creator-edit394';
import { delegatedDates399, repeatNoShows399 } from './raid-attendance399';
import type { Env } from './env';

type Manager = { sql:string; values:readonly string[]; delegated?:true; ownDates?:true; officerOwnDates?:boolean };
type Roles = Awaited<ReturnType<typeof guildCalendarRolesNow219>>;
type Signup = { discord_id:string; label:string; decision:string|null; decision_revision:number; repeat_no_shows:number|null };
const ID=/^[1-9]\d{16,19}$/;
const EVENT_OPEN=`e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at>${DB_NOW} AND e.retain_until>${DB_NOW}`;

/** Discord controls have a signed actor. Reusing a website session here would
 * lose that original actor's deadline, account birth, or privacy generation. */
async function manager(env:Env,a:GuildActor219,event:CalendarEvent219,firstWarParam:number,displayRoles?:Roles,purpose:'manage'|'retained'|'edit'='manage',includeAssistant=purpose!=='retained'):Promise<Manager|null> {
  const retainedRead=purpose==='retained';
  if (!communityFeatures(env).has('events')||!retainedRead&&(event.status!=='scheduled'||event.starts_at<=now())) return null;
  const scope=retainedRead?`e.op_id NOT LIKE 'team316:%' AND e.retain_until>${DB_NOW}`:EVENT_OPEN;
  const eligible=await env.DB.prepare(`SELECT e.created_by,
    (e.op_id=e.id OR e.op_id GLOB 'series336:*') raid, (e.op_id='community370:'||e.id) community
    FROM community_events e WHERE e.id=?1 AND e.revision=?2
    AND ${scope} AND ${qualifiesSql('?3')} AND ${guildActorFence219(env,a,3)}`).bind(eventId219(event.id),event.revision,a.id).first<{created_by:string|null;raid:number;community:number}>();
  if (!eligible) return null;
  if (siteAdmins(env).has(a.id)) return {sql:'1',values:[]};
  const own=eligible.created_by===a.id;
  if (own && organizerIds(env).has(a.id)) return {sql:'e.created_by=?5',values:[],ownDates:true};
  const roles=displayRoles??await guildCalendarRolesNow219(env,a.id,a.guild);
  if (roles.council) return {sql:'1',values:[]};
  if (own && roles.officer) return {sql:'e.created_by=?5',values:[],ownDates:true,officerOwnDates:true};
  if (purpose==='edit' && own && a.guild===OLYMPUS_FOREVER_ID && creatorKind394(roles,eligible.raid,eligible.community))
    return {sql:'e.created_by=?5 AND '+creatorKindSql394(roles,'e'),values:[]};
  const war=await eventWarHeadForAccount(env,a.id);
  if (war) return war.condition(firstWarParam);
  // All organizer statements bind the signed actor at ?5. A seat decision's
  // ?3 is the player being decided, never the assistant doing the deciding.
  if (includeAssistant && a.guild===OLYMPUS_FOREVER_ID && await assistant373(env,a.id,event.id)) {
    return {sql:assistantSql373('e.id','?5'),values:[],delegated:true,officerOwnDates:roles.officer};
  }
  return null;
}
export const raidOrganizerFence307=(env:Env,a:GuildActor219,event:CalendarEvent219,firstWarParam:number,displayRoles?:Roles)=>manager(env,a,event,firstWarParam,displayRoles);
export const raidEditFence394=(env:Env,a:GuildActor219,event:CalendarEvent219)=>manager(env,a,event,12,undefined,'edit');
// Retained authority also guards points, exports and server tools. Delegation
// is opt-in only for the assigned date's roster and attendance controls.
export const retainedRaidOrganizer331=(env:Env,a:GuildActor219,event:CalendarEvent219,firstWarParam:number,includeAssistant=false)=>manager(env,a,event,firstWarParam,undefined,'retained',includeAssistant);

export async function mayAssignRaid307(env:Env,a:GuildActor219,event:CalendarEvent219,displayRoles:Roles):Promise<boolean> {
  return !!await manager(env,a,event,9,displayRoles);
}

/** The picker contains only actual, currently eligible signups. The optional
 * subject read obtains the revision that will be shown on the decision menu. */
export async function raidAssignmentChoices307(env:Env,a:GuildActor219,event:CalendarEvent219,until:number,page:number,subject?:string,waitlist=false):Promise<Signup[]> {
  if (!Number.isSafeInteger(page)||page<1||page>100||!Number.isSafeInteger(until)||until>a.deadline||until<=now()||(subject!==undefined&&!ID.test(subject))) return [];
  const permitted=await manager(env,a,event,8);
  if (!permitted) return [];
  // .399: permission to assist today does not cover yesterday's raid. Check
  // its grant, revocation and continuing eligibility independently in D1.
  let history='NULL';
  let historyParams: readonly string[]=[];
  // manager() has already proved the actor for this seat review. A published
  // War Head appointment need not include a second, unrelated Discord role.
  // Its own SQL condition fences the upcoming and historical dates together.
  if (a.guild===OLYMPUS_FOREVER_ID && communityFeatures(env).has('attendance')) {
    let scope=permitted.sql;
    if (organizerIds(env).has(a.id)) scope='1';
    else if (permitted.delegated || permitted.officerOwnDates) {
      // The creator's officer proof short-circuits manager() before it
      // looks for an appointment. Check that independent historical scope
      // without making management of this raid depend on the appointment.
      const office=permitted.officerOwnDates && !permitted.delegated
        ? (await eventWarHeadForAccount(env,a.id))?.condition(8) : undefined;
      if (office) {
        scope=`(e.created_by=?5 OR (${office.sql}))`;
        historyParams=office.values;
      } else {
        const delegated=await delegatedDates399(env,a.id,'?5');
        scope=permitted.officerOwnDates ? `(e.created_by=?5 OR ${delegated})` : delegated;
      }
    }
    history=`CASE WHEN (e.op_id=e.id OR e.op_id GLOB 'series336:*')
        AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
        AND s.status IN ('yes','tentative') AND s.rsvp_starts_at=e.starts_at
      THEN ${repeatNoShows399('s.discord_id',scope)} END`;
  }
  const results=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.discord_id,${eventParticipantNameSql226(env,'u')} AS label,s.decision,s.decision_revision,${history} AS repeat_no_shows
    FROM community_event_signups s JOIN community_events e ON e.id=s.event_id JOIN site_users u ON u.discord_id=s.discord_id
    WHERE e.id=?1 AND e.revision=?2 AND (?3 IS NULL OR s.discord_id=?3) AND ${DB_NOW}<?4 AND ${EVENT_OPEN}
    AND (${permitted.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,a,5)} AND ${eventParticipantSql226(env,'s.discord_id')}
    ${waitlist?"AND s.decision='bench' AND s.status IN ('yes','tentative')":''}
    ORDER BY ${waitlist?'s.decided_at,':''}s.updated_at,s.discord_id LIMIT ?6 OFFSET ?7`).bind(event.id,event.revision,subject??null,until,a.id,21,(page-1)*20,...permitted.values,...historyParams)]);
  return results[0]!.results as Signup[];
}

export async function decideRaidSignup307(env:Env,a:GuildActor219,event:CalendarEvent219,until:number,subject:string,revision:number,decision:'accepted'|'bench'|'declined'|null):Promise<boolean> {
  if (!ID.test(subject)||!Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(until)||until>a.deadline||until<=now()
    ||(decision!==null&&decision!=='accepted'&&decision!=='bench'&&decision!=='declined')) return false;
  const permitted=await manager(env,a,event,9);
  if (!permitted) return false;
  const open=`${EVENT_OPEN} AND e.revision=?2 AND ${DB_NOW}<?8 AND (${permitted.sql})`;
  const target=`discord_id=?3 AND ${eventParticipantSql226(env,'?3')}`;
  const actor=`(${guildActorFence219(env,a,5)} AND ${qualifiesSql('?5')})`;
  const at=now();
  const result=await guildActorBatch219(env,a,[
    env.DB.prepare(rosterDecisionSql(env,decision===null,target,open,actor)).bind(event.id,event.revision,subject,decision,a.id,at,revision,until,...permitted.values),
    env.DB.prepare('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?1 AND changes()=1').bind(event.id),
    env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT ${DB_NOW},?1,'community.roster_decided',?2,'{"entries":1}' WHERE changes()=1`).bind(a.id,event.id),
    // Each of the two statements above is conditional on its predecessor.
    ...(decision==='accepted'?[offerJournal374(env,event.id,a.id,at,{id:subject},revision),queueApproval417(env,event.id)]:[]),
  ]);
  const row=result[0]!.results[0] as {discord_id?:string;decision?:string|null;revision?:number}|undefined;
  return row?.discord_id===subject && row.decision===decision && row.revision===revision+1;
}
