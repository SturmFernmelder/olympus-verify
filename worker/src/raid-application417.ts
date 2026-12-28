/** A guild raid application is one RSVP transaction. A class declaration
 * and private answers share the RSVP's admission, revision and nonce. */
import type {Env} from './env';
import type {OpsView343} from './raid-ops-types343';
import {sourceDestination} from './community-event-delivery';
import {siteMemberLink} from './site-return';

import {validateName} from './community-names';
import {APPLICATION_SPECS_219} from './application-specs219';
import {formSql338,readForm338,readAnswers338} from './raid-signup-form-data338';
import {markerPrefix219,rsvpPreferenceSql219} from './guild-calendar-metadata219';
// A proposal or invitation is never an application. After checking its source,
// send the player to the same live, member-owned form as an ordinary signup.
export function continueApplication417(env:Env,id:string,choice:string):OpsView343{
 return {application417:choice,title:'Complete your raid application',
   lines:['Your selection is '+choice+'. Complete the application for this date. No signup or seat has been saved yet.'],
   links:[{label:'Open the raid application',url:siteMemberLink(sourceDestination(env)!.host,'community/calendar/'+id)}]};
}
export type Application417={
 character:{name:string;key:string};raidRole:'tank'|'healer'|'damage';cls:string;spec:string;
 preference:'tank'|'healer'|'melee'|'ranged';bench?:boolean;answers:string|null;form:string|null;
 detailsRevision:number;signupRevision:number;
};
export const applicationFields417=['signupClass','signupSpec','signupAnswers','signupDetailsRevision','signupPreference'];
export const questions417=(form?:string|null)=>form==null?[]:readForm338(JSON.parse(form)).questions;
export function values417(form?:string|null,answers?:string|null){
 const rows=answers?readAnswers338(answers):null;
 return questions417(form).map(q=>rows?.find(v=>v.question===q)?.answer??'');
}
const revision=(n:unknown):n is number=>Number.isSafeInteger(n)&&Number(n)>=0;
export function readApplication417(input:Record<string,unknown>,form?:string|null):Application417|null{
 const name=validateName(input.character);
 const {raidRole,signupClass:cls,signupSpec:spec,signupDetailsRevision:detailsRevision}=input;
 const signupRevision=input.signupRevision??input.revision;
 if(!name.ok||name.name.split(' ').length!==2||!revision(detailsRevision)||!revision(signupRevision)||
    (raidRole!=='tank'&&raidRole!=='healer'&&raidRole!=='damage')||
    typeof cls!=='string'||typeof spec!=='string'||!Object.hasOwn(APPLICATION_SPECS_219,cls)||
    !APPLICATION_SPECS_219[cls]!.some(s=>s.key===spec))return null;
 const preference=input.signupPreference===undefined?raidRole:input.signupPreference;
 if(preference!=='tank'&&preference!=='healer'&&preference!=='melee'&&preference!=='ranged'||
   (preference==='melee'||preference==='ranged'?'damage':preference)!==raidRole)return null;
 const questions=questions417(form), replies=input.signupAnswers===undefined?[]:input.signupAnswers;
 if(!Array.isArray(replies)||questions.length!==replies.length||!replies.every(v=>typeof v==='string'&&v.length<=160))return null;
 const answers=questions.length?JSON.stringify(questions.map((q,n)=>[q,replies[n].trim()])):null;
 if(answers&&!readAnswers338(answers))return null;
 return {character:{name:name.name,key:name.key},raidRole,cls,spec,preference,answers,
   form:form??null,detailsRevision,signupRevision};
}
// Internal confirmation check. Never expose private answers or the write
// nonce to other applicants. The confirmation writer fences the revisions.
export async function storedApplication417(env:Env,id:string,user:string){
 const row=await env.DB.prepare(`SELECT s.character_name character,s.raid_role raidRole,
  s.revision,s.write_nonce writeNonce,d.class_name signupClass,d.spec signupSpec,d.revision signupDetailsRevision,
  ${formSql338('e.id')} form, q.answers_json answers, ${rsvpPreferenceSql219('s',true)} preference
  FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
  JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=s.discord_id
  LEFT JOIN raid_signup_answers338 q ON q.event_id=e.id AND q.discord_id=s.discord_id AND q.starts_at=e.starts_at
  WHERE e.id=?1 AND s.discord_id=?2 AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative')`)
  .bind(id,user).first<{form:string|null;answers:string|null;writeNonce:string;preference:string|null}>();
 if(!row)return null;
 const app=readApplication417({...row,signupAnswers:values417(row.form,row.answers),
    signupPreference:row.preference==='melee'||row.preference==='ranged'?row.preference:undefined},row.form);
 return app?{...app,writeNonce:row.writeNonce}:null;
}
export const applicationComplete417=async(env:Env,id:string,user:string)=>!!await storedApplication417(env,id,user);

export function applicationWrites417(env:Env,id:string,user:string,nonce:string,app:Application417,legacyNote?:string|null){
 const matched="s.event_id=?1 AND s.discord_id=?2 AND s.write_nonce=?3 AND s.status IN ('yes','tentative')";
 const success='EXISTS(SELECT 1 FROM community_event_signups s WHERE '+matched+')';
 const args=[id,user,nonce];
 return [
  env.DB.prepare(`INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,revision,note)
    SELECT ?1,?2,?4,?5,?6,?7 FROM community_event_signups s WHERE ${matched}
    ON CONFLICT(event_id,discord_id) DO UPDATE SET class_name=excluded.class_name,spec=excluded.spec,
      revision=raid_signup_details333.revision+1
    WHERE raid_signup_details333.class_name IS NOT excluded.class_name OR raid_signup_details333.spec IS NOT excluded.spec`)
   .bind(...args,app.cls,app.spec,app.detailsRevision+1,legacyNote??null),
  ...(app.answers?[env.DB.prepare(`INSERT INTO raid_signup_answers338(event_id,discord_id,starts_at,answers_json,revision)
    SELECT ?1,?2,s.rsvp_starts_at,?4,1 FROM community_event_signups s WHERE ${matched}
    ON CONFLICT(event_id,discord_id) DO UPDATE SET starts_at=excluded.starts_at,
      answers_json=excluded.answers_json,revision=raid_signup_answers338.revision+1`).bind(...args,app.answers)]:[]),
  env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND actor=?2
    AND CASE WHEN json_valid(fields) THEN json_extract(fields,'$[0]')='reserve343' AND json_extract(fields,'$[3]') IS NOT ?4 END AND ${success}`).bind(...args,app.cls),
  env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND actor=?2 AND ${markerPrefix219('rsvp219')} AND ${success}`).bind(...args),
  env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
    SELECT ?1,?2,'updated',unixepoch(),?4 WHERE ${success}`).bind(...args,JSON.stringify(app.bench?['rsvp219','bench',nonce,app.preference]:['rsvp219',app.preference,nonce]))
 ];
}
