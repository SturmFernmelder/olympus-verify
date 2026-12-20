import {discordDate397} from './raid-server-time394';
/** .356 keeps one creator-owned copy for a future guild date. Only a private,
 * opted-in request can select a note, using the reply at the time of the read. */
import type {Env} from './env';
import {now} from './db';
import {randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {guildActorBatch219,guildOrganizerMemberNow219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {eventParticipantSql226} from './guild-event-owner226';
import {sign} from './site-core';
import {siteMemberLink} from './site-return';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const prefix='raid-tools343:inbox356:';
const held=()=>new OpsInput343('Reopen a current upcoming guild raid. Check your access, preferences and the latest preview.');
const home={label:'My raid inbox',value:'view'},back={label:'Show current notes',value:'view'};
const keys=['welcome','signed','unsigned'] as const;
const labels={welcome:'Welcome',signed:'Yes or Tentative',unsigned:'No reply yet'};
type Notes=Record<typeof keys[number],string>;
type Preferences={enabledUntil:number;creation:'discord'|'web';creationUntil:number};
export const notesForm356:OpsForm343={title:'Preview raid notes',fields:[
  ['welcome','Welcome · all opted-in readers',240,false],
  ['signed','Signed up · Yes or Tentative',240,false],
  ['unsigned','Unsigned · no reply yet',240,false]
]};
const date=(e:CalendarEvent219)=>'Raid · '+discordDate397(e.starts_at);
const stamp=(a:GuildActor219,e:CalendarEvent219)=>[a.guild,a.id,a.birth,a.generation,a.version,e.id,e.revision,e.starts_at,e.created_at];
function identity(env:Env,a:GuildActor219){
  const account=JSON.stringify([a.guild,a.id,a.birth,a.generation]);
  const domain='raid-inbox356';
  return sign(env.COOKIE_SECRET,domain,account);
}
const scope=(env:Env)=>`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.created_at=?4
  AND e.status='scheduled' AND e.starts_at>unixepoch() AND e.retain_until>unixepoch()
  AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
  AND ${eventParticipantSql226(env,'?5')}`;
function args(a:GuildActor219,e:CalendarEvent219){
  if(a.guild!==OLYMPUS_FOREVER_ID||e.status!=='scheduled'||e.starts_at<=now()||e.retain_until<=now())throw held();
  return [e.id,e.revision,e.starts_at,e.created_at,a.id] as const;
}

// A plain, single line on both surfaces. Reject links and mention syntax even
// after compatibility folding. Don't echo rejected text in an error response.
function plain(s:string){
  if(typeof s!=='string'||s.length>240||!/^[\p{L}\p{M}\p{N} .,!?()'’“”:%+–—-]*$/u.test(s)||
     /[^\p{L}\p{M}\p{N} .,!?()'’“”:%+–—-]|[\p{L}\p{N}]\.[\p{L}\p{N}]|\d{10}|[a-z0-9-]{28}|\b(?:token|password|secret|credential|api key|bearer)\b|\b(?:https?|mailto|discord|tel):/iu.test(s.normalize('NFKC')))
    throw new OpsInput343('Use short, single-line raid instructions. Omit names, links, IDs, credentials, mentions and formatting.');
  return s;
}
const describe=(n:Notes)=>keys.map(k=>labels[k]+' · '+(plain(n[k])||'No note'));
const audience='Welcome goes to opted-in readers. A current Yes or Tentative gets the signed note. Only someone who has never replied gets the unsigned note. Withdrawals and earlier start times get neither.';

export async function notes356(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
  const params=args(a,e),title='Welcome & RSVP notes';
  if(!await guildStaffNow219(env,a))throw held();
  const owned=scope(env)+' AND e.created_by=?5',key=prefix+'date:'+e.id,draft=prefix+'draft:'+await identity(env,a);
  const [found]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT
    (SELECT value FROM site_settings WHERE key=?6 AND updated_by=?5) raw,
    (SELECT value FROM site_settings WHERE key=?7 AND updated_by=?5) stage,e.retain_until retain
    FROM community_events e WHERE ${owned}`).bind(...params,key,draft)]);
  const row=found?.results[0] as {raw:string|null;stage:string|null;retain:number}|undefined;
  if(!row)throw held();
  const {raw,stage}=row,old=JSON.parse(raw??'null');
  const current:Notes=old?.kind==='notes'&&old.eventId===e.id&&old.retain>now()&&old.revision===e.revision&&old.starts===e.starts_at&&
    old.created===e.created_at&&old.birth===a.birth&&old.generation===a.generation
    ?{welcome:old.welcome,signed:old.signed,unsigned:old.unsigned}:{welcome:'',signed:'',unsigned:''};
  const resets=keys.filter(k=>current[k]).map(k=>({label:'Review reset · '+labels[k],value:'reset:'+k}));
  if(value==='view')return {title,form:true,lines:[date(e),...describe(current),audience,
    'Leave a field blank to keep its note. Use a reset below to remove one. Edits to the raid retire these notes.',
    'Use raid instructions only. No personal details. No messages, pings or automatic signups.'],
    actions:resets.length?[...resets,{label:'Review reset of all notes',value:'reset:all'}]:[]};

  const proof=(text:Notes,nonce:string,until:number)=>sign(env.COOKIE_SECRET,'raid-notes356',
    JSON.stringify([...stamp(a,e),raw,text,nonce,until]));
  const save=value.startsWith('apply:');
  const nonce=randomToken();
  let next={...current},until=Math.min(a.deadline,e.starts_at,row.retain,now()+180);
  if(save){
    const v=JSON.parse(stage??'null');
    if(!v||v.kind!=='draft'||value!=='apply:'+v.nonce||!Number.isSafeInteger(v.retain)||v.retain<=now()||v.retain>until)throw held();
    next={welcome:plain(v.welcome),signed:plain(v.signed),unsigned:plain(v.unsigned)};
    until=v.retain;
    if(v.mac!==await proof(next,v.nonce,until))throw held();
  }else if(value==='form'){
    for(const k of keys)if(f[k])next[k]=plain(f[k]);
  }else{
    if(!resets.some(r=>r.value===value)&&value!=='reset:all')throw held();
    for(const k of keys)if(value==='reset:all'||value==='reset:'+k)next[k]='';
  }
  if(keys.every(k=>current[k]===next[k]))throw new OpsInput343('Enter at least one changed note or choose a reset.');
  const any=keys.some(k=>next[k]),expires=Math.min(row.retain,e.starts_at);
  const data={eventId:e.id,revision:e.revision,starts:e.starts_at,created:e.created_at,...next,nonce,
    ...(save?{kind:'notes',birth:a.birth,generation:a.generation,retain:any?expires:Math.min(expires,now()+181)}:
      {kind:'draft',retain:until,mac:await proof(next,nonce,until)})};
  // One pending preview per creator. Both values are compared in the write
  // so an older confirmation cannot revive text another tab has removed.
  const write=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?10,?11,?5,unixepoch() FROM community_events e WHERE ${owned}
      AND unixepoch()<?12 AND e.retain_until=?13
      AND (SELECT value FROM site_settings WHERE key=?6) IS ?7
      AND (SELECT value FROM site_settings WHERE key=?8) IS ?9
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by=?5`)
    .bind(...params,key,raw,draft,stage,save?key:draft,JSON.stringify(data),until,row.retain);
  const [result]=await guildActorBatch219(env,a,[write,...(save?[env.DB.prepare(
    'DELETE FROM site_settings WHERE changes()=1 AND key=? AND value=? AND updated_by=?').bind(draft,stage,a.id)]:[])]);
  if(result?.meta.changes!==1)throw held();
  if(save)return {title,lines:[date(e),any?'Saved for this raid only.':'All notes cleared.','Nobody was contacted.',...describe(next)],actions:[back]};
  return {title,lines:[date(e),'Review the complete set for this raid',...describe(next),audience,
    'Readers must open My raid inbox. No contact or roster changes. This review expires <t:'+until+':R>.'],
    actions:[{label:any?'Save notes for this raid':'Clear all notes',value:'apply:'+nonce},back]};
}

export async function inbox356(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  const params=args(a,e),title=home.label,key=prefix+'prefs:'+await identity(env,a);
  const [found]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT CASE WHEN NOT EXISTS(
      SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
      AND ${eventParticipantSql226(env,'e.created_by')} THEN e.created_by END issuer,
    (SELECT value FROM site_settings WHERE key=?6 AND updated_by=?5) raw FROM community_events e WHERE ${scope(env)}`)
    .bind(...params,key)]);
  const row=found?.results[0] as {issuer:string|null;raw:string|null}|undefined;
  if(!row)throw held();
  const {raw,issuer}=row;
  const p:Preferences=raw===null?{enabledUntil:0,creation:'discord',creationUntil:0}:JSON.parse(raw);
  if(!Number.isSafeInteger(p?.enabledUntil)||!Number.isSafeInteger(p.creationUntil)||!['discord','web'].includes(p.creation))throw held();
  const enabled=p.enabledUntil>now(),web=p.creationUntil>now()&&p.creation==='web';
  const issue=async(action:string,until=Math.min(now()+180,a.deadline,e.starts_at))=>
    action+':'+until+':'+await sign(env.COOKIE_SECRET,'raid-inbox-action356',JSON.stringify([...stamp(a,e),raw,action,until]));
  const staff=(value==='view'||value==='guide'||/^(web|discord):/.test(value))&&await guildStaffNow219(env,a);
  if(value==='view'||value==='guide'){
    if(value==='guide'&&(!staff||web))throw held();
    const lines=[date(e),enabled?'Inbox on until <t:'+p.enabledUntil+':D>. Choose Read to check this raid.':'Inbox off. Opt in to read organizer notes on request for one year.',
      'This preference covers your Forever raids. It sends no DMs, pings or reminders. You can turn it off here.'];
    const actions=[{label:enabled?'Turn off my inbox':'Turn on my inbox for one year',value:await issue(enabled?'off':'on')}];
    if(enabled)actions.unshift({label:'Read notes for this raid',value:await issue('read')});
    if(staff){
      lines.push('Your creation shortcut · '+(web?'signed-in website planner. Choose Schedule a raid there.':'private Discord form in /raid hub. Choose Schedule a raid.'),
        'This shortcut lasts one year. For public raids, everyone in Olympus Forever can see your Discord display name and full preparation notes in Discord Events.');
      if(!web)actions.push({label:'How to use the private form',value:'guide'});
      actions.push({label:web?'Prefer private Discord form':'Prefer signed-in website planner',value:await issue(web?'discord':'web')});
      if(value==='guide')lines.push('Search for your city or time zone, select it and choose Use zone. Enter your local date and time, title, duration and optional roster size and notes. Check the Discord time before choosing Confirm raid.');
    }
    return {title,lines,actions,...(staff&&web?{links:[{label:'Open raid planner',url:siteMemberLink(destination(env)!.host,'community/raid-planner')}]}:{})};
  }
  const [cmd,stampText]=value.split(':'),until=Number(stampText);
  if(!cmd||!Number.isSafeInteger(until)||until<=now()||until>Math.min(now()+180,a.deadline,e.starts_at)||value!==await issue(cmd,until))throw held();
  if(cmd==='read'){
    if(!enabled||!issuer||!await guildOrganizerMemberNow219(env,issuer,a.guild))throw held();
    // No recipient table. Recheck consent, both accounts, publication and
    // current RSVP together, after the live organizer check. Only the matching
    // text leaves D1, even when an RSVP changes while this menu is open.
    const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT json_extract(n.value,'$.welcome') welcome,
      CASE WHEN s.discord_id IS NULL THEN json_extract(n.value,'$.unsigned')
        WHEN s.status IN ('yes','tentative') AND s.rsvp_starts_at=e.starts_at THEN json_extract(n.value,'$.signed') END note
      FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
      LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
      JOIN site_settings c ON c.key=?6 AND c.updated_by=?5 AND c.value=?7 AND json_extract(c.value,'$.enabledUntil')>unixepoch()
      LEFT JOIN site_settings n ON n.key=?8 AND n.updated_by=e.created_by AND json_extract(n.value,'$.kind')='notes'
        AND json_extract(n.value,'$.birth')=u.account_incarnation AND json_extract(n.value,'$.generation') IS p.generation
        AND json_extract(n.value,'$.eventId')=e.id AND json_extract(n.value,'$.revision')=e.revision
        AND json_extract(n.value,'$.starts')=e.starts_at
        AND json_extract(n.value,'$.created')=e.created_at AND json_extract(n.value,'$.retain')>unixepoch()
      LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?5
      WHERE ${scope(env)} AND e.created_by=?9 AND unixepoch()<?10 AND ${eventParticipantSql226(env,'u.discord_id')}
        AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')`)
      .bind(...params,key,raw,prefix+'date:'+e.id,issuer,until)]);
    const v=result?.results[0] as {welcome:string|null;note:string|null}|undefined;
    if(!v)throw held();
    const lines=[date(e)];
    if(v.welcome)lines.push('Welcome · '+plain(v.welcome));
    if(v.note)lines.push('Organizer note · '+plain(v.note));
    if(lines.length===1)lines.push('No notes for you on this date.');
    return {title,lines,actions:[home]};
  }
  const next={...p,kind:'preferences',nonce:randomToken()},year=now()+365*86400;
  if(cmd==='on'&&!enabled||cmd==='off'&&enabled)next.enabledUntil=cmd==='on'?year:0;
  else if(staff&&(cmd==='web'&&!web||cmd==='discord'&&web)){next.creation=cmd;next.creationUntil=year;}
  else throw held();
  const data=JSON.stringify({...next,retain:Math.max(next.enabledUntil,next.creationUntil,now()+181)});
  const [saved]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?6,?8,?5,unixepoch() FROM community_events e WHERE ${scope(env)} AND unixepoch()<?9
      AND (SELECT value FROM site_settings WHERE key=?6) IS ?7
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by=?5`)
    .bind(...params,key,raw,data,until)]);
  if(saved?.meta.changes!==1)throw held();
  return inbox356(env,a,e,'view');
}
