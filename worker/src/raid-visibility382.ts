/** Forever raid cards show current eligible signups by default (.384, 17 Dec).
 * A participant's Hide applies to the whole occurrence, including replacement
 * answers. Never treat the default as an explicit sharing approval.
 * Never include the write nonce, raw journal or actor in a card or API reply. */
import type {Env} from './env';
import {sign} from './site-core';
import {communityFeatures,admittedRead,admitted,fenceSql,FENCE_REFUSED,type CommunityContext} from './community-context';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantSql226} from './guild-event-owner226';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {cutoffSql332} from './raid-signup-deadline332';

export const visibilityEnabled382=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&communityFeatures(env).has('events');
const raid382=`(e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.retain_until>unixepoch()
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 team382 WHERE team382.event_id=e.id)`;
const open382=`e.status='scheduled' AND e.publication_closed=0 AND e.starts_at>unixepoch()
 AND ${cutoffSql332()}>unixepoch()`;
const answer382=`s.event_id=e.id AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative')
 AND s.decision IS NOT 'declined' AND length(s.write_nonce)=22 AND s.write_nonce NOT GLOB '*[^a-zA-Z0-9_-]*'`;
const latest382=(subject:string)=>`COALESCE((SELECT MAX(v382.id) FROM community_event_changes v382
 WHERE v382.event_id=e.id AND v382.actor=${subject} AND v382.action='updated'
 AND json_extract(v382.fields,'$[0]')='raidVisibility382'),0)`;
// Retain the stricter binding on any .382 opt-in. An old approval may not
// resurface after moving a date back or changing the underlying answer.
// Unknown records fail closed. No journal writes for default visibility.
export const enabled384=(subject:string)=>`COALESCE((SELECT CASE
 WHEN grant382.fields=json_array('raidVisibility382',1,'date') THEN 1
 WHEN grant382.fields=json_array('raidVisibility382',1,e.starts_at,s.write_nonce)
  AND NOT EXISTS(SELECT 1 FROM community_event_changes move382 WHERE move382.event_id=e.id
    AND move382.id>grant382.id AND move382.action='updated' AND instr(move382.fields,'"startsAt"')>0) THEN 1
 ELSE 0 END FROM community_event_changes grant382
 WHERE grant382.id=${latest382(subject)}),1)`;

/** Use only after eventParticipantSql226 and privacy holds have admitted s.
 * The join aliases are fixed. This is never a substitute for a reader fence. */
export const visibleSql382=()=>`(${raid382} AND ${open382} AND ${answer382} AND ${enabled384('s.discord_id')})`;

type Row382={event:string;rev:number;start:number;open:number;ready:number;enabled:number;
  answer:number|null;nonce:string|null;last:number};
export function visibilityStatement382(env:Env,id:string,me:string){
 return env.DB.prepare(`SELECT e.id event,e.revision rev,e.starts_at start,(${open382}) AS open,
   COALESCE((${answer382}),0) AS ready,${enabled384('?2')} AS enabled,
   s.revision answer,s.write_nonce nonce,${latest382('?2')} AS last
   FROM community_events e LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?2
   WHERE e.id=?1 AND ${raid382} AND ${eventParticipantSql226(env,'?2')}
   AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?2 AND j.state<>'complete')`).bind(id,me);
}
type Actor382=Pick<GuildActor219,'id'|'birth'|'version'|'generation'>;
const key382=(env:Env,a:Actor382,r:Row382)=>sign(env.COOKIE_SECRET,'raid-visibility382',
 JSON.stringify([a.id,a.birth,a.version,a.generation,r.event,r.rev,r.start,r.nonce,r.answer,r.last])).then(t=>t.slice(0,16));
async function matches382(env:Env,a:Actor382,r:Row382,stamp:unknown){
 if(typeof stamp!=='string'||!/^[\w-]{16}$/.test(stamp)||!Number.isSafeInteger(r.last)||r.last<0)return false;
 const expected=await key382(env,a,r);
 let diff=0;
 for(let n=0;n<16;n++)diff|=stamp.charCodeAt(n)^expected.charCodeAt(n);
 return diff===0;
}
const siteActor382=(ctx:CommunityContext):Actor382=>({id:ctx.subject!.discordId,birth:ctx.subject!.accountIncarnation,
 version:ctx.subject!.sessionVersion,generation:ctx.subject!.privacyGeneration});
export async function webVisibility382(env:Env,ctx:CommunityContext,row:unknown){
 if(!visibilityEnabled382(env)||!ctx.capabilities.confirmedGuildData||!ctx.subject||!row)return null;
 const r=row as Row382;
 if(!r.open)return null;
 return {shown:!!r.ready&&r.enabled===1,hidden:r.enabled!==1,canToggle:!!r.ready,stamp:await key382(env,siteActor382(ctx),r)};
}

// Separate changes never write any signup or event column. A stale Show
// cannot reverse a later Hide, even if the signup revision did not change.
// Hide always affects only the caller's current per-event preference.
function change382(env:Env,id:string,me:string,show:Row382|null,actor:string,args:(string|number)[]){
 return env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
  SELECT e.id,'updated',?2,unixepoch(),${show?"json_array('raidVisibility382',1,'date')":"json_array('raidVisibility382',0)"}
  FROM community_events e LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?2
  WHERE e.id=?1 AND ${raid382} AND ${actor} AND ${eventParticipantSql226(env,'?2')}
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?2 AND j.state<>'complete')
    AND ${show?`${open382} AND ${answer382} AND e.revision=?3 AND e.starts_at=?4
      AND s.revision=?5 AND s.write_nonce=?6 AND ${latest382('?2')}=?7`:`${open382} AND ${enabled384('?2')}`}`)
   .bind(id,me,...(show?[show.rev,show.start,show.answer,show.nonce,show.last]:[]),...args);
}
async function read382(env:Env,a:GuildActor219,id:string){
 if(!visibilityEnabled382(env)||a.guild!==OLYMPUS_FOREVER_ID||!/^[\w-]{22}$/.test(id))return null;
 const [q]=await guildActorBatch219(env,a,[visibilityStatement382(env,id,a.id)]);
 return q.results[0] as Row382|undefined;
}
export async function visibilityState382(env:Env,a:GuildActor219,id:string,rev:number,beforeSignup=false){
 const r=await read382(env,a,id);
 if(!r||r.rev!==rev||!r.open||!r.ready&&!beforeSignup)return null;
 return {shown:!!r.ready&&r.enabled===1,hidden:r.enabled!==1,ready:!!r.ready,stamp:await key382(env,a,r)};
}
export async function visibility382(env:Env,a:GuildActor219,id:string,rev:number,action?:'show'|'hide',stamp?:string):Promise<boolean|null>{
 if(action===undefined)return (await visibilityState382(env,a,id,rev))?.shown??null;
 if(action!=='show'&&action!=='hide')return null;
 const r=await read382(env,a,id);
 if(!r||r.rev!==rev||!r.open)return null;
 if(action==='show'&&(!r.ready||!await matches382(env,a,r,stamp)))return null;
 if(!!r.enabled===(action==='show'))return !!r.enabled;
 const [updated]=await guildActorBatch219(env,a,[change382(env,id,a.id,action==='show'?r:null,guildActorFence219(env,a,2),[])]);
 return updated.meta.changes===1?action==='show':null;
}

/** A changed preference commits only with this signup's successful write
 * nonce. Older clients and imports omitting the field cannot unhide a name. */
export async function siteChoice382(env:Env,ctx:CommunityContext,id:string,rev:number,answer:number,
  stamp:unknown,mode:'signup'|'signupHidden'|'show'|'hide',nonce:string){
 if(!visibilityEnabled382(env)||!ctx.subject||!ctx.capabilities.confirmedGuildData)return null;
 const a=siteActor382(ctx);
 const out=await admittedRead(env,ctx,'confirmedGuildData',[visibilityStatement382(env,id,a.id)]);
 if(out===FENCE_REFUSED)return null;
 const r=out[0]!.results[0] as Row382|undefined;
 if(!r||!await matches382(env,a,r,stamp)||r.rev!==rev||(r.answer??0)!==answer)return null;
 if(!r.open||(mode==='show'&&!r.ready))return null;
 if(mode==='signup'||mode==='signupHidden'){
   const fence=` AND (${raid382}) AND ${open382} AND ${latest382('?2')}=${r.last}
     AND ${eventParticipantSql226(env,'?2')} AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?2 AND j.state<>'complete')`;
   const grant=env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
     SELECT e.id,'updated',?2,unixepoch(),${mode==='signupHidden'?"json_array('raidVisibility382',0)":"json_array('raidVisibility382',1,'date')"}
     FROM community_events e JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?2
     WHERE e.id=?1 AND s.write_nonce=?3`).bind(id,a.id,nonce);
   return {fence,grant};
 }
 const show=mode==='show';
 if(!!r.enabled!==show){
   const at=show?8:3;
   const fence=fenceSql('confirmedGuildData',2,at,at+1,a.generation,a.birth);
   const changed=await admitted(env,ctx,[change382(env,id,a.id,show?r:null,fence,[a.version,ctx.subject.expiresAt])]);
   if(changed===FENCE_REFUSED)return null;
 }
 return {shown:show};
}
