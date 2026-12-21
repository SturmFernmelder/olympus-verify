import {discordDate397,serverSlot397} from './raid-server-time394';
/** Silent, opt-in channel notices. Separate from the legacy one-hour opt-in
 * mention control. Never materialize a recipient list or contact a member. */
import type {Env} from './env';
import {claimPublic355,settlePublic355,publicExpiry355} from './raid-custody355';
import type {CalendarEvent219} from './guild-calendar219';
import {guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {now} from './db';
import {randomToken} from './community-context';
import {sign} from './site-core';
import {discord,ownMessage,exactPayload,knownRefusal,type ActionRow} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot} from './forever-discord';
import {boardRoom355} from './raid-board343';
import {mirrorSource355,mirrorReady355,mirrorIssuer355,mirrorActor355,mirrorStarter355,mirrorOpen355,type MirrorSource355 as Date355} from './raid-board355';
import {forumEnabled342,reactionPost348} from './raid-forum342';
import {OpsInput343,type OpsView343,type OpsForm343} from './raid-ops-types343';

const prefix='raid-reminders355:',room='/channels/'+channel+'/messages';
const feature=(env:Env)=>forumEnabled342(env)&&env.EVENT_DISCORD_REMINDERS==='on';
const open=(env:Env,s:Date355)=>feature(env)&&mirrorOpen355(s)&&!s.reminderClosed;
const held=()=>new OpsInput343('Check the date, original signup post, organizer access and delivery settings. Reopen Raid reminders for the current status.');
const home={label:'Refresh reminder status',value:'view'},title='Raid reminders';
export const remindersForm355:OpsForm343={title:'Preview silent reminders',fields:[
 ['leads','Minutes before start · e.g. 1440,120,15',24,false],
 ['message','Unconfirmed only · original message ID',20,false]
]};
type Slot={lead:number;state:'queued'|'sending'|'unknown'|'posted'|'held'|'missed';nonce:string;at?:number;message?:string};
type Plan={revision:number;starts:number;thread:string;issuer:string;revisionKey:string;authority:string;slots:Slot[];next:number};
const read=(env:Env,id:string)=>env.DB.prepare('SELECT value FROM site_settings WHERE key=? AND updated_by IS NULL').bind(prefix+id).first<string>('value');
const seal=(env:Env,id:string,p:Plan)=>sign(env.COOKIE_SECRET,'raid-notice-schedule355',JSON.stringify([guild,channel,id,p]));
const access=(env:Env,s:Date355,p:Plan)=>sign(env.COOKIE_SECRET,'raid-notice-owner355',JSON.stringify([s.id,p.issuer,p.revision,p.starts,p.thread,s.version]));
const when=(p:Plan,lead:number)=>p.starts-lead*60;
async function parse(env:Env,s:Date355,raw:string){
 const {p,proof}=JSON.parse(raw) as {p:Plan;proof:string};
 if(!p||!Array.isArray(p.slots)||p.slots.length>4||!p.thread||proof!==await seal(env,s.id,p)||p.issuer!==await mirrorIssuer355(env,s))throw held();
 return p;
}
function leads(text:string){
 if(!/^[1-9]\d{0,4}(?:\s*,\s*[1-9]\d{0,4}){0,3}$/.test(text))throw held();
 const inputs=text.split(',').map(Number).sort((a,b)=>b-a);
 if(inputs.some((m,i)=>m<10||m>10080||Math.abs(m-60)<10||i>0&&inputs[i-1]!-m<10))
   throw new OpsInput343('Use 1–4 times between 10 and 10080 minutes. Leave ten minutes between notices and from the separate one-hour reminder.');
 return inputs;
}
const prior=(p:Plan|undefined)=>p?.slots.find(x=>x.state==='sending'||x.state==='unknown');
function payload(s:Date355,p:Plan,t:Slot,legacy=false){
 const label=s.title.replace(/[^\p{L}\p{M}\p{N} '\-:’]/gu,' ').replace(/\s+/g,' ').trim()||'Guild raid';
 const components:ActionRow[]=[{type:1,components:[
   {type:2,style:5,label:'Original signup',url:'https://discord.com/channels/'+guild+'/'+p.thread+'/'+p.thread}]}];
 return {content:'**'+label+'** · <t:'+p.starts+':F> · <t:'+p.starts+':R>'+(legacy?'':'\n'+serverSlot397(p.starts))+'\nOlympus Forever · '+t.lead+' min reminder · '+t.nonce.slice(0,10),
   components,allowed_mentions:{parse:[]},flags:4100};
}
const empty=(v:unknown)=>Array.isArray(v)&&v.length===0;
function matches(m:unknown,id:string,b:ReturnType<typeof payload>){
 if(!ownMessage(m,{guild,channel,host:''},bot)||m.id!==id||!exactPayload(m,b.content,b.components))return false;
 const got=m as unknown as Record<string,unknown>;
 return (got.guild_id===undefined||got.guild_id===guild)&&(got.application_id==null||got.application_id===bot)&&
   got.mention_everyone===false&&empty(got.mentions)&&empty(got.mention_roles)&&
   (got.mention_channels===undefined||empty(got.mention_channels))&&(got.sticker_items===undefined||empty(got.sticker_items))&&
   got.poll==null&&got.message_reference==null;
}
async function verify(env:Env,id:string,b:ReturnType<typeof payload>,prior?:ReturnType<typeof payload>){
 const got=await discord(env,'GET',room+'/'+id);
 return got.status===200&&(matches(got.value,id,b)||!!prior&&matches(got.value,id,prior));
}
async function save(env:Env,s:Date355,raw:string|null,p:Plan,a?:GuildActor219,until=0){
 const first=p.slots.find(t=>t.state==='queued');
 p.next=!prior(p)&&first?when(p,first.lead):0;
 const next=JSON.stringify({p,proof:await seal(env,s.id,p)});
 const write=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
 SELECT ?2,?3,unixepoch() WHERE ${mirrorActor355(env,s,a).sql}
 AND (?9=0 OR ?9>unixepoch()) AND (SELECT value FROM site_settings WHERE key=?2) IS ?4
 AND EXISTS(SELECT 1 FROM community_events e JOIN site_users u ON e.created_by=u.discord_id
   WHERE e.id=?5 AND e.created_by=?1 AND e.revision=?6 AND e.starts_at=?7 AND e.retain_until>unixepoch()
     AND e.op_id NOT LIKE 'team316:%' AND e.publication_closed=0 AND e.reminder_closed=0
     AND e.status='scheduled' AND u.session_version=?8
     AND NOT EXISTS(SELECT 1 FROM site_settings WHERE key='raid-tools343:transfer:'||e.id)
     AND NOT EXISTS(SELECT 1 FROM raid_team_events316 WHERE event_id=e.id))
 ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
  WHERE site_settings.value=?4 AND site_settings.updated_by IS NULL`)
 .bind(s.actor,prefix+s.id,next,raw,s.id,s.revision,s.starts_at,s.version,until);
 const sending=p.slots.find(t=>t.state==='sending');
 const ok=sending?await claimPublic355(env,write,s,'notice',sending.nonce):(await write.run()).meta.changes===1;
 if(!ok)throw held();
 return next;
}
const expiry=publicExpiry355(prefix,'notice');
export const remindersDue355=`(${expiry.due}) OR (key GLOB '${prefix}*' AND CASE WHEN json_valid(value) THEN
 json_extract(value,'$.blocked') IS NULL AND json_extract(value,'$.p.next') BETWEEN 1 AND unixepoch() END)`;

// A delayed one-hour job can still be armed inside the last hour. Give it
// precedence. A just-sent notice also takes precedence over a late sweep.
async function conflict(env:Env,id:string,p:Plan){
 if(p.slots.some(t=>t.state==='posted'&&(t.at??0)>now()-600))return true;
 return !!await env.DB.prepare(`SELECT 1 FROM community_event_reminders WHERE event_id=?1 AND starts_at=?2
  AND event_revision=?3 AND guild_id=?4 AND channel_id=?5 AND
   ((state='armed' AND starts_at<=unixepoch()+3600) OR state IN ('claimed','unknown')
    OR (state='posted' AND max(updated_at,last_attempt_at)>unixepoch()-600))`)
  .bind(id,p.starts,p.revision,guild,channel).first();
}

export async function advanceReminders355(env:Env):Promise<string>{
 const enabled=feature(env);
 const row=await env.DB.prepare('SELECT key,value,('+expiry.due+') expired FROM site_settings WHERE '+(enabled?remindersDue355:expiry.due)+
   " ORDER BY json_extract(value,'$.p.next'),key LIMIT 1").first<{key:string;value:string;expired:number}>();
 if(!row)return enabled?'idle':'disabled';
 if(row.expired)return expiry.run(env,row);
 const id=row.key.slice(prefix.length);
 try{
   const s=await mirrorSource355(env,id);
   if(!s||!open(env,s))throw held();
   const p=await parse(env,s,row.value);
   const t=p.slots.find(x=>x.state==='queued');
   if(!t||prior(p)||s.revision!==p.revision||s.starts_at!==p.starts||p.authority!==await access(env,s,p)||
      p.next!==when(p,t.lead)||p.next>now())throw held();
   const expires=p.next+540;
   if(expires<=now()){
     t.state='missed';await save(env,s,row.value,p);return 'missed';
   }
   if(await conflict(env,id,p)){
     t.state='held';await save(env,s,row.value,p);return 'held';
   }
   if(!await mirrorReady355(env,s)||!await boardRoom355(env,s.actor)||!await mirrorStarter355(env,s,p))throw held();
   t.state='sending';t.at=now();
   const claim=await save(env,s,row.value,p,undefined,expires);
   const b=payload(s,p,t);
   // Once claimed, never re-issue this POST on a failure, timeout or crash.
   // An uncertain result also holds all subsequent leads for the date.
   try{
     if(!await mirrorReady355(env,s)||!await mirrorStarter355(env,s,p))throw held();
     const fresh=await mirrorSource355(env,id);
     if(!fresh||!open(env,fresh)||fresh.revision!==s.revision||fresh.starts_at!==p.starts||fresh.title!==s.title||
        fresh.version!==s.version||await mirrorIssuer355(env,fresh)!==p.issuer||await read(env,id)!==claim||await conflict(env,id,p)||now()>=expires)throw held();
   }catch{
     await settlePublic355(env,id,'notice',t.nonce,'refused');
     t.state='held';await save(env,s,claim,p);return 'held';
   }
   t.state='unknown';
   let pointer:string|null=null;
   try{
     const result=await discord(env,'POST',room,{...b,nonce:t.nonce,enforce_nonce:true});
     if(knownRefusal(result.status))t.state='held';
     else if(result.status===200&&ownMessage(result.value,{guild,channel,host:''},bot)&&
       matches(result.value,result.value.id,b)){
       pointer=result.value.id;
       if(await verify(env,pointer,b)){t.state='posted';t.message=pointer;}
     }
   }catch{/* Require a verified readback rather than retrying. */}
   await settlePublic355(env,id,'notice',t.nonce,pointer?'known':t.state==='held'?'refused':'unknown',pointer);
   await save(env,s,claim,p);
   return t.state;
 }catch{
   // Never rewrite the outcome of a racing claim. A failed preflight
   // disables automatic posting and preserves all receipts for review.
   await env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.blocked',1),updated_at=unixepoch()
     WHERE key=? AND value=?`).bind(row.key,row.value).run();
   return 'held';
 }
}

export async function reminders355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 if(a.guild!==guild||!await guildStaffNow219(env,a))throw held();
 const s=await mirrorSource355(env,e.id);
 if(!s||s.actor!==a.id||s.birth!==a.birth||s.generation!==a.generation||s.version!==a.version||s.revision!==e.revision)throw held();
 const raw=await read(env,s.id),p=raw?await parse(env,s,raw):undefined;
 const blocked=!!raw&&JSON.parse(raw).blocked;
 const lines=['Silent notices in #raid-announcements. No mentions or DMs. The one-hour reminder and personal preferences stay separate.'];
 if(p)for(const t of p.slots)lines.push(t.lead+' min · '+discordDate397(when(p,t.lead))+' · '+(blocked&&t.state==='queued'?'held':t.state)+
  (t.message?' · https://discord.com/channels/'+guild+'/'+channel+'/'+t.message:''));
 const result=(note:string):OpsView343=>({title,lines:[note],actions:[home]});
 const post=open(env,s)?await reactionPost348(env,s.id,s.revision).catch(()=>null):null;
 if(!post||p&&(p.revision!==s.revision||p.starts!==s.starts_at||p.thread!==post.thread)){
   if(value!=='view')throw held();
   return {title,lines:[...lines,'Requires delivery and reminders enabled with one original signup for an upcoming, unpaired date. Edited dates stay held.']};
 }
 const uncertain=prior(p);
 if(uncertain&&p){
   const can=uncertain.state==='unknown'||(uncertain.at??0)+180<=now();
   if(value==='view')return {title,lines:[...lines,'Unconfirmed delivery · '+uncertain.nonce.slice(0,10)+'. No retries. Enter only the original message ID after three minutes.'],form:can,actions:[home]};
   if(value!=='form'||!can||f.leads||!/^[1-9]\d{16,19}$/.test(f.message)||!await mirrorReady355(env,s,a)||
      !await boardRoom355(env,a.id)||!await verify(env,f.message,payload(s,p,uncertain),payload(s,p,uncertain,true)))throw held();
   await settlePublic355(env,s.id,'notice',uncertain.nonce,'known',f.message);
   uncertain.state='posted';uncertain.message=f.message;
   await save(env,s,raw,p,a);
   return result('Original notice verified. Earlier times are never repeated.');
 }
 if(f.message)throw held();
 const pending=p?.slots.filter(t=>t.state==='queued')??[],past=p?.slots.filter(t=>t.state!=='queued')??[];
 // Only a preview. Import the displayed clock as fixed lead times, never
 // subscribe a room to future changes or reactivate a past dispatch.
 const usable=(m:number)=>Number.isInteger(m)&&m>=10&&m<=10080&&Math.abs(m-60)>=10&&
   s.starts_at-m*60>now()&&past.every(t=>Math.abs(t.lead-m)>=10);
 const preset=[1440,120,30,15].filter(usable).slice(0,4-past.length);
 const token=async(times:number[],until:number)=>{
   const str='confirm:'+times.join(',')+':'+until;
   return str+':'+await sign(env.COOKIE_SECRET,'raid-notice-review355',JSON.stringify(
    [s.id,s.revision,s.title,s.starts_at,a.id,a.birth,a.generation,a.version,post.thread,raw,str]));
 };
 if(value==='view'){
   const actions=pending.length?[{label:'Preview stopping pending reminders',value:'stop'}]:[];
   if(pending.length>1)for(const t of pending)actions.push({label:'Review removing '+t.lead+' min notice',value:'omit:'+t.lead});
   if(preset.length)actions.push({label:'Preview countdown · '+preset.join(', ')+' min',value:'countdown'});
   if(past.length<4)actions.push({label:'Preview from upcoming raid timers',value:'timerleads'});
   return {title,lines:[...lines,'Enter up to four lead times, separated by commas. Leave at least ten minutes between notices and from the one-hour reminder.',
     'A new plan replaces unsent reminders. A delay of nine minutes or more skips a notice.'],form:true,actions,jump:['timers']};
 }
 if(value==='timerleads'){
   const rawTimers=await env.DB.prepare('SELECT value FROM site_settings WHERE key=? AND updated_by IS NULL')
     .bind('raid-tools343:timers:'+e.id).first<string>('value');
   const t=JSON.parse(rawTimers??'null');
   const candidates:number[]=t&&t.revision===e.revision&&t.starts===e.starts_at&&
     t.retain===Math.min(e.starts_at+60*e.duration_min,e.retain_until)&&Array.isArray(t.times)&&t.times.length===6?
     t.times.filter((at:unknown)=>Number.isSafeInteger(at)).map((at:number)=>(s.starts_at-at)/60).filter(usable):[];
   if(!candidates.length)return {title,lines:['Set a future milestone 10–10,080 whole minutes before this raid. Keep ten minutes away from the one-hour reminder.'],actions:[home],jump:['timers']};
   f={leads:[...new Set(candidates)].join(',')};value='form';
   lines.push('These fixed times stay independent of future timer changes. Only eligible pre-raid milestones appear below.');
 }else if(value==='countdown'){
   f={leads:preset.join(',')};value='form';
 }else if(value.startsWith('omit:')){
   const keep=pending.filter(t=>'omit:'+t.lead!==value);
   if(keep.length!==pending.length-1||!keep.length)throw held();
   f={leads:keep.map(t=>t.lead).join(',')};value='form';
 }
 const cmd=/^confirm:([\d,]*):(\d{10}):([\w-]{43})$/.exec(value);
 if(!cmd&&value!=='form'&&value!=='stop')throw held();
 const cancel=cmd?!cmd[1]:value==='stop';
 const times=cancel?[]:leads(cmd?.[1]??f.leads??'');
 const until=cmd?Number(cmd[2]):Math.min(a.deadline,now()+180);
 if(past.length+times.length>4||cancel&&!p?.slots.some(t=>t.state==='queued')||
   times.some(m=>s.starts_at-m*60<now()-120||past.some(t=>Math.abs(m-t.lead)<10)))throw held();
 if(!cmd)return {title,lines:[...lines,cancel?'Cancel all unsent times?':'Replace pending times with these notices for '+s.title.replace(/[^\p{L}\p{M}\p{N} \-’]/gu,' '),
   ...times.map(m=>m+' min · '+discordDate397(s.starts_at-m*60)+' · links to the original signup'+(s.starts_at-m*60<=now()?' · due now':''))],
   actions:[{label:cancel?'Stop pending notices':'Confirm these notices',value:await token(times,until)},home]};
 if(until<=now()||until>Math.min(now()+180,a.deadline)||value!==await token(times,until)||!await mirrorReady355(env,s,a)||
   !cancel&&(!await boardRoom355(env,a.id)||!await mirrorStarter355(env,s,{thread:post.thread,revision:s.revision,starts:s.starts_at})))throw held();
 const plan:Plan={issuer:await mirrorIssuer355(env,s),thread:post.thread,revision:s.revision,starts:s.starts_at,revisionKey:randomToken(),
   slots:[...past,...times.map(lead=>({lead,state:'queued' as const,nonce:randomToken()}))],next:0,authority:''};
 plan.authority=await access(env,s,plan);
 await save(env,s,raw,plan,a,until);
 return result(cancel?'Stopped all unsent notices.':'Confirmed. Use Raid reminders to check delivery or stop unsent notices.');
}
