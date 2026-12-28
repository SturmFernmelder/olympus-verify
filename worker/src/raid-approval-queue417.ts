/** A new offer and its notification request share the decision transaction.
 * The queue references only the immutable journal ID. An old offer, or a
 * delivery with an uncertain outcome, must never be replayed on rollout. */
import type {Env} from './env';
import {moveScope416} from './raid-move-queue416';
import {enabled384} from './raid-visibility382';

export const approvalPrefix417='raid-approval417:';
export const approvalReady417=`k.key GLOB '${approvalPrefix417}*' AND k.updated_by IS NULL
 AND CASE WHEN json_valid(k.value) THEN k.value->>'due'<=unixepoch() END`;

// Must immediately follow the offer insert in the same D1 batch. A failed
// compare-and-set cannot enqueue an earlier receipt from this connection.
export function queueApproval417(env:Env,id:string){
 return env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
 SELECT '${approvalPrefix417}'||h.id,json_object('due',unixepoch(),'attempt',0),unixepoch()
 FROM community_event_changes h JOIN community_events e ON e.id=h.event_id
 JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=h.actor
 WHERE changes()=1 AND h.id=last_insert_rowid() AND h.event_id=?1 AND h.action='updated'
 AND h.fields=json_array('raidOffer374',s.decision_revision,e.starts_at)
 AND s.decision='accepted' AND s.status='tentative' AND s.rsvp_starts_at=e.starts_at
 AND ${moveScope416} AND ${enabled384('s.discord_id')}
 ON CONFLICT DO NOTHING`).bind(id);
}
