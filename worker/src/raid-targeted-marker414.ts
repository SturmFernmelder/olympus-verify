import type {Env} from './env';

// The owner's .414 opt-in is per date. Keep a non-personal marker for the
// lifetime of the event, independent of edits, its creator and the movable
// recurrence template. Never infer notification policy from a title.
const marker='["raidTargeted414"]';
export const isTargeted414=(alias:string)=>`EXISTS(SELECT 1 FROM community_event_changes t414
 WHERE t414.event_id=${alias}.id AND t414.action='updated' AND t414.actor IS NULL AND t414.fields='${marker}')`;

export function markTargeted414(env:Env,id:string,nonce:string){
 return env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
   SELECT id,'updated',NULL,unixepoch(),?3 FROM community_events WHERE id=?1 AND nonce=?2`).bind(id,nonce,marker);
}
