import {isTargeted414} from './raid-targeted-marker414';
import {pastInvites421,pastInvitesEnabled421,pastTarget421,priorGroupInvite421,visibleInviteTarget421} from './raid-past-invites421';
import {discordDate397} from './raid-server-time394';
/** A leader can request an RSVP, never supply one. Private invitations and
 * personal replies share the Discord planner's existing participant records. */
import type {Env} from './env';
import {apiJson,sign} from './site-core';
import {now} from './db';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {readCalendar219,rsvpCalendar219,type CalendarEvent219} from './guild-calendar219';
import {eventParticipantSql226,eventParticipantNameSql226} from './guild-event-owner226';
import {currentRaidParticipant338} from './forever-raid-account';
import {webPlannerScope340} from './raid-web-authority340';
import {raidOrganizerFence307} from './guild-roster-decisions307';
import {readApplication417} from './raid-application417';
import {offerSql374} from './raid-offers374';
import {invitationRules354} from './raid-invites354';
import {cutoffSql332} from './raid-signup-deadline332';
import {randomToken,qualifiesSql} from './community-context';
import {invitationPermission395} from './event-announce384';
import {raidStaffPreview381} from './guild-calendar-metadata219';
import {resourceRead} from './raid-resources343-provider';
import {discord,ownMessage,knownRefusal,exactContent,exactComponents,type ActionRow} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot} from './forever-discord';
import {PRIVACY_REPLAY,privacyProviderCustodyDatabase,privacySubjectKey} from './privacy-serving-authority';

const {prefix,eligible,scope,available,pool}=invitationRules354;
const roles=['tank','healer','melee','ranged'];
const iso=(at:number)=>new Date(at*1000).toISOString();
const validKey=(x:unknown):x is string=>typeof x==='string'&&/^[\w-]{22}$/.test(x);
const raid="(e.op_id=e.id OR e.op_id GLOB 'series336:*') AND e.publication_closed=0";
const noReply='NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=u.discord_id)';
const conflict=(message='Refresh this raid. Check the deadline, existing replies and pending invitations before continuing.')=>
 apiJson({error:'invite_changed',message},409);
type Body=Record<string,unknown>;

// Test dates must already be excluded from automatic Discord publication by
// both their label and staff destination. Recheck isolation in the INSERT.
const isolated396=`e.op_id=e.id AND e.created_by=?5 AND e.title GLOB 'TEST ONLY *'
 AND EXISTS(SELECT 1 FROM community_event_changes h WHERE h.event_id=e.id AND h.action='updated'
   AND h.actor=e.created_by AND json_extract(h.fields,'$[0]')='raidCard381'
   AND json_extract(h.fields,'$[3]')='organizer' AND json_extract(h.fields,'$[4]')='${raidStaffPreview381}')
 AND NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM community_event_deliveries d WHERE d.event_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM site_settings k WHERE k.key GLOB ?4||'*' OR k.key IN
    ('event-announce384:'||e.id,'raid-native349:'||e.id,'raid-forum342:'||e.id,
     'raid-mirror355:'||e.id,'raid-tools343:transfer:'||e.id))`;

async function owner396(env:Env,a:GuildActor219){
 if(a.guild!==guild)return false;
 const proof=await resourceRead(env,'/guilds/'+guild).catch(()=>null);
 if(proof?.status!==200||!proof.value||typeof proof.value!=='object')return false;
 const current=proof.value as Record<string,unknown>;
 return current.id===guild&&current.owner_id===a.id;
}

async function inbox(env:Env,a:GuildActor219,viewer:string){
 const [found,offered]=await guildActorBatch219(env,a,[env.DB.prepare(`
   SELECT e.id,e.title,e.starts_at,e.duration_min,substr(iv.key,-22)||'.'||e.revision key,
    MIN(json_extract(iv.value,'$.retain'),${cutoffSql332()}) expires,
    json_extract(iv.value,'$.choice') role,iv.value->>'team414' team
   FROM site_settings iv JOIN site_users u ON u.discord_id=iv.updated_by
   JOIN community_events e ON e.id=substr(iv.key,${prefix.length+1},22)
   WHERE iv.updated_by=?1 AND iv.key GLOB '${prefix}*' AND length(iv.key)=${prefix.length+45}
    AND iv.key='${prefix}'||e.id||':'||substr(iv.key,-22)
    AND (json_extract(iv.value,'$.revision')=e.revision OR json_extract(iv.value,'$.delivery') IN ('sent','held'))
    AND json_extract(iv.value,'$.starts')=e.starts_at
    AND json_extract(iv.value,'$.birth')=u.account_incarnation
    AND json_extract(iv.value,'$.generation') IS (SELECT generation FROM privacy_subjects WHERE subject_id=u.discord_id)
    AND expires>unixepoch() AND e.status='scheduled' AND e.retain_until>unixepoch() AND ${raid}
    AND ${eligible(env)} AND ${noReply} AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
   ORDER BY e.starts_at,e.id LIMIT 24`).bind(a.id),
   // Seat confirmation has its own deadline, including during a signup pause.
   // A hidden signup still gets a private notice on the participant's account.
   env.DB.prepare(`SELECT e.id,e.title,e.starts_at,e.duration_min,
    min(e.starts_at,max(e.starts_at-86400,s.decided_at+7200)) deadline
    FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
    WHERE s.discord_id=?1 AND ${offerSql374('s','e.starts_at')} AND ${raid}
     AND deadline>unixepoch() AND e.status='scheduled' AND e.retain_until>unixepoch()
     AND ${eventParticipantSql226(env,'s.discord_id')} AND ${qualifiesSql('?1')}
     AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    ORDER BY deadline,e.id LIMIT 100`).bind(a.id)]);
 const offers=(offered!.results as Record<string,unknown>[]).map(x=>({id:x.id,title:x.title,startsAt:iso(Number(x.starts_at)),durationMin:x.duration_min,deadline:x.deadline}));
 return apiJson({ok:true,account:a.id,viewer,offers,invitations:(found!.results as Record<string,unknown>[]).map(x=>({
    id:x.id,key:x.key,title:x.title,startsAt:iso(Number(x.starts_at)),durationMin:x.duration_min,
    suggestedRole:x.role,...(x.team?{group:x.team}:{}),expiresAt:iso(Number(x.expires))
 }))});
}

export async function webInvites395(env:Env,a:GuildActor219,b:Body){
 const account=a.id,viewer=await webPlannerScope340(env,a);
 if(b.op==='inbox')return inbox(env,a,viewer);
 if(b.op==='past421'||b.op==='people421'||b.op==='preview421'||b.op==='send421')return pastInvites421(env,a,b);
 if(!validKey(b.event)||b.op!=='list'&&b.viewer!==viewer)return conflict();
 const [e]=await readCalendar219(env,a,b.event);
 if(!e||!e.guild_raid||e.publication_closed||e.status!=='scheduled'||e.signup_paused_at!=null||
    (e.signup_deadline??e.starts_at)<=now())return conflict();
 const revision=e.revision;
 if(b.op==='reply'){
   const key=typeof b.key==='string'?b.key.slice(0,22):'';
   if(!validKey(key)||b.key!==key+'.'+revision||typeof b.choice!=='string'||![...roles,'absent'].includes(b.choice))return conflict();
   // Consuming a specific invitation requires the original target, current
   // revision, account incarnation, privacy generation and no prior response.
   const app=b.choice==='absent'?null:readApplication417(b,e.signup_form);
   if(b.choice!=='absent'&&(!app||app.signupRevision!==0))return conflict('Open this raid and complete your application before signing up.');
   return await rsvpCalendar219(env,a,e.id,revision,b.choice,{starts:e.starts_at,until:a.deadline,invitation:key},app??undefined)?
     apiJson({ok:true,account,choice:b.choice}):conflict();
 }
 const list=b.op==='list',send=b.op==='send';
 if(!list&&(b.op!=='preview'&&!send||b.revision!==revision))return conflict();
 const manager=await raidOrganizerFence307(env,a,e,list?6:8);
 if(!manager)return list?apiJson({ok:true,account,viewer,revision,pending:[],canInvite:false}):
   apiJson({error:'invite_leader',message:'Only an organizer of this raid can send invitations.'},403);
 const args=[e.id,revision,e.starts_at,prefix+e.id+':',account];
 const allowed=`${scope} AND ${raid} AND ${qualifiesSql('?5')}`;
 const selfTestOnly=e.title.startsWith('TEST ONLY ');
 if(list){
   const owner=selfTestOnly&&!!e.own&&await owner396(env,a);
   const [data,past,isolated]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${eventParticipantNameSql226(env,'u')} name,
      ${e.own?"iv.value->>'team414' team,CASE WHEN iv.value->>'team414' IS NOT NULL THEN iv.value->>'choice' END role,":''}COALESCE(json_extract(iv.value,'$.delivery'),'private') delivery
     FROM community_events e JOIN site_settings iv ON iv.key GLOB ?4||'*'
     JOIN site_users u ON iv.updated_by=u.discord_id
     WHERE ${allowed} AND (${manager.sql}) AND ${available} AND ${eligible(env)} AND ${noReply}
     ORDER BY name,iv.key`).bind(...args,...manager.values),
     env.DB.prepare(`SELECT 1 FROM community_events e WHERE ${allowed} AND (${manager.sql}) AND ${pastTarget421}`)
      .bind(...args,...manager.values),...(owner?[env.DB.prepare(
      `SELECT 1 FROM community_events e WHERE ${allowed} AND (${manager.sql}) AND ${isolated396}`
     ).bind(...args,...manager.values)]:[])]);
   return apiJson({ok:true,account,viewer,revision,canInvite:true,pending:data!.results,
     canInvitePast:pastInvitesEnabled421(env)&&past?.results.length===1,
     ...(selfTestOnly?{selfTestOnly,canSelfTest:isolated?.results.length===1}:{})});
 }
 const {user,role,selfTest}=b;
 if(typeof user!=='string'||!/^[1-9]\d{16,19}$/.test(user)||typeof role!=='string'||role!==''&&!roles.includes(role))
   return conflict('Select another player by Discord name or ID and check the suggested role.');
 if(selfTestOnly){
   if(user!==account||!e.own||(selfTest!=='mention'&&selfTest!=='silent')||!await owner396(env,a))
     return conflict('Only the server owner can invite themselves on an isolated test raid.');
 }else if(user===account||selfTest!==undefined)return conflict('Select another player for this raid.');
 let isolation=selfTestOnly?' AND '+isolated396:" AND e.title NOT GLOB 'TEST ONLY *'";
 if(b.privateOnly!==undefined&&(selfTestOnly||b.privateOnly!==true))return conflict();
 const silent=selfTest==='silent'||b.privateOnly===true;
 if(!silent)isolation+=' AND NOT '+isTargeted414('e')+' AND '+visibleInviteTarget421('?6');
 isolation+=' AND NOT '+priorGroupInvite421('?6');
 const snap=pool(env,false),params=[...args,user,role];
 const marker="(SELECT value FROM site_settings WHERE key='raid-tools343:invite-revision354:'||?1)";
 const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${snap} roster,${marker} version
    FROM community_events e WHERE ${allowed} AND (${manager.sql})${isolation}`).bind(...params,...manager.values)]);
 const row=read?.results[0] as {roster:string;version:string|null}|undefined;
 if(!row)return conflict();
 const players=JSON.parse(row.roster);
 if(players.length!==1||!await currentRaidParticipant338(env,user))
   return conflict('Choose a verified Olympus Forever member without an existing reply or invitation for this raid.');
 const [,name,,birth,generation]=JSON.parse(players[0]);
 // A replay, concurrent request or ambiguous provider response cannot send
 // a second ping. Never embed the recipient ID in a retained operation key.
 const operation='raid-invite395:'+e.id+':'+await sign(env.COOKIE_SECRET,'raid-invite-user395',JSON.stringify([user,birth,e.starts_at]));
 if(await env.DB.prepare('SELECT 1 FROM privacy_provider_messages WHERE operation_id=?1').bind(operation).first())
   return conflict('An invitation was already attempted for this player and time. Check the raid before contacting them again.');
 const until=send?Number(/^(\d{10}):[\w-]{43}$/.exec(String(b.token))?.[1]):Math.min(a.deadline,now()+120);
 if(!Number.isInteger(until)||until<=now()||until>Math.min(a.deadline,now()+120))return conflict();
 const token=until+':'+await sign(env.COOKIE_SECRET,'raid-invite-preview395',JSON.stringify([
    viewer,a.version,params,e.title,e.duration_min,row.roster,row.version,until,channel,operation,selfTest??null,silent]));
 if(!send)return apiJson({ok:true,account,viewer,name,title:e.title,startsAt:iso(e.starts_at),
   channel:silent?null:'#raid-announcements',selfTest,token});
 if(b.token!==token)return conflict();
 if(!silent&&!await invitationPermission395(env,user))return conflict('Check that the player can see #raid-announcements and Olympus Verify can post there.');
 const refs=JSON.stringify(selfTestOnly?[{id:a.id,g:a.generation}]:[{id:a.id,g:a.generation},{id:user,g:generation}]);
 const key=args[3]+randomToken();
 const db=env.DB;
 const blockers=[await privacySubjectKey(env,a.id),await privacySubjectKey(env,user)];
 // Channel and participant checks may take time. Recheck leadership last
 // and rebind the live appointment inside the same invitation claim.
 const fresh=await raidOrganizerFence307(env,a,e,16);
 if(!fresh||selfTestOnly&&!await owner396(env,a))return conflict();
 const [invitation,notice]=await guildActorBatch219(env,a,[
   db.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?11,json_object('starts',?3,'revision',?2,'retain',${cutoffSql332()},
      'choice',?7,'birth',json_extract(json_extract(?9,'$[0]'),'$[3]'),
      'generation',json_extract(json_extract(?9,'$[0]'),'$[4]')${silent?'':",'delivery','held'"}),?6,unixepoch()
    FROM community_events e WHERE ${allowed} AND (${fresh.sql}) AND ${guildActorFence219(env,a,5)} AND unixepoch()<?8
     AND ${snap}=?9 AND ${marker} IS ?12 AND e.title=?15${isolation}
     AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key IN (?13,?14) AND retain_until>unixepoch())
     AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages WHERE operation_id=?10)`)
    .bind(...params,until,row.roster,operation,key,row.version,...blockers,e.title,...fresh.values),
   ...(silent?[]:[db.prepare(`INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
     SELECT ?1,'event_publication',?2,?3,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
      WHERE changes()=1`).bind(operation,refs,channel)])
 ]);
 if(invitation?.meta.changes!==1)return conflict();
 if(silent)return apiJson({ok:true,account,delivery:'private'});
 if(notice?.meta.changes!==1)return conflict();
 const delivery=await notify(env,e,user,operation,key,refs).catch(()=>'held');
 return apiJson({ok:true,account,delivery});
}

async function notify(env:Env,e:CalendarEvent219,user:string,operation:string,key:string,refs:string){
 // The public notice names only its recipient. Details and role choices
 // stay in the participant's signed-in inbox.
 const content='<@'+user+'> '+(e.title.startsWith('TEST ONLY ')?'**TEST ONLY** · ':'')+'⚔️ You’re invited to raid '+discordDate397(e.starts_at)+'. Confirm or decline on the Olympus home page. This invitation does not reserve a seat.';
 return deliverInvitation414(env,user,operation,key,refs,content);
}

export async function deliverInvitation414(env:Env,user:string,operation:string,key:string,refs:string,content:string,count?:number){
 const components:ActionRow[]=[{type:1,components:[{type:2,style:5,label:count?'Review invitations':'Review invitation',url:'https://olympus.roachcouncil.com/'}]}];
 const payload={content,components,embeds:[],allowed_mentions:{parse:[],users:[user]},nonce:key.slice(-22),enforce_nonce:true};
 let state='unknown',pointer:string|null=null,sent=false;
 try{
   const r=await discord(env,'POST','/channels/'+channel+'/messages',payload);
   if(knownRefusal(r.status))state='refused';
   const m=r.value;
   if(r.status===200&&ownMessage(m,{guild,channel,host:''},bot)){
     sent=(m.nonce==null||m.nonce===payload.nonce)&&exactContent(m,content)&&exactComponents(m,components)&&m.mention_everyone===false&&
       Array.isArray(m.mention_roles)&&!m.mention_roles.length&&Array.isArray(m.mentions)&&m.mentions.length===1&&m.mentions[0]?.id===user;
     // An unrelated bot message must never become an erasure target.
     if(sent){pointer=m.id;state='known';}
   }
 }catch{/* One attempt only, including timeouts. */}
 const saved=await privacyProviderCustodyDatabase(env).prepare(`UPDATE privacy_provider_messages SET state=?4,message_id=?5,
   updated_at=unixepoch() WHERE operation_id=?1 AND purpose='event_publication' AND channel_id=?2
    AND (subjects=?3 OR subjects='[]' AND cleanup_requested=1) AND state='claimed' AND message_id IS NULL`)
   .bind(operation,channel,refs,state,pointer).run();
 if(!sent||saved.meta.changes!==1)return 'held';
 const settled=await env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.delivery','sent')
   WHERE ${count?"key GLOB '"+prefix+"*' AND value->>'batch414'=?1":"key=?1"} AND updated_by=?2 AND json_extract(value,'$.delivery')='held'`).bind(key,user).run();
 return settled.meta.changes===(count??1)?'sent':'held';
}
