/** One opt-in archive per Olympus signup post. A series may supply consent
 * for later automatic posts. A date-specific record always takes precedence,
 * even after cancellation, an uncertain PATCH, or an external reopen. */
import type {Env} from './env';
import {now} from './db';
import {sign,verify} from './site-core';
import {randomToken} from './community-context';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,deliveryOrganizer350,type GuildActor219} from './guild-command-authority219';
import {discordMemberFenceSql} from './discord-member-fence219';
import {privacySubjectKey} from './privacy-serving-authority';
import {FOREVER_RAID_SIGNUPS as forum, OLYMPUS_FOREVER_ID as guild,validForeverInstall} from './forever-discord';
import {forumApproval349,forumEnabled342} from './raid-forum342';
import {snow343} from './raid-resources343-provider';
import {policy354} from './raid-notify354';
import {OpsInput343,type OpsView343} from './raid-ops-types343';
import {sendArchive349,type ArchiveResult349} from './raid-archive349-provider';

const dateKey='raid-tools343:archive349:', seriesKey='raid-tools343:archive-series349:';
const title='Archive signup thread';
const changed=()=>new OpsInput343('Reopen Archive signup thread as the original organizer and review the current date and post.');
const idOk=(id:unknown):id is string=>typeof id==='string'&&/^[\w-]{22}$/.test(id);
const enabled=(env:Env)=>validForeverInstall(env)&&forumEnabled342(env);
export const archiveForm354={title:'Custom archive delay',fields:[
  ['group','Apply to date or series',6,true],['delay','Minutes after end, 0 to 10080',5,true]
] as [string,string,number,boolean][]};
const validDelay354=(n:number)=>Number.isSafeInteger(n)&&n>=0&&n<=10080;
const times=[0,15,30,60,180,360,720,1440,4320,10080];
const format=(m:number)=>!m?'at raid end':m%60?m+' min after':m%1440?m/60+' h after':m/1440+' d after';
type Forum=Parameters<typeof forumApproval349>[2];
type Snapshot=Parameters<typeof forumApproval349>[1]&{
  ends:number;signup:string|null;dateRaw:string|null;seriesRaw:string|null;series:string|null;publication:string|null;
};
type Mode='armed'|'off'|'claimed'|ArchiveResult349;
type Rule={mode:Mode;minutes:number;at:number;due:number;retain:number;nonce:string;authority:string;
  target:string;thread?:string;mac?:string};
const messages:Record<Exclude<Mode,'armed'>,string>={
  off:'Off for this date. A series rule cannot override this choice.',
  claimed:'Claimed. If this persists, check the original thread and Discord audit log. No automatic repeat.',
  archived:'Archived and confirmed on Discord. A later reply can reopen the thread.',
  already:'Already archived when inspected. No change was needed.',
  changed:'Held. The date, signup receipt or approval changed. Review this event and its original Signup post.',
  access:'Held. Check the original organizer’s guild verification, current roles and forum access.',
  permissions:'Held. Check Olympus Verify in Forever and its View Channel, Read Message History and Manage Threads permissions.',
  thread:'Held. Check the original starter, author, thread title, tags and lock in #raid-signups. Never substitute another post.',
  read:'Held. Discord or the access check was unavailable. Reopen this tool and review before rescheduling.',
  refused:'Discord refused the archive. Check Manage Threads and the original forum post before rescheduling.',
  unknown:'Result uncertain. Compare the original thread with the Discord audit log. No automatic repeat.'
};
const terminal=(r:Rule)=>['claimed','unknown','archived','already'].includes(r.mode);
const tag=(env:Env,s:Snapshot,key:string)=>sign(env.COOKIE_SECRET,'raid-archive-authority349',
  JSON.stringify([guild,forum,key,s.actor,s.birth,s.generation,s.version]));
const receipt=(env:Env,key:string,r:Rule)=>sign(env.COOKIE_SECRET,'raid-archive-receipt349',
  JSON.stringify([key,{...r,mac:undefined}]));
const encode=async(env:Env,key:string,r:Rule)=>JSON.stringify({...r,mac:await receipt(env,key,r)});
async function parse(env:Env,key:string,raw:string|null){
  if(raw===null)return null;
  try{
    const r=JSON.parse(raw) as Rule;
    if(r&&r.mac===await receipt(env,key,r)&&validDelay354(r.minutes)&&r.retain>now())return r;
  }catch{/* A corrupt or expired timer is never authority. */}
  throw changed();
}

const guildScope=`e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const source=`WITH event AS (
  SELECT e.id,e.title,e.revision,e.starts_at,e.duration_min,e.ends_at ends,e.status,e.publication_closed closed,
    e.starts_at cutoff,e.retain_until retain,e.created_by actor,u.account_incarnation birth,u.session_version version,p.generation,
    (SELECT value FROM site_settings WHERE key='raid-forum342:'||e.id) signup,
    (SELECT value FROM site_settings WHERE key='${dateKey}'||e.id) dateRaw,
    (SELECT MIN(json_extract(h.fields,'$[1]')) FROM community_event_changes h
       WHERE h.event_id=e.id AND h.actor IS NULL AND json_extract(h.fields,'$[0]')='seriesMember336'
       AND EXISTS(SELECT 1 FROM site_settings WHERE key='raid-series336:'||json_extract(h.fields,'$[1]'))
       HAVING COUNT(*)=1) series
  FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
    LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by
  WHERE e.id=?1 AND ${guildScope})
 SELECT event.*,r.value seriesRaw,CASE WHEN json_valid(v.value) AND json_extract(v.value,'$.status')='active'
   THEN json_extract(v.value,'$.publication.seal') END publication
 FROM event LEFT JOIN site_settings v ON v.key='raid-series336:'||event.series
 LEFT JOIN site_settings r ON r.key='${seriesKey}'||event.series`;

async function post(env:Env,s:Snapshot):Promise<Forum|null>{
  if(!s.signup||s.closed||s.status!=='scheduled'||s.ends!==s.starts_at+s.duration_min*60||!s.birth||
     !Number.isSafeInteger(s.version)||!snow343(s.actor))return null;
  try{
    const q=JSON.parse(s.signup) as Forum;
    if(!q||q.revision!==s.revision||q.starts!==s.starts_at||q.retain!==s.retain||!idOk(q.nonce)||
       !Number.isSafeInteger(q.due)||q.due<=0||q.due>s.starts_at-300||!await forumApproval349(env,s,q))return null;
    if(q.state==='posted'&&q.due<=now()&&snow343(q.threadId)&&q.threadId===q.messageId)return q;
    if(q.state==='queued'&&(q.calendar417===true?s.starts_at>now():q.due>now()-1800)&&q.threadId===undefined&&q.messageId===undefined&&
       (q.series===undefined||q.series===s.series&&q.seal===s.publication))return q;
  }catch{/* No unsigned fallback. */}
  return null;
}
// The start-time redaction changes the signed presentation on the original
// post. Only carry forward an archive consent that authenticates the same
// event, author, revision, title, time, nonce and original publication rule.
// post() has already verified the current closed receipt independently.
async function samePost382(env:Env,s:Snapshot,q:Forum,target:string){
  if(target===q.proof)return true;
  if(q.state!=='posted'||q.display375!=='closed')return false;
  return await forumApproval349(env,s,{...q,display375:'open',proof:target})||
    await forumApproval349(env,s,{...q,display375:undefined,proof:target});
}
async function context(env:Env,s:Snapshot){
  const key=dateKey+s.id,series=seriesKey+s.series;
  const q=await post(env,s),date=await parse(env,key,s.dateRaw);
  // A broken or expired parent denies inheritance, but must never override
  // a separately approved single occurrence or stop its cancellation.
  const rule=await parse(env,series,s.seriesRaw).catch(()=>null);
  const linked=idOk(s.series)&&typeof s.publication==='string'&&/^[\w-]{43}$/.test(s.publication);
  const seriesOn=linked&&rule?.mode==='armed'&&rule.target===s.publication&&rule.authority===await tag(env,s,series);
  const inherit=seriesOn&&q&&q.series===s.series&&q.seal===s.publication&&q.due>rule.at&&
    s.ends+60*rule.minutes<rule.retain?rule:null;
  const active=date?.mode==='armed'&&q&&(!date.thread||date.thread===q.threadId)&&
    date.due===s.ends+60*date.minutes&&date.authority===await tag(env,s,key)&&await samePost382(env,s,q,date.target);
  return {q,key,series,date,rule,linked,seriesOn,active,inherit};
}

async function organizer(env:Env,id:string){
  return deliveryOrganizer350(env,id,guild);
}

const refresh={label:'Check archive status',value:'view'};
const stamp=(seconds:number)=>new Date(seconds*1000).toISOString().replace('T',' ').slice(0,16)+' UTC';
const impact='Archives only the original Olympus thread in #raid-signups. No lock, deletion or change to replies. A new message can reopen it.';
const timing='First available check after the deadline, normally within five minutes. Discord may archive a quiet thread earlier.';

export async function archiveSummary350(env:Env,id:string,raw:string|null,end:number){
  const date=await parse(env,dateKey+id,raw);
  if(!date)return 'No date override. Check inherited rules in Archive signup thread.';
  if(date.mode!=='armed')return messages[date.mode];
  return date.due===end+60*date.minutes?'Requested for '+stamp(date.due)+'. Check delivery under Archive signup thread.':
    'Schedule moved. Review the deadline under Archive signup thread.';
}

export async function archive349(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==guild||!idOk(e.id)||value!=='form'&&Object.keys(fields).length)throw changed();
  const [row]=await guildActorBatch219(env,a,[env.DB.prepare(source).bind(e.id)]);
  const s=row?.results[0] as Snapshot|undefined;
  if(!s||s.actor!==a.id||s.revision!==e.revision||s.birth!==a.birth||s.generation!==a.generation||s.version!==a.version)throw changed();
  const {q,key,series,date,rule,linked,seriesOn,active,inherit}=await context(env,s);
  const lines=[impact,timing],actions:NonNullable<OpsView343['actions']>=[];
  const isEnabled=enabled(env);
  if(!isEnabled)lines.push('Discord delivery is off. You may still cancel an existing timer.');
  if(date&&date.mode!=='armed')lines.push(messages[date.mode]);
  if(date?.mode==='armed'&&!active)lines.push(messages.changed);
  const timer=active?date:!date?inherit:null;
  if(timer)lines.push((date?'This date':'From series')+' · '+format(timer.minutes)+' · '+stamp(s.ends+timer.minutes*60));
  if(!q)lines.push(s.signup?'No current signed signup post. Check Signup post for an edit, failed delivery or changed authorization.':
    'Use Signup post to schedule an Olympus thread for this date first. Raid-Helper threads stay untouched.');
  else if(q.state==='queued')lines.push('Waiting for confirmed publication of this date’s signup post.');
  else if(q.roster382||q.copy388||q.refreshPending)lines.push('Olympus will clear the signup card before archiving. If it stays open after the deadline, check the original thread and bot permissions.');
  if(seriesOn&&rule)lines.push('Series · '+format(rule.minutes)+' · ends '+stamp(rule.retain)+'. Per-date choices take precedence.');
  else if(rule?.mode==='armed'||s.seriesRaw!==null&&!rule)lines.push('Series held. Review the current Recurring signup posts rule and authorize archival again.');
  else if(!linked)lines.push('For future dates, first enable Recurring signup posts on a guild series.');
  const suggestion=(await policy354(env)).policy.archive;
  const choices=(group:string,name:string)=>{
    if(!times.includes(suggestion))actions.push({value:group+suggestion,label:name+' · '+format(suggestion)+' · suggested'});
    for(const m of times)actions.push({value:group+m,label:name+' · '+format(m)+(suggestion===m?' · suggested':'')});
  };
  if(!date||!terminal(date)){
    if(q&&isEnabled)choices('date','This date');
    if(date?.mode==='armed'||!date&&inherit)actions.push({value:'dateoff',label:'Skip this date'});
  }
  if(linked&&isEnabled)choices('series','Future series posts');
  if(rule?.mode==='armed')actions.push({value:'seriesoff',label:'Stop series archival'});
  if(value==='form'){
    if(!/^(date|series)$/.test(fields.group??'')||!/^(0|[1-9][0-9]{0,4})$/.test(fields.delay??''))throw changed();
    value=fields.group!+fields.delay!;
  }
  if(value==='view')return {title,lines,actions,form:actions.some(x=>/^(date|series)0$/.test(x.value)),links:q?.threadId?[{label:'Original thread',
    url:'https://discord.com/channels/'+guild+'/'+q.threadId+'/'+q.threadId}]:undefined};
  const [op,time,proof,...more]=value.split(':');
  const custom=/^(date|series)(0|[1-9][0-9]{0,4})$/.exec(op!);
  if(custom&&!actions.some(x=>x.value===op)&&validDelay354(Number(custom[2]))&&actions.some(x=>x.value===custom[1]+'0')){
    actions.push({value:op!,label:(custom[1]==='date'?'This date':'Future series posts')+' · '+format(Number(custom[2]))});
  }
  const action=actions.find(x=>x.value===op);
  if(!action||more.length)throw changed();
  const batch=op.startsWith('series'),off=op.endsWith('off'),minutes=off?0:Number(op.slice(batch?6:4));
  const target=batch?series:key,due=batch||off?0:s.ends+60*minutes;
  if(!off&&!batch&&due>=s.retain)throw new OpsInput343('The archive delay must end before this raid expires.');
  const intent=(until:number)=>JSON.stringify([s.id,s.revision,s.actor,s.birth,s.version,s.generation,s.series,s.publication,
    s.signup,s.dateRaw,s.seriesRaw,s.ends,op,until]);
  if(time===undefined){
    const until=now()+180;
    const summary=off?(batch?'Stop inherited timers, including already posted dates. Individual timers remain.':
      'Do not archive this date. This choice overrides the series.'):
      batch?'Applies for 365 days to automatic posts due after confirmation under this posting rule. Replacing it clears earlier inherited timers.':
      'Archive deadline · '+stamp(due)+(due<=now()?' · already due, at the next check.':'.');
    return {title,lines:[action.label,summary,impact,timing,'An operation already in flight may finish.'],
      actions:[{label:'Confirm · '+action.label,value:[op,until,await sign(env.COOKIE_SECRET,'raid-archive-confirm349',intent(until))].join(':')},refresh]};
  }
  const until=Number(time);
  if(!proof||!/^\d{10}$/.test(time)||until<=now()||
     !await verify(env.COOKIE_SECRET,'raid-archive-confirm349',intent(until),proof))throw changed();
  if(!off&&!await organizer(env,a.id))throw changed();
  const at=now(),retain=batch?at+365*86400:s.retain;
  const plan:Rule={mode:off?'off':'armed',minutes,at,due,retain,nonce:randomToken(),authority:await tag(env,s,target),
    target:off?'':batch?s.publication!:q!.proof,...(!batch&&!off&&q?.threadId?{thread:q.threadId}:{})};
  const [saved]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?2,?3,unixepoch() FROM (${source}) src WHERE src.actor=?4 AND src.revision=?5 AND src.ends=?6 AND src.signup IS ?7
      AND src.dateRaw IS ?8 AND src.seriesRaw IS ?9 AND src.series IS ?10 AND src.publication IS ?11 AND unixepoch()<?12
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at,updated_by=NULL`)
    .bind(s.id,target,await encode(env,target,plan),a.id,s.revision,s.ends,s.signup,s.dateRaw,s.seriesRaw,s.series,s.publication,until)]);
  if(saved?.meta.changes!==1)throw changed();
  return {title,lines:['Saved · '+action.label,off?'No post was modified. An operation already in flight may finish.':timing],actions:[refresh]};
}

// Never consume the one-shot archive claim while a roster still needs to
// be removed or a lost edit needs readback. Exclude these rows before LIMIT
// so a locked thread cannot hold up other dates.
const awaitingClear382=(raw:string)=>`(json_type(${raw},'$.roster382') IS NOT NULL
   OR json_type(${raw},'$.copy388') IS NOT NULL
   OR json_type(${raw},'$.refreshPending') IS NOT NULL
   OR COALESCE(json_extract(${raw},'$.refreshAfter'),0)>unixepoch())`;
// This predicate is part of the signed scheduler's existing site_settings
// hint. A series never walks a Discord forum. Only a posted signed occurrence
// with the same active publication rule can become a candidate.
const automatic=`site_settings.key GLOB 'raid-forum342:*' AND CASE WHEN json_valid(site_settings.value) THEN
  json_extract(site_settings.value,'$.state')='posted' AND json_extract(site_settings.value,'$.series') IS NOT NULL
  AND NOT ${awaitingClear382('site_settings.value')}
  AND NOT EXISTS(SELECT 1 FROM site_settings d WHERE d.key='${dateKey}'||substr(site_settings.key,length('raid-forum342:')+1))
  AND EXISTS(SELECT 1 FROM site_settings r JOIN community_events e ON e.id=substr(site_settings.key,length('raid-forum342:')+1)
    JOIN site_users u ON u.discord_id=e.created_by
    JOIN site_settings p ON p.key='raid-series336:'||json_extract(site_settings.value,'$.series')
    WHERE r.key='${seriesKey}'||json_extract(site_settings.value,'$.series')
      AND ${guildScope}
      AND CASE WHEN json_valid(r.value) AND json_valid(p.value) THEN
        json_extract(r.value,'$.mode')='armed' AND json_extract(p.value,'$.status')='active'
        AND json_extract(r.value,'$.target')=json_extract(p.value,'$.publication.seal')
        AND json_extract(r.value,'$.target')=json_extract(site_settings.value,'$.seal')
        AND json_extract(r.value,'$.at')<json_extract(site_settings.value,'$.due')
        AND json_extract(r.value,'$.retain')>unixepoch() AND e.retain_until>unixepoch()
        AND e.ends_at+60*json_extract(r.value,'$.minutes')<=unixepoch() END) END`;
export const archiveDue349=`(key GLOB '${dateKey}*' AND CASE WHEN json_valid(value) THEN
  json_extract(value,'$.mode')='armed' AND json_extract(value,'$.retain')>unixepoch()
  AND json_extract(value,'$.due')<=unixepoch()
  AND NOT EXISTS(SELECT 1 FROM site_settings f WHERE f.key='raid-forum342:'||substr(site_settings.key,length('${dateKey}')+1)
    AND CASE WHEN json_valid(f.value) THEN ${awaitingClear382('f.value')} END) END) OR (${automatic})`;

// Signed receipt plus a final, fresh account/consent read. Claim exactly one
// occurrence before any Discord write. Ambiguous results stay terminal.
export async function advanceArchive349(env:Env){
  if(!enabled(env))return 'disabled';
  const row=await env.DB.prepare(`SELECT key,value FROM site_settings WHERE ${archiveDue349} ORDER BY updated_at,key LIMIT 1`)
    .first<{key:string;value:string}>();
  if(!row)return 'idle';
  const manual=row.key.startsWith(dateKey),id=row.key.slice(manual?dateKey.length:'raid-forum342:'.length);
  const db=env.DB,key=dateKey+id;
  const s=idOk(id)?await db.prepare(source).bind(id).first<Snapshot>():null;
  if(s&&(manual?s.dateRaw:s.signup)!==row.value)return 'raced';
  const ctx=s?await context(env,s).catch(()=>null):null;
  const rule=manual?ctx?.active&&ctx.date:ctx?.inherit,q=ctx?.q;
  if(q&&(q.roster382||q.copy388||q.refreshPending||(q.refreshAfter??0)>now()))return 'raced';
  const prior=manual?row.value:null;
  // A date claim is also a tombstone against a second pass via series
  // inheritance. Recheck that the series authorization is unchanged at claim.
  const cas=async(raw:string,expected:string|null)=>{
    const saved=expected!==null?await db.prepare('UPDATE site_settings SET value=?,updated_at=unixepoch() WHERE key=? AND value=?')
      .bind(raw,key,expected).run():
      await db.prepare(`INSERT INTO site_settings(key,value,updated_at)
        SELECT ?2,?3,unixepoch() FROM (${source}) src WHERE src.dateRaw IS NULL
          AND src.signup=?4 AND src.seriesRaw IS ?5 AND src.publication IS ?6 ON CONFLICT DO NOTHING`)
        .bind(id,key,raw,row.value,s?.seriesRaw??null,s?.publication??null).run();
    return saved.meta.changes===1;
  };
  if(!s||!rule||q?.state!=='posted'||!q.threadId||s.ends+rule.minutes*60>now()){
    const held=await encode(env,key,{mode:'changed',minutes:0,at:now(),due:0,nonce:randomToken(),
      authority:'',target:'',retain:s?.retain??now()+86400});
    return await cas(held,prior)?'changed':'raced';
  }
  const job:Rule={mode:'claimed',minutes:rule.minutes,at:now(),due:s.ends+rule.minutes*60,retain:s.retain,
    nonce:randomToken(),authority:rule.authority,target:q.proof,thread:q.threadId};
  const pending=await encode(env,key,job);
  if(!await cas(pending,prior))return 'raced';
  const current=async()=>{
    if(!enabled(env)||!await organizer(env,s.actor))return false;
    const member=discordMemberFenceSql(4,s.generation,s.birth);
    const fresh=await db.prepare(`SELECT 1 FROM (${source}) src
      WHERE src.dateRaw=?2 AND src.signup=?3 AND src.actor=?4 AND src.version=?5 AND src.revision=?6
      AND src.ends=?7 AND src.starts_at=?8 AND src.title=?9 AND src.duration_min=?10 AND src.retain=?11
      AND src.status='scheduled' AND src.closed=0 AND unixepoch()>=?12
      AND (?13=1 OR (src.seriesRaw=?14 AND src.publication=?15 AND src.series=?16))
      AND ${member} AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?4 AND status='member' AND verified_at IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key=?17 AND retain_until>unixepoch())`)
      .bind(id,pending,s.signup,s.actor,s.version,s.revision,s.ends,s.starts_at,s.title,s.duration_min,s.retain,job.due,
        manual?1:0,s.seriesRaw,s.publication,s.series,await privacySubjectKey(env,s.actor)).first();
    return !!fresh;
  };
  const verified=await current().catch(()=>null);
  const mode:ArchiveResult349=verified===null?'read':!verified?'access':
    await sendArchive349(env,{event:s,thread:q.threadId,actor:s.actor},current);
  return await cas(await encode(env,key,{...job,mode}),pending)?mode:'raced';
}
