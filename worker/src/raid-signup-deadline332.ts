import type {Env} from './env';
import {DB_NOW} from './community-context';

/** Event-owned metadata in the existing retained event ledger. The separate
 * change-history row names the setting only. Moving the event preserves the
 * organizer's lead time, and removing their account preserves the event rule. */
const mode='signupDeadline332';
const marker="json_extract(fields,'$[0]')='"+mode+"'";
export const MAX_SIGNUP_LEAD=43200;
export function signupLead332(value:string):number {
  if(!/^(0|[1-9]\d{0,4})$/.test(value)||Number(value)>MAX_SIGNUP_LEAD)
    throw Error('Enter 0–43200 whole minutes before the start. Use 0 to keep signups open until the raid starts.');
  return Number(value);
}

/** No setting uses the event start. An ambiguous/invalid marker closes writes
 * early, so a lost or conflicting policy cannot silently reopen signups. */
export function scheduledCutoff341(alias:'e'|'p'='e'):string {
  return '(SELECT CASE WHEN COUNT(*)=0 THEN '+alias+'.starts_at WHEN COUNT(*)=1 AND json_array_length(fields)=2 '+
    "AND json_type(fields,'$[1]')='integer' AND json_extract(fields,'$[1]') BETWEEN 1 AND "+MAX_SIGNUP_LEAD+
    " THEN "+alias+".starts_at-60*json_extract(fields,'$[1]') ELSE 0 END FROM community_event_changes WHERE event_id="+alias+'.id AND '+marker+')';
}

// A manual pause belongs to one occurrence. Never convert its timestamp to a
// lead time for a recurring series or overwrite the configured automatic cutoff.
const pauseMarker="json_extract(fields,'$[0]')='signupPause341'";
export function pausedAt341(alias:'e'|'p'='e'):string {
  return `(SELECT CASE WHEN COUNT(*)=0 THEN NULL
    WHEN COUNT(*)=1 AND actor IS NULL AND action='updated' AND json_array_length(fields)=1
      AND typeof(at)='integer' AND at BETWEEN 1 AND ${DB_NOW} THEN at ELSE 0 END
    FROM community_event_changes WHERE event_id=${alias}.id AND ${pauseMarker})`;
}
export function cutoffSql332(alias:'e'|'p'='e'):string {
  return `COALESCE(${pausedAt341(alias)},${scheduledCutoff341(alias)})`;
}
export function pauseRow341(env:Env,event:string,nonce:string,pause:boolean):D1PreparedStatement {
  const changed='EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)';
  return env.DB.prepare(pause?
    `INSERT INTO community_event_changes(event_id,action,actor,at,fields)
     SELECT ?1,'updated',NULL,${DB_NOW},json_array('signupPause341') WHERE ${changed}`:
    `DELETE FROM community_event_changes WHERE event_id=?1 AND ${pauseMarker} AND ${changed}`).bind(event,nonce);
}

export function deadlineRows332(env:Env,event:string,nonce:string,lead:number):D1PreparedStatement[] {
  const changed='EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)';
  const rows=[env.DB.prepare('DELETE FROM community_event_changes WHERE event_id=?1 AND '+marker+' AND '+changed).bind(event,nonce)];
  if(lead)rows.push(env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',NULL,"+
    DB_NOW+",json_array('"+mode+"',CAST(?3 AS INTEGER)) WHERE "+changed).bind(event,nonce,lead));
  return rows;
}
