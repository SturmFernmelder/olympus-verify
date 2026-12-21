import {discordDate397} from './raid-server-time394';
import type {Env} from './env';
import {now} from './db';
import {communityFeatures} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {sign,verify} from './site-core';
import {approvedLabels403,roleMembers403} from './raid-signups403';
import {notificationTargets355} from './raid-notify354';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const unsignedForm344:OpsForm343={title:'Compare another raid',fields:[
  ['source','Other Olympus calendar event ID',22,true]
]};
const title='Missing replies', size=20;
const held=()=>new OpsInput343('Choose two different scheduled guild raids you created. Reopen the current raid if a date, roster or your access changed.');
const owned=(alias:'e'|'f')=>`${alias}.created_by=?1 AND ${alias}.status='scheduled' AND ${alias}.retain_until>unixepoch()
  AND ${alias}.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS (SELECT 1 FROM raid_team_events316 t WHERE t.event_id=${alias}.id)`;
const current=`${owned('e')} AND e.id=?2 AND e.revision=?3 AND e.starts_at=?4 AND e.starts_at>unixepoch()`;
const label=(name:string)=>safeDiscordText219(plainDiscordLabel280(name,64).replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' '),128);
type Choice={id:string;title:string;starts_at:number;revision:number};
type Row=Choice&{sourceVersion:number;targetVersion:number;eligible:number;missing:number;earlier:number;member:string|null};

// Both dates must belong to the requesting organizer, even for administrators.
// Reuse the ordinary roster's privacy rules and never expose a member's answer
// on the target date. A withdrawal or an answer before a move is still a reply.
export async function unsigned344(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
     !communityFeatures(env).has('events')||!await guildStaffNow219(env,a))throw held();
  const args=[a.id,e.id,e.revision,e.starts_at] as const;
  const actions:NonNullable<OpsView343['actions']>=[];
  const roleMac=(role:string,i:number,p:number,expires:number,version:string)=>sign(env.COOKIE_SECRET,'raid-unsigned403',
    JSON.stringify([...args,a.birth,a.generation,a.version,role,i,p,expires,version]));
  const roleValue=async(role:string,i:number,p:number,expires:number,version='')=>
    ['role',i,p,expires,(await roleMac(role,i,p,expires,'access')).slice(0,22),await roleMac(role,i,p,expires,version)].join(':');
  if(value==='view'){
    const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT f.id,f.title,f.starts_at,f.revision
      FROM community_events e LEFT JOIN community_events f ON f.id<>e.id AND ${owned('f')}
      WHERE ${current} ORDER BY abs(e.starts_at-f.starts_at),f.id LIMIT 6`).bind(...args)]);
    if(!result?.results.length)throw held();
    const lines=['Compare this date with accepted Yes seats on another guild raid you created. Only eligible members with no reply here are listed.',
      'Choose a nearby date below or paste the other event ID from /raid list. Nobody is contacted or signed up.'];
    for(const f of result.results as Choice[]){
      if(!f.id)continue;
      const n=actions.length+1;
      lines.push(n+'. '+label(f.title)+' · '+discordDate397(f.starts_at));
      actions.push({label:'Compare '+n+' · '+plainDiscordLabel280(f.title,54),value:'raid:'+f.id+':'+f.revision});
    }
    if(!actions.length)lines.push('There are no other retained guild raids you created.');
    else actions.push({label:'Compare all raids in the past 30 days',value:'recent:0'});
    const allowed=await notificationTargets355(env,e).catch(()=>[] as string[]);
    if(allowed.length){
      const roles=await approvedLabels403(env,allowed).catch(()=>null);
      if(roles?.size){
        lines.push('Or check an approved follow-up role. Only eligible members without a reply appear.');
        for(const [i,role] of allowed.entries()){
          const name=roles.get(role);
          if(name)actions.push({label:'Role '+(i+1)+' · '+plainDiscordLabel280(name,54),value:await roleValue(role,i,0,now()+180)});
        }
      }else lines.push('Follow-up roles unavailable. Check the approved roles in notification settings.');
    }else lines.push('For a role comparison, the server owner can add follow-up roles in notification settings.');
    return {title,lines,actions,form:true};
  }
  const scope=/^role:([0-7]):(0|[1-9]\d{0,2}):(\d{10}):([\w-]{22}):([\w-]{43})$/.exec(value);
  if(scope){
    const i=Number(scope[1]),page=Number(scope[2]),expires=Number(scope[3]);
    const allowed=await notificationTargets355(env,e),role=allowed[i];
    if(!role||expires<=now()||expires>now()+180)throw held();
    if(scope[4]!== (await roleMac(role,i,page,expires,'access')).slice(0,22)||!page&&value!==await roleValue(role,i,0,expires))throw held();
    const [gate]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT 1 FROM community_events e WHERE ${current}`).bind(...args)]);
    if(!gate?.results.length)throw held();
    const name=(await approvedLabels403(env,allowed)).get(role);
    if(!name)throw held();
    const candidates=await roleMembers403(env,role);
    if(!await guildStaffNow219(env,a)||(await notificationTargets355(env,e))[i]!==role||expires<=now())throw held();
    const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH eligible AS (
      SELECT u.discord_id,${eventParticipantNameSql226(env,'u')} member
      FROM json_each(?5) j JOIN site_users u ON u.discord_id=j.value
      WHERE ${eventParticipantSql226(env,'u.discord_id')}
        AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=u.discord_id AND c.status='member' AND c.verified_at IS NOT NULL)
        AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs p WHERE p.subject_id=u.discord_id AND p.state<>'complete')
        AND NOT EXISTS(SELECT 1 FROM community_event_signups x WHERE x.event_id=?2 AND x.discord_id=u.discord_id)
    ) SELECT e.signup_generation generation,p.discord_id,p.member FROM community_events e LEFT JOIN eligible p ON 1
       WHERE ${current} ORDER BY p.member COLLATE NOCASE,p.discord_id`).bind(...args,JSON.stringify(candidates))]);
    const rows=result?.results as {member:string|null;discord_id:string|null;generation:number}[]|undefined;
    if(!rows?.length)throw held();
    const members=rows.filter(x=>x.discord_id!==null),version=await sign(env.COOKIE_SECRET,'raid-unsigned403-page',JSON.stringify(rows));
    if(page&&(page*size>=members.length||value!==await roleValue(role,i,page,expires,version)))throw held();
    const lines=[label(name)+' · '+members.length+' missing replies · page '+(page+1),
      'Only currently verified role members. Any reply here removes a name from this list. Nobody was contacted or signed up.',
      ...members.slice(page*size,page*size+size).map(v=>'• '+(label(v.member??'').trim()||'Member'))];
    if(page)actions.push({label:'Previous page',value:await roleValue(role,i,page-1,expires,page===1?'':version)});
    if((page+1)*size<members.length)actions.push({label:'Next page',value:await roleValue(role,i,page+1,expires,version)});
    actions.push({label:'Choose a raid or role',value:'view'});
    return {title,lines,actions};
  }
  const recent=/^recent:(0|[1-9]\d{0,3})$/.exec(value);
  if(recent){
    // A rolling report across the organizer's own completed dates. Re-query
    // eligibility on every page. Any current reply, even No, wins here.
    const index=Number(recent[1]);
    const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH dates AS MATERIALIZED(
      SELECT f.id,f.starts_at FROM community_events e JOIN community_events f
        ON f.id<>e.id AND ${owned('f')} AND f.ends_at BETWEEN unixepoch()-2592000 AND unixepoch()
        WHERE ${current}
    ), missing AS (
      SELECT s.discord_id,count(*) n,max(d.starts_at) latest FROM dates d JOIN community_event_signups s
        ON s.event_id=d.id AND s.rsvp_starts_at=d.starts_at AND s.decision='accepted' AND s.status='yes'
        WHERE NOT EXISTS(SELECT 1 FROM community_event_signups x WHERE x.event_id=?2 AND x.discord_id=s.discord_id)
          AND ${eventParticipantSql226(env,'s.discord_id')}
          AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
        GROUP BY s.discord_id
    ), players AS (
      SELECT ${eventParticipantNameSql226(env,'u')} name,m.n,m.latest,count(*) OVER() total,m.discord_id
      FROM missing m JOIN site_users u ON u.discord_id=m.discord_id ORDER BY m.latest DESC,m.discord_id LIMIT ?5 OFFSET ?6
    )
    SELECT (SELECT count(*) FROM dates) dates,p.name,p.n,p.latest,p.total
    FROM community_events e LEFT JOIN players p ON 1 WHERE ${current} ORDER BY p.latest DESC,p.discord_id`)
        .bind(...args,size,index*size)]);
    const rows=result?.results as {dates:number;name:string|null;n:number;latest:number;total:number}[];
    if(!rows?.length||index&&!rows[0]?.total)throw held();
    const total=rows[0].total||0;
    const lines=[rows[0].dates+' of your completed raids in 30 days · '+total+' missing replies · page '+(index+1),
      'One entry per eligible player with an accepted Yes seat, their seat count and latest raid. Any reply here removes them from this list.'];
    for(const row of rows)if(row.name!==null)lines.push('• '+(label(row.name).trim()||'Member')+' · '+row.n+' · <t:'+row.latest+':d>');
    if(index)actions.push({label:'Previous page',value:'recent:'+(index-1)});
    if((index+1)*size<total)actions.push({label:'Next page',value:'recent:'+(index+1)});
    actions.push({label:'Choose another raid',value:'view'});
    return {title,lines,actions};
  }
  const pick=/^raid:([A-Za-z0-9_-]{22}):([1-9]\d{0,14})$/.exec(value);
  const page=/^more:([A-Za-z0-9_-]{22}):([1-9]\d{0,4}):(\d{10}):([A-Za-z0-9_-]{43})$/.exec(value);
  const id=value==='form'?fields.source:pick?.[1]??page?.[1];
  if(!id||!/^[A-Za-z0-9_-]{22}$/.test(id)||id===e.id)throw held();
  const index=page?Number(page[2]):1,until=page?Number(page[3]):now()+180;
  if(until<=now()||until>now()+180)throw held();

  // One statement snapshots both dates, eligible counts and the requested page.
  // Paging carries no raw account identifier. Any edit, roster revision or
  // eligibility-count change invalidates the private continuation.
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH pair AS MATERIALIZED (
      SELECT f.id,f.title,f.starts_at,f.revision,f.signup_generation sourceVersion,e.signup_generation targetVersion
      FROM community_events e JOIN community_events f ON f.id=?5 AND f.id<>e.id
      WHERE ${current} AND ${owned('f')} AND (?6 IS NULL OR f.revision=?6)
    ), seats AS MATERIALIZED (
      SELECT s.discord_id,x.event_id IS NULL missing,x.rsvp_starts_at<>?4 earlier
      FROM pair p JOIN community_event_signups s ON s.event_id=p.id
      LEFT JOIN community_event_signups x ON x.event_id=?2 AND x.discord_id=s.discord_id
      WHERE s.status='yes' AND s.decision='accepted' AND s.rsvp_starts_at=p.starts_at
      AND ${eventParticipantSql226(env,'s.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
    ), totals AS (SELECT count(*) eligible,coalesce(sum(missing),0) missing,coalesce(sum(earlier),0) earlier FROM seats),
    names AS (SELECT s.discord_id,${eventParticipantNameSql226(env,'u')} member
      FROM seats s JOIN site_users u ON u.discord_id=s.discord_id WHERE s.missing
      ORDER BY s.discord_id LIMIT ?7 OFFSET ?8)
    SELECT p.*,t.*,n.member FROM pair p CROSS JOIN totals t LEFT JOIN names n ON 1 ORDER BY n.discord_id`)
    .bind(...args,id,pick?Number(pick[2]):null,size,(index-1)*size)]);
  const rows=result?.results as Row[]|undefined,first=rows?.[0];
  if(!first||!rows||(index>1&&(index-1)*size>=first.missing))throw held();
  const purpose='raid-missing-replies344';
  const data=(i:number)=>JSON.stringify([...args,a.birth,a.version,a.generation,id,first.revision,first.starts_at,
    first.sourceVersion,first.targetVersion,first.eligible,first.missing,first.earlier,i,until]);
  if(page&&!await verify(env.COOKIE_SECRET,purpose,data(index),page[4]!))throw held();
  const lines=['From '+label(first.title)+' · '+discordDate397(first.starts_at),
    'For '+label(e.title)+' · '+discordDate397(e.starts_at),
    first.eligible+' eligible accepted seats · '+(first.eligible-first.missing)+' replied · '+first.missing+' missing.'];
  if(first.earlier)lines.push(first.earlier+' replied before the time changed. Review those answers on the roster.');
  if(first.missing){
    lines.push('Page '+index+' of '+Math.ceil(first.missing/size));
    for(const row of rows)if(row.member!==null)lines.push('• '+(label(row.member).trim()||'Member'));
  }
  lines.push(e.signup_cutoff<=now()?'Signups are closed. Check the signup window before seeking replies.':
    'Share the current signup with your team if needed. No messages or signups were created.');
  const add=async(name:string,i:number)=>actions.push({label:name,value:'more:'+id+':'+i+':'+until+':'+await sign(env.COOKIE_SECRET,purpose,data(i))});
  if(index>1)await add('Previous missing replies',index-1);
  if(index*size<first.missing)await add('More missing replies',index+1);
  actions.push({label:'Choose another raid',value:'view'});
  return {title,lines,actions};
}
