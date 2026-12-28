import type {Env} from './env';
import {now} from './db';
import {randomToken} from './community-context';
import {formSql338} from './raid-signup-form-data338';
import {storedApplication417,applicationWrites417,type Application417} from './raid-application417';
import {retireReserve343,reserveKey343} from './raid-reserve-intent343';
import {qualifiesSql} from './community-context';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {OLYMPUS_FOREVER_ID, validForeverInstall} from './forever-discord';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {raidOrganizerFence307} from './guild-roster-decisions307';
import {deliveryRoles350} from './raid-resources343-provider';

const regular=(e:string)=>`(${e}.op_id=${e}.id OR ${e}.op_id GLOB 'series336:*')`;
// Only the exact new leader decision creates an offer. Treat legacy,
// automatic and tentative signups without this receipt as before.
export function offerJournal374(env:Env,eventId:string,actorId:string,at:number,member:{ref:string}|{id:string},previous:number){
 const byRef='ref' in member;
 return env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
 SELECT e.id,'updated',s.discord_id,?3,json_array('raidOffer374',s.decision_revision,e.starts_at)
 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
 WHERE changes()=1 AND e.id=?1 AND ${regular('e')} AND e.status='scheduled'
   AND s.discord_id=${byRef?'(SELECT discord_id FROM community_refs WHERE ref=?4)':'?4'}
   AND s.decision_revision=?5+1 AND s.decision='accepted' AND s.status='tentative'
   AND s.decided_by=?2 AND s.decided_at=?3 AND s.rsvp_starts_at=e.starts_at`)
   .bind(eventId,actorId,at,byRef?member.ref:member.id,previous);
}
export function offerSql374(s:string,start:string){
 return `(${s}.decision='accepted' AND ${s}.status='tentative'
 AND ${s}.rsvp_starts_at=${start} AND EXISTS(SELECT 1 FROM community_event_changes receipt374
 WHERE receipt374.event_id=${s}.event_id AND receipt374.actor=${s}.discord_id
   AND receipt374.action='updated' AND receipt374.at=${s}.decided_at
   AND receipt374.fields=json_array('raidOffer374',${s}.decision_revision,${start})))`;
}
export function offerFrom374(pending:number|boolean|null,at:number|null,starts:number,revision:number|null){
 if(!pending||!at||!revision)return null;
 const deadline=Math.min(starts,Math.max(starts-86400,at+7200)),t=now();
 return {deadline,flagged:t>=starts-172800,expired:t>=deadline,revision};
}
const deadline=`min(e.starts_at,max(e.starts_at-86400,s.decided_at+7200))`;
const filter=`${regular('e')} AND e.status='scheduled' AND e.retain_until>unixepoch() AND ${offerSql374('s','e.starts_at')}`;
type Row={decided_at:number;starts_at:number;decision_revision:number;name:string};
const toOffer=(r:Row)=>offerFrom374(true,r.decided_at,r.starts_at,r.decision_revision)!;
export async function myOffer374(env:Env,a:GuildActor219,id:string){
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID)return null;
 const [q]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.decided_at,s.decision_revision,e.starts_at
 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
 WHERE e.id=?1 AND s.discord_id=?2 AND ${filter} AND ${qualifiesSql('?2')}`).bind(id,a.id)]);
 const row=q.results[0] as Row|undefined;
 return row?{...toOffer(row),needsApplication:!await storedApplication417(env,id,a.id)}:null;
}
export async function pendingSeats374(env:Env,a:GuildActor219,event:CalendarEvent219){
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID)return [];
 const p=await raidOrganizerFence307(env,a,event,6);
 if(!p)return [];
 const [q]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.decided_at,s.decision_revision,e.starts_at,${eventParticipantNameSql226(env,'u')} name
 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id JOIN site_users u ON u.discord_id=s.discord_id
 WHERE e.id=?1 AND e.revision=?2 AND e.starts_at>?3 AND ${filter} AND ?4>unixepoch()
 AND (${p.sql}) AND ${qualifiesSql('?5')} AND ${eventParticipantSql226(env,'s.discord_id')}
 ORDER BY s.decided_at,s.discord_id LIMIT 100`).bind(event.id,event.revision,now(),a.deadline,a.id,...p.values)]);
 return (q.results as Row[]).map(r=>({name:r.name,...toOffer(r)}));
}
export async function confirmSeat374(env:Env,a:GuildActor219,event:CalendarEvent219,revision:number,until=a.deadline,application?:Application417){
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||!Number.isSafeInteger(revision)||revision<=0||!Number.isSafeInteger(until)||until<=now()||until>a.deadline||
   !await deliveryRoles350(env,a.id))return false;
 // Older partial applications may be completed at the offer deadline,
 // including when normal signups are closed. Do not reopen the signup or
 // let the client replace an already complete application on confirmation.
 const stored=await storedApplication417(env,event.id,a.id);
 if(application&&stored)return false;
 const app=application??stored;
 if(!app||!app.signupRevision||app.form!==(event.signup_form??null))return false;
 const nonce=application?randomToken():null;
 // Completing an unnamed application fires the character-change trigger.
 // Carry forward only this applicant's private note from the exact version
 // fenced by the decision below. Never transfer notes across characters.
 const legacyNote=application&&app.detailsRevision?await env.DB.prepare(`SELECT d.note
   FROM raid_signup_details333 d JOIN community_event_signups s USING(event_id,discord_id)
   WHERE d.event_id=?1 AND d.discord_id=?2 AND d.revision=?3 AND s.revision=?4
     AND (s.character_key IS NULL OR instr(trim(s.character_name),' ')=0)`)
   .bind(event.id,a.id,app.detailsRevision,app.signupRevision).first<string>('note'):null;
 const extra=application&&nonce?[
   ...applicationWrites417(env,event.id,a.id,nonce,application,legacyNote),
   retireReserve343(env,event.id,a.id,nonce,await reserveKey343(env,event.id,a.id,app.character.key))
 ]:[];
 // Confirmation of a complete application changes only the decision, not the member's role
 // selection. Keep the signup nonce bound to its rsvp219 preference.
 // This is a held place. No new spot, seat policy, override, or deadline
 // exemption for ordinary signups is created by confirming it.
 const [q]=await guildActorBatch219(env,a,[
   env.DB.prepare(`UPDATE community_event_signups AS s SET status='yes',revision=revision+1,decision_revision=decision_revision+1,
     updated_at=unixepoch(),character_name=?6,character_key=?7,raid_role=?8,write_nonce=COALESCE(?9,write_nonce)
     WHERE s.event_id=?1 AND s.discord_id=?2 AND s.decision_revision=?4 AND s.revision=?10
       AND (s.raid_role IS NULL OR s.raid_role=?8) AND (?9 IS NOT NULL OR s.write_nonce=?11)
       AND COALESCE((SELECT d.revision FROM raid_signup_details333 d WHERE d.event_id=?1 AND d.discord_id=?2),0)=?12
       AND ${formSql338('?1')} IS ?13
       AND (?9 IS NULL OR (
         (s.character_name IS NULL OR instr(trim(s.character_name),' ')=0 OR s.character_key=?7 OR s.character_name=?6)
         AND NOT EXISTS (SELECT 1 FROM raid_signup_details333 held
           WHERE held.event_id=s.event_id AND held.discord_id=s.discord_id
           AND (NULLIF(held.class_name,'')<>?14 OR NULLIF(held.spec,'')<>?15))))
       AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND e.revision=?3 AND ${filter}
         AND unixepoch()<?5 AND unixepoch()<${deadline}) AND ${qualifiesSql('?2')} AND ${guildActorFence219(env,a,2)}
       RETURNING decision_revision`)
     .bind(event.id,a.id,event.revision,revision,until,app.character.name,app.character.key,app.raidRole,
       nonce,app.signupRevision,stored?.writeNonce??null,app.detailsRevision,app.form,app.cls,app.spec),
   env.DB.prepare('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?1 AND changes()=1').bind(event.id),
   env.DB.prepare("INSERT INTO audit(ts,actor,action,subject,details) SELECT unixepoch(),?1,'community.raid_seat_confirmed',?2,NULL WHERE changes()=1").bind(a.id,event.id),
   // A confirmed automatic offer still participates in class and role limits.
   env.DB.prepare(`UPDATE community_event_changes SET fields=json_array('autoSeat335',CAST(?3 AS INTEGER)+1)
     WHERE changes()=1 AND event_id=?1 AND actor=?2 AND fields=json_array('autoSeat335',CAST(?3 AS INTEGER))`)
     .bind(event.id,a.id,revision),
   ...extra
 ]);
 // D1 also counts detail rows cleared by the character-change trigger.
 return (q.results[0] as {decision_revision?:number}|undefined)?.decision_revision===revision+1;
}
// One bounded date per signed sweep. The receipt, start and current state
// are rechecked in the update, so a confirmed or superseded offer cannot expire.
const due=`e.starts_at<=unixepoch()+86400 AND ${filter} AND unixepoch()>=${deadline}`;
export const dueOffers374=`SELECT 1 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id WHERE ${due} LIMIT 1`;
export async function expireOffers374(env:Env){
 const first=await env.DB.prepare(`SELECT e.id FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
   WHERE ${due} ORDER BY e.starts_at,e.id LIMIT 1`).first<{id:string}>();
 if(!first)return 0;
 const [q]=await env.DB.batch([
   env.DB.prepare(`UPDATE community_event_signups AS s SET decision='bench',decision_revision=decision_revision+1,
     decided_at=unixepoch(),decided_by=NULL,revision=revision+1,updated_at=unixepoch()
     WHERE s.event_id=?1 AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND ${due})`).bind(first.id),
   env.DB.prepare('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?1 AND changes()>0').bind(first.id)
 ]);
 return q.meta.changes;
}
