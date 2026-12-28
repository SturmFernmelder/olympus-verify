/** .421. Re-use individual RSVP invitations for a reviewed group. A previous
 * appearance is evidence for an invitation, never a new reply or a seat. */
import type {Env} from './env';
import {now} from './db';
import {apiJson,sign} from './site-core';
import {guildActorBatch219,guildActorFence219,guildCalendarRolesNow219,type GuildActor219} from './guild-command-authority219';
import {originalWebRaidPlanner340,webPlannerScope340} from './raid-web-authority340';
import {readCalendar219,type CalendarEvent219} from './guild-calendar219';
import {raidOrganizerFence307} from './guild-roster-decisions307';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {invitationRules354} from './raid-invites354';
import {finishedRaid398} from './raid-no-show398';
import {delegatedDates399} from './raid-attendance399';
import {autoKind384} from './event-scope384';
import {enabled384,visibilityEnabled382} from './raid-visibility382';
import {cutoffSql332} from './raid-signup-deadline332';
import {eventParticipantNameSql226} from './guild-event-owner226';
import {moveAudience416} from './event-announce384';
import {currentRaidSource416} from './forever-raid-account';
import {deliverMemberNotice417} from './raid-move416';
import {discordDate397} from './raid-server-time394';
import {eventTitle388} from './event-description387';
import {siteMemberLink} from './site-return';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild} from './forever-discord';
import {privacySubjectKey,PRIVACY_REPLAY} from './privacy-serving-authority';

const {prefix,eligible,scope}=invitationRules354;
const limit=40,key=/^[A-Za-z0-9_-]{22}$/;
const keys=(v:unknown,n:number):v is string[]=>Array.isArray(v)&&v.length>0&&v.length<=n
 &&v.every(k=>typeof k==='string'&&key.test(k))&&v.length===new Set(v).size;
const iso=(at:number)=>new Date(at*1000).toISOString();
const changed=(message='This date or the eligible players changed. Refresh the list and review the names again.')=>
 apiJson({error:'past_invite_changed',message},409);
const denied=()=>apiJson({error:'past_invite_unavailable',message:'Open a public raid you manage in Olympus Forever while signups are open.'},403);

export const pastInvitesEnabled421=(env:Env)=>visibilityEnabled382(env)&&communityFeatures(env).has('attendance')
 &&env.EVENT_DISCORD_DELIVERY==='on'&&!!env.DISCORD_BOT_TOKEN;
export const pastTarget421=`(e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.publication_closed=0
 AND e.created_by IS NOT NULL AND ${autoKind384}`;

// An organizer can withdraw a pending inbox invitation. This does not
// undo delivery of its ping, including an uncertain Discord POST.
// Index 0 is the actor, never an invitee. Keep the event ID prefix exact.
const priorNotice=(op:string,user:string)=>`EXISTS(SELECT 1 FROM privacy_provider_messages pm421
 JOIN json_each(pm421.subjects) sub421 WHERE pm421.operation_id>='${op}:'||?1||':'
 AND pm421.operation_id<'${op}:'||?1||':~'
 AND sub421.key>0 AND sub421.value->>'id'=${user})`;
export const priorGroupInvite421=(user:string)=>priorNotice('raid-past421',user);

// Hide is allowed before an RSVP. Check the destination independently
// of earlier appearances, using the same latest-record rule on read and claim.
export const visibleInviteTarget421=(user:string)=>`EXISTS(SELECT 1 FROM community_events e
 LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=${user}
 WHERE e.id=?1 AND s.discord_id IS NULL AND ${enabled384(user)})`;

type Body=Record<string,unknown>;
type Person={user:string;name:string;birth:string;generation:string|null;attended:number};
type Prior={id:string;title:string;at:number;attendees:number;signups:number};
type Row={roster:string;title:string;version:string|null;dates:string};
type Input={sources:string[]|null;include:boolean};


// The target appointment is never sufficient to read another raid's roster.
// A senior or War Head retains their existing SQL fence on both dates.
// An officer's own dates and independently revalidated assistant grants
// cover only the occurrences those people may actually review.
async function reader(env:Env,a:GuildActor219,e:CalendarEvent219,input:Input,write=false){
 const roles=await guildCalendarRolesNow219(env,a.id,a.guild);
 const manager=await raidOrganizerFence307(env,a,e,write?17:8,roles);
 if(!manager)return null;
 let history=manager.sql;
 if(manager.delegated||manager.ownDates){
   const grants=await delegatedDates399(env,a.id,'?5');
   history=manager.delegated&&!manager.officerOwnDates?grants:`(e.created_by=?5 OR ${grants})`;
 }
 const args=[e.id,e.revision,e.starts_at,prefix+e.id+':',a.id,input.sources&&JSON.stringify(input.sources),input.include?1:0];
 const sql=`WITH target421 AS MATERIALIZED (
   SELECT e.title,${cutoffSql332()} deadline,(SELECT value FROM site_settings
    WHERE key='raid-tools343:invite-revision354:'||?1) version FROM community_events e
   WHERE ${scope} AND ${pastTarget421} AND ${qualifiesSql('?5')}
     AND (${manager.sql}) AND ${guildActorFence219(env,a,5)}
 ), dates421 AS MATERIALIZED (
   SELECT e.id,e.title,e.starts_at,e.revision FROM community_events e
   WHERE EXISTS(SELECT 1 FROM target421) AND ${finishedRaid398} AND ${autoKind384}
   AND e.id<>?1 AND (${history}) AND (?6 IS NULL OR e.id IN (SELECT value FROM json_each(?6)))
 ), prior421 AS (
   SELECT a.event_id,a.discord_id FROM dates421 d JOIN community_event_attendance a ON a.event_id=d.id
   WHERE a.state='present' AND a.recorded_at BETWEEN d.starts_at AND unixepoch()
   UNION
   SELECT s.event_id,s.discord_id FROM dates421 d JOIN community_event_signups s ON s.event_id=d.id
   WHERE ?7=1 AND s.status IN('yes','tentative') AND s.decision IS NOT 'declined' AND s.rsvp_starts_at=d.starts_at
 ), ready421 AS MATERIALIZED (
   SELECT e.id event,p.discord_id user,a.state IS 'present' attended,a.revision attendance,
    s.revision signup,s.decision_revision decision
   FROM prior421 p JOIN community_events e ON e.id=p.event_id
   LEFT JOIN community_event_attendance a ON a.event_id=e.id AND a.discord_id=p.discord_id
   LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=p.discord_id
   WHERE p.discord_id<>?5 AND (a.event_id IS NULL OR a.state='unknown' OR
     (a.state='present' AND a.recorded_at BETWEEN e.starts_at AND unixepoch()))
    AND (s.event_id IS NULL OR (s.status IN ('yes','tentative') AND s.decision IS NOT 'declined'
      AND s.rsvp_starts_at=e.starts_at AND NOT EXISTS(SELECT 1 FROM community_event_changes h
        WHERE h.event_id=e.id AND h.actor=s.discord_id AND h.fields->>0='guildSeatHold335'
        AND h.fields->>1=s.decision_revision AND h.fields->>2=s.rsvp_starts_at AND h.fields->>3='declined')))
    AND ${enabled384('p.discord_id')}
 ), people421 AS MATERIALIZED (
   SELECT u.discord_id user,${eventParticipantNameSql226(env,'u')} name,u.account_incarnation birth,
     ps.generation,MAX(p.attended) attended
   FROM ready421 p JOIN site_users u ON u.discord_id=p.user
   LEFT JOIN privacy_subjects ps ON ps.subject_id=u.discord_id
   WHERE ${eligible(env)} AND ${visibleInviteTarget421('u.discord_id')}
    AND NOT EXISTS(SELECT 1 FROM site_settings iv WHERE iv.updated_by=u.discord_id AND iv.key GLOB ?4||'*')
    AND (SELECT count(*) FROM site_settings lim WHERE lim.updated_by=u.discord_id AND lim.key GLOB '${prefix}*')<24
    AND NOT ${priorGroupInvite421('u.discord_id')} AND NOT ${priorNotice('raid-invite395','u.discord_id')}
   GROUP BY u.discord_id
 ), roster421 AS MATERIALIZED (
   SELECT t.*, (SELECT json_group_array(json_object('id',id,'at',starts_at,'title',title,
      'revision',revision,'attendees',attendees,'signups',signups))
    FROM (SELECT d.id,d.title,d.starts_at,d.revision,
      COUNT(m.user) FILTER(WHERE p.attended=1) attendees, COUNT(m.user) FILTER(WHERE p.attended=0) signups
     FROM dates421 d LEFT JOIN ready421 p ON p.event=d.id LEFT JOIN people421 m ON m.user=p.user
     GROUP BY d.id ORDER BY d.starts_at DESC,d.id)) dates,
     (SELECT json_group_array(json_object('user',m.user,'name',m.name,'birth',m.birth,
       'generation',m.generation,'attended',m.attended))
      FROM (SELECT * FROM people421 ORDER BY name COLLATE NOCASE,user) m) roster
   FROM target421 t
 )`;
 return {sql,args,extra:manager.values};
}

/** The original site subject or signed guild interaction is checked by
 * guildActorBatch219 on every read and claim. The optional deadline lets a
 * signed Discord component recompute its review proof without storing IDs. */
export async function pastInvites421(env:Env,a:GuildActor219,b:Body,previewExpiry?:number):Promise<Response>{
 if(a.guild!==guild||!pastInvitesEnabled421(env))return denied();
 const web=originalWebRaidPlanner340(env,a);
 const viewer=web?await webPlannerScope340(env,a):'discord';
 if(web&&b.viewer!==viewer)return changed();
 const {op,event,revision}=b,listing=op==='past421',sending=op==='send421';
 if(!listing&&!sending&&op!=='people421'&&op!=='preview421'||typeof event!=='string'||!key.test(event))return changed();
 const [e]=await readCalendar219(env,a,event);
 if(!e||!e.guild_raid||e.revision!==revision||e.status!=='scheduled'||e.signup_paused_at!=null||
    e.publication_closed||e.signup_cutoff<=now())return changed();
 let sources:string[]|null=null;
 if(!listing){
   if(!keys(b.sources,12)||b.includeSignups!==undefined&&typeof b.includeSignups!=='boolean')return changed();
   sources=b.sources;
 }
 const input={sources,include:listing||b.includeSignups===true};
 const plan=await reader(env,a,e,input);
 if(!plan)return denied();
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(plan.sql+
    ' SELECT title,version,dates,roster FROM roster421').bind(...plan.args,...plan.extra)]);
 const row=result?.results[0] as Row|undefined;
 if(!row||row.title!==e.title)return changed();
 const base={ok:true,account:a.id,viewer,revision:e.revision,limit};
 const dates=JSON.parse(row.dates) as Prior[];
 if(listing)return apiJson({...base,raids:dates.map(d=>({
   id:d.id,title:d.title,startsAt:iso(d.at),attendees:d.attendees,signups:d.signups
 }))});
 if(dates.length!==sources!.length)return changed('Choose completed raids whose rosters you can still manage.');
 const raw=JSON.parse(row.roster) as Person[];
 // A reference is valid only in this actor's picker and on this date.
 // Avoid exposing account IDs even to a delegated roster reviewer.
 const people=await Promise.all(raw.map(async p=>{
   const id=(await sign(env.COOKIE_SECRET,'past-invitee421',JSON.stringify([event,a.id,p.user,p.birth,p.generation]))).slice(0,22);
   return {id,name:p.name?.trim()||'Player',attended:!!p.attended};
 }));
 if(new Set(people.map(p=>p.id)).size!==people.length)return changed();
 const labels=new Set<string>(),duplicate=new Set<string>();
 for(const p of people){
   const name=p.name.toLowerCase();
   if(labels.has(name))duplicate.add(name);
   labels.add(name);
 }
 for(const p of people)if(duplicate.has(p.name.toLowerCase()))p.name+=' · '+p.id.slice(-5);
 if(op==='people421')return apiJson({...base,people});
 const users=b.users;
 if(!keys(users,limit))return changed('Choose between 1 and 40 different players.');
 const selected=people.filter(p=>users.includes(p.id));
 if(selected.length!==users.length)return changed();
 const latest=Math.min(now()+120,a.deadline);
 const until=sending?Number(/^(\d{10}):[\w-]{43}$/.exec(String(b.token))?.[1]):previewExpiry??latest;
 if(!Number.isInteger(until)||until<=now()||until>latest)return changed('This invitation preview expired. Check the names and preview again.');
 const token=until+':'+await sign(env.COOKIE_SECRET,'past-preview421',JSON.stringify([
    a.guild,a.id,a.birth,a.version,a.generation,viewer,plan.args,row.title,e.duration_min,row.version,row.dates,row.roster,selected,until,channel]));
 if(!sending)return apiJson({...base,people:selected,token,channel:'#raid-announcements',title:e.title,startsAt:iso(e.starts_at)});
 if(b.token!==token)return changed();

 // The .416 audience reader shares room and bot checks within this one
 // send only. Each player still needs current standing in both servers.
 const picked=raw.filter((_,i)=>users.includes(people[i]!.id));
 const allowed:Person[]=[],audience=moveAudience416(env);
 for(let i=0;i<picked.length;i+=3){
   if(now()>=until)return changed();
   const checked=await Promise.all(picked.slice(i,i+3).map(async p=>{
     if(!/^[1-9]\d{16,19}$/.test(p.user))return null;
     return await audience(p.user)&&await currentRaidSource416(env,p.user)?p:null;
   })).catch(()=>null);
   if(!checked)return changed('Discord could not verify the group. No invitations were sent. Review again later.');
   for(const p of checked)if(p)allowed.push(p);
 }
 const n=allowed.length,skipped=selected.length-n;
 if(!n)return apiJson({...base,sent:0,held:0,skipped});

 // The first write re-evaluates both scopes, all accepted evidence, the
 // exact eligible roster and all invitation/reply exclusions. No check/send
 // gap can add an unreviewed recipient. A race aborts the whole claim.
 const ids=allowed.map(p=>p.user);
 const nonce=randomToken(),operation='raid-past421:'+event+':'+await sign(env.COOKIE_SECRET,
  'past-claim421',JSON.stringify([event,e.starts_at,[...ids].sort()]));
 const refs=JSON.stringify([{id:a.id,g:a.generation},...allowed.map(p=>({id:p.user,g:p.generation}))]);
 const blockers=JSON.stringify(await Promise.all([a.id,...ids].map(id=>privacySubjectKey(env,id))));
 const wanted=JSON.stringify(allowed.map(p=>({user:p.user,k:prefix+event+':'+randomToken()})));
 const fresh=await reader(env,a,e,input,true);
 if(!fresh)return denied();
 const claim=env.DB.prepare(fresh.sql+`
   INSERT INTO site_settings(key,value,updated_by,updated_at)
   SELECT j.value->>'k',json_object('starts',?3,'revision',?2,'retain',r.deadline,
     'choice','','birth',m.birth,'generation',m.generation,'delivery','held','batch414',?8),
     m.user,unixepoch()
   FROM roster421 r CROSS JOIN json_each(?9) j JOIN people421 m ON m.user=j.value->>'user'
   WHERE r.version IS ?10 AND r.title=?11 AND r.dates=?12 AND r.roster=?13
     AND unixepoch()<?14 AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers
       WHERE subject_key IN (SELECT value FROM json_each(?15)) AND retain_until>unixepoch())
     AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages WHERE operation_id=?16)`)
   .bind(...fresh.args,nonce,wanted,row.version,e.title,row.dates,row.roster,until,blockers,operation,...fresh.extra);
 const receipt=env.DB.prepare(`INSERT INTO privacy_provider_messages
   (operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
   SELECT ?1,'event_publication',?2,?3,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
   WHERE changes()=?4`).bind(operation,refs,channel,n);
 const [saved,claimed]=await guildActorBatch219(env,a,[claim,receipt]);
 if(saved?.meta.changes!==n||claimed?.meta.changes!==1)return changed();
 const held=()=>apiJson({...base,sent:0,held:n,skipped});
 try{
   const content='⚔️ **'+eventTitle388(e.title)+'** · '+discordDate397(e.starts_at)+
     '\nInterested? Apply on the raid page or decline in My invitations. Your seat is not reserved.\n'+
     ids.map(id=>'<@'+id+'>').join(' ');
   const state=await deliverMemberNotice417(env,channel,ids,operation,refs,nonce,content,
     [{type:1,components:[{type:2,style:5,label:'Open raid',url:siteMemberLink('olympus.roachcouncil.com','community/calendar/'+e.id)},
       {type:2,style:5,label:'My invitations',url:'https://olympus.roachcouncil.com/'}]}]);
   if(state!=='known')return held();
   const settled=await env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.delivery','sent')
     WHERE key IN(SELECT value->>'k' FROM json_each(?1))
      AND value->>'batch414'=?2 AND value->>'delivery'='held'`).bind(wanted,nonce).run();
   return settled.meta.changes===n?apiJson({...base,sent:n,held:0,skipped}):held();
 }catch{return held();}
}
