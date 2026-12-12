import type {Env} from './env';
import {sign} from './site-core';

// A signup revision changes for reminders and questionnaire answers too.
// Compare only the chosen character, scoped to this player and date's event.
export const reserveKey343=(env:Env,event:string,actor:string,key:string|null)=>
  sign(env.COOKIE_SECRET,'reserve-character343',JSON.stringify([event,actor,key]));

// Same transaction as the admitted RSVP. A discarded or superseded write
// cannot erase the item. Returning to an old character never revives it.
export function retireReserve343(env:Env,event:string,actor:string,nonce:string,key?:string){
  return env.DB.prepare(`DELETE FROM community_event_changes
    WHERE event_id=?1 AND actor=?2 AND CASE WHEN json_valid(fields) THEN json_extract(fields,'$[0]') END='reserve343'
      AND EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3
        AND (s.status='no' OR s.rsvp_starts_at IS NOT json_extract(fields,'$[2]')
          OR (?4 IS NOT NULL AND ?4 IS NOT json_extract(fields,'$[1]'))))`).bind(event,actor,nonce,key??null);
}
