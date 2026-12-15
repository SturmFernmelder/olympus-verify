/** A public mention discloses only that there is an update. The signed click
 * reads the clicker's own current record. No decision, identifier or privileged
 * data is encoded in the button, and no assigned role or seat is implied. */
import { rest, DiscordError, type Interaction } from './discord';
import { nextStepsButton358, postDecisionNotice358, type ApprovalNotice358 } from './dm';
import type { Env } from './env';
import { guildReaderUnavailableSql } from './guild-roster-directory';
import { messageOperationId } from './privacy-provider-messages';
import { privacyCaptureFromColumns } from './privacy-serving-authority';

const guild='236932545793490944', notices='1554264944747216977';
export { nextStepsButton358, type ApprovalNotice358 };
type Approval358=
  | {type:'change'; id:string; actor:string; status:string; birth:string; generation:string|null; created:number; updated:number; decision:string}
  | {type:'application'; id:string; actor:string; position:string; birth:string; generation:string|null; created:number; updated:number}
  | {type:'trial'; id:string; trial:string; incarnation:string; revision:number; status:'active'|'passed'};
const here=(env:Env)=>env.GUILD_ID===guild && env.SITE_GUILD_ID===guild;
const snow=(x:unknown):x is string=>typeof x==='string' && /^\d{17,20}$/.test(x);
const blocked=(env:Env,roles:unknown)=>!Array.isArray(roles)||!roles.every(snow)||
  (env.BLOCKING_ROLE_IDS??'').split(',').some(raw=>raw.trim() && (!snow(raw.trim())||roles.includes(raw.trim())));
const trialsOn=(env:Env)=>(env.COMMUNITY_FEATURES??'').split(',').some(s=>s.trim().toLowerCase()==='trials');

export const noticeChannel358=notices;
export async function noticeRecipient358(env:Env,id:string):Promise<boolean>{
  if(!here(env)||!snow(id))return false;
  try{
    const member=await rest<{user?:{id?:string;bot?:boolean};roles?:unknown;pending?:boolean;communication_disabled_until?:string|null}>(
      env,'GET','/guilds/'+guild+'/members/'+id,undefined,1);
    return member?.user?.id===id&&!member.user.bot&&!member.pending&&!blocked(env,member.roles)&&
      (member.communication_disabled_until==null||Date.parse(member.communication_disabled_until)<=Date.now());
  }catch(error){
    if(error instanceof DiscordError&&error.status===404)return false;
    throw error;
  }
}

type Current={
  birth:string; privacy_generation:string|null; privacy_state:string|null; privacy_revision:number|null;
  position:string|null; created:number|null; updated:number|null; reviewer:string|null;
  trial:string|null; incarnation:string|null; revision:number|null; status:string|null; due:number|null;
  raider_trial:number|null;
  application_status:string|null; application_created:number|null; application_updated:number|null; application_reviewer:string|null;
};

/** A mixed or contradictory ballot does not tell us which office was accepted.
 * Keep the member-facing projection free of application answers and staff notes. */
function current(env:Env,id:string){
  return env.DB.prepare(`SELECT u.account_incarnation birth,p.generation privacy_generation,
      p.state privacy_state,p.revision privacy_revision,a.position,a.created_at created,a.updated_at updated,
      info.status application_status,info.created_at application_created,info.updated_at application_updated,info.reviewed_by application_reviewer,
      a.reviewed_by reviewer,t.id trial,t.incarnation,t.revision,t.status,t.review_due_at due,
      (a.position='raider' AND t.started_at>=a.reviewed_at AND t.started_at>=a.updated_at
        AND t.started_at>=a.created_at) raider_trial
    FROM site_users u LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
    LEFT JOIN site_applications info ON info.discord_id=u.discord_id AND info.rejection_event_id IS NULL
      AND info.rejection_subject_key IS NULL AND info.rejection_scope IS NULL AND info.rejection_window_expired=0
    LEFT JOIN site_applications a ON a.discord_id=u.discord_id AND a.status='accepted'
      AND a.class_lead IS NULL AND a.backup1 IS NULL AND a.backup2 IS NULL AND a.fallback IN (0,1)
      AND a.rejection_event_id IS NULL AND a.rejection_subject_key IS NULL AND a.rejection_scope IS NULL AND a.rejection_window_expired=0
      AND CASE WHEN json_valid(a.answers) THEN json_type(a.answers)='object' AND (
        (a.position='raider' AND (json_type(a.answers,'$.applicationTrack') IS NULL OR json_extract(a.answers,'$.applicationTrack')='raider')
         AND (json_extract(a.answers,'$.targetOffice') IS NULL OR
          (json_extract(a.answers,'$.applicationTrack')='raider' AND json_extract(a.answers,'$.targetOffice')='office_25')))
        OR (a.position IN ('raid_leader','raid_leader_na','raid_leader_eu')
         AND (json_type(a.answers,'$.applicationTrack') IS NULL OR json_extract(a.answers,'$.applicationTrack')='officer')
         AND (json_extract(a.answers,'$.targetOffice') IS NULL OR json_extract(a.answers,'$.targetOffice') IN (
          'office_74',CASE WHEN a.position='raid_leader' THEN CASE WHEN a.region='eu' THEN 'raid_leader_eu'
            ELSE 'raid_leader_na' END ELSE a.position END)))
      ) ELSE 0 END
    LEFT JOIN community_trials t ON t.id=(SELECT q.id FROM community_trials q
      WHERE ?2=1 AND q.discord_id=u.discord_id AND q.retain_until>unixepoch()
      AND (a.created_at IS NULL OR q.concluded_at IS NULL OR q.concluded_at>=a.created_at)
      ORDER BY (q.status IN ('active','extended')) DESC,COALESCE(q.concluded_at,q.updated_at) DESC,q.id LIMIT 1)
    WHERE u.discord_id=?1 AND u.in_server=1 AND u.denied=0
      AND u.rejection_event_id IS NULL AND u.rejection_subject_key IS NULL AND u.rejection_scope IS NULL AND u.rejection_window_expired=0
      AND NOT (${guildReaderUnavailableSql('?1')})`).bind(id,trialsOn(env)?1:0).first<Current>();
}

function same(row:Current,x:Approval358){
  if(x.type==='change')return /^[0-9a-f]{32}$/.test(x.decision) && row.birth===x.birth && row.privacy_generation===x.generation &&
    row.application_status===x.status && row.application_created===x.created && row.application_updated===x.updated && row.application_reviewer===x.actor;
  if(x.type==='application')return row.position===x.position && row.reviewer===x.actor && row.birth===x.birth &&
    row.privacy_generation===x.generation && row.created===x.created && row.updated===x.updated;
  return row.trial===x.trial && row.incarnation===x.incarnation && row.revision===x.revision && row.status===x.status;
}

/** Called only by the winning decision, never by a scan, re-read, note edit,
 * or replay. A missing Discord acknowledgement is not permission to resend. */
export async function postApproval358(env:Env,x:Approval358):Promise<ApprovalNotice358>{
  try {
    if(!here(env)||env.CHANNEL_NOTICES!==notices||env.PRIVACY_ERASURE_ENABLED!=='true'||!snow(x.id))return 'held';
    const first=await current(env,x.id);
    if(!first||!same(first,x)||!/^[a-f0-9]{32}$/.test(first.birth))return 'held';
    const op=await messageOperationId('raid-approval358',JSON.stringify(x.type==='application'
      ? [x.type,x.id,x.birth,x.generation,x.position,x.created,x.updated]
      : x.type==='change'?[x.type,x.id,x.birth,x.generation,x.status,x.decision]
      : [x.type,x.id,first.birth,x.trial,x.incarnation,x.revision,x.status]));
    const [channel,member]=await Promise.all([
      rest<{id?:string;guild_id?:string;type?:number}>(env,'GET','/channels/'+notices,undefined,1),
      noticeRecipient358(env,x.id)
    ]);
    if(channel?.id!==notices||channel.guild_id!==guild||channel.type!==0||!member)return 'held';
    const row=await current(env,x.id);
    if(!row||!same(row,x)||row.birth!==first.birth||row.privacy_generation!==first.privacy_generation)return 'held';
    return await postDecisionNotice358(env,notices,x.id,privacyCaptureFromColumns(x.id,row),op);
  }catch{return 'held';}
}

export async function approvalSteps358(env:Env,i:Interaction):Promise<string>{
  const id=i.member?.user?.id;
  if(!here(env)||i.guild_id!==guild||!snow(id)||blocked(env,i.member?.roles))return '';
  if(!(i.type===2&&i.data?.name==='verify-status')&&
     !(i.type===3&&i.data?.custom_id===nextStepsButton358&&i.channel_id===notices&&env.CHANNEL_NOTICES===notices))return '';
  try{
    const r=await current(env,id);
    if(!r)return '';
    const leader=r.position==='raid_leader'||r.position==='raid_leader_na'||r.position==='raid_leader_eu';
    const lines:string[]=[];
    const labels:Record<string,string>={submitted:'Submitted',reviewing:'Under review',accepted:'Accepted',declined:'Declined',withdrawn:'Withdrawn'};
    if(!r.position && r.application_status && Object.hasOwn(labels,r.application_status)){
      lines.push('**Your application · '+labels[r.application_status]+'**','[View my application](https://olympus.roachcouncil.com/#/apply)');
    }
    if(leader)lines.push('**Your Raid Leader application was accepted.** Confirm your appointment, team and schedule with High Council before requesting the Raid Leader role in Discord. Acceptance grants no permissions.');
    if(r.position==='raider')lines.push('**Your Raider application was accepted for a trial.** This does not reserve a raid seat.');
    // A trial is a general staff record. Only a trial begun after a clear
    // Raider approval can support role-specific guidance. No retained trial
    // could mean one has expired, so never infer a trial is about to start.
    if(r.status==='passed')lines.push(r.raider_trial===1
      ? '**Trial passed.** Ask an officer to confirm your Discord Raider role.'
      : '**Trial passed.** Ask an officer to confirm your current standing.');
    if(r.status==='ended')lines.push('Your recorded trial ended. Ask an officer about your current standing before requesting access.');
    if(r.status==='active'||r.status==='extended')lines.push('**Trial in progress.** Review due <t:'+r.due+':D>.');
    if(!r.position){
      if(r.status==='active'||r.status==='extended'||r.status==='passed')
        lines.push('Contact an officer or open a support ticket with your current character, realm and guild. Ask about your trial, the relevant Discord role and a PRIME invite if needed.');
      return lines.join('\n');
    }
    if(r.status!=='ended'){
      lines.push('Contact an officer privately or open a support ticket. Include your current character name, former name if changed, realm and guild. If you need an OLYMPUS PRIME invite, ask for one.');
      if(r.raider_trial===1&&(r.status==='active'||r.status==='extended'))
        lines.push('Ask the officer to confirm your trial and the Trial role in Discord. You do not need an in-game rank change.');
      else if(r.position==='raider'&&r.raider_trial!==1)
        lines.push('Ask the officer to confirm your current trial status and Discord role.');
      lines.push('In **Olympus Forever**, open `/raid hub` → **Raid teams** and choose your team. Check the charter for a seat offer and **Team calendar** for private invitations.',
        'For a guild raid, sign up on each date you can attend. If a leader offers you a seat, confirm it in /raid hub or on the event page before the deadline. To opt in to reminder mentions, select **My signup options** → **Mention me if attending**.');
    }
    return lines.join('\n');
  }catch{return '';}
}
