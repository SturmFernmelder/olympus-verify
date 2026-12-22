/** 19 Dec 2026. Only a leader's explicit confirmation may request a
 * replacement. Neither a withdrawal nor a scheduled task can dispatch it. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {currentRaidParticipant338} from './forever-raid-account';
import {qualifiesSql} from './community-context';
import {now} from './db';
import {sign} from './site-core';
import {siteMemberLink} from './site-return';
import {autoKind384} from './event-scope384';
import {isTargeted414} from './raid-targeted-marker414';
import {eventTitle388} from './event-description387';
import {firstNoticeDue394,fillPermission394,originalNotice384} from './event-announce384';
import {eventNoticeKey384,raidFillKey394 as prefix} from './event-notice-key384';
import {discord,knownRefusal,exactContent,exactComponents,type ActionRow} from './community-event-delivery';
import {PRIVACY_REPLAY,privacyProviderCustodyDatabase,privacyGenerationExpressionFenceSql,privacySubjectKey} from './privacy-serving-authority';
import {OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_CHANNEL as channel} from './forever-discord';
import {forumEnabled342} from './raid-forum342';
import {serverTime394} from './raid-server-time394';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

const title='Last-minute raid fill-ins';
const roles=['Tank','Healer','Melee DPS','Ranged DPS','Any DPS','Tank and healer','Tank and DPS','Healer and DPS','Any role'];
const held=()=>new OpsInput343('Reopen the raid and preview the call again. Check the date, your access and the bot’s permission to mention everyone in #raid-announcements.');
const active=(env:Env)=>forumEnabled342(env)&&!!env.DISCORD_BOT_TOKEN&&env.FOREVER_RAID_CHANNEL_ID===channel;
const scope=`(e.op_id=e.id OR e.op_id GLOB 'series336:*') AND ${autoKind384} AND NOT ${isTargeted414('e')}
 AND e.status='scheduled' AND e.publication_closed=0 AND e.retain_until>unixepoch()
 AND e.starts_at<=unixepoch()+86400 AND e.ends_at>unixepoch()
 AND e.ends_at=e.starts_at+60*e.duration_min AND e.created_by IS NOT NULL`;
export async function fillAvailable394(env:Env,e:CalendarEvent219){
 return active(env)&&e.guild_raid===1&&!!await env.DB.prepare(`SELECT 1 FROM community_events e
   WHERE e.id=?1 AND e.revision=?2 AND ${scope}`).bind(e.id,e.revision).first();
}

// A pending automatic first post or uncertain delivery cannot race the call.
// A later, silent edit to the original announcement never resets this clock.
const ready=`NOT EXISTS(SELECT 1 FROM privacy_provider_messages f
 WHERE f.operation_id GLOB '${prefix}*' AND f.created_at>unixepoch()-600)
 AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages f WHERE f.operation_id='${eventNoticeKey384}'||e.id
   AND (f.created_at>unixepoch()-600 OR f.state IN('unknown','claimed')))
 AND NOT ${firstNoticeDue394}`;
type Source={creator:string;generation:string|null;prior:string|null;ready:number};
const status=(state:string):OpsView343=>({title,lines:[
 state==='pinged'?'Discord confirmed the @everyone call in #raid-announcements.':
 state==='posted'?'Discord posted the call without confirming the @everyone mention.':
 state==='refused'?'Discord refused this call. Check the bot’s permissions in #raid-announcements.':
 'Delivery is unconfirmed. Check #raid-announcements before taking any other action.',
 'The one call for this raid has been used. No signups changed.'
]});

function message(e:CalendarEvent219,role:string){
 const lines=['@everyone · Can you fill in for '+eventTitle388(e.title)+'?',
   'Looking for help · '+role,
   'Raid start · <t:'+e.starts_at+':F> · '+serverTime394(e.starts_at),
   'If you can join, let the raid leader know in guild chat.'];
 const components:ActionRow[]=[{type:1,components:[{type:2,style:5,label:'View this raid',
   url:siteMemberLink('olympus.roachcouncil.com','community/calendar/'+e.id)}]}];
 return {content:lines.join('\n'),components,embeds:[],allowed_mentions:{parse:['everyone']},nonce:'fi'+e.id,enforce_nonce:true};
}

export async function fill394(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
 if(!active(env)||a.guild!==guild||e.guild_raid!==1)throw held();
 const db=env.DB,key=prefix+e.id;
 const s=await db.prepare(`SELECT e.created_by creator,(SELECT generation FROM privacy_subjects WHERE subject_id=e.created_by) generation,
    (SELECT value FROM site_settings WHERE key=?3) prior,(${ready}) ready
    FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND ${scope}`).bind(e.id,e.revision,key).first<Source>();
 if(!s)throw new OpsInput343('Only public guild raids within 24 hours of their start or still in progress can request fill-ins.');
 if(s.prior!==null)return status(s.prior);
 if(!s.ready)return {title,lines:['Allow ten minutes after the original raid announcement or any fill-in call. If the first announcement is still pending, check its delivery first.']};
 if(value==='view')return {title,lines:['Which roles do you need? Choose one option to preview a call for '+eventTitle388(e.title)+'.',
   'Only the final action mentions @everyone in #raid-announcements. One call per raid with a ten-minute channel cooldown.'],
   actions:roles.map((label,i)=>({label,value:'preview:'+i}))};
 const pick=/^preview:([0-8])$/.exec(value),send=/^send:([0-8]):(\d{10}):[\w-]{43}$/.exec(value);
 if(!pick&&!send)throw held();
 const choice=Number((pick??send)![1]),until=send?Number(send[2]):Math.min(a.deadline,now()+120);
 const payload=message(e,roles[choice]!);
 const token='send:'+choice+':'+until+':'+await sign(env.COOKIE_SECRET,'raid-fill394',
   JSON.stringify([guild,channel,a.id,a.birth,a.version,a.generation,e.id,e.revision,s.creator,s.generation,until,payload]));
 if(pick)return {title:'Preview · #raid-announcements',lines:[...payload.content.split('\n'),
   'Button · View this raid','Sending alerts everyone once. This preview expires <t:'+until+':R>.'],
   actions:[{label:'Send @everyone now',value:token},{label:'Change roles',value:'view'}]};
 if(value!==token||until<=now()||until>now()+120||!await fillPermission394(env,a.id)||!await currentRaidParticipant338(env,a.id))throw held();

 // Check the same manager at action time and bind the original account,
 // date, creator, privacy generation and any appointment in the one claim.
 const manager=await retainedRaidOrganizer331(env,a,e,13);
 if(!manager||manager.delegated)throw held();
 const refs=JSON.stringify([{id:a.id,g:a.generation},...(s.creator===a.id?[]:[{id:s.creator,g:s.generation}])]);
 const source=[e.id,e.revision,e.starts_at,e.duration_min,a.id,e.title,s.creator,s.generation,until,key,
   await privacySubjectKey(env,a.id),await privacySubjectKey(env,s.creator),...manager.values];
 const result=await db.batch([
   db.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?10,'sending',unixepoch() FROM community_events e
    WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.duration_min=?4 AND e.title=?6 AND e.created_by=?7
     AND ${scope} AND ${ready} AND unixepoch()<?9
     AND ${guildActorFence219(env,a,5)} AND ${qualifiesSql('?5')} AND (${manager.sql})
     AND ${privacyGenerationExpressionFenceSql('?7','?8')}
     AND EXISTS(SELECT 1 FROM site_users u WHERE u.discord_id=?7 AND u.in_server=1 AND u.denied=0)
     AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=?7 AND m.banned=1)
     AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?7 AND j.state<>'complete')
     AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers d WHERE d.subject_key IN (?11,?12) AND d.retain_until>unixepoch())
     AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages p WHERE p.operation_id=?10)
     ON CONFLICT(key) DO NOTHING`).bind(...source),
   db.prepare(`INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
     SELECT ?1,'event_publication',?2,?3,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
     WHERE changes()=1`).bind(key,refs,channel)
 ]);
 if(result[0]?.meta.changes!==1||result[1]?.meta.changes!==1)throw held();

 // The claim stays spent even if the provider or settlement is interrupted.
 let state='unknown',pointer:string|null=null;
 try{
   const response=await discord(env,'POST','/channels/'+channel+'/messages',payload);
   if(knownRefusal(response.status))state='refused';
   const m=response.status===200?originalNotice384(response.value,channel):null;
   if(m&&exactContent(m,payload.content)&&exactComponents(m,payload.components)){
     pointer=m.id;
     state=m.mention_everyone===true?'pinged':'posted';
   }
 }catch{/* Never retry an unknown effect. */}
 const saved=await privacyProviderCustodyDatabase(env).prepare(`UPDATE privacy_provider_messages SET state=?4,message_id=?5,
    updated_at=unixepoch() WHERE operation_id=?1 AND purpose='event_publication' AND channel_id=?2
    AND (subjects=?3 OR subjects='[]' AND cleanup_requested=1) AND state='claimed' AND message_id IS NULL`)
    .bind(key,channel,refs,pointer?'known':state,pointer).run();
 if(saved.meta.changes!==1)return status('unknown');
 const settled=await db.prepare("UPDATE site_settings SET value=?2,updated_at=unixepoch() WHERE key=?1 AND value='sending'").bind(key,state).run();
 return status(settled.meta.changes===1?state:'unknown');
}
