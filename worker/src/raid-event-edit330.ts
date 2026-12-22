import {scheduledCutoff341,pausedAt341,pauseRow341,deadlineRows332,signupLead332} from './raid-signup-deadline332';
import {queueMove416} from './raid-move-queue416';
import {retimeLegacy392} from './raid-legacy392';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import type { Env } from './env';
import { now } from './db';
import { DB_NOW, randomToken, qualifiesSql } from './community-context';
import { EVENT_LIMITS, EVENT_RETENTION_S, historyStatement, parseField } from './community-events';
import { eventReminderChanged } from './community-event-reminders';
import { eventDeliveryChanged } from './community-event-delivery';
import { calendarStartUtc219, type CalendarEvent219 } from './guild-calendar219';
import { guildActorBatch219, guildActorFence219, type GuildActor219 } from './guild-command-authority219';
import { raidEditFence394, raidOrganizerFence307 } from './guild-roster-decisions307';

export async function setGuildSignupDeadline332(env:Env,actor:GuildActor219,event:CalendarEvent219,until:number,input:string):Promise<boolean>{
  if(actor.guild!==OLYMPUS_FOREVER_ID||!Number.isSafeInteger(until)||until>actor.deadline||until<=now())return false;
  const lead=signupLead332(input),permit=await raidOrganizerFence307(env,actor,event,7);
  if(!permit)return false;
  const nonce=randomToken(),at=now();
  const update=env.DB.prepare(`UPDATE community_events AS e SET revision=revision+1,nonce=?4,updated_at=${DB_NOW}
    WHERE e.id=?1 AND e.revision=?2 AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%' AND e.starts_at>${DB_NOW} AND e.retain_until>${DB_NOW}
    AND ?3>${DB_NOW} AND ${scheduledCutoff341()}<>e.starts_at-?6*60 AND (${permit.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,actor,5)}`)
    .bind(event.id,event.revision,until,nonce,actor.id,lead,...permit.values);
  const out=await guildActorBatch219(env,actor,[update,...deadlineRows332(env,event.id,nonce,lead),
    eventDeliveryChanged(env,event.id,nonce),eventReminderChanged(env,event.id,nonce),
    historyStatement(env,event.id,'updated',actor.id,at,['signupDeadline'],nonce)]);
  return out[0]?.meta.changes===1;
}

/** Explicit desired state + original event revision prevents a double click or
 * lost response from toggling admission. SQLite decides the exact last second. */
export async function setGuildSignupPause341(env:Env,actor:GuildActor219,event:CalendarEvent219,until:number,pause:boolean):Promise<boolean>{
  if(actor.guild!==OLYMPUS_FOREVER_ID||!Number.isSafeInteger(until)||until>actor.deadline||until<=now())return false;
  const permit=await raidOrganizerFence307(env,actor,event,6);
  if(!permit)return false;
  const nonce=randomToken();
  const update=env.DB.prepare(`UPDATE community_events AS e SET revision=revision+1,nonce=?4,updated_at=${DB_NOW}
    WHERE e.id=?1 AND e.revision=?2 AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%'
    AND e.starts_at>${DB_NOW} AND e.retain_until>${DB_NOW} AND ?3>${DB_NOW}
    AND ${scheduledCutoff341()}>${DB_NOW} AND ${pausedAt341()} ${pause?'IS NULL':'>0'}
    AND (${permit.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,actor,5)}`)
    .bind(event.id,event.revision,until,nonce,actor.id,...permit.values);
  const out=await guildActorBatch219(env,actor,[update,pauseRow341(env,event.id,nonce,pause),
    eventDeliveryChanged(env,event.id,nonce),eventReminderChanged(env,event.id,nonce),
    historyStatement(env,event.id,'updated',actor.id,now(),['signupDeadline'],nonce)]);
  return out[0]?.meta.changes===1;
}

export async function editGuildRaid330(env:Env,actor:GuildActor219,event:CalendarEvent219,until:number,
  form?:{title:string;starts:string;minutes:string;details:string}):Promise<boolean>{
  if(!Number.isSafeInteger(until)||until>actor.deadline||until<=now())return false;
  const at=now(),nonce=randomToken();
  // The manager predicate binds the current owner at ?5 and any War Head proof after the event values.
  const permit=form?await raidEditFence394(env,actor,event):await raidOrganizerFence307(env,actor,event,7);
  if(!permit)return false;
  const values:(string|number)[]=[event.id,event.revision,until,nonce,actor.id,at];
  let set:string;
  let clock='';
  const fields:('title'|'startsAt'|'durationMin'|'details')[]=[];
  if(form){
    if(!/(Z|[+-]\d{2}:\d{2})$/.test(form.starts)||!/^\d{2,3}$/.test(form.minutes))throw Error('Use a start time with UTC offset and a duration in minutes.');
    const title=parseField('title',form.title,at) as string, starts=parseField('startsAt',calendarStartUtc219(form.starts),at) as number,
      duration=parseField('durationMin',Number(form.minutes),at) as number,details=parseField('details',form.details,at) as string;
    if(title!==event.title)fields.push('title');
    if(starts!==event.starts_at)fields.push('startsAt');
    if(duration!==event.duration_min)fields.push('durationMin');
    if(details!==event.details)fields.push('details');
    if(!fields.length)return false;
    values.push(title,starts,duration,details,starts+duration*60+EVENT_RETENTION_S);
    set='title=?7,starts_at=?8,duration_min=?9,details=?10,ends_at=?8+?9*60,retain_until=?11';
    clock=` AND ?8>${DB_NOW} AND ?8<=created_at+${EVENT_LIMITS.horizonDays*86400}`;
  }else set=`status='cancelled',retain_until=MIN(retain_until,?6+${EVENT_RETENTION_S})`;
  const update=env.DB.prepare(`UPDATE community_events AS e SET ${set},nonce=?4,revision=revision+1,updated_at=?6
     WHERE e.id=?1 AND e.revision=?2 AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at>${DB_NOW}
     AND e.retain_until>${DB_NOW} AND ?3>${DB_NOW}${clock} AND (${permit.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,actor,5)}`)
     .bind(...values,...permit.values);
  const sql=[update,...(form?retimeLegacy392(env,event.id,nonce):[]),eventDeliveryChanged(env,event.id,nonce,!form),eventReminderChanged(env,event.id,nonce),
    ...(fields.includes('startsAt')?queueMove416(env,event.id,nonce,event.starts_at,actor.id):[]),
    historyStatement(env,event.id,form?'updated':'cancelled',actor.id,at,fields,nonce),
    env.DB.prepare('INSERT INTO audit(ts,actor,action,subject,details) SELECT ?1,?2,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM community_events WHERE id=?4 AND nonce=?6)')
      .bind(at,actor.id,form?'community.event_updated':'community.event_cancelled',event.id,form?JSON.stringify({fields}):null,nonce)];
  const out=await guildActorBatch219(env,actor,sql);
  return out[0]?.meta.changes===1;
}
