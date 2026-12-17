/** Creation metadata for Forever raids. The dated co-organizer grant uses
 * the normal assistant fence. The posting choice opens a preview only.
 * Account references stay in the journal's erasable actor column. */
import type { Env } from './env';
import { admittedRead, organizerIds, FENCE_REFUSED, type CommunityContext } from './community-context';
import { eventParticipantNameSql226, eventParticipantSql226 } from './guild-event-owner226';
import { FOREVER_RAID_SIGNUPS, FOREVER_RAID_CHANNEL, OLYMPUS_FOREVER_ID, validForeverInstall } from './forever-discord';
import { discord } from './community-event-delivery';
import { raidViewerAllows341 } from './raid-poll-audience340';
import { guildReaderUnavailableSql } from './guild-roster-directory';
import { portalAuthority370 } from './portal-authority370';
import { assistant373 } from './raid-assistants373';
import { deliveryRoles350 } from './raid-resources343-provider';
import { guildCalendarRolesNow219 } from './guild-command-authority219';
import { divisions341, PRIME_CHARTER341 } from './raid-divisions341';
import { readPrimeVoice341 } from './raid-voice341';
import { apiJson, sign } from './site-core';

import { raidSources381 as sources, raidStaffPreview381 } from './guild-calendar-metadata219';

const snow = /^[1-9]\d{16,19}$/;
const isId = (v:unknown):v is string => typeof v==='string' && snow.test(v);
const optionId = (v:unknown) => {
 if (v==null || v==='') return null;
 if (!isId(v)) throw Error('Choose a listed leader and meeting room.');
 return v;
};

export const STAFF_PREVIEW381=raidStaffPreview381;

export async function approvedPosting381(env:Env,viewer:string) {
 const posts=[{id:FOREVER_RAID_SIGNUPS,name:'#raid-signups'}];
 if(!validForeverInstall(env)||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||!isId(viewer))return posts;
 posts.push({id:FOREVER_RAID_CHANNEL,name:'#raid-announcements'});
 const path='/guilds/'+OLYMPUS_FOREVER_ID;
 try {
  const [guild,me,room]=await Promise.all([path,path+'/members/'+viewer,'/channels/'+STAFF_PREVIEW381].map(p=>discord(env,'GET',p)));
  const c=room.value as {id?:string;type?:number;name?:string}|null;
  if (guild.status===200&&me.status===200&&room.status===200&&c?.id===STAFF_PREVIEW381&&c.type===0&&c.name==='raid-leads'&&
     raidViewerAllows341(viewer,guild.value,me.value,c,(1n<<10n)|(1n<<16n))) posts.push({id:STAFF_PREVIEW381,name:'#raid-leads · Staff preview'});
 } catch { /* Public choices remain available if staff-room access cannot be proved. */ }
 return posts;
}

export async function meetingChannels381(env:Env,viewer:string) {
 const links=await readPrimeVoice341(env,viewer);
 return divisions341(PRIME_CHARTER341).flatMap(d=>{
  const id=links.get(d.key)?.split('/').at(-1);
  return isId(id)?[{id,name:d.label}]:[];
 });
}

const leaderSql = (env:Env,expr:string) => `(${eventParticipantSql226(env,expr)} AND NOT (${guildReaderUnavailableSql(expr)})
 AND EXISTS (SELECT 1 FROM characters c381 WHERE c381.discord_id=${expr} AND c381.status='member' AND c381.verified_at IS NOT NULL))`;
async function hasOffice(env:Env,id:string) {
 const r=await portalAuthority370(env,id);
 return (r.raidLeader || r.council || r.officer) && !!await deliveryRoles350(env,id);
}

export async function checkLeader381(env:Env,id:string) {
 if (!isId(id)) return false;
 const eligible=await env.DB.prepare('SELECT 1 WHERE '+leaderSql(env,'?1')).bind(id).first();
 return !!eligible && await hasOffice(env,id);
}

export async function canDelegate381(env:Env,id:string) {
 return organizerIds(env).has(id)||(await guildCalendarRolesNow219(env,id,OLYMPUS_FOREVER_ID)).officer;
}

export async function raidOptions381(env:Env,ctx:CommunityContext,raw:string,roster:boolean) {
 const q=raw.trim();
 if (q.length>80 || /[\x00-\x1f]/.test(q)) return apiJson({error:'invalid_search'},400);
 const me=ctx.subject!.discordId, cap=roster?'confirmedGuildData':'applicantWrite';
 const canDelegate=roster&&await canDelegate381(env,me);
 const denied=()=>apiJson({error:'schedule_access'},403);
 const standing=()=>env.DB.prepare('SELECT 1 WHERE NOT EXISTS(SELECT 1 FROM members WHERE discord_id=?1 AND banned=1)').bind(me);
 // Restrict the contact picker to organizers who may already read roster data.
 // A search by Discord name or game name returns only current eligible officers.
 const search=env.DB.prepare(`SELECT pick381.discord_id AS id,${eventParticipantNameSql226(env,'pick381')} AS name FROM site_users pick381
  WHERE ((?1='' AND pick381.discord_id=?2) OR (length(?1)>=2 AND
   (pick381.discord_id=?1 OR instr(lower(pick381.username),lower(?1)) OR instr(lower(pick381.nick),lower(?1)) OR
    instr(lower(pick381.global_name),lower(?1)) OR EXISTS(SELECT 1 FROM characters ch WHERE ch.discord_id=pick381.discord_id
     AND ch.status='member' AND ch.verified_at IS NOT NULL AND instr(lower(ch.name),lower(?1))))))
  AND ${leaderSql(env,'pick381.discord_id')}
  ORDER BY pick381.discord_id=?1 DESC, lower(pick381.username)=lower(?1) DESC,pick381.discord_id LIMIT 6`).bind(q,me);
 const out=await admittedRead(env,ctx,cap,[standing(),...(canDelegate?[search]:[])]);
 if (out===FENCE_REFUSED || !out[0]!.results.length) return denied();
 const hits=(out[1]?.results??[]) as {id:string;name:string}[];
 const [checks,channels,posts]=await Promise.all([
  Promise.all(hits.map(h=>isId(h.id)&&hasOffice(env,h.id))),meetingChannels381(env,me),approvedPosting381(env,me)
 ]);
 const ids=hits.filter((_,i)=>checks[i]).map(h=>h.id);
 // Recheck the reader and the selected names after provider I/O.
 const fresh=await admittedRead(env,ctx,cap,[standing(),...(ids.length?[env.DB.prepare(
  `SELECT pick381.discord_id AS id,${eventParticipantNameSql226(env,'pick381')} AS name FROM site_users pick381
    WHERE pick381.discord_id IN (SELECT value FROM json_each(?1)) AND ${leaderSql(env,'pick381.discord_id')} ORDER BY name,pick381.discord_id`
 ).bind(JSON.stringify(ids))]:[])]);
 if (fresh===FENCE_REFUSED || !fresh[0]!.results.length) return denied();
 return apiJson({leaders:fresh[1]?.results??[],channels,posts,canDelegate});
}

export async function prepareRaidMeta381(env:Env,me:string,values:Record<string,unknown>,source:unknown,eventId:string) {
 const leaderId=optionId(values.leaderId), channelId=optionId(values.channelId);
 const postId=optionId(values.postId);
 if(postId && !(await approvedPosting381(env,me)).some(c=>c.id===postId))throw Error('Choose an approved Forever posting destination.');
 if (typeof source!=='string'||!sources.has(source)) throw Error('Reopen the raid planner.');
 if (leaderId && leaderId!==me && !await canDelegate381(env,me)) throw Error('Only an organizer can assign a second leader for this raid.');
 if (leaderId && !await checkLeader381(env,leaderId)) throw Error('Choose a current verified Forever raid leader or keep the organizer.');
 if (channelId && !(await meetingChannels381(env,me)).some(c=>c.id===channelId)) throw Error('Choose a current, accessible PRIME voice room.');
 // Bind idempotent retries without retaining an offline comparison of an erased Discord ID.
 const leaderKey=leaderId?await sign(env.COOKIE_SECRET,'raid-leader381',JSON.stringify([eventId,leaderId])):null;
 return {leaderId,channelId,postId,source,key:leaderId||channelId||postId?[leaderKey,channelId,postId]:[],
  guard:(index:number,creator=2)=>leaderId?' AND '+leaderSql(env,'?'+index)+' AND '+eventParticipantSql226(env,'?'+creator):''};
}

export function raidMetaHistory381(env:Env,id:string,me:string,at:number,nonce:string,meta:Awaited<ReturnType<typeof prepareRaidMeta381>>) {
 const entry=(actor:string,fields:string[])=>env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
  SELECT ?1,'updated',?2,?3,?4 WHERE EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?5)`)
  .bind(id,actor,at,JSON.stringify(fields),nonce);
 return [entry(me,['raidCard381',meta.source,meta.channelId??'',meta.leaderId?'contact':'organizer',meta.postId??'']),
   ...(meta.leaderId?[entry(meta.leaderId,['raidLead381'])]:[]),
   ...(meta.leaderId&&meta.leaderId!==me?[env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
    SELECT ?1,'updated',?2,?3,'["raidAssistant373",1]' WHERE EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?4)`)
    .bind(id,meta.leaderId,at,nonce)]:[])];
}

export function raidMetaStatement381(env:Env,id:string) {
 return env.DB.prepare(`SELECT e.id AS event_id,e.op_id GLOB 'series336:*' AS repeat, json_extract(h.fields,'$[1]') AS source,
    json_extract(h.fields,'$[2]') AS room, json_extract(h.fields,'$[3]') AS choice,
    json_extract(h.fields,'$[4]') AS post,
    u.discord_id AS creator_id,${eventParticipantNameSql226(env,'u','')} AS creator,
    l.discord_id AS leader_id,${eventParticipantNameSql226(env,'l','')} AS leader
   FROM community_events e
   LEFT JOIN community_event_changes h ON h.event_id=e.id AND h.action='updated' AND h.actor=e.created_by AND json_extract(h.fields,'$[0]')='raidCard381'
   LEFT JOIN community_event_changes c ON c.event_id=e.id AND c.action='updated' AND c.fields='["raidLead381"]'
   LEFT JOIN site_users u ON u.discord_id=e.created_by AND ${eventParticipantSql226(env,'e.created_by')}
   LEFT JOIN site_users l ON l.discord_id=c.actor AND ${leaderSql(env,'c.actor')}
     AND (SELECT ch381.fields FROM community_event_changes ch381 WHERE ch381.event_id=e.id AND ch381.actor=c.actor
       AND ch381.action='updated' AND ch381.fields IN ('["raidAssistant373",1]','["raidAssistant373",0]') ORDER BY ch381.id DESC LIMIT 1)='["raidAssistant373",1]'
   WHERE e.id=?1 AND (e.id=e.op_id OR e.op_id GLOB 'series336:*') AND e.retain_until>unixepoch() LIMIT 1`).bind(id);
}

export async function presentRaidMeta381(env:Env,r:Record<string,unknown>|undefined,viewer?:string,discord=false,manager=false,showCreator=true) {
 const selected=r?.choice==='contact'&&isId(r?.leader_id)?r.leader_id:null;
 const [visibleRoom,visibleStaff,active]=await Promise.all([
   isId(r?.room)&&viewer?meetingChannels381(env,viewer).then(list=>list.find(item=>item.id===r?.room)):null,
   r?.post===STAFF_PREVIEW381&&viewer?approvedPosting381(env,viewer).then(list=>list.some(c=>c.id===STAFF_PREVIEW381)):false,
   selected&&typeof r?.event_id==='string'?assistant373(env,selected,r.event_id):false
 ]);
 // A room check or role lookup may overlap a revocation, erasure or hold.
 if ((r?.room||r?.post===STAFF_PREVIEW381||selected)&&typeof r?.event_id==='string')
  r=await raidMetaStatement381(env,r.event_id).first<Record<string,unknown>>()??undefined;
 const room=visibleRoom&&visibleRoom.id===r?.room?visibleRoom:null;
 const staff=visibleStaff&&r?.post===STAFF_PREVIEW381;
 const creatorId=isId(r?.creator_id)?r.creator_id:null;
 const leaderId=creatorId&&selected&&active&&r?.leader_id===selected?selected:creatorId;
 const person=(id:string|null,name:unknown)=>!id?'':discord?'<@'+id+'>':typeof name==='string'?name:'';
 const postId=staff?STAFF_PREVIEW381:r?.post===FOREVER_RAID_CHANNEL?FOREVER_RAID_CHANNEL:FOREVER_RAID_SIGNUPS;
 const post=staff?'#raid-leads':postId===FOREVER_RAID_CHANNEL?'#raid-announcements':'#raid-signups';
 const channelId=room?.id??postId;
 // Suppress the leader alias too when it resolves back to a hidden creator.
 const showLeader=showCreator||leaderId!==creatorId;
 return {creator:showCreator?person(creatorId,r?.creator):'',leader:showLeader?person(leaderId,leaderId!==creatorId?r?.leader:r?.creator):'',
  channel:discord?'<#'+channelId+'>':room?.name??'',postId,post:discord?'<#'+postId+'>':post,
  source:typeof r?.source==='string'&&sources.has(r.source)?r.source:r?.repeat?'Weekly repeat':'Guild calendar',
  creatorId:manager&&showCreator?creatorId:null,leaderId:manager&&showLeader?leaderId:null,channelId:room?.id??null};
}

export async function readRaidMeta381(env:Env,eventId:string,viewer?:string) {
 const r=await raidMetaStatement381(env,eventId).first<Record<string,unknown>>();
 return presentRaidMeta381(env,r??undefined,viewer,true);
}
