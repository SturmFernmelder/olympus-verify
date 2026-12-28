/** Only new approvals send notices. Resolve the original, signed signup
 * post from the journal, never from a user-supplied channel. */
import type {Env} from './env';
import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import {sign} from './site-core';
import {siteMemberLink} from './site-return';
import {autoAuthority384} from './event-scope384';
import {approvalPrefix417,approvalReady417} from './raid-approval-queue417';
import {moveScope416} from './raid-move-queue416';
import {deliverMemberNotice417} from './raid-move416';
import {reactionPost348,forumEnabled342} from './raid-forum342';
import {matchesStarter348,signedRoster382,usableForum} from './raid-forum-provider342';
import {resourceRead,snow343} from './raid-resources343-provider';
import {enabled384,visibilityEnabled382} from './raid-visibility382';
import {eventParticipantSql226} from './guild-event-owner226';
import {raidViewerAllows341,memberAllows} from './raid-poll-audience340';
import {currentRaidSource416} from './forever-raid-account';
import {OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_SIGNUPS as forum,VERIFY_APP_ID as bot,holdsForeverQuarantine338} from './forever-discord';
import {privacySubjectKey,privacyGenerationExpressionFenceSql,PRIVACY_REPLAY} from './privacy-serving-authority';
import type {ActionRow} from './community-event-delivery';

const recipient=(env:Env)=>`h.action='updated' AND h.at=s.decided_at AND h.fields=json_array('raidOffer374',s.decision_revision,e.starts_at)
 AND h.actor=s.discord_id AND s.decision='accepted' AND s.status='tentative' AND s.rsvp_starts_at=e.starts_at
 AND unixepoch()<min(e.starts_at,max(e.starts_at-86400,s.decided_at+7200))
 AND ${enabled384('s.discord_id')} AND ${eventParticipantSql226(env,'s.discord_id')}
 AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')`;
const operationPrefix='seat-offer417:';
const visible=(1n<<10n)|(1n<<16n);
type Candidate={key:string;value:string;id:string;actor:string;revision:number;user:string;g:string|null;deadline:number;receipt:string|null};
const joins=`FROM site_settings k JOIN community_event_changes h ON h.id=CAST(substr(k.key,${approvalPrefix417.length+1}) AS INTEGER)
 AND k.key='${approvalPrefix417}'||h.id JOIN community_events e ON e.id=h.event_id
 JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=h.actor`;

// Only opens a private view. Confirmation requires a second, signed control.
export async function reviewOffer417(env:Env,a:GuildActor219,i:Interaction){
 const match=/^r222:offer417:([A-Za-z0-9_-]{22}):([1-9]\d{0,8}):([A-Za-z0-9_-]{22})$/.exec(i.data?.custom_id??'');
 const m=i.message;
 if(!match||i.type!==3||i.data?.component_type!==2||a.guild!==guild||i.guild_id!==guild||i.member?.user?.id!==a.id||
    i.application_id!==bot||!m||!snow343(m.id)||m.channel_id!==i.channel_id||!snow343(i.channel_id)||((m.flags??0)&64)||
    !await env.DB.prepare(`SELECT 1 FROM privacy_provider_messages pm JOIN community_events e ON e.id=?1
      WHERE e.revision=?2 AND ${moveScope416} AND pm.operation_id=?3 AND pm.message_id=?4 AND pm.channel_id=?5
       AND pm.state='known' AND pm.cleanup_requested=0 AND pm.purpose='event_publication'
       AND EXISTS(SELECT 1 FROM json_each(pm.subjects) x WHERE x.value->>'id'=?6 AND x.value->>'g' IS ?7)`)
     .bind(match[1],Number(match[2]),operationPrefix+match[1]+':'+match[3],m.id,i.channel_id,a.id,a.generation).first())
   throw Error('Open your own seat offer in /raid hub.');
 return {action:'event',id:match[1]!,revision:Number(match[2]),until:a.deadline,page:1,target:undefined};
}

async function audience(env:Env,e:Candidate){
 const post=await reactionPost348(env,e.id,e.revision);
 if(!post||!e.receipt||JSON.parse(e.receipt).threadId!==post.thread)return null;
 const path='/guilds/'+guild,channel='/channels/'+post.thread;
 const [t,m,g,c,b]=await Promise.all([channel,channel+'/messages/'+post.thread,path,'/channels/'+forum,path+'/members/'+bot]
   .map(s=>resourceRead(env,s)));
 if(!t||!m||!g||!c||!b||[t,m,g,c,b].some(x=>x.status!==200))return null;
 const member=b.value as {user?:{bot?:boolean};roles?:string[];communication_disabled_until?:unknown};
 if(!usableForum(c.value)||!member?.user?.bot||!Array.isArray(member.roles)||holdsForeverQuarantine338(member.roles)
    ||member.communication_disabled_until!=null||!memberAllows(bot,g.value,member,c.value,visible|(1n<<38n))
    ||!matchesStarter348(post.event,post.thread,t.value,m.value)||!await signedRoster382(env,post.event,m.value))return null;
 return {thread:post.thread,canRead:async (id:string)=>{
   const r=await resourceRead(env,path+'/members/'+id);
   if(r.status===404)return false;
   if(r.status!==200)throw Error('viewer unavailable');
   const v=r.value as {roles?:string[]};
   return Array.isArray(v?.roles)&&!holdsForeverQuarantine338(v.roles)&&raidViewerAllows341(id,g.value,v,c.value,visible)&&await currentRaidSource416(env,id);
 }};
}

export async function runApprovals417(env:Env){
 if(!forumEnabled342(env)||!visibilityEnabled382(env)||!env.DISCORD_BOT_TOKEN)return 'idle';
 const db=env.DB;
 const first=await db.prepare(`SELECT k.key,k.value FROM site_settings k WHERE ${approvalReady417}
   ORDER BY k.updated_at,k.key LIMIT 1`).first<{key:string;value:string}>();
 if(!first)return 'idle';
 const same='key=?1 AND value=?2 AND updated_by IS NULL';
 const drop=(x:{key:string;value:string})=>db.prepare('DELETE FROM site_settings WHERE '+same).bind(x.key,x.value);
 const {results}=await db.prepare(`SELECT k.key,k.value,e.id,e.created_by actor,e.revision,s.discord_id user,p.generation g,
   min(e.starts_at,max(e.starts_at-86400,s.decided_at+7200)) deadline,
   (SELECT value FROM site_settings WHERE key='raid-forum342:'||e.id) receipt
   ${joins} LEFT JOIN privacy_subjects p ON p.subject_id=s.discord_id
   WHERE ${approvalReady417} AND ${moveScope416} AND ${recipient(env)}
   AND e.id=(SELECT event_id FROM community_event_changes WHERE id=CAST(substr(?1,${approvalPrefix417.length+1}) AS INTEGER))
   ORDER BY k.updated_at,k.key LIMIT 10`).bind(first.key).all<Candidate>();
 const e=results.find(x=>x.key===first.key&&x.value===first.value);
 if(!e){await drop(first).run();return 'closed';}
 // Retry only reads, including the time between scheduling and publication.
 const later=async()=>{
   await db.batch(results.map(x=>db.prepare(`UPDATE site_settings SET updated_at=unixepoch(),
     value=json_object('attempt',1+(value->>'attempt'),'due',unixepoch()+min(300,60*(1+(value->>'attempt'))))
     WHERE ${same}`).bind(x.key,x.value)));
   return 'held';
 };
 let room;
 const approved:Candidate[]=[];
 try{
   if(!e.receipt||!await autoAuthority384(env,{...e,community:false})||!(room=await audience(env,e)))return later();
   for(let i=0;i<results.length;i+=3){
     const ok=await Promise.all(results.slice(i,i+3).map(async x=>snow343(x.user)&&await room!.canRead(x.user)?x:null));
     for(const x of ok)if(x)approved.push(x);
   }
 }catch{return later();}
 if(!approved.length){await db.batch(results.map(drop));return 'ineligible';}
 const users=approved.map(x=>x.user),channel=room.thread;
 const nonce=(await sign(env.COOKIE_SECRET,'approval-dispatch',JSON.stringify([e.id,e.revision,channel,approved.map(x=>x.key)]))).slice(0,22);
 const operation=operationPrefix+e.id+':'+nonce;
 const subjects=JSON.stringify(approved.map(({user:id,g})=>({id,g})));
 const blocked=JSON.stringify(await Promise.all([e.actor,...users].map(id=>privacySubjectKey(env,id))));
 const claim=db.prepare(`INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until)
   SELECT ?1,'event_publication',?2,?3,'claimed',unixepoch(),unixepoch(),unixepoch()+${PRIVACY_REPLAY}
   WHERE NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key IN (SELECT value FROM json_each(?4)) AND retain_until>unixepoch())
   AND (SELECT count(*) ${joins} JOIN json_each(?5) x ON x.value->>'key'=k.key AND x.value->>'value'=k.value
    WHERE e.id=?6 AND e.revision=?7 AND e.created_by=?8 AND s.discord_id=x.value->>'user'
     AND ${privacyGenerationExpressionFenceSql('s.discord_id',"x.value->>'g'")}
     AND ${moveScope416} AND ${recipient(env)} AND ${approvalReady417}
     AND EXISTS(SELECT 1 FROM site_settings f WHERE f.key='raid-forum342:'||e.id AND f.value=?9))=json_array_length(?5)
   ON CONFLICT DO NOTHING`).bind(operation,subjects,channel,blocked,
    JSON.stringify(approved.map(({key,value,user,g})=>({key,value,user,g}))),e.id,e.revision,e.actor,e.receipt);
 const [created,consumed]=await db.batch([claim,db.prepare(`DELETE FROM site_settings WHERE changes()=1 AND updated_by IS NULL
   AND key IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(results.map(x=>x.key)))]);
 if(created.meta.changes!==1||consumed.meta.changes!==results.length)return 'raced';
 const lines=approved.map(x=>'<@'+x.user+'> · confirm by <t:'+x.deadline+':f>');
 const content='⚔️ **Seat offered**\n'+lines.join('\n')+'\nPlease confirm your seat or decline. Your spot is held until the deadline. You can also use `/raid hub`.';
 const components:ActionRow[]=[{type:1,components:[
   {type:2,style:1,label:'Review in Discord',custom_id:'r222:offer417:'+e.id+':'+e.revision+':'+nonce},
   {type:2,style:5,label:'Review on Olympus',url:siteMemberLink('olympus.roachcouncil.com','community/calendar/'+e.id)}]}];
 return deliverMemberNotice417(env,channel,users,operation,subjects,nonce,content,components);
}
