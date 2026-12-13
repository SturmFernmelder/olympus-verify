import type {Env} from './env';
import {eventParticipantSql226} from './guild-event-owner226';

/** The action signature binds this exact creator and publication. It is only
 * a witness for a conditional write, never a persisted player attribute. */
export type LabelProof354={issuer:string;birth:string;generation:string|null;key:string;nonce:string;document:string;starts:number};

// The readback and both item writers must agree on the public, current date.
// e = event, u/p = creator identity and privacy, z = creator-owned design.
export function currentShare354(env:Env,actor:'?2'|'?3'){
 return `e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
   AND u.discord_id=e.created_by AND z.updated_by=e.created_by AND json_extract(z.value,'$.retain')>unixepoch()
   AND ${eventParticipantSql226(env,'u.discord_id')} AND ${eventParticipantSql226(env,actor)}
   AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id IN (${actor},u.discord_id) AND j.state<>'complete')
   AND EXISTS(SELECT 1 FROM characters WHERE discord_id=u.discord_id AND status='member' AND verified_at IS NOT NULL)
   AND EXISTS(SELECT 1 FROM json_each(z.value,'$.display') d WHERE json_extract(d.value,'$[0]')=e.id
     AND json_extract(d.value,'$[1]')=e.revision AND json_extract(d.value,'$[2]')=e.starts_at)`;
}
export function labelFence354(env:Env,proof:'?18'|'?10'|'?6',actor:'?2'|'?3'){
 return `EXISTS(SELECT 1 FROM site_settings z JOIN site_users u ON u.discord_id=z.updated_by
   LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
   WHERE z.key=json_extract(${proof},'$.key') AND z.updated_by=json_extract(${proof},'$.issuer')
     AND u.account_incarnation=json_extract(${proof},'$.birth') AND p.generation IS json_extract(${proof},'$.generation')
     AND json_extract(z.value,'$.nonce')=json_extract(${proof},'$.nonce')
     AND json_extract(z.value,'$.document')=json_extract(${proof},'$.document')
     AND e.starts_at=json_extract(${proof},'$.starts') AND ${currentShare354(env,actor)})`;
}
