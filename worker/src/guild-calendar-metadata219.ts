/** Small mode discriminators in the existing event-change JSON, never authority
 * by themselves. Raid cards can contain channel IDs. User IDs and character
 * names stay out of these fields.
 * Parent retention and existing actor anonymization cover these records.
 */
import type {Env} from './env';
import {ownRaidRoll337} from './raid-roll-record337';
import {ownReserve343} from './raid-reserve-data343';
import {readAttendanceLabels339} from './raid-attendance-label-data339';
import {FOREVER_RAID_CHANNEL,FOREVER_RAID_SIGNUPS} from './forever-discord';
export const RSVP_CHOICES_219=['tank','healer','melee','ranged','tentative','bench','absent'] as const;
export type RsvpChoice219=typeof RSVP_CHOICES_219[number];
const TOKEN=/^[A-Za-z0-9_-]{22}$/;
const revision=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
const seconds=(value:unknown)=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0&&value<=253402300799;
export const raidSources381:ReadonlySet<string>=new Set(['/raid hub','/raid schedule','/event create','/raid create','/event schedule','Web planner','Discord planner']);
export const raidStaffPreview381='1581033163721805924';
const raidPosts381=new Set(['',FOREVER_RAID_SIGNUPS,FOREVER_RAID_CHANNEL,raidStaffPreview381]);
export function metadataFields219(raw:unknown):string[]|null {
  if (typeof raw!=='string'||raw.length>256) return null;
  let v:unknown;try{v=JSON.parse(raw);}catch{return null;}
  if (!Array.isArray(v)) return null;
  // The member's copy describes which field changed. The internal revision,
  // authority and previous disposition are only used to recognize the record.
  switch(v[0]){
    case 'raidVisibility382':
      if(raw==='["raidVisibility382",0]')return ['raidCardSharingWithdrawn'];
      if(raw==='["raidVisibility382",1,"date"]')return ['raidCardSharingApproved'];
      return v.length===4&&v[1]===1&&seconds(v[2])&&typeof v[3]==='string'&&
        TOKEN.test(v[3])&&raw===JSON.stringify(v)?['raidCardSharingApproved']:null;
    case 'raidCard381':
      // The writer verifies the current voice room. Historical exports must
      // still work if it moves or closes. Never export its ID or the draft.
      return v.length===5&&raw===JSON.stringify(v)&&raidSources381.has(v[1])&&
        typeof v[2]==='string'&&(v[2]===''||/^[1-9]\d{16,19}$/.test(v[2])&&!raidPosts381.has(v[2]))&&
        (v[3]==='organizer'||v[3]==='contact')&&raidPosts381.has(v[4])?['raidCard']:null;
    case 'raidLead381':
      return raw==='["raidLead381"]'?['raidLeaderAssigned']:null;
    case 'raidGroup376':
      return v.length===4&&seconds(v[1])&&revision(v[2])&&(v[3]===null||(revision(v[3])&&v[3]>=1&&v[3]<=20))
        ?['raidGroupAssignment']:null;
    case 'raidOffer374':
      return v.length===3&&revision(v[1])&&v[1]>0&&seconds(v[2])?['raidSeatOffered']:null;
    case 'raidNoShow398':
      return v.length===4&&revision(v[1])&&v[1]>0&&seconds(v[2])&&typeof v[3]==='string'&&TOKEN.test(v[3])
        &&raw===JSON.stringify(v)?['raidNoShowRecorded']:null;
    case 'raidAssistant373':
      // .421 adds a date-only grant. Both forms contain no account details.
      if (raw === '["raidAssistant373",1]' || raw === '["raidAssistant373",1,"date"]') return ['raidAssistantGranted'];
      if (raw === '["raidAssistant373",0]') return ['raidAssistantRevoked'];
      return null;
    case 'reserve343':
      return ownReserve343(raw)?['raidReserve']:null;
    case 'seriesPublication343':
      return v.length===2&&(v[1]==='enable'||v[1]==='disable')?['raidPublication']:null;
    case 'seriesEnrollment336':
      return v.length===2&&(v[1]==='schedule'||v[1]==='stop')?['recurringRaidSchedule']:null;
    case 'attendanceTags339':
      return readAttendanceLabels339(raw)?['attendanceLabels']:null;
    case 'participantRoll337':
      return ownRaidRoll337(raw)?['raidRoll']:null;
    case 'autoSeat335':
      return v.length===2&&revision(v[1])?['raidSeatAssignment']:null;
    case 'guildSeatIntent335':
      return v.length===3&&seconds(v[1])&&revision(v[2])&&v[2]>0?['rsvpPreference']:null;
    case 'guildSeatHold335':
      return v.length===5&&revision(v[1])&&seconds(v[2])&&(v[3]==='bench'||v[3]==='declined')&&
        (v[4]===null||seconds(v[4]))?['raidSeatAssignment']:null;
    case 'teamSeat335':
      return v.length===4&&revision(v[1])&&seconds(v[2])&&(v[3]==='automatic'||v[3]==='manager')?['raidSeatAssignment']:null;
    case 'teamWait335':
      return v.length===2&&seconds(v[1])?['raidWaitlist']:null;
  }
  if(v.length===4&&v[0]==='rsvp219'&&v[1]==='bench'&&typeof v[2]==='string'&&TOKEN.test(v[2])&&
    typeof v[3]==='string'&&['tank','healer','melee','ranged'].includes(v[3]))return ['rsvpPreference'];
  if (v.length!==3||v.some(x=>typeof x!=='string')) return null;
  const [mode,value,anchor]=v as string[];
  if (!TOKEN.test(anchor!)) return null;
  if (mode==='rsvp219' && (RSVP_CHOICES_219 as readonly string[]).includes(value!)) return ['rsvpPreference'];
  if (mode==='organizer219' && value==='reminder') return ['reminderConsent'];
  if (mode==='attendance219' && value==='locked') return ['attendanceLock'];
  return null;
}
export function markerPrefix219(prefix:string,alias=''):string {
  if (!['rsvp219','organizer219','attendance219'].includes(prefix)||!['','m.','c.'].includes(alias)) throw Error('invalid_calendar_marker');
  // CASE avoids interpreting malformed historical JSON. A recognized prefix
  // remains visible to duplicate detection even when its rest is malformed.
  return `(CASE WHEN json_valid(${alias}fields) THEN json_extract(${alias}fields,'$[0]') ELSE NULL END)='${prefix}'`;
}
export const attendanceUnlocked219=(eventExpr:string)=>`NOT EXISTS(SELECT 1 FROM community_event_changes c WHERE c.event_id=${eventExpr} AND ${markerPrefix219('attendance219','c.')})`;
/** A display preference is valid only for this exact signup write. A later site
 * or historical button edit invalidates it automatically, including same-second
 * edits. Duplicate/malformed markers display no inferred preference. */
export function rsvpPreferenceSql219(signupAlias='s',roleOnly=false):string {
  if (!['s','community_event_signups'].includes(signupAlias)) throw Error('invalid_signup_alias');
  const select=`SELECT m.fields FROM community_event_changes m WHERE m.event_id=${signupAlias}.event_id AND m.actor=${signupAlias}.discord_id AND ${markerPrefix219('rsvp219','m.')}`;
  return `(CASE WHEN (SELECT COUNT(*) FROM (${select}))=1 THEN (SELECT CASE
    WHEN ${signupAlias}.write_nonce IS NULL OR json_extract(m.fields,'$[2]') IS NOT ${signupAlias}.write_nonce THEN NULL
    WHEN json_array_length(m.fields)=3 AND json_extract(m.fields,'$[1]') IN('tank','healer','melee','ranged','tentative','bench','absent') THEN json_extract(m.fields,'$[1]')
    WHEN json_array_length(m.fields)=4 AND json_extract(m.fields,'$[1]')='bench' AND json_extract(m.fields,'$[3]') IN('tank','healer','melee','ranged')
      THEN CASE WHEN ${roleOnly?'1':signupAlias+".status='yes'"} THEN json_extract(m.fields,'$[3]') ELSE 'bench' END END FROM community_event_changes m WHERE m.event_id=${signupAlias}.event_id AND m.actor=${signupAlias}.discord_id AND ${markerPrefix219('rsvp219','m.')}) ELSE NULL END)`;
}

// A reminder changes the row nonce without touching the RSVP or its role.
// Carry forward only an already matching marker after the conditional write.
export function carryReminderRole417(env:Env,id:string,user:string,previous:string|null,nonce:string){
 return env.DB.prepare(`UPDATE community_event_changes SET fields=json_set(fields,'$[2]',?4)
   WHERE event_id=?1 AND actor=?2 AND CASE WHEN json_valid(fields)
     THEN json_extract(fields,'$[0]')='rsvp219' AND json_extract(fields,'$[2]')=?3 END
   AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2
     AND s.write_nonce=?4 AND s.status IN ('yes','tentative'))`).bind(id,user,previous,nonce);
}

export function organizerMarkersSql219(alias='r'):string {
 if(!['r','community_event_reminders'].includes(alias))throw Error('invalid_reminder_alias');
 return `(SELECT json_group_array(json_object('id',m.id,'at',m.at,'fields',m.fields,'actor',m.actor)) FROM (SELECT id,at,fields,actor FROM community_event_changes c WHERE c.event_id=${alias}.event_id AND c.actor=${alias}.actor AND ${markerPrefix219('organizer219','c.')} AND json_extract(c.fields,'$[2]')=${alias}.op_id ORDER BY c.id) m)`;
}
export function organizerMarker219(raw:unknown,actor:string|null,operation:string):boolean|null {
 if(typeof raw!=='string'||raw.length>4096)return null;
 let rows:unknown;try{rows=JSON.parse(raw);}catch{return null;}
 if(!Array.isArray(rows))return null;if(!rows.length)return false;if(rows.length!==1)return null;
 const r=rows[0];if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).sort().join(',')!=='actor,at,fields,id'||!Number.isSafeInteger(r.id)||r.id<1||!Number.isSafeInteger(r.at)||r.at<0||r.actor!==actor||typeof r.fields!=='string')return null;
 let fields:unknown;try{fields=JSON.parse(r.fields);}catch{return null;}
 return Array.isArray(fields)&&fields.length===3&&fields[0]==='organizer219'&&fields[1]==='reminder'&&fields[2]===operation?true:null;
}
