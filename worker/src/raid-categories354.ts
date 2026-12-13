/** Personal labels for organizing the roster. A label never changes the
 * underlying class, role, seat policy, attendance or a character proof. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {rsvpCalendar219} from './guild-calendar219';
import {now} from './db';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {guildActorBatch219,guildOrganizerMemberNow219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {specs333,classes333,change333} from './raid-signup-details333';
import {cutoffSql332} from './raid-signup-deadline332';
import {currentShare354,type LabelProof354} from './raid-category-authority354';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {b64u,sign} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const categoriesForm354:OpsForm343={title:'Preview roster categories',fields:[
  ['text','One title or category per line',1500,true]
]};
type Rule={cls?:string;spec?:string;role?:string};
type Row={cls:string|null;spec:string|null;role:string|null};
type Category={label:string;rules:Rule[]};
type Dictionary={title:string;groups:Category[]};
type Display=[id:string,revision:number,start:number];
type Design={display?:Display[];document:string;gallery:string[];draft?:string;until?:number};
const title='Roster categories';
const bad=()=>new OpsInput343('Use Title = heading and up to 16 unique labels. Add class, class/spec or role/tank, role/healer or role/damage selectors. See the example for combinations.');
const stale=()=>new OpsInput343('The raid or your saved settings changed. Reopen this tool as the organizer.');
const example=['Title = Progression crew','🛡 Front line = warrior/protection, paladin/protection, druid/feral-combat+tank',
  'Clerics = priest/holy, paladin/holy','Spell damage = mage, warlock, priest/shadow','Support = role/healer'].join('\n');
const instruction=['Name your own groups, one per line. The first match sets sort order. Overlapping categories can each count a raider.',
  'Use class, class/spec, role/healer or class/spec+tank. Combine alternatives with commas. Order groups by moving lines.',
  'Labels stay private by default. To offer them to raiders, save the list and review sharing on a specific date. Editing the list stops sharing on every date.'];
const role=(s:string)=>/^(?:tank|healer|damage)$/.test(s);
function rule(text:string):Rule{
 const input=text.replace(/\s+/g,'').toLowerCase();
 if(input.startsWith('role/')&&role(input.slice(5)))return {role:input.slice(5)};
 const v=/^([a-z]+)(?:\/([a-z-]+))?(?:\+([a-z]+))?$/.exec(input);
 if(!v||!classes333.includes(v[1]!)||v[2]&&!specs333(v[1]!)!.some(s=>s.key===v[2])||v[3]&&!role(v[3]))throw bad();
 return {cls:v[1],spec:v[2],role:v[3]};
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
   if(name.length>(isTitle?50:24)||!/^(\p{Extended_Pictographic}\uFE0F? )?[\p{L}\p{N}][\p{L}\p{N}\p{M} '&-]*$/u.test(name)||
     /\d{9}|[A-Za-z0-9]{25}|\b(?:token|key|secret|password|bearer)\b/iu.test(name))throw bad();
   if(isTitle){result.title=name;continue;}
   const rules=input.split(',').map(rule);
   if(rules.length>12||result.groups.length>=16)throw bad();
   result.groups.push({label,rules});
 }
 return result;
}
export function matches354(group:Category,x:Row){
 return group.rules.some(r=>(!r.cls||r.cls===x.cls)&&(!r.spec||r.spec===x.spec)&&(!r.role||r.role===x.role));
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
     'For <t:'+e.starts_at+':F> only. The calendar title, event details, signups and seats stay unchanged.',
     shared?'Stop showing these choices to raiders on this date.':other.length>=8?'Eight dates already use this list. Stop sharing on another date first.':
      'All guild raid participants can see this heading, these group names and their class, spec or role mappings in Signup by category. Remove private information before sharing.',
     'Any edit to the list stops sharing everywhere. Event edits require fresh approval.'],copy:data.document,actions};
 }
 if(value.startsWith(toggle+':')&&offer&&(shared||other.length<8)){
   if(!shared)other.push([e.id,e.revision,e.starts_at]);
   await current.save({...data,display:other},value);
   return {title,lines:[shared?'Labels hidden for this date.':'Signup by category is available on this date. Each player chooses their own reply.'],actions:[back]};
 }
 if(value==='view'){
   const actions=[{label:'Show class and spec keys',value:'keys'},{label:'Show example',value:'example'}];
   if(offer)actions.push({label:shared?'Review hiding signup labels':'Review sharing signup labels',value:'sharing'});
   if(data.document)actions.push({label:'Review reset',value:'reset'});
   for(const [index,g] of current.dictionary.groups.entries())actions.push({label:'Remove '+g.label,value:await current.token('drop'+index)});
   return {title,lines:instruction,actions,copy:data.document||example,form:true};
 }
 if(value==='keys')return {title,lines:classes333.map(c=>c+' · '+specs333(c)!.map(s=>s.key).join(', ')),actions:[back],form:true};
 if(value==='example')return {title,lines:instruction,copy:example,actions:[back],form:true};
 if(value==='form'||value==='reset'||/^drop\d+:/.test(value)){
   let draft=value==='form'?fields.text!:'';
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
type Available={issuer:string;birth:string;generation:string|null;key:string;document:string;nonce:string;
  status:string|null;role:string|null;start:number|null;sr:number|null;dr:number;cls:string|null;spec:string|null};
const reopen={label:'View signup categories',value:'view'};
const invalidChoice=()=>new OpsInput343('Reopen Signup by category to check the latest date, labels and your signup.');
const choices=['tank','healer','melee','ranged'];
const canonical=(p:string)=>p==='melee'||p==='ranged'?'damage':p;
const nameOf=(r:Rule)=>[r.cls,r.spec,r.role].filter(Boolean).join(' / ');
export async function signupLabels354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||!communityFeatures(env).has('events'))throw invalidChoice();
 const read=async()=>{
 const [found]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.created_by issuer,u.account_incarnation birth,p.generation,z.key,
   json_extract(z.value,'$.document') document,json_extract(z.value,'$.nonce') nonce,
   s.status,s.raid_role role,s.rsvp_starts_at start,s.revision sr,COALESCE(d.revision,0) dr,d.class_name cls,d.spec
   FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
   LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
   JOIN site_settings z ON z.updated_by=e.created_by AND z.key GLOB 'raid-tools343:designer354:*'
   LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?3
   LEFT JOIN raid_signup_details333 d ON d.event_id=e.id AND d.discord_id=?3
   WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?4 AND e.status='scheduled' AND e.retain_until>unixepoch()
     AND e.starts_at>unixepoch() AND ${cutoffSql332()}>unixepoch() AND ${currentShare354(env,'?3')}
   LIMIT 2`).bind(e.id,e.revision,a.id,e.starts_at)]);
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
 const stamp='Raid · <t:'+e.starts_at+':F>';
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
 if(value==='view')return show({title,lines:[stamp,'Organizer-defined groups. Review the standard role or class and spec before confirming.',
   x.sr?'Your existing reply stays in place. Use normal signup controls to change your role.':
    'First choose a role. After replying, reopen the group to declare your class and spec. Seating is separate.'],
   actions:await Promise.all(groups.map(async(g,n)=>({label:g.label,value:await token('group'+n)})))});
 const [cmd,exp,mac,...extra]=value.split(':');
 const match=/^(group|choose|class|reply)(\d{1,2})(?:-(\d{1,2})(?:-([0-3]))?)?$/.exec(cmd??'');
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
 if(verb==='choose'){
   const actions=[reopen];
   if(!x.sr){
     lines.push('Confirm your first RSVP for this date. Only your role is submitted. Declare the class and specialization separately. Normal limits apply.');
     for(const [n,pick] of choices.entries())if(!target.role||canonical(pick)===target.role)
       actions.unshift({label:'Confirm my '+pick+' RSVP',value:await token('reply'+g+'-'+r+'-'+n)});
   }else if(target.role&&target.role!==x.role)lines.push('This group requires '+target.role+'. Use the normal signup to change your role first.');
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
 if(verb==='reply'&&!x.sr){
   const pick=choices[Number(p)];
   if(!pick||target.role&&canonical(pick)!==target.role||!await rsvpCalendar219(env,a,e.id,e.revision,pick,{until,starts:e.starts_at,labels}))throw invalidChoice();
   return {title:'Signup by category',lines:['Saved your '+pick+' response. Check your actual seat in the roster. Reopen these categories to declare a class and spec.'],actions:[reopen]};
 }
 if(verb!=='class'||!x.sr||!target.cls||target.role&&x.role!==target.role||
   !await change333(env,a,e,until,x.sr,x.dr,{cls:target.cls,spec:target.spec??''},labels))throw invalidChoice();
 return {title:'Signup by category',lines:['Declaration saved. Check current seat status in the roster.'],actions:[reopen]};
}
