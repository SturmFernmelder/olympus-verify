import {continueApplication417} from './raid-application417';
import {discordDate397} from './raid-server-time394';
/** Personal labels for organizing the roster. A label never changes the
 * underlying class, role, seat policy, attendance or a character proof. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {rsvpCalendar219} from './guild-calendar219';
import {now} from './db';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {guildActorBatch219,guildOrganizerMemberNow219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {specs333,classes333,change333} from './raid-signup-details333';
import {cutoffSql332} from './raid-signup-deadline332';
import {eventParticipantSql226,eventParticipantNameSql226} from './guild-event-owner226';
import {dateOptions355,prefix355} from './raid-options355';
import {labelFence354,currentShare354,type LabelProof354} from './raid-category-authority354';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {b64u,sign} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const categoriesForm354:OpsForm343={title:'Preview roster categories',fields:[
  ['text','One title or category per line',1500,true]
]};
type Rule={alias?:string;cls?:string;spec?:string;role?:string};
type Row={preference?:string|null;cls:string|null;spec:string|null;role:string|null};
type Category={label:string;rules:Rule[]};
type Dictionary={title:string;groups:Category[]};
type Display=[id:string,revision:number,start:number];
type Design={nonce?:string;display?:Display[];document:string;gallery:string[];draft?:string;until?:number};
const title='Roster categories';
const bad=()=>new OpsInput343('Use Title = heading and up to 16 unique labels. Add class, class/spec or role/tank, role/healer role/melee, role/ranged or role/damage selectors. See the example for combinations.');
const stale=()=>new OpsInput343('The raid or your saved settings changed. Reopen this tool as the organizer.');
const example=['Title = Progression crew','🛡 Front line = warrior/protection, paladin/protection, druid/feral-combat+tank',
  'Clerics = priest/holy, paladin/holy, priest/discipline, priest/shadow','Spell damage = mage, warlock, priest/shadow','Support = role/healer'].join('\n');
const instruction=['Name your own groups, one per line. The first match sets sort order. Overlapping categories can each count a raider.',
  'Rename each choice with an optional alias, for example Torch > mage/fire+damage. Raiders see its original mapping before confirming.',
  'Use class, class/spec, role/melee, role/ranged, role/healer or class/spec+tank. Unspecified damage only matches role/damage. Combine alternatives with commas. Order groups by moving lines.',
  'Offer two or three specs of the same class so players can choose backups. Only the primary spec affects seating.',
  'Labels stay private by default. To offer them to raiders, save the list and review sharing on a specific date. Editing the list stops sharing on every date.'];
const starters403={
  crew:['Title = Core roster','🛡 Tanks = Shield > role/tank','Healing = Medic > role/healer','Attack = Frontliner > role/melee, Marksman > role/ranged, Flexible > role/damage'],
  specs:['Title = Class choices','Shapeshifters = Bear > druid/feral-combat+tank, Tree > druid/restoration+healer',
    'Spell damage = Torch > mage/fire+damage, Ice > mage/frost+damage','Support = Cleric > priest/holy+healer, Light > paladin/holy+healer'],
  classes:['Title = Raid classes',...classes333.map(c=>c[0]!.toUpperCase()+c.slice(1)+' = '+c)]
};
function safeName403(name:string,max:number){
 if(name.length>max||!/^(\p{Extended_Pictographic}\uFE0F? )?[\p{L}\p{N}][\p{L}\p{N}\p{M} '&-]*$/u.test(name)||
   /\d{9}|[A-Za-z0-9]{25}|\b(?:token|key|secret|password|bearer)\b/iu.test(name))throw bad();
 return name;
}
const role=(s:string)=>/^(?:tank|healer|damage|melee|ranged)$/.test(s);
function rule(text:string):Rule{
 const [first,second,...rest]=text.split('>').map(v=>v.trim());
 if(rest.length||second==='')throw bad();
 const alias=second?safeName403(first!,24):undefined;
 const input=(second??first!).replace(/\s+/g,'').toLowerCase();
 if(input.startsWith('role/')&&role(input.slice(5)))return {alias,role:input.slice(5)};
 const v=/^([a-z]+)(?:\/([a-z-]+))?(?:\+([a-z]+))?$/.exec(input);
 if(!v||!classes333.includes(v[1]!)||v[2]&&!specs333(v[1]!)!.some(s=>s.key===v[2])||v[3]&&!role(v[3]))throw bad();
 return {alias,cls:v[1],spec:v[2],role:v[3]};
}
export function dictionary354(document:string):Dictionary{
 const result:Dictionary={title:'',groups:[]};
 if(!document)return result;
 if(typeof document!=='string'||document.length>1500)throw bad();
 const names=new Set<string>();
 for(const line of document.split(/\r?\n/)){
   if(!line.trim())continue;
   const [label,input,...rest]=line.split('=').map(v=>v.trim());
   if(!label||!input||rest.length||names.has(label.toLowerCase()))throw bad();
   names.add(label.toLowerCase());
   const isTitle=label.toLowerCase()==='title',name=isTitle?input:label;
   safeName403(name,isTitle?50:24);
   if(isTitle){result.title=name;continue;}
   const rules=input.split(',').map(rule);
   const aliases=rules.flatMap(r=>r.alias?[r.alias.toLowerCase()]:[]);
   if(new Set(aliases).size!==aliases.length||rules.length>12||result.groups.length>=16)throw bad();
   result.groups.push({label,rules});
 }
 return result;
}
function roleMatch403(role:string|undefined,actual:string|null,preference?:string|null){
 if(role==='ranged'||role==='melee')return actual==='damage'&&preference===role;
 return !role||role===actual;
}
export function matches354(group:Category,x:Row){
 return group.rules.some(r=>(!r.cls||r.cls===x.cls)&&(!r.spec||r.spec===x.spec)&&roleMatch403(r.role,x.role,x.preference));
}

const gate="e.id=?1 AND e.revision=?2 AND e.created_by=?3 AND e.status='scheduled' AND e.retain_until>unixepoch() "+
 "AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id) "+
 "AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?3 AND status='member' AND verified_at IS NOT NULL) AND "+qualifiesSql('?3');
async function personalKey354(guild:string,id:string,birth:string,generation:string|null){
 const bytes=new TextEncoder().encode(JSON.stringify([guild,id,birth,generation]));
 return 'raid-tools343:designer354:'+b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
}
export async function design354(env:Env,a:GuildActor219,e:CalendarEvent219){
 if(a.guild!==OLYMPUS_FOREVER_ID||!validForeverInstall(env)||!communityFeatures(env).has('events')||!e.own||e.status!=='scheduled')throw stale();
 const key=await personalKey354(a.guild,a.id,a.birth,a.generation);
 const args=[e.id,e.revision,a.id,key] as const;
 const [read]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT (SELECT value FROM site_settings WHERE key=?4 AND updated_by=?3) raw FROM community_events e WHERE '+gate).bind(...args)]);
 const row=read?.results[0] as {raw:string|null}|undefined;
 if(!row)throw stale();
 const raw=row.raw,prior=JSON.parse(raw??'null');
 const data:Design=prior&&Number.isSafeInteger(prior.retain)&&prior.retain>now()?prior:{document:'',gallery:[]};
 const dictionary=dictionary354(data.document);
 if(!Array.isArray(data.gallery)||data.gallery.length>8||data.gallery.some(c=>typeof c!=='string'||c.length>32))throw stale();
 const proof=(action:string,until:number)=>sign(env.COOKIE_SECRET,'raid-design354',JSON.stringify([...args,a.version,raw,action,until]));
 const token=async(action:string)=>{
   const until=Math.min(a.deadline,now()+180);
   return [action,until,await proof(action,until)].join(':');
 };
 const save=async(next:Design,control?:string)=>{
   let until=Math.min(a.deadline,now()+180);
   if(control){
     const [verb,time,mac,...extra]=control.split(':');
     if(!verb||!time||extra.length||!/^\d{10}$/.test(time)||+time>until||mac!==await proof(verb,+time))throw stale();
     until=+time;
   }
   if(until<=now()||!await guildStaffNow219(env,a))throw stale();
   const stored=JSON.stringify({document:next.document,display:next.display?.filter(d=>d[2]>now()),gallery:next.gallery,draft:next.draft,until:next.until,nonce:randomToken(),retain:now()+365*86400});
   const [write]=await guildActorBatch219(env,a,[env.DB.prepare('INSERT INTO site_settings(key,value,updated_by,updated_at) '+
     'SELECT ?4,?5,?3,unixepoch() FROM community_events e WHERE '+gate+' AND ?6>unixepoch() AND (SELECT value FROM site_settings WHERE key=?4) IS ?7 '+
     'ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.value=?7 AND site_settings.updated_by=?3')
     .bind(...args,stored,until,raw)]);
   if(write?.meta.changes!==1)throw stale();
 };
 return {data,dictionary,token,save};
}
const back={label:'Back to my categories',value:'view'};
export async function categories354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
 if(!await guildStaffNow219(env,a))throw stale();
 const current=await design354(env,a,e);
 const {data}=current;
 const display=(data.display??[]).filter(d=>d[2]>now());
 const shared=display.some(([id,rev,start])=>id===e.id&&rev===e.revision&&start===e.starts_at);
 const other=display.filter(([id])=>id!==e.id);
 const offer=!!current.dictionary.groups.length&&e.starts_at>now();
 const toggle=shared?'hide':'share';
 if(value==='sharing'&&offer){
   const actions=[back];
   if(shared||other.length<8)actions.unshift({label:shared?'Stop sharing on this date':'Share labels on this date',value:await current.token(toggle)});
   return {title:'Review signup labels',lines:[
     'For '+discordDate397(e.starts_at)+' only. The calendar title, event details, signups and seats stay unchanged.',
     shared?'Stop showing these choices to raiders on this date.':other.length>=8?'Eight dates already use this list. Stop sharing on another date first.':
      'All guild raid participants can see this heading, these group names and their class, spec or role mappings in Signup by category. Remove private information before sharing.',
     'Any edit to the list stops sharing everywhere. Event edits require fresh approval.'],copy:data.document,actions};
 }
 if(value.startsWith(toggle+':')&&offer&&(shared||other.length<8)){
   if(!shared)other.push([e.id,e.revision,e.starts_at]);
   await current.save({...data,display:other},value);
   return {title,lines:[shared?'Labels hidden for this date.':'Signup by category is available on this date. Each player chooses their own reply.'],actions:[back]};
 }
 if(/^flex:\d{1,2}$/.test(value)&&shared){
   const page=Number(value.slice(5));
   if(page>19)throw stale();
   const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${eventParticipantNameSql226(env,'viewer')} player,
     d.class_name cls,d.spec spec,json_extract(v.value,'$.extras') extras
     FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
     JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=s.discord_id
     JOIN site_users viewer ON viewer.discord_id=s.discord_id
     JOIN site_settings v ON v.updated_by=s.discord_id AND v.key GLOB 'raid-tools343:spec355:'||e.id||':*'
     JOIN site_settings z ON z.key=?4 AND z.updated_by=e.created_by
     LEFT JOIN site_settings adv ON adv.key='raid-tools343:advanced355:'||e.id AND adv.updated_by IS NULL
     WHERE ${gate} AND ${eventParticipantSql226(env,'s.discord_id')}
       AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
       AND s.rsvp_starts_at=e.starts_at AND s.status IN ('yes','tentative')
       AND json_extract(v.value,'$.revision')=e.revision AND json_extract(v.value,'$.starts')=e.starts_at
       AND json_extract(v.value,'$.sr')=s.revision AND json_extract(v.value,'$.dr')=d.revision
       AND json_extract(v.value,'$.cls')=d.class_name AND json_extract(v.value,'$.spec')=d.spec
       AND json_extract(v.value,'$.retain')>unixepoch() AND json_array_length(v.value,'$.extras')>0
       AND json_extract(v.value,'$.share')=json_extract(z.value,'$.nonce')
       AND json_extract(v.value,'$.options') IS json_extract(adv.value,'$.nonce')
       AND json_extract(z.value,'$.nonce')=?5 AND json_extract(z.value,'$.retain')>unixepoch()
       AND EXISTS(SELECT 1 FROM json_each(z.value,'$.display') row WHERE json_extract(row.value,'$[0]')=e.id
          AND json_extract(row.value,'$[1]')=e.revision AND json_extract(row.value,'$[2]')=e.starts_at)
     ORDER BY player,s.discord_id LIMIT 11 OFFSET ?6`)
     .bind(e.id,e.revision,a.id,await personalKey354(a.guild,a.id,a.birth,a.generation),data.nonce,page*10)]);
   const found=rows!.results as {player:string;cls:string;spec:string;extras:string}[];
   return {title:'Additional specs',lines:['Primary first. Only the primary affects seating.',
      ...found.slice(0,10).map(x=>x.player.replace(/[^\p{L}\p{N} ._-]/gu,' ').slice(0,45)+' · '+x.cls+'/'+x.spec+' → '+JSON.parse(x.extras).join(', ')),
      ...(!found.length?['No additional choices on this page.']:[])],
      actions:[...(page?[{label:'Previous',value:'flex:'+(page-1)}]:[]),...(found.length>10&&page<19?[{label:'Next',value:'flex:'+(page+1)}]:[]),back]};
 }
 if(value==='view'){
   const actions=[{label:'Show class and spec keys',value:'keys'},{label:'Show example',value:'example'}];
   for(const k of Object.keys(starters403))actions.push({label:'Preview starter · '+k,value:'starter:'+k});
   if(shared)actions.push({label:'Review additional specs',value:'flex:0'});
   if(offer)actions.push({label:shared?'Review hiding signup labels':'Review sharing signup labels',value:'sharing'});
   if(data.document)actions.push({label:'Review reset',value:'reset'});
   for(const [index,g] of current.dictionary.groups.entries())actions.push({label:'Remove '+g.label,value:await current.token('drop'+index)});
   return {title,lines:instruction,actions,copy:data.document||example,form:true};
 }
 if(value==='keys')return {title,lines:classes333.map(c=>c+' · '+specs333(c)!.map(s=>s.key).join(', ')),actions:[back],form:true};
 if(value==='example')return {title,lines:instruction,copy:example,actions:[back],form:true};
 const starter=Object.entries(starters403).find(([k])=>value==='starter:'+k)?.[1];
 if(starter||value==='form'||value==='reset'||/^drop\d+:/.test(value)){
   let draft=starter?starter.join('\n'):value==='form'?fields.text!:'';
   if(value.startsWith('drop')){
     const label=current.dictionary.groups[Number(value.slice(4).split(':')[0])]?.label;
     if(!label)throw stale();
     draft=data.document.split(/\r?\n/).filter(v=>v.split('=')[0]!.trim()!==label).join('\n').trim();
   }
   const next=dictionary354(draft);
   if(draft===data.document)return {title,lines:['These settings already match.'],actions:[back]};
   const until=Math.min(a.deadline,now()+180);
   await current.save({...data,draft,until},value.startsWith('drop')?value:undefined);
   const preview=await design354(env,a,e);
   if(preview.data.draft!==draft||preview.data.until!==until||preview.data.document!==data.document)throw stale();
   return {title,lines:[draft?'Replace your categories with '+next.groups.length+' groups.':'Clear your custom groups and heading.',
      'Saving this version stops sharing on all dates. Existing responses stay intact. Confirm within three minutes.'],copy:draft,
     actions:[{label:'Confirm my categories',value:await preview.token('apply')},back]};
 }
 if(value.startsWith('apply:')&&typeof data.draft==='string'&&data.until&&data.until>now()){
   dictionary354(data.draft);
   await current.save({document:data.draft,gallery:data.gallery},value);
   return {title,lines:['Saved. Open Roster explorer to filter signups or Raid card designer to add your categories.'],actions:[back]};
 }
 throw stale();
}

// Only explicitly shared labels can reach another account. The organizer's
// draft and saved layouts never enter the response. These are display choices:
// confirmation submits one ordinary, canonical operation on the caller's seat.
type Available={preference:string|null;issuer:string;birth:string;generation:string|null;key:string;document:string;nonce:string;
  advanced:string|null;backup:string|null;status:string|null;role:string|null;start:number|null;sr:number|null;dr:number;cls:string|null;spec:string|null};
const reopen={label:'View signup categories',value:'view'};
const invalidChoice=()=>new OpsInput343('Reopen Signup by category to check the latest date, labels and your signup.');
const choices=['tank','healer','melee','ranged'];
const canonical=(p:string)=>p==='melee'||p==='ranged'?'damage':p;
const nameOf=(r:Rule)=>(r.alias?r.alias+' · ':'')+[r.cls,r.spec,r.role].filter(Boolean).join(' / ');
export async function signupLabels354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||!communityFeatures(env).has('events'))throw invalidChoice();
 const flexKey='raid-tools343:spec355:'+e.id+':'+await sign(env.COOKIE_SECRET,'spec355',JSON.stringify([a.id,a.birth,a.generation]));
 const read=async()=>{
 const [found]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.created_by issuer,u.account_incarnation birth,p.generation,z.key,
   json_extract(z.value,'$.document') document,json_extract(z.value,'$.nonce') nonce,
   (SELECT value FROM site_settings WHERE key=?5 AND updated_by=?3) backup,
   (SELECT value FROM site_settings WHERE key=?6 AND updated_by IS NULL) advanced,
   s.status,s.raid_role role,CASE WHEN s.raid_role='damage' THEN ${rsvpPreferenceSql219()} END preference,s.rsvp_starts_at start,s.revision sr,COALESCE(d.revision,0) dr,d.class_name cls,d.spec
   FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
   LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
   JOIN site_settings z ON z.updated_by=e.created_by AND z.key GLOB 'raid-tools343:designer354:*'
   LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?3
   LEFT JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=?3
   WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?4 AND e.status='scheduled' AND e.retain_until>unixepoch()
     AND e.starts_at>unixepoch() AND ${cutoffSql332()}>unixepoch() AND ${currentShare354(env,'?3')}
   LIMIT 2`).bind(e.id,e.revision,a.id,e.starts_at,flexKey,prefix355+e.id)]);
 return found?.results.length===1?found.results[0] as Available:null;
 };
 const x=await read();
 if(!x||x.key!==await personalKey354(a.guild,x.issuer,x.birth,x.generation)||
    !await guildOrganizerMemberNow219(env,x.issuer,a.guild)){
   if(value!=='view')throw invalidChoice();
   return {title:'Signup by category',lines:['No shared categories are available. Use the regular signup while replies are open.']};
 }
 // Discord, signature checks and menu generation can span a revocation.
 // Read the issuer, sharing and signup state again after those awaits. Writers
 // also bind to this exact publication inside their own D1 statements.
 const fresh=async()=>{
   if(JSON.stringify(x)!==JSON.stringify(await read()))throw invalidChoice();
 };
 const show=async(view:OpsView343)=>{await fresh();return view;};
 const {title:heading,groups}=dictionary354(x.document),title=heading||'Signup by category';
 const stamp='Raid · '+discordDate397(e.starts_at);
 if(x.status!==null&&(x.status==='no'||x.start!==e.starts_at)){
   if(value!=='view')throw invalidChoice();
   return show({title,lines:[stamp,'Your existing answer needs the regular signup controls before choosing a category.']});
 }
 const signLabel=(command:string,until:number)=>sign(env.COOKIE_SECRET,'signup-label354',
    JSON.stringify([a.guild,a.id,a.version,a.birth,a.generation,e.id,e.revision,e.starts_at,x,command,until]));
 const token=async(command:string)=>{
   const until=Math.min(now()+180,a.deadline);
   return [command,until,await signLabel(command,until)].join(':');
 };
 const cap=dateOptions355(x.advanced,e).specs??3;
 const options=JSON.parse(x.advanced??'null')?.nonce??null;
 const prior=JSON.parse(x.backup??'null');
 const extras:string[]=prior&&prior.revision===e.revision&&prior.starts===e.starts_at&&prior.sr===x.sr&&prior.dr===x.dr&&
   prior.cls===x.cls&&prior.spec===x.spec&&prior.share===x.nonce&&prior.options===options&&prior.retain>now()?prior.extras:[];
 const available=!!(x.sr&&x.cls&&x.spec&&cap>1);
 if(value==='view')return show({title,lines:[stamp,...available?['Primary · '+x.cls+'/'+x.spec+' · Backups · '+(extras.join(', ')||'none'),
    'Choose another offered spec for this class to add or remove it. Backups are visible to the organizer only. A new reply or settings change clears them.']:[],'Organizer-defined groups. Review the standard role or class and spec before confirming.',
   x.sr?'Your existing reply stays in place. Use normal signup controls to change your role.':
    'First choose a role. After replying, reopen the group to declare your class and spec. Seating is separate.'],
   actions:await Promise.all(groups.map(async(g,n)=>({label:g.label,value:await token('group'+n)})))});
 const [cmd,exp,mac,...extra]=value.split(':');
 const match=/^(group|choose|class|reply|backup)(\d{1,2})(?:-(\d{1,2})(?:-([0-3]))?)?$/.exec(cmd??'');
 const until=Number(exp);
 if(!match||!cmd||extra.length||!Number.isSafeInteger(until)||until<=now()||until>Math.min(now()+180,a.deadline)||mac!==await signLabel(cmd,until))throw invalidChoice();
 const [,verb,g,r,p]=match;
 const group=groups[Number(g)];
 if(!group)throw invalidChoice();
 if(verb==='group')return show({title,lines:[stamp,group.label+' · Choose the standard signup option to review.'],
   actions:[...await Promise.all(group.rules.map(async(rule,i)=>({label:(i+1)+'. '+nameOf(rule),value:await token('choose'+g+'-'+i)}))),reopen]});
 const target=group.rules[Number(r)];
 if(!target)throw invalidChoice();
 const lines=[stamp,group.label+' · '+nameOf(target)];
 const matches=roleMatch403(target.role,x.role,x.preference);
 const eligible=available&&target.cls===x.cls&&target.spec&&target.spec!==x.spec&&matches;
 if(verb==='choose'){
   const actions=[reopen];
   if(eligible&&(extras.includes(target.spec!)||extras.length<cap-1)){
     actions.unshift({label:(extras.includes(target.spec!)?'Remove':'Add')+' backup · '+target.spec,
       value:await token('backup'+g+'-'+r)});
     lines.push('Choose a backup to keep '+x.spec+' as primary and leave your seat and reserve unchanged.');
   }
   if(!x.sr){
     lines.push('Confirm your first RSVP for this date. Complete your class, specialization and character on the raid application. Normal limits apply.');
     for(const [n,pick] of choices.entries())if(roleMatch403(target.role,canonical(pick),pick))
       actions.unshift({label:'Confirm my '+pick+' RSVP',value:await token('reply'+g+'-'+r+'-'+n)});
   }else if(!matches)lines.push('This group requires '+target.role+'. Use the normal signup to change your role first.');
   else if(!target.cls||target.cls===x.cls&&(!target.spec||target.spec===x.spec))lines.push('Your signup already matches this choice. No changes needed.');
   else{
     lines.push('Replace your current class and spec with '+nameOf(target)+'. A class change clears your reserve. Seat rules may reassign your place.');
     actions.unshift({label:'Confirm my declaration',value:await token('class'+g+'-'+r)});
   }
   return show({title,lines,actions});
 }
 await fresh();
 const labels:LabelProof354={issuer:x.issuer,birth:x.birth,generation:x.generation,key:x.key,
   document:x.document,nonce:x.nonce,starts:e.starts_at};
 if(verb==='backup'&&eligible){
   const next=extras.includes(target.spec!)?extras.filter(s=>s!==target.spec):[...extras,target.spec!];
   if(next.length>=cap)throw invalidChoice();
   const record={eventId:e.id,starts:e.starts_at,revision:e.revision,cls:x.cls,spec:x.spec,sr:x.sr,dr:x.dr,
     extras:next,share:x.nonce,options,nonce:randomToken(),retain:e.retain_until};
   const [saved]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
     SELECT ?4,?5,unixepoch(),?3 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
     JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=s.discord_id
     WHERE e.id=?1 AND e.revision=?2 AND e.status='scheduled' AND e.retain_until>unixepoch() AND e.starts_at>unixepoch()
      AND ${cutoffSql332()}>unixepoch() AND ?6>unixepoch() AND s.discord_id=?3 AND s.rsvp_starts_at=e.starts_at
      AND s.status IN ('yes','tentative') AND s.revision=json_extract(?5,'$.sr') AND d.revision=json_extract(?5,'$.dr')
      AND d.class_name=json_extract(?5,'$.cls') AND d.spec=json_extract(?5,'$.spec')
      AND (SELECT value FROM site_settings WHERE key=?4) IS ?7
      AND (SELECT value FROM site_settings WHERE key=?8 AND updated_by IS NULL) IS ?9
      AND ${labelFence354(env,'?10','?3')}
     ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by=?3`)
     .bind(e.id,e.revision,a.id,flexKey,JSON.stringify(record),until,x.backup,prefix355+e.id,x.advanced,JSON.stringify(labels))]);
   if(saved?.meta.changes!==1)throw invalidChoice();
   return {title:'Additional specs',lines:['Saved. Your primary spec, seat and reserve are unchanged.'],actions:[reopen]};
 }
 if(verb==='reply'&&!x.sr){
   const pick=choices[Number(p)];
   if(!pick||!roleMatch403(target.role,canonical(pick),pick))throw invalidChoice();
   if(e.guild_raid){
     const [auth,person]=await guildActorBatch219(env,a,[
       env.DB.prepare(`SELECT 1 FROM community_events e WHERE e.id=?1 AND e.revision=?2 AND ?4>unixepoch() AND e.starts_at=?5 AND ${labelFence354(env,'?6','?3')}`)
         .bind(e.id,e.revision,a.id,until,e.starts_at,JSON.stringify(labels)),
       env.DB.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?1 AND discord_id=?2').bind(e.id,a.id)]);
     if(!auth?.results.length||person?.results.length)throw invalidChoice();
     return continueApplication417(env,e.id,pick);
   }
   if(!await rsvpCalendar219(env,a,e.id,e.revision,pick,{until,starts:e.starts_at,labels}))throw invalidChoice();
   return {title:'Signup by category',lines:['Saved your '+pick+' response. Check your actual seat in the roster. Reopen these categories to declare a class and spec.'],actions:[reopen]};
 }
 if(verb!=='class'||!x.sr||!target.cls||!matches||
   !await change333(env,a,e,until,x.sr,x.dr,{cls:target.cls,spec:target.spec??''},labels))throw invalidChoice();
 return {title:'Signup by category',lines:['Declaration saved. Check current seat status in the roster.'],actions:[reopen]};
}
