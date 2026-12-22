/** The signed-in owner first reviews immutable calendar operations, then
 * authorizes one invitation per voter across the chosen dates. A proposal
 * is never a roster decision. Poll and draft tables remain read-only. */
import type {Env} from './env';
import {apiJson,sign} from './site-core';
import {now} from './db';
import {discordCommandOwner225} from './discord-command-owner225';
import {guildActorBatch219,guildStaffNow219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {browserEventId340,webPlannerScope340} from './raid-web-authority340';
import {randomToken} from './community-context';
import {titanSource404} from './raid-weekly-data394';
import {covers414} from '../public/static/weekly-time394.js';
import {person400} from './raid-titan400';
import {standing402,verified402} from './raid-titan-lineups402';
import {scheduleTargeted414,isTargeted414} from './raid-targeted414';
import {invitationRules354} from './raid-invites354';
import {deliverInvitation414} from './raid-invites395';
import {cutoffSql332} from './raid-signup-deadline332';
import {invitationPermission395} from './event-announce384';
import {currentRaidParticipant338} from './forever-raid-account';
import {FOREVER_RAID_CHANNEL as channel} from './forever-discord';
import {PRIVACY_REPLAY,privacySubjectKey} from './privacy-serving-authority';

type DatePlan={title:string;starts:number;minutes:number;size:number;operation:string;weekly:boolean};
type Player={sharedId:string;name:string;updated:number;picks:[number,string,number][]};
type Plan={dates:DatePlan[];players:Player[]};
type Raid=DatePlan & {id:string;details:string;withdrawal?:string|null};
type Voter=Parameters<typeof person400>[0] & {user:string;birth:string;generation:string|null;rev:number;eligible:number;total:number};
const {eligible,prefix}=invitationRules354;
const conflict=()=>apiJson({error:'titan_changed',message:'Refresh the preview and check saved dates and invitations before continuing.'},409);
const held=(message:string)=>apiJson({ok:true,state:'held',message});
const titles:Record<string,number>={
 'Titan Vanguard · Barrow Deeps · Team A':10,'Titan Vanguard · Barrow Deeps · Team B':10,
 'Titan Vanguard · Onyxia’s Lair':40,'Titan Vanguard · Hyjal Summit':20
};
const unique=(xs:unknown[])=>new Set(xs).size===xs.length;
function valid(input:unknown):input is Plan{
 const {dates,players}=(input??{}) as Plan;
 if(!Array.isArray(dates)||!dates.length||dates.length>16||!Array.isArray(players)||!players.length||players.length>80)return false;
 const parties=new Map<string,number>();
 const reset=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23'});
 const day=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',dateStyle:'short'});
 for(const d of dates){
  if(!d||typeof d.title!=='string'||!Object.hasOwn(titles,d.title)||d.size!==titles[d.title]||
    typeof d.weekly!=='boolean'||typeof d.operation!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(d.operation)||
    !Number.isInteger(d.starts)||d.starts<=now()||d.starts>now()+365*86400||d.starts%60||
    !Number.isInteger(d.minutes)||d.minutes<60||d.minutes>240)return false;
 }
 if(!unique(dates.map(d=>d.operation))||!unique(dates.map(d=>d.title+d.starts))||
   !unique(dates.filter(d=>d.weekly).map(d=>d.title)))return false;
 for(const p of players){
  if(!p||typeof p.name!=='string'||p.name.length>60||typeof p.sharedId!=='string'||!/^[0-9a-f]{24}$/.test(p.sharedId)||
     !Number.isInteger(p.updated)||!Array.isArray(p.picks)||!p.picks.length||p.picks.length>dates.length)return false;
  const runs:DatePlan[]=[],minutes=new Map<string,number>(),locks=new Set<string>();
  for(const pick of p.picks){
   if(!Array.isArray(pick)||pick.length!==3)return false;
   const [i,role,group]=pick,d=dates[i];
   if(!Number.isInteger(i)||!d||!['tank','healer','melee','ranged'].includes(role)||
     !Number.isInteger(group)||group<1||group>d.size/5)return false;
   if(runs.some(r=>r.starts<d.starts+d.minutes*60&&d.starts<r.starts+r.minutes*60))return false;
   runs.push(d);
   const party=i+'/'+group,n=(parties.get(party)??0)+1;
   if(n>5)return false;
   parties.set(party,n);
   const date=day.format(d.starts*1000),total=(minutes.get(date)??0)+d.minutes;
   if(total>240)return false;
   minutes.set(date,total);
   // Weekly resets are Tuesday 07:00 Pacific, including daylight saving.
   const parts=Object.fromEntries(reset.formatToParts(d.starts*1000).map(x=>[x.type,Number(x.value)]));
   const pacific=new Date(Date.UTC(parts.year,parts.month-1,parts.day,parts.hour));
   const lock=d.size+'/'+Math.floor((pacific.getTime()/1000-5*86400-7*3600)/604800);
   if(locks.has(lock))return false;
   locks.add(lock);
  }
 }
 return unique(players.map(p=>p.sharedId));
}
function details(d:DatePlan){
 const aim=d.size===40?'Meet at Onyxia’s Lair.':d.size===20?'Meet at Hyjal Summit.':'Check your team letter before joining Barrow Deeps.';
 return aim+' '+d.size+' players · Learning and progression welcome. Flasks are optional. Please RSVP for this date. Proposed groups are provisional. Leaders confirm seats separately.';
}
const live=`e.id=j.value->>'id' AND e.created_by=?2 AND e.revision=1 AND e.op_id=e.id AND e.status='scheduled'
 AND e.starts_at=j.value->>'starts' AND e.duration_min=j.value->>'minutes' AND e.capacity=j.value->>'size'
 AND e.title=j.value->>'title' AND e.details=j.value->>'details' AND e.publication_closed=0 AND e.retain_until>unixepoch()
 AND ${cutoffSql332()}>unixepoch() AND ${isTargeted414('e')}
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const forum=`(SELECT value->>'state' FROM site_settings WHERE key='raid-forum342:'||(j.value->>'id'))`;
const withdrawal="(SELECT value FROM site_settings WHERE key='raid-tools343:invite-revision354:'||(j.value->>'id'))";
const queued="('queued','claimed','posted')";
async function datesView(env:Env,a:GuildActor219,dates:Raid[]){
 const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT
   (SELECT 1 FROM community_events e WHERE ${live}) active,
   EXISTS(SELECT 1 FROM community_events e WHERE e.id=j.value->>'id' OR
     (e.title=(j.value->>'title') COLLATE NOCASE AND e.status='scheduled' AND e.starts_at=j.value->>'starts')) taken,
   ${forum} job,${withdrawal} withdrawal,
   (SELECT CASE WHEN value->>'status'='active' AND value->>'revision'=1 AND value->>'weeks'=1 AND value->>'zone'='America/Chicago'
    AND value->>'$.publication.days'=7 AND value->>'$.publication.time'='12:00' THEN 1 ELSE 0 END
    FROM site_settings s JOIN community_event_changes h ON s.key='raid-series336:'||(h.fields->>1)
    WHERE h.event_id=j.value->>'id' AND h.fields->>0='seriesMember336') series
   FROM json_each(?1) j ORDER BY j.key`).bind(JSON.stringify(dates),a.id)]);
 return (rows.results as Record<string,unknown>[]).map((r,i)=>{
   const d=dates[i],post=['queued','claimed','posted'].includes(String(r.job));
   const state=r.taken&&!r.active||r.job!=null&&!post||r.series!=null&&(!d.weekly||!r.series)?'conflict':
     r.active&&post&&(!d.weekly||r.series)?'scheduled':'new';
   d.withdrawal=r.withdrawal as string|null;
   return {state,details:d.details};
 });
}
const voters=`${titanSource404} AND u.in_server=1 AND u.denied=0
 AND (ps394.subject_id IS NULL OR ps394.state='active') AND ${standing402('u.discord_id')}`;
const total=`(SELECT count(*) FROM site_settings lim WHERE lim.updated_by=u.discord_id AND lim.key GLOB '${prefix}*')`;
async function snapshot(env:Env,a:GuildActor219,players:Player[],dates:Raid[]){
 const ids=JSON.stringify(dates.map(d=>d.id));
 const [poll,existing,replies]=await guildActorBatch219(env,a,[
  env.DB.prepare(`WITH counts AS MATERIALIZED (
    SELECT updated_by,count(*) n FROM site_settings WHERE key GLOB '${prefix}*' GROUP BY updated_by
   ) SELECT w.key,w.value->>'ref402' ref402,w.value->>'profile' profile,w.value->>'sizes' sizes,
    w.value->>'zone' zone,replace(w.value->>'hours',' ','') hours,w.updated_at updated,w.value->>'revision' rev, '[]' history,${verified402} verified,
    w.updated_by user,u.account_incarnation birth,ps394.generation generation,(${eligible(env)}) eligible,coalesce((SELECT n FROM counts WHERE counts.updated_by=w.updated_by),0) total
    ${voters} AND ${standing402('?1')}`).bind(a.id),
  env.DB.prepare(`SELECT iv.updated_by user,j.value id,iv.value->>'batch414' batch,iv.value->>'delivery' delivery,
    iv.value->>'team414' team,iv.value->>'choice' role FROM json_each(?1) j JOIN site_settings iv
     ON iv.key>='${prefix}'||j.value||':' AND iv.key<'${prefix}'||j.value||':~'`).bind(ids),
  env.DB.prepare('SELECT discord_id user,event_id id FROM community_event_signups WHERE event_id IN (SELECT value FROM json_each(?1))').bind(ids)
 ]);
 const people=await Promise.all((poll.results as Voter[]).map(async row=>({row,p:await person400(row,'')})));
 return players.map(player=>{
  const found=people.find(({p})=>p.sharedId===player.sharedId);
  if(!found||found.p.name!==player.name||found.p.updated!==player.updated)return {state:'held',reason:'Poll answer or selected character changed.'};
  const {p,row}=found;
  const picked=player.picks.map(([i,role,team])=>({...dates[i],role,team}));
  const old=(existing.results as Record<string,unknown>[]).filter(r=>r.user===row.user&&picked.some(d=>d.id===r.id));
  if(old.length){
    const saved=old.length===picked.length&&old[0].batch&&picked.every(d=>old.some(r=>r.id===d.id&&
     r.batch===old[0].batch&&r.team===d.team&&r.role===d.role&&(r.delivery==='sent'||a.id===row.user&&r.delivery==null)));
    return saved?{state:'sent',reason:row.user===a.id?'Website inbox only.':'Grouped invitation sent.'}:
     {state:'check',reason:'Prior invitation found. Review delivery before any further contact.'};
  }
  if((replies.results as Record<string,unknown>[]).some(r=>r.user===row.user&&picked.some(d=>d.id===r.id)))return {state:'held',reason:'Already replied to one or more dates.'};
  if(!row.eligible)return {state:'held',reason:'Current verified membership required.'};
  if(row.total+picked.length>24)return {state:'held',reason:'Too many pending invitations.'};
  if(picked.some(d=>!p.sizes.includes(d.size)||![p.role,...p.flex].includes(d.role)))
    return {state:'held',reason:'Check raid interest and role options on the latest answer.'};
  if(!picked.every(d=>covers414(p,d.starts,d.minutes)))return {state:'held',reason:'Check availability for the entire run, including holiday hours.'};
  return {state:a.id===row.user?'self':'ready',reason:a.id===row.user?'Your private inbox only.':'One mention for all dates, subject to current channel access.',row,picked};
 });
}

type Picked=Raid & {role:string;team:number};
async function invite(env:Env,a:GuildActor219,v:Voter,picked:Picked[],until:number,dates:Raid[]){
 const user=v.user,self=user===a.id;
 if(!await currentRaidParticipant338(env,user)||!self&&!await invitationPermission395(env,user))
   return held('Check current Forever membership and #raid-announcements access.');
 // Deduplicate the entire calendar batch, including a revision of the proposed picks.
 const operation='raid-group414:'+await sign(env.COOKIE_SECRET,'raid-group414',JSON.stringify([user,v.birth,dates.map(d=>d.id).sort()]));
 const refs=JSON.stringify([{id:a.id,g:a.generation},{id:user,g:v.generation}]);
 const blockers=[await privacySubjectKey(env,a.id),await privacySubjectKey(env,user)];
 const batch=randomToken(),wanted=JSON.stringify(picked.map(d=>({...d,k:prefix+d.id+':'+randomToken()})));
 if(!await guildStaffNow219(env,a))return conflict();
 // All or none for a recipient. A prior answer (including a withdrawal), a
 // changed poll or event, or any retained invitation invalidates this claim.
 const claim=env.DB.prepare(`WITH permitted AS (
   SELECT j.value item,${cutoffSql332()} cutoff FROM json_each(?1) j JOIN community_events e ON e.id=j.value->>'id'
   WHERE ${live} AND ${forum} IN ${queued} AND ${withdrawal} IS (j.value->>'withdrawal')
     AND NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=?3)
     AND NOT EXISTS(SELECT 1 FROM site_settings iv WHERE iv.updated_by=?3 AND iv.key GLOB '${prefix}'||e.id||':*')
 ),subject AS (
   SELECT u.discord_id user,u.account_incarnation birth,ps394.generation generation ${voters}
     AND w.key=?4 AND w.updated_by=?3 AND w.updated_at=?5 AND w.value->>'revision' IS ?6
     AND ${verified402} IS ?7 AND ${eligible(env)} AND ${total}+json_array_length(?1)<=24
     AND ${standing402('?2')} AND ${guildActorFence219(env,a,2)} AND unixepoch()<?8
     AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key IN (?9,?10) AND retain_until>unixepoch())
     AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages WHERE operation_id=?11)
 ) INSERT INTO site_settings(key,value,updated_by,updated_at)
 SELECT item->>'k',json_object('starts',item->>'starts','revision',1,'retain',cutoff,'choice',item->>'role',
   'team414',item->>'team','batch414',?12,'birth',birth,'generation',generation${self?'':",'delivery','held'"}),
   user,unixepoch() FROM permitted CROSS JOIN subject WHERE (SELECT count(*) FROM permitted)=json_array_length(?1)`)
  .bind(wanted,a.id,user,v.key,v.updated,v.rev,v.verified,until,...blockers,operation,batch);
 const [saved,receipt]=await guildActorBatch219(env,a,[claim,...(self?[]:[env.DB.prepare(`INSERT INTO privacy_provider_messages
   (operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
   SELECT ?1,'event_publication',?2,?3,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
   WHERE changes()=?4`).bind(operation,refs,channel,picked.length)])]);
 if(saved.meta.changes!==picked.length)return held('The poll, invitation or date changed. Refresh the preview.');
 if(self)return apiJson({ok:true,state:'sent',message:'Your invitations are in your private inbox.'});
 if(receipt?.meta.changes!==1)return conflict();
 const content='<@'+user+'> ⚔️ **Titan Vanguard** · You’re invited! Open Olympus to see your proposed groups and RSVP to each raid. Please decline any dates you can’t make. Leaders confirm seats separately.';
 const sent=await deliverInvitation414(env,user,operation,batch,refs,content,picked.length).catch(()=>'held');
 return sent==='sent'?apiJson({ok:true,state:'sent',message:'One grouped mention confirmed.'}):
   apiJson({ok:true,state:'check',message:'Invitations saved. Check Discord delivery. Do not resend.'});
}

export async function publish414(env:Env,a:GuildActor219,b:Record<string,unknown>){
 if(!discordCommandOwner225(env,a.id,env.GUILD_ID)||!await guildStaffNow219(env,a))
   return apiJson({error:'owner_required'},403);
 const {op,plan,index}=b;
 if(!valid(plan))return apiJson({error:'bad_plan',message:'Check dates, weekly lockouts, party sizes, roles and player availability.'},400);
 const viewer=await webPlannerScope340(env,a);
 const dates=await Promise.all(plan.dates.map(async d=>({...d,id:await browserEventId340(env,a,d.operation),details:details(d)} as Raid)));
 const view=await datesView(env,a,dates);
 // A scheduling preview can never authorize a mention. The invitation
 // approval also binds the exact ready set and the withdrawal markers.
 const phase=view.every(d=>d.state==='scheduled')?'invite':'schedule';
 const expires=now()+180;
 const proof=(until:number,bits:string)=>sign(env.COOKIE_SECRET,'titan-approval414',JSON.stringify([
   viewer,a.version,plan,until,channel,phase,bits,dates.map(d=>d.withdrawal)
 ]));
 if(op==='preview'){
   const players=(await snapshot(env,a,plan.players,dates)).map(({state,reason})=>({state,reason}));
   const bits=phase==='schedule'?view.map(d=>d.state==='new'?'1':'0').join(''):
     players.map(p=>['self','ready'].includes(p.state)?'1':'0').join('');
   const token=expires+':'+bits+':'+await proof(expires,bits);
   return apiJson({ok:true,viewer,token,dates:view,players});
 }
 const parts=typeof b.token==='string'?/^(\d{10}):([01]{1,80}):([\w-]{43})$/.exec(b.token):null;
 if(!parts||op!==phase||b.viewer!==viewer||typeof index!=='number'||!Number.isInteger(index)||parts[2][index]!=='1'||
    view.some(d=>d.state==='conflict'))return conflict();
 const until=Number(parts[1]);
 if(until<=now()||until>expires||parts[3]!==await proof(until,parts[2]))return conflict();
 if(op==='schedule'&&dates[index]){
   if(view[index].state!=='scheduled'){
     const result=await scheduleTargeted414(env,a,dates[index]);
     if(!['queued','claimed','posted'].includes(result.forum)||result.weekly!==dates[index].weekly)return conflict();
   }
   return apiJson({ok:true,state:'scheduled',message:'Raid scheduled with silent signup publication.'});
 }
 if(op!=='invite'||!plan.players[index]||view.some(d=>d.state!=='scheduled'))return conflict();
 const [result]=await snapshot(env,a,[plan.players[index]],dates);
 if(!result.row||!result.picked)return apiJson({ok:true,state:result.state,message:result.reason});
 return invite(env,a,result.row,result.picked,until,dates);
}
