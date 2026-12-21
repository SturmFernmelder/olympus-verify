import {discordDate397} from './raid-server-time394';
/** .344 · 12 Dec 2026. A read-only snapshot for the organizer. Never use a
 * previous permission check to authorize a post, grant, deletion or retry. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {qualifiesSql} from './community-context';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {discord} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL as notices,FOREVER_RAID_SIGNUPS as forum,OLYMPUS_FOREVER_ID as guild,
  VERIFY_APP_ID as bot,holdsForeverQuarantine338,validForeverInstall} from './forever-discord';
import {memberAllows,raidPublisherAllows342,raidViewerAllows341} from './raid-poll-audience340';
import {forumEnabled342,forumReceipt344,type ForumSnapshot344} from './raid-forum342';
import {forumPreview342,usableForum} from './raid-forum-provider342';
import {listingSummary350} from './raid-native349';
import {archiveSummary350} from './raid-archive349';
import {cutoffSql332} from './raid-signup-deadline332';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

// The interaction Worker has no persistent gateway connection. Measure the
// two round trips that this organizer or raider can actually exercise.
export async function ping403(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  if(value!=='view')throw held();
  const initial=Date.now();
  const [date]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 AS ok FROM community_events WHERE id=? AND retain_until>unixepoch()').bind(e.id)]);
  if(!date?.results.length)throw held();
  const middle=Date.now();
  const r=await discord(env,'GET','/users/@me',undefined,AbortSignal.timeout(4000)).catch(()=>null);
  const end=Date.now(),ok=r?.status===200&&obj(r.value)&&r.value.id===bot&&r.value.bot===true;
  return {title:'Raid service response times',lines:['Calendar database · '+(middle-initial)+' ms',
    'Discord REST · '+(ok?'available':'unavailable')+' · '+(end-middle)+' ms',
    'Both checks · '+(end-initial)+' ms. Excludes your connection to Olympus.'],
    actions:[{label:'Measure again',value:'view'}],jump:['readiness']};
}

const read=(1n<<10n)|(1n<<16n),send=1n<<11n;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const snow=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{16,19}$/.test(v);
const held=()=>new OpsInput343('Open the current guild raid as an organizer in Olympus Forever.');

// This checks the installation's server-wide role access only. Creation and
// retirement still require inventory343's full room and holder comparison.
function roleAccess(g:unknown,m:Record<string,unknown>):boolean{
  if(!obj(g)||g.id!==guild||!Array.isArray(g.roles)||g.roles.length>250||!Array.isArray(m.roles)||
    m.roles.includes(guild)||!m.roles.every(snow)||new Set(m.roles).size!==m.roles.length)return false;
  const roles=new Set<string>();
  let highest=0,bits=0n;
  for(const r of g.roles){
    if(!obj(r)||!snow(r.id)||roles.has(r.id)||typeof r.permissions!=='string'||!/^\d{1,20}$/.test(r.permissions)||
       typeof r.position!=='number'||!Number.isSafeInteger(r.position)||r.position<0)return false;
    roles.add(r.id);
    if(m.roles.includes(r.id)||r.id===guild){
      bits|=BigInt(r.permissions);
      highest=Math.max(highest,r.position);
    }
  }
  return roles.has(guild)&&m.roles.every(id=>roles.has(id))&&highest>0&&(bits&8n)!==0n;
}

async function permissions(env:Env,a:GuildActor219):Promise<string[]>{
  if(!forumEnabled342(env)||!env.DISCORD_BOT_TOKEN)return ['Discord delivery is off. Ask the site owner to check the Forever installation.'];
  // One parallel fan-out, bounded to a single round and no Discord retries.
  const path='/guilds/'+guild,signal=AbortSignal.timeout(4000);
  const [self,g,m,f,c,member]=await Promise.all(['/users/@me',path,path+'/members/'+bot,'/channels/'+forum,
    '/channels/'+notices,path+'/members/'+a.id].map(async p=>{
      const r=await discord(env,'GET',p,undefined,signal).catch(()=>null);
      return r?.status===200&&obj(r.value)?r.value:null;
    }));
  if(self?.id!==bot||self.bot!==true||!m||!obj(m.user)||m.user.id!==bot||m.user.bot!==true||
     !Array.isArray(m.roles)||m.pending!==undefined&&m.pending!==false||m.communication_disabled_until!=null)
    return ['Bot identity or membership unavailable. Check the Forever installation before posting.'];
  if(holdsForeverQuarantine338(m.roles))return ['Bot quarantined. Stop and ask a Forever moderator to check the audit log.'];
  if(g?.id!==guild||!Array.isArray(g.roles))return ['Discord role list unavailable. Check again before posting.'];
  const access='Check View Channel, Read Message History and Send Messages for Olympus Verify.';
  const signup=!f?'Could not read the signup forum. Check the bot’s channel access.':
    !usableForum(f)?'Check the forum type and tags. Automatic posts require optional tags.':
    !raidPublisherAllows342(g,m,f)?access:'Bot can view, read and post.';
  const board=!c||c.id!==notices||c.guild_id!==guild||(c.type!==0&&c.type!==5)?
    'Check the configured announcements channel.':!memberAllows(bot,g,m,c,read|send)?access:
    !raidViewerAllows341(a.id,g,member,c,read)?'Check your own View Channel and Read Message History for board updates.':
    'Bot can view, read and post. You can read the board.';
  const roomBits=memberAllows(bot,g,m,{guild_id:guild,id:guild,permission_overwrites:[]},(1n<<4n)|(1n<<28n));
  const temp=roleAccess(g,m)?'Server permission check passed. Room inventory and role hierarchy are checked at confirmation.':
    'Cannot confirm full bot access. Ask a moderator to review the bot role and hierarchy.';
  const listing=memberAllows(bot,g,m,{guild_id:guild,id:guild,permission_overwrites:[]},1n<<44n);
  const archive=f?.id===forum&&f.type===15&&memberAllows(bot,g,m,f,read|(1n<<34n));
  return ['#raid-signups · '+signup,'#raid-announcements · '+board,'Temporary role & voice · '+temp,
    'Manage Roles and Manage Channels · '+(roomBits?'Both available at server level.':'Check both server permissions and any category overrides.'),
    'Discord Events · '+(listing?'Create Events available.':'Check Create Events on the bot role.'),
    'Thread archive · '+(!f?'Forum read unavailable.':archive?'Manage Threads available.':'Check Manage Threads in #raid-signups.')];
}

type Snapshot=ForumSnapshot344&{
  nativeRaw:string|null;archiveRaw:string|null;own:number;open:number;inWindow:number;room:string|null;
  board:string|null;series:string|null;pair:string|null;notice:string|null;
};
function record(raw:string|null){
  if(raw===null)return null;
  try{const v=JSON.parse(raw);if(obj(v))return v;}catch{/* A broken record must not look like a free slot. */}
  return {state:'damaged'};
}
function signupStatus(q:Awaited<ReturnType<typeof forumReceipt344>>){
  if(q.state==='none')return 'No Olympus signup post scheduled.';
  if(q.state==='unknown'||q.state==='claimed')return 'Delivery unconfirmed. Check the original thread with a moderator. Do not repost.';
  if(q.state==='refused')return 'Refused. Review the original operation with a moderator.';
  if(q.state==='damaged')return 'Unreadable receipt. Ask a moderator to review it before posting.';
  if(q.state==='posted')return 'Posted receipt recorded. Check the original thread before any change.';
  if(q.state==='window')return 'Signup window changed or closed. Review Signup post and the original thread.';
  if(q.state==='late')return 'At least 30 minutes late. Review the held schedule under Signup post.';
  if(q.state==='queued')return 'Queued for '+discordDate397(q.due,'f')+'. Open Signup post to check the approval.';
  return 'Approval or receipt is stale. Review Signup post and the original thread. Do not repost.';
}
import {cadenceDays354,cadenceLabel354} from './raid-cadence354';
function seriesStatus(s:Record<string,unknown>|null){
  if(!s)return 'No recurring guild series linked.';
  if(s.status!=='active'||typeof s.weeks!=='number'||!cadenceDays354(s.weeks))return 'Check the held rule in My recurring series.';
  const cadence=s.weeks===1?'Weekly':cadenceLabel354(s.weeks);
  if(!s.publication)return cadence+' dates. Automatic signup posts are off.';
  const p=s.publication;
  if(!obj(p)||!Number.isInteger(p.days)||typeof p.days!=='number'||p.days<0||p.days>14||
     typeof p.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time)||!p.days&&p.time!=='12:00')
    return 'Review the posting rule under Recurring signup posts.';
  const time=p.days?p.days+' day'+(p.days===1?'':'s')+' before at '+p.time+' Chicago time':'preceding Sunday at noon Chicago time';
  return cadence+' · '+time+' for new dates. Check approval under Recurring signup posts.';
}

export async function readiness344(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,_fields:Record<string,string>):Promise<OpsView343>{
  if(value!=='view'||!validForeverInstall(env)||a.guild!==guild||!await retainedRaidOrganizer331(env,a,e,6))throw held();
  const began=Date.now();
  const lines=await permissions(env,a);
  lines.push('Discord REST checks · '+Math.max(0,Date.now()-began)+' ms elapsed · <t:'+now()+':T>. These checks cannot guarantee a later write.');
  // Resolve authority again after network I/O. Read the event and its receipts
  // together under this account incarnation, deadline and organizer scope.
  const scope=await retainedRaidOrganizer331(env,a,e,6);
  if(!scope)throw held();
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT
    e.id,e.title,e.revision,e.starts_at,e.duration_min,e.status,e.publication_closed closed,e.retain_until retain,
    u.discord_id actor,u.account_incarnation birth,u.session_version version,p.generation,
    e.created_by=?5 AS own, e.status='scheduled' AND e.publication_closed=0 AND e.starts_at>unixepoch() AS open,
    ${cutoffSql332()} AS cutoff,
    e.status='scheduled' AND e.publication_closed=0 AND e.ends_at>unixepoch() AND e.starts_at<=unixepoch()+86400 AS inWindow,
    f.value signup, CASE WHEN json_valid(f.value) THEN EXISTS(
      SELECT 1 FROM site_settings rule WHERE rule.key='raid-series336:'||json_extract(f.value,'$.series')
        AND CASE WHEN json_valid(rule.value) THEN json_extract(rule.value,'$.status')='active'
          AND json_extract(rule.value,'$.publication.seal')=json_extract(f.value,'$.seal') END) ELSE 0 END activeRule,
    (SELECT value FROM site_settings WHERE key='raid-resources343:'||e.id) room,
    (SELECT value FROM site_settings WHERE key='raid-board343') board,
    (SELECT value FROM site_settings WHERE key='raid-native349:'||e.id) nativeRaw,
    (SELECT value FROM site_settings WHERE key='raid-tools343:archive349:'||e.id) archiveRaw,
    (SELECT value FROM site_settings WHERE key='raid-tools343:transfer:'||e.id) pair,
    (SELECT s.value FROM community_event_changes h JOIN site_settings s
       ON s.key='raid-series336:'||CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[1]') END
       WHERE h.event_id=e.id AND CASE WHEN json_valid(h.fields) THEN json_extract(h.fields,'$[0]') END='seriesMember336' LIMIT 1) series,
    (SELECT CASE WHEN d.cleanup_requested=1 THEN 'cleanup'
       WHEN d.state='posted' AND (d.event_revision<>e.revision OR d.starts_at<>e.starts_at OR d.message_id IS NULL) THEN 'stale'
       ELSE d.state END FROM community_event_deliveries d WHERE d.event_id=e.id AND d.purpose='publication'
        AND d.guild_id=?3 AND d.channel_id=?4 AND d.retain_until>unixepoch()) notice
    FROM community_events e LEFT JOIN site_settings f ON f.key='raid-forum342:'||e.id
    LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
    LEFT JOIN site_users u ON u.discord_id=e.created_by AND u.in_server=1 AND u.denied=0
      AND (p.subject_id IS NULL OR p.state='active')
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
    WHERE e.id=?1 AND e.revision=?2 AND e.retain_until>unixepoch()
      AND e.op_id NOT LIKE 'team316:%' AND (${scope.sql}) AND ${qualifiesSql('?5')}`)
    .bind(e.id,e.revision,guild,notices,a.id,...scope.values)]);
  const s=result?.results[0] as Snapshot|undefined;
  if(!s)throw held();
  if(!s.own)lines.push('The original organizer controls signup publication, recurring rules and temporary rooms.');
  if(!s.open||s.starts_at<now()+600||s.cutoff<=now()+300)lines.push('No new signup post window. Check the start, signup deadline and closed status.');
  else try{forumPreview342(s);}catch{lines.push('Remove mentions or special formatting from the raid title before posting.');}
  const pair=record(s.pair);
  if(pair?.data)lines.push(pair.starts===s.starts_at&&typeof pair.retain==='number'&&pair.retain>now()?
    'Raid-Helper pairing recorded. Check Bring my Raid-Helper RSVP and avoid competing signup posts.':
    'Older Raid-Helper pairing. Review Bring my Raid-Helper RSVP before posting.');
  lines.push('Signup post · '+signupStatus(await forumReceipt344(env,s)),'Series · '+seriesStatus(record(s.series)));
  lines.push('Announcement · '+(s.notice===null||s.notice==='removed'?'No active receipt.':
    s.notice==='posted'?'Posted receipt recorded.':'Check Announcement and the original message. Do not repost.'));
  if(s.own){
    const listing=await listingSummary350(env,s.id,s.revision,s.nativeRaw).catch(()=>'Check the original listing with a moderator before publishing.');
    const timer=await archiveSummary350(env,s.id,s.archiveRaw,s.starts_at+s.duration_min*60).catch(()=>'Check the original thread with a moderator.');
    lines.push('Listing · '+listing,'Archive · '+timer);
  }
  const absences=await import('./raid-notify354').then(m=>m.absenceTotals354(env,a,e));
  if(absences)lines.push('Absence categories · '+absences);
  const b=record(s.board);
  lines.push('Upcoming raids board · '+(!b||b.state==='paused'?'Updates off.':b.state==='live'?'Updates configured.':
    'Check the original message under Upcoming raids board. Do not repost.'));
  const q=record(s.room);
  lines.push('Temporary access · '+(!q?(s.inWindow?'No receipt. Preview under Temporary role & voice with up to 40 accepted seats.':
    'No receipt. Preview requires an open guild raid within 24 hours of the start.'):
    q.state==='closed'?'Cleanup recorded.':q.state==='active'&&snow(q.role)&&!q.unmatched?
    'Active receipt. Check seats and cleanup under Temporary role & voice.':
    'Check the original role, room and audit log with a moderator before proceeding.'));
  return {title:'Forever raid readiness',lines,actions:[{label:'Check again',value:'view'}]};
}
