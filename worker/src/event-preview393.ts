/** 18 December 2026. Only an already published title and time can leave the
 * sign-in gate. An event ID, scheduled listing or pending announcement alone
 * is not publication. This read never asks Discord to refresh anything. */
import type {Env} from './env';
import {siteEntryReturn,siteMemberLink} from './site-return';
import {consumeAddressRateLimit280} from './soft-rate-limit280';
import {autoScope384,noTransfer384} from './event-scope384';
import {eventNoticeKey384} from './event-notice-key384';
import {announcementChannel384} from './event-announce384';
import {eventTitle388} from './event-description387';
import {validForeverInstall,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL} from './forever-discord';
import {DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {closedAnnouncement375,componentsOf,contentOf,hashOf} from './community-event-delivery';
import {isLinked389,links389} from './raid-linked-config389';
import {handoffRaw391,paired391} from './raid-handoff391';
import {privacySubjectKey,privacySubjectWritableSql} from './privacy-serving-authority';
import {forumEnabled342,forumReceipt344,type ForumSnapshot344} from './raid-forum342';
import {cutoffSql332} from './raid-signup-deadline332';
import {raidIcon357,raidTheme357} from './raid-theme357';

export type EventPreview393={title:string;when:string;url:string;image:string};
type Published=ForumSnapshot344&{community:number;notice:string|null;message:string|null;
  handoff?:string;manual?:string;result?:string;frozen?:string;hash?:string};
const host='olympus.roachcouncil.com';
const calendar='community/calendar/';
const snow=/^[1-9]\d{16,19}$/;

// The two original Raid-Helper dates have separate Olympus announcement
// messages. Require the approved pair *and* the current, settled Olympus
// content and buttons. A match on date or the external post is insufficient.
async function linkedAnnouncement(e:Published){
  const link=links389[e.id];
  if(!link||e.community||e.actor!==DISCORD_BOT_OWNER_225||!e.manual||!snow.test(e.manual))return false;
  if(link.signup&&(!link.notice||link.notice!==e.manual||e.starts_at!==link.starts||
     !e.handoff||!paired391(e.handoff,link.signup,link.starts)))return false;
  const closed=e.result==='closed375';
  if(!closed&&e.result!=='published'&&!/^published382:\d{1,16}\.\d{1,19}:[\w-]{43}$/.test(e.result??''))return false;
  const content=closed?closedAnnouncement375(e).content:contentOf(e,{guild:OLYMPUS_FOREVER_ID,channel:FOREVER_RAID_CHANNEL,host});
  const components=closed?[]:componentsOf(e.id,e.revision,host,false,true);
  return content===e.frozen&&await hashOf({content,components,allowed_mentions:{parse:[]}})===e.hash;
}

async function published(env:Env,e:Published){
  if(isLinked389(e.id)){
    if(await linkedAnnouncement(e))return true;
    if(links389[e.id].signup)return false;
  }
  if(e.notice!==null&&e.message&&snow.test(e.message)){
    const q=JSON.parse(e.notice);
    if(q?.revision===e.revision&&q.cancelled===false&&q.message===e.message&&
       (q.state==='posted'||q.state==='pinged')&&q.pending===undefined&&q.retry===undefined&&
       typeof q.digest==='string'&&/^[\w-]{43}$/.test(q.digest))return true;
  }
  if(e.community||!e.signup)return false;
  const post=JSON.parse(e.signup);
  return post?.state==='posted'&&post.refreshPending===undefined&&
    (post.display375===undefined||post.display375==='open')&&
    (await forumReceipt344(env,e)).state==='posted';
}

export async function eventPreview393(request:Request,env:Env):Promise<EventPreview393|undefined>{
  const url=new URL(request.url);
  if(url.origin!=='https://'+host||env.SITE_HOST!==host||request.method!=='GET'||
     url.search.length>96||url.searchParams.size!==1)return;
  const route=siteEntryReturn(url);
  if(!route?.startsWith(calendar)||route.length!==calendar.length+22||
     !validForeverInstall(env)||!forumEnabled342(env))return;
  if((await consumeAddressRateLimit280('event-preview393',request.headers.get('CF-Connecting-IP')??'',60,60)).limited)return;

  const id=route.slice(calendar.length);
  const linked=isLinked389(id);
  const principal=await env.DB.prepare('SELECT created_by FROM community_events WHERE id=?1')
    .bind(id).first<{created_by:string|null}>();
  if(!principal?.created_by)return;
  // Rebind the first lookup alongside the denial key. All release conditions
  // and current message ownership must hold in this same statement.
  const e=await env.DB.prepare(`SELECT e.id,e.title,e.starts_at,e.duration_min,e.revision,e.status,
      e.op_id='community370:'||e.id community,e.retain_until retain,e.publication_closed closed,
      e.created_by actor,u.account_incarnation birth,u.session_version version,s.generation,
      ${cutoffSql332()} cutoff,0 activeRule,f.value signup,n.value notice,p.message_id message
      ${linked?`,${handoffRaw391} handoff,d.message_id manual,d.result_code result,d.frozen_content frozen,d.payload_hash hash`:''}
    FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
    LEFT JOIN privacy_subjects s ON s.subject_id=e.created_by
    LEFT JOIN site_settings n ON n.key=?4 AND n.updated_by IS NULL
    LEFT JOIN privacy_provider_messages p ON p.operation_id=n.key AND p.purpose='event_publication'
      AND p.state='known' AND p.cleanup_requested=0 AND p.retain_until>unixepoch()
      AND p.channel_id=CASE WHEN e.op_id='community370:'||e.id THEN ?5 ELSE ?6 END
      AND p.subjects=json_array(json_object('id',e.created_by,'g',s.generation))
    LEFT JOIN site_settings f ON f.key=?7 AND f.updated_by IS NULL
    ${linked?`LEFT JOIN community_event_deliveries d ON d.event_id=e.id AND d.purpose='publication'
      AND d.state='posted' AND d.guild_id='${OLYMPUS_FOREVER_ID}' AND d.channel_id=?6
      AND d.event_revision=e.revision AND d.starts_at=e.starts_at AND d.retain_until>unixepoch()
      AND d.actor=e.created_by AND d.actor_account_incarnation=u.account_incarnation
      AND d.session_version=u.session_version AND d.cleanup_requested=0`:''}
    WHERE e.id=?1 AND e.created_by=?2 AND e.revision>0 AND u.in_server=1 AND u.denied=0
      AND ${autoScope384} AND ${linked&&links389[id].signup?'d.message_id IS NOT NULL':noTransfer384}
      AND ${privacySubjectWritableSql('e.created_by')}
      AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=e.created_by AND m.banned=1)
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
      AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers d WHERE d.subject_key=?3 AND d.retain_until>unixepoch())`)
    .bind(id,principal.created_by,await privacySubjectKey(env,principal.created_by),eventNoticeKey384+id,
      announcementChannel384(true),announcementChannel384(false),'raid-forum342:'+id).first<Published>();
  if(!e||!Number.isSafeInteger(e.starts_at)||!Number.isSafeInteger(e.duration_min)||!await published(env,e))return;
  // Decline a title containing secrets, mentions, IDs or links. Never borrow
  // text, names or artwork from the event details, RSVP list or an organizer.
  const title=e.title.normalize('NFKC');
  // A spaced pipe separates the raid name and series in both Workman's
  // announcements. Screen across it as whitespace, then keep the published
  // punctuation in the HTML-escaped title. Inline pipes still fail closed.
  const screened=title.replace(/ \| /g,' ');
  if(!title||title.length>80||title.trim()!==title||eventTitle388(screened)!==screened||
     /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(title))return;
  const start=new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',weekday:'short',
    month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(e.starts_at*1000);
  const minutes=e.duration_min;
  const length=[minutes>=60?Math.floor(minutes/60)+' hr':'',minutes%60?minutes%60+' min':''].filter(Boolean).join(' ');
  return {title,when:start+' · '+length,url:siteMemberLink(host,route),image:raidTheme357(raidIcon357(title)).thumbnail.url};
}
