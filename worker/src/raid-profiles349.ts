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
import {signupLead332,scheduledCutoff341} from './raid-signup-deadline332';
import {checkedSeatPolicy335,seatPolicyLabel335,type SeatPolicy335} from './raid-seat-policy335';
import {parseTargets333} from './raid-signup-details333';
import {currentEmoji338,formSql338,readForm338,type Form338} from './raid-signup-form-data338';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {exportSetup350,importSetup350} from './raid-profile-file350';

export type ProfileSetup349={
  title:string; details:string; minutes:number; capacity:number|null; lead:number; composition:string;
  roleTargets:{tank:number;healer:number;damage:number}|null; signupForm:Form338|null; seatPolicy:SeatPolicy335|null;
};
type Setup=ProfileSetup349;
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
  ['details','Optional guild notes · use - to clear',500,false]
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
  const account=new TextEncoder().encode(JSON.stringify(['raid-profile349',a.guild,a.id,a.birth,a.generation]));
  const prefix='raid-tools343:profile349:'+b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',account)))+':';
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
      'This creates one guild calendar event. It sends no post, reminder or invitation.']:
      [(saved?'Replace '+saved.record.name+' in slot '+n:'Save slot '+n)+' for one year. No raid is created.'];
    return {title:'Review · '+label,lines:[...info,...description(draft),'Only your latest preview can be confirmed. Expires '+utc(expiry)+'.'],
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
    return {title:'Scheduled guild raid',lines:[safeDiscordText219(event.title,160)+' · '+utc(event.starts_at),
      'Find it in the calendar or choose Open event by ID from /raid hub. No signup post or reminder was sent.'],copy:event.id,actions:[back]};
  }catch{
    throw new OpsInput343('Creation could not be confirmed. Check /raid list for the same title and start before scheduling again.');
  }
}
