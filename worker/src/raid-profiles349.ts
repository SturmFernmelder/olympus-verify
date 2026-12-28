import type {Env} from './env';
import {now} from './db';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {parseField} from './community-events';
import {secondsToIso} from './community-time';
import {b64u,sign,verify} from './site-core';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {createCalendar219,type CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {safeDiscordText219} from './guild-utilities219';
import {weeklyRaidStarts316} from './raid-team-calendar316';
import {canonicalZone316} from './raid-team-times316';
import {effective348} from './raid-preferences348';
import {localLabel380} from './raid-zones380';
import {signupLead332,scheduledCutoff341} from './raid-signup-deadline332';
import {checkedSeatPolicy335,seatPolicyLabel335,type SeatPolicy335} from './raid-seat-policy335';
import {parseTargets333} from './raid-signup-details333';
import {currentEmoji338,formSql338,readForm338,type Form338} from './raid-signup-form-data338';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {readRaidTemplate340} from './raid-extra330';
import {presetSlots340} from './raid-web-presets340';
import {publicRaid417} from './raid-forum342';
import {exportSetup350,importSetup350} from './raid-profile-file350';

export type ProfileSetup349={
  title:string; details:string; minutes:number; capacity:number|null; lead:number; composition:string;
  roleTargets:{tank:number;healer:number;damage:number}|null; signupForm:Form338|null; seatPolicy:SeatPolicy335|null;
};
type Setup=ProfileSetup349;
function requirePublicDetails417(setup:Setup) {
  if(!publicRaid417(setup.title))return;
  if(!setup.capacity)throw new OpsInput343('Use a setup with 1–100 roster seats, or set cap in Quick raid creator.');
  if(!setup.details.trim())throw new OpsInput343('Add public raid notes before scheduling. In Quick raid creator, enter | then your notes after the title.');
}
type Stored={number:number;name:string;setup:Setup;starts:number|null;nonce:string;retain:number};
type Entry={raw:string;record:Stored};
const title='Creation profiles';
const stale=()=>new OpsInput343('The profile, raid or preview changed. Open Creation profiles and review again.');
const back={label:'My profiles',value:'view'};
const open=(n:number)=>({label:'View profile '+n,value:'show:'+n});
const rules='Provide a profile name to save this raid’s setup, or a start time to schedule a raid from a saved profile. Use one of those fields, never both.';
const instructions='For a raid, enter a date, 24-hour time and zone, e.g. 2027-01-08 20:00 America/Chicago. Use UTC for a universal time.';
export const profilesForm349:OpsForm343={title:'Save or schedule from profile',fields:[
  ['slot','Profile number · 1–10',2,true],
  ['name','Save setup · private profile name',32,false],
  ['start','Schedule · YYYY-MM-DD HH:mm Area/City',81,false],
  ['title','Optional guild raid title override',80,false],
  ['details','Public raid notes · use - to clear',500,false]
]};
export const profileFileForm350:OpsForm343={title:'Preview profile import',fields:[
  ['slot','Destination profile number · 1–10',2,true],
  ['name','Your private profile name',32,true],
  ['file','Olympus raid profile JSON',3900,true]
]};

// Never retain the old raid notes, URLs, participant references, destination,
// permissions, series, signup answers or temporary access in a new setup.
const unsafe=/[@<>`\p{Cs}\u202a-\u202e\u2066-\u2069]|https?:|discord\.gg|www\.|\d{10}|[a-zA-Z0-9_\-]{28}|\b(?:token|password|passphrase|secret|credential|api key)\b/iu;
// Discord also turns bare domains into links. Check a normalized copy only,
// preserving the actual text, Unicode icons, 20:30 times and p.m. notation.
function privateText(text:string){
  const value=text.normalize('NFKC').replace(/\p{Cf}/gu,'').replace(/[\u3002\uff61]/gu,'.');
  return unsafe.test(text)||unsafe.test(value)||
    /:\/\/|(?:^|[\s(\[])\/\/\S|\b(?:mailto|ftps?|file|javascript|discord|tel):|\bdata:\S|\/api\/webhooks?\//iu.test(value)||
    /[\p{L}\p{N}]\.(?:\p{L}{2,63}|xn--[a-z0-9-]{2,59})(?![\p{L}\p{N}-])|\b(?:\d{1,3}\.){3}\d{1,3}\b/iu.test(value)||
    /\b(?:(?:api|access|auth|refresh|bot|client)[\s_-]*(?:keys?|tokens?|secret)|authorization|bearer\s+\S+|(?:gh[pousr]|github_pat|sk_live)_\w+)\b/iu.test(value);
}
function checkSetup(s:Setup):Setup{
  try{
    const title=parseField('title',s.title,now()) as string,details=parseField('details',s.details,now()) as string;
    const minutes=parseField('durationMin',s.minutes,now()) as number;
    const capacity=parseField('capacity',s.capacity,now()) as number|null;
    const t=parseField('roleTargets',s.roleTargets,now()) as Setup['roleTargets'];
    if(t&&capacity!==null&&t.tank+t.healer+t.damage>capacity)throw stale();
    if(typeof s.composition!=='string'||s.composition.length>600||!Number.isSafeInteger(s.lead))throw stale();
    const targets=s.composition?parseTargets333(s.composition,capacity):[];
    const signupForm=s.signupForm===null?null:readForm338(s.signupForm);
    if([title,details,...(signupForm?.questions??[])].some(privateText))
      throw new OpsInput343('Use public raid text. Remove links, mentions, IDs and credentials from the title, notes and questions.');
    return {title,details,minutes,capacity,roleTargets:t,lead:signupLead332(String(s.lead)),
      composition:targets.map(t=>t.cls+(t.spec?'/'+t.spec:'')+'='+t.seats).join('\n'),
      signupForm,seatPolicy:s.seatPolicy===null?null:checkedSeatPolicy335(s.seatPolicy)};
  }catch(error){
    if(error instanceof OpsInput343)throw error;
    throw new OpsInput343('Check the public title, notes, signup deadline, seat limits and targets for this setup.');
  }
}

async function sourceSetup(env:Env,a:GuildActor219,e:CalendarEvent219,fields:Record<string,string>){
  const [source]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.title,e.duration_min minutes,e.capacity,e.role_targets,
    e.starts_at-${scheduledCutoff341()} delta,${formSql338('e.id')} form,
    (SELECT CASE COUNT(*) WHEN 0 THEN NULL WHEN 1 THEN json_extract(fields,'$[1]') ELSE 'invalid' END FROM community_event_changes
      WHERE event_id=e.id AND json_extract(fields,'$[0]')='seatPolicy335') policy,
    (SELECT CASE COUNT(*) WHEN 0 THEN '' WHEN 1 THEN json_extract(fields,'$[1]') ELSE 'invalid' END FROM community_event_changes
      WHERE event_id=e.id AND json_extract(fields,'$[0]')='compositionTargets333') composition
    FROM community_events e WHERE e.id=?1 AND e.created_by=?2 AND e.revision=?3 AND e.status='scheduled'
      AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
      AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()`).bind(e.id,a.id,e.revision)]);
  const v=source?.results[0] as {title:string;minutes:number;capacity:number|null;role_targets:string|null;
    form:string|null;policy:string|null;delta:number;composition:string}|undefined;
  if(!v||v.policy==='invalid'||v.form==='invalid')throw stale();
  return checkSetup({title:fields.title||v.title,details:fields.details==='-'?'':fields.details!,minutes:v.minutes,
    capacity:v.capacity,lead:v.delta/60,composition:v.composition,roleTargets:v.role_targets===null?null:JSON.parse(v.role_targets),
    seatPolicy:v.policy===null?null:JSON.parse(v.policy),signupForm:v.form===null?null:JSON.parse(v.form)});
}
function clock(input:string,lead:number){
  const parts=/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}) (\S+)$/.exec(input);
  if(!parts)throw new OpsInput343(instructions);
  try{
    const at=weeklyRaidStarts316(parts[1]+'T'+parts[2],canonicalZone316(parts[3]!),1)[0]!;
    if(at-60*lead<=now())throw new OpsInput343('Choose a later date. The saved signup deadline must still be in the future.');
    parseField('startsAt',secondsToIso(at),now());
    return at;
  }catch(error){
    if(error instanceof OpsInput343)throw error;
    throw new OpsInput343('Choose a real, unambiguous local time within a year. '+instructions);
  }
}
const utc=(s:number)=>secondsToIso(s).slice(0,16).replace('T',' ')+' UTC';
async function available(env:Env,s:Setup){
  if(!s.signupForm)return;
  try{await currentEmoji338(env,s.signupForm,true);}
  catch{throw new OpsInput343('A signup icon is unavailable. Save a setup with current Forever or Unicode emoji.');}
}

function description(p:Stored){
  const s=p.setup,t=s.roleTargets;
  const lines=['Profile '+p.number+' · '+p.name,'Raid · '+safeDiscordText219(s.title,160),
    s.minutes+' minutes · '+(s.capacity===null?'No cap':s.capacity+(s.capacity===1?' seat':' seats'))+
      ' · Signups close '+(s.lead?s.lead+(s.lead===1?' minute before':' minutes before'):'at')+' the start',
    t?t.tank+(t.tank===1?' tank · ':' tanks · ')+t.healer+(t.healer===1?' healer · ':' healers · ')+t.damage+' damage':'No role targets',
    s.seatPolicy?'Automatic seating · '+seatPolicyLabel335(s.seatPolicy):'Manual seating'];
  if(s.composition)lines.push('Class goals · '+s.composition.replaceAll('\n',' · '));
  if(s.signupForm?.questions.length)lines.push('Questions · '+s.signupForm.questions.map(q=>safeDiscordText219(q,90)).join(' · '));
  if(s.signupForm&&Object.keys(s.signupForm.emoji).length)lines.push('Icons · '+Object.entries(s.signupForm.emoji).map(([k,v])=>k+' '+v).join(' · '));
  lines.push(s.details?'Guild notes · '+safeDiscordText219(s.details,1000):'No guild notes');
  return lines;
}

const validName=(s:string)=>typeof s==='string'&&s.length<=32&&/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .'-]*$/u.test(s)&&!unsafe.test(s);
const validSlot=(s:string)=>/^(?:[1-9]|10)$/.test(s);
const gate=`${qualifiesSql('?1')} AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?1 AND status='member' AND verified_at IS NOT NULL)
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=?2)
  AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?2 AND e.revision=?3 AND e.created_by=?1
  AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch())`;

/** One private preview per account and ten independent saved slots. A session
 * change, a later preview, or replacement of that exact slot invalidates the
 * confirmation. Never treat a slot number alone as authority to mutate. */
export function profiles349(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>){
  return profileOperation(env,a,e,value,fields,false);
}
export function profileFile350(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>){
  return profileOperation(env,a,e,value,fields,true);
}
async function profileOperation(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>,file:boolean):Promise<OpsView343>{
  if(a.guild!==OLYMPUS_FOREVER_ID||!validForeverInstall(env)||!communityFeatures(env).has('events')||
    !e.own||e.status!=='scheduled'||!await guildStaffNow219(env,a))
    throw new OpsInput343('Open one of your own guild raids as a current Forever organizer.');
  const prefix=await profilePrefix(a);
  const draftKey=prefix+'0',args=[a.id,e.id,e.revision] as const;
  const [access,rows]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT 1 WHERE ${gate}`).bind(...args),
    env.DB.prepare(`SELECT key,value FROM site_settings WHERE updated_by=?1 AND ${gate} AND key GLOB ?4 ORDER BY key LIMIT 12`)
      .bind(...args,prefix+'*')]);
  if(!access?.results.length)throw stale();
  const live=new Map<number,Entry>(),prior=new Map<number,string>();
  for(const row of rows!.results as {key:string;value:string}[]){
    const suffix=row.key.slice(prefix.length);
    if(suffix!=='0'&&!validSlot(suffix))throw stale();
    const number=Number(suffix),record=JSON.parse(row.value) as Stored;
    prior.set(number,row.value);
    if(!Number.isSafeInteger(record.retain))throw stale();
    if(record.retain<=now())continue;
    if(!validName(record.name)||!validSlot(String(record.number))||number&&record.number!==number||number&&record.starts!==null)
      throw stale();
    live.set(number,{raw:row.value,record});
  }
  if(value==='view'){
    const lines=file?['Choose a saved setup to export, or preview an Olympus profile file for one of your ten private slots.',
      'Check the title, notes and questions for private details before sharing. The file leaves out your profile name, raid date, participants and permissions.']:
      [rules,instructions,'Use a public title and notes. Old notes, signups, pauses and posting rules stay with the original raid.',
       'To share a setup or load a file, choose Import or export a raid profile in Raid operations.'];
    const actions=[];
    for(let i=1;i<=10;i++){
      const entry=live.get(i);
      if(!entry)continue;
      const p=entry.record;
      lines.push(i+' · '+p.name+' · '+p.setup.minutes+' min · '+(p.setup.capacity??'no cap'));
      actions.push(file?{label:'Export '+i+' · '+p.name,value:'export:'+i}:{label:'Open '+i+' · '+p.name,value:'show:'+i});
    }
    if(!actions.length)lines.push(file?'No saved profiles yet. Load a file here or save a setup in Creation profiles.':
      'All ten profiles are empty. Use the form and enter a number and a name to save your first setup.');
    return {title,lines,actions,form:true};
  }
  const [op,key,until,mac,...extra]=value.split(':');
  const numberText=value==='form'?fields.slot!:key!;
  if(!validSlot(numberText))throw new OpsInput343('Choose a profile number from 1 to 10.');
  const n=Number(numberText),saved=live.get(n),recordKey=prefix+n,old=prior.get(n)??null;
  const purpose=file?'raid-profile-import350':'raid-profile-preview349';
  const intent=(kind:string,expiry:number,raw:string)=>JSON.stringify([kind,recordKey,a.version,e.id,e.revision,expiry,old,raw]);
  const signature=(kind:string,expiry:number,raw:string)=>sign(env.COOKIE_SECRET,purpose,intent(kind,expiry,raw));
  const confirmed=(verb:string,raw:string)=>!!until&&/^\d{10}$/.test(until)&&+until>now()&&!extra.length&&
    !!mac&&/^[\w-]{42}[AEIMQUYcgkosw048]$/.test(mac)&&verify(env.COOKIE_SECRET,purpose,intent(verb,+until,raw),mac);
  const expiry=Math.min(a.deadline,now()+180);
  if(file){
    if(saved&&value==='export:'+n){
      const copy=await exportSetup350(env,checkSetup(saved.record.setup));
      return {title:'Export profile '+n,copy,actions:[back],lines:[
        'Copy just the JSON. Review the title, notes and questions before sharing. Each organizer saves a separate copy.']};
    }
    if(value!=='form'&&op!=='save')throw stale();
  }
  if(saved&&value==='show:'+n){
    const p=saved.record;
    return {title,lines:[...description(p),'Expires '+utc(p.retain)+'. '+rules,instructions],
      actions:[{label:'Review deletion',value:'remove:'+n},back],form:true};
  }
  if(saved&&value==='remove:'+n){
    return {title:'Delete a creation profile?',lines:['Delete '+saved.record.name+' from slot '+n+'? Existing events, replies and series stay in place.'],
      actions:[{label:'Delete this profile',value:'delete:'+n+':'+expiry+':'+await signature('delete',expiry,'')},open(n)]};
  }
  if(saved&&op==='delete'&&await confirmed('delete','')){
    const [deleted]=await guildActorBatch219(env,a,[env.DB.prepare(`DELETE FROM site_settings WHERE updated_by=?1 AND key=?4
        AND value=?5 AND ?6>unixepoch() AND ${gate}`).bind(...args,recordKey,saved.raw,Number(until)),
      env.DB.prepare("DELETE FROM site_settings WHERE key=?1 AND updated_by=?2 AND json_extract(value,'$.number')=?3 AND changes()=1")
        .bind(draftKey,a.id,n)]);
    if(deleted?.meta.changes!==1)throw stale();
    return {title,lines:['Deleted profile '+n+'. Existing raids are unchanged.'],actions:[back]};
  }
  if(value==='form'){
    if(!!fields.name===!!fields.start)throw new OpsInput343(rules);
    if(fields.name&&(!validName(fields.name)||privateText(fields.name)))throw new OpsInput343('Use a short, private profile name without links, mentions or credentials.');
    if(fields.start&&!saved)throw new OpsInput343('Profile '+n+' is empty. Enter a name instead of a date to save this setup first.');
    const schedule=!!fields.start;
    const previous=saved?.record.setup;
    const setup=file?await importSetup350(env,fields.file!,checkSetup):
      schedule?checkSetup({...previous!,title:fields.title||previous!.title,details:fields.details==='-'?'':fields.details||previous!.details}):
      await sourceSetup(env,a,e,fields);
    const starts=schedule?clock(fields.start!,setup.lead):null;
    if(starts)requirePublicDetails417(setup);
    if(!file)await available(env,setup);
    const draft:Stored={number:n,name:fields.name||saved!.record.name,setup,starts,retain:expiry,nonce:randomToken()};
    const raw=JSON.stringify(draft);
    const [written]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
      SELECT ?4,?5,?1,unixepoch() WHERE ?6>unixepoch() AND ${gate}
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by=?1`)
      .bind(...args,draftKey,raw,expiry)]);
    if(written?.meta.changes!==1)throw stale();
    const verb=starts?'schedule':'save',label=starts?'Create this guild raid':(saved?'Replace':'Save')+' profile '+n;
    const info=starts?['Starts '+fields.start+' · '+utc(starts),'Signups close '+utc(starts-setup.lead*60)+'.',
      publicRaidNotice]:
      [(saved?'Replace '+saved.record.name+' in slot '+n:'Save slot '+n)+' for one year. No raid is created.'];
    return {title:'Review · '+label,discordStarts:starts??undefined,lines:[...info,...description(draft),'Only your latest preview can be confirmed. Expires '+utc(expiry)+'.'],
      actions:[{label,value:verb+':'+n+':'+expiry+':'+await signature(verb,expiry,raw)},back]};
  }

  const draft=live.get(0);
  if(!draft||draft.record.number!==n||Number(until)!==draft.record.retain||
    op!==(draft.record.starts===null?'save':'schedule')||!await confirmed(op,draft.raw))throw stale();
  const setup=checkSetup(draft.record.setup);
  await available(env,setup);
  if(op==='save'){
    if(privateText(draft.record.name))throw stale();
    const stored={...draft.record,setup,retain:now()+365*86400,nonce:randomToken()};
    const [write]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
      SELECT ?4,?5,?1,unixepoch() WHERE ${gate} AND ?6>unixepoch()
        AND EXISTS(SELECT 1 FROM site_settings WHERE key=?7 AND updated_by=?1 AND value=?8)
        AND (SELECT value FROM site_settings WHERE key=?4) IS ?9
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by=?1 AND site_settings.value=?9`)
      .bind(...args,recordKey,JSON.stringify(stored),Number(until),draftKey,draft.raw,old),
      env.DB.prepare('DELETE FROM site_settings WHERE key=? AND updated_by=? AND value=? AND changes()=1').bind(draftKey,a.id,draft.raw)]);
    if(write?.meta.changes!==1)throw stale();
    if(file)return {title,lines:['Imported profile '+n+' · '+stored.name+'. Open Creation profiles to choose a date. No raid was created or posted.'],actions:[back]};
    return {title,lines:['Saved profile '+n+' · '+stored.name+'. Enter its number and a start time in the form to schedule a raid.',instructions],
      actions:[open(n),back],form:true};
  }
  if(!saved||!draft.record.starts)throw stale();
  try{
    const event=await createCalendar219(env,a,{...setup,starts:secondsToIso(draft.record.starts)},{source:{
      profile:recordKey,saved:saved.raw,draftKey,draft:draft.raw,number:n,anchor:e.id,revision:e.revision,
      lead:setup.lead,composition:setup.composition}});
    return {title:'Scheduled guild raid',discordStarts:event.starts_at,lines:[safeDiscordText219(event.title,160)+' · '+utc(event.starts_at),
      'Find it in the calendar or choose Open event by ID from /raid hub. Public raids post automatically.'],copy:event.id,actions:[back]};
  }catch{
    throw new OpsInput343('Creation could not be confirmed. Check /raid list for the same title and start before scheduling again.');
  }
}

async function profilePrefix(a:GuildActor219){
  const account=new TextEncoder().encode(JSON.stringify(['raid-profile349',a.guild,a.id,a.birth,a.generation]));
  return 'raid-tools343:profile349:'+b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',account)))+':';
}

import {quickLines403,quickStarter403} from './raid-templates403';
export const quickForm354:OpsForm343={title:'Preview a raid setup',fields:[
  ['line','Raid command or OLY2 form',850,true]
]};
const publicRaidNotice='Public raids show your Discord name and raid notes in Discord Events, open a thread in #raid-signups and alert everyone once in #raid-announcements.';
const quickTitle='Quick raid creator';
const choices=[...presetSlots340,'blank'] as const;
const instructions354=[
  'Enter date, local time and zone followed by optional flags. Separate the title and public notes with |.',
  'Example · 2027-01-08 20:00 America/Chicago min=120 cap=10 roles=2/2/6 lead=30 | Temple | Bring elixirs',
  'Add slot=1 through 10 for a private profile or slot=farm, pickup or progression for a shared template. No slot starts blank. Roles are tank/healer/damage. Lead is minutes before the raid.',
  'For a separate field on each line, select an OLY2 starter. Set goals by class or specialization, for example goals=warrior=2, priest/holy=1. Public raids require notes and roster seats.',
  'Open a starter below for an editable example. Use Advanced templates to change shared starters. No event or post is created by a preview.'
];
const quickInvalid=()=>new OpsInput343('Check the date and use each supported option once. Add | then a public title. Check the current slot and capacity.');
function readQuick(text:string){
  const {line,goals}=quickLines403(text);
  const [command,title,details,...extra]=line.split('|').map(v=>v.trim());
  if(extra.length||!title||title.length>80||(details?.length??0)>500||/[\r\n]/.test(line))throw quickInvalid();
  const [date,time,zone,...flags]=command!.split(/\s+/);
  const options=new Map<string,string>();
  for(const flag of flags){
    const [name,v,...rest]=flag.split('=');
    if(!name||!v||rest.length||options.has(name)||
      !(name==='slot'?validSlot(v)||choices.some(k=>k===v):name==='roles'?/^\d{1,3}\/\d{1,3}\/\d{1,3}$/.test(v):
        ['min','cap','lead'].includes(name)&&/^\d{1,5}$/.test(v)))throw quickInvalid();
    options.set(name,v);
  }
  const slot=options.get('slot')??'blank';
  const index=choices.findIndex(k=>k===slot),number=index===-1?Number(slot):11+index;
  if(!zone)throw quickInvalid();
  return {number,title,goals,details:details??'',options,start:[date,time,zone].join(' ')};
}

// The roster menu exposes the current three shared slots plus the organizer's
// private setups. No selector grants access or stores reusable provider tokens.
export async function quick354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(a.guild!==OLYMPUS_FOREVER_ID||!validForeverInstall(env)||!communityFeatures(env).has('events')||
     !e.own||e.status!=='scheduled'||!await guildStaffNow219(env,a))throw stale();
  const prefix=await profilePrefix(a),draftKey=prefix+'0',args=[a.id,e.id,e.revision] as const;
  const [access,rows]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 WHERE '+gate).bind(...args),
    env.DB.prepare('SELECT key,value FROM site_settings WHERE updated_by=?1 AND key GLOB ?2 LIMIT 12').bind(a.id,prefix+'*')]);
  if(!access?.results.length)throw stale();
  type Option={name:string;key:string;raw:string;setup:Setup};
  const options=new Map<number,Option>();
  // Shared templates accept questions that private creation profiles cannot
  // store. Omit only that starter. Reads, actor checks and D1 errors still fail
  // closed, and a request naming an omitted slot cannot fall back to blank.
  const offer=(n:number,entry:Option)=>{
    try{options.set(n,{...entry,setup:checkSetup(entry.setup)});}
    catch(error){if(!(error instanceof OpsInput343))throw error;}
  };
  let draft:string|undefined;
  for(const {key,value:raw} of rows!.results as {key:string;value:string}[]){
    const entry=JSON.parse(raw) as Stored;
    if(!Number.isSafeInteger(entry.retain)||entry.retain<=now())continue;
    if(key===draftKey){draft=raw;continue;}
    if(validSlot(String(entry.number))&&key===prefix+entry.number&&validName(entry.name)&&entry.starts===null)
      offer(entry.number,{name:entry.name,key,raw,setup:entry.setup});
  }
  const base:Setup={title:'Guild raid',details:'',minutes:180,capacity:40,lead:0,composition:'',roleTargets:null,signupForm:null,seatPolicy:null};
  for(const [i,slot] of presetSlots340.entries()){
    const entry=await readRaidTemplate340(env,a,slot);
    if(entry.raw&&entry.settings)offer(11+i,{name:slot+' v'+entry.revision,key:'raid-signup-template330:'+a.guild+':'+slot,
      raw:entry.raw,setup:{...base,...entry.settings}});
  }
  options.set(14,{name:'Blank raid',key:draftKey,raw:'',setup:base});
  const back={label:'Quick raid creator',value:'view'};
  const choice=(n:number)=>choices[n-11]??String(n);
  if(value==='view'){
    const actions=Array.from(options,([n,s])=>({label:choice(n)+' · '+s.name,value:'start:'+n}));
    actions.push(...[40,20,10].map(n=>({label:'OLY2 form · '+n+' players',value:'v2:'+n})));
    return {title:quickTitle,lines:instructions354,form:true,actions};
  }
  if(/^v2:(10|20|40)$/.test(value)){
    const zone=(await effective348(env,a)).zone;
    return {title:'Edit an OLY2 starter',form:true,actions:[back],
      lines:['Paste the form into the raid setup field. Enter local time in the named zone. Edit or delete optional lines before previewing.',
       'Roles are tanks/healers/damage. Lead sets the signup deadline in minutes before the raid. Add slot=farm, progression, pickup or 1–10 to start from a template.'],
      copy:quickStarter403(localLabel380(Math.max(e.starts_at,now())+7*86400,zone),zone,Number(value.slice(3)))};
  }
  const [verb,index,proof,...extra]=value.split(':');
  const request=value==='form'?readQuick(fields.line!):null;
  const n=request?.number??Number(index),source=options.get(n);
  if(!source)throw quickInvalid();
  const setup=source.setup;
  if(value==='start:'+n){
    const zone=(await effective348(env,a)).zone;
    return {title:quickTitle,lines:[...instructions354,source.name+' · '+setup.minutes+' min · '+(setup.capacity??'no cap')],
      copy:localLabel380(Math.max(e.starts_at,now())+7*86400,zone)+' '+zone+' slot='+choice(n)+' | '+setup.title,actions:[back],form:true};
  }
  const signQuick=(raw:string)=>sign(env.COOKIE_SECRET,'raid-quick354',JSON.stringify([a.guild,a.birth,a.generation,a.version,...args,n,source.key,source.raw,raw]));
  if(request){
    const f=request.options,roles=f.get('roles')?.split('/').map(Number);
    const data=checkSetup({...setup,title:request.title,details:request.details,minutes:Number(f.get('min')??setup.minutes),
      composition:request.goals??setup.composition,capacity:f.has('cap')?Number(f.get('cap'))||null:setup.capacity,lead:Number(f.get('lead')??setup.lead),
      roleTargets:roles?{tank:roles[0]!,healer:roles[1]!,damage:roles[2]!}:setup.roleTargets});
    const starts=clock(request.start,data.lead),retain=Math.min(now()+180,a.deadline);
    requirePublicDetails417(data);
    await available(env,data);
    // A shared or empty starter still uses just the one private preview slot.
    const record:Stored={number:n>10?1:n,name:'Quick raid',setup:data,starts,retain,nonce:randomToken()};
    const raw=JSON.stringify(record);
    const [write]=await guildActorBatch219(env,a,[env.DB.prepare('INSERT INTO site_settings(key,value,updated_by,updated_at) '+
      'SELECT ?4,?5,?1,unixepoch() WHERE ?6>unixepoch() AND '+gate+
      ' ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by=?1')
      .bind(...args,draftKey,raw,retain)]);
    if(write?.meta.changes!==1)throw stale();
    return {title:'Review one new guild raid',discordStarts:starts,lines:[source.name+' · '+request.start+' · '+utc(starts),
      'Signups close '+utc(starts-60*data.lead),...description(record).slice(1),
      publicRaidNotice,'No existing response, series, post or reminder is copied. Confirm only your latest preview within three minutes.'],
      actions:[{label:'Create one guild raid',value:'create:'+n+':'+await signQuick(raw)},back]};
  }
  if(verb!=='create'||extra.length||!draft||!proof||proof!==await signQuick(draft))throw stale();
  const record=JSON.parse(draft) as Stored,data=checkSetup(record.setup);
  if(!record.starts||record.starts-data.lead*60<=now()||record.retain<=now())throw stale();
  await available(env,data);
  try{
    const event=await createCalendar219(env,a,{...data,starts:secondsToIso(record.starts)},{source:{
      profile:source.key,saved:source.raw||draft,draftKey,draft,number:n,anchor:e.id,revision:e.revision,
      lead:data.lead,composition:data.composition,shared:choices[n-11]}});
    return {title:'Scheduled guild raid',discordStarts:event.starts_at,lines:[safeDiscordText219(event.title,160)+' · '+utc(event.starts_at),
      'Open this calendar event by ID. Public raids post automatically.'],copy:event.id,actions:[back]};
  }catch{throw new OpsInput343('Check /raid list for this title and time before trying again. The raid could not be confirmed.');}
}
