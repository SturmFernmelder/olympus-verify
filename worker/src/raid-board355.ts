import {discordWindow397,discordDate397} from './raid-server-time394';
/** One organizer-approved mirror per guild date. The signed signup thread
 * remains the authority. Only the public title and aggregate counts can
 * reach the card. No participant list survives a render. */
import type {Env} from './env';
import {eventNoticeFree384} from './event-notice-key384';
import {claimPublic355,settlePublic355,publicExpiry355} from './raid-custody355';
import type {GuildActor219} from './guild-command-authority219';
import {guildActorFence219,guildStaffNow219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {b64u,sign} from './site-core';
import {randomToken} from './community-context';
import {eventParticipantSql226} from './guild-event-owner226';
import {discordMemberFenceSql} from './discord-member-fence219';
import {discordCommandOwner225} from './discord-command-owner225';
import {boardPermit355,boardRoom355} from './raid-board343';
import {cutoffSql332} from './raid-signup-deadline332';
import {forumEnabled342,reactionPost348} from './raid-forum342';
import {matchesStarter348,signedRoster382} from './raid-forum-provider342';
import {componentsOf,discord,exactPayload,knownRefusal,ownMessage,type ActionRow} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL as channel,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot} from './forever-discord';
import {OpsInput343,type OpsView343,type OpsForm343} from './raid-ops-types343';
import {raidIcon357,raidTheme357,readTheme357,roleLabel357} from './raid-theme357';

const prefix='raid-mirror355:',room='/channels/'+channel+'/messages';
const snow=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{16,19}$/.test(v);
const inert='This raid card is inactive. Use /raid hub for current dates.';
const held=()=>new OpsInput343('Reopen this date as its original organizer. Check the signup post, permissions and original announcement before continuing.');
const home={label:'Refresh card status',value:'view'};
import {seatMeter403} from './raid-templates403';
const title='Live raid card',standard='DCSRBK-D9A84C-role';
export const mirrorForm355:OpsForm343={title:'Preview or check a live card',fields:[
 ['order','Line order · D C S R B K T O P W',10,false],
 ['color','Color · 6 hex digits',7,false],
 ['sort','Role order · role, name, most, least',5,false],
 ['message','Recovery only · original message ID',20,false]
]};
type Receipt={format?:357;art?:string;state:'live'|'paused'|'held'|'sending'|'unknown';message:string|null;thread:string;digest:string;target:string;
  before?:{revision:number;starts:number};
  revision:number;starts:number;design:string;issuer:string;grant:string;mark:string;nonce:string;at:number;next:number};
type Source={id:string;actor:string;birth:string;generation:string|null;version:number;title:string;starts_at:number;duration_min:number;
  revision:number;ends:number;reminderClosed:number;cutoff:number;status:string;closed:number;capacity:number|null;retain:number;pool:string;prior:string|null;paired:number};
type Seat=[string,string|null,string|null];
const read=(env:Env,id:string)=>env.DB.prepare(`SELECT e.id,e.title,e.starts_at,e.duration_min,e.revision,e.status,
 e.ends_at ends,e.publication_closed closed,e.reminder_closed reminderClosed,e.capacity,e.retain_until retain,${cutoffSql332()} cutoff,
 e.created_by actor,u.account_incarnation birth,u.session_version version,p.generation,
 (SELECT value FROM site_settings WHERE key=?2) prior,
 EXISTS(SELECT 1 FROM site_settings WHERE key='raid-tools343:transfer:'||e.id) paired,
 (SELECT json_group_array(json_array(status,decision,raid_role)) FROM (
  SELECT s.status,s.decision,s.raid_role FROM community_event_signups s
   WHERE s.event_id=e.id AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative')
   AND ${eventParticipantSql226(env,'s.discord_id')}
   AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
   LIMIT 501)) pool
 FROM community_events e JOIN site_users u ON e.created_by=u.discord_id
 LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
 WHERE e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')
 AND ${eventParticipantSql226(env,'e.created_by')}`).bind(id,prefix+id).first<Source>();

function layout(design:string){
 const [order,hex,sort]=design.split('-');
 if(!/^[DCSRBKTOPW]{1,10}-[A-F0-9]{6}-(role|name|most|least)$/.test(design)||new Set(order).size!==order!.length)
   throw new OpsInput343('Choose D, C, S, R, B, K, T, O, P or W once each. Use a hex color and role, name, most or least for sorting.');
 return {order:order!,color:parseInt(hex!,16),sort:sort!};
}
const signup=(s:Source)=>s.status==='scheduled'&&!s.closed&&!s.paired&&s.starts_at>now();
function buttons(id:string,rev:number,thread:string):ActionRow[]{
 return [...componentsOf(id,rev,'',false,true),{type:1,components:[
   {type:2,style:5,label:'Original signup',url:'https://discord.com/channels/'+guild+'/'+thread+'/'+thread}]}];
}
// Only a freshly reviewed publication adopts this rendering. An existing
// signed live card keeps its original payload on every automatic refresh.
export function liveLines357(s:Pick<Source,'starts_at'|'duration_min'|'cutoff'|'capacity'>,
  yes:number,tentative:number,firm:number,bench:number,roles:string):Record<string,string>{
 return {
   D:discordWindow397(s.starts_at,s.starts_at+s.duration_min*60,'F',true),
   C:'**Requests**  '+yes+' Yes · '+tentative+' Tentative',
   S:'**Confirmed**  '+firm+(s.capacity===null?'':' / '+s.capacity),
   R:'**Confirmed roles**  '+(roles||'No seats yet'),
   B:'**Officer waitlist**  '+bench,
   K:s.cutoff>now()?'**Signup deadline**  '+discordDate397(s.cutoff,'f'):'**Signups closed**'
 };
}
function body(s:Source,r:Receipt,stop:boolean){
 const {order,color,sort}=layout(r.design);
 const seats=JSON.parse(s.pool) as Seat[];
 if(!stop&&seats.length>500)throw held();
 const accepted=seats.filter(([status,decision])=>status==='yes'&&decision==='accepted');
 const roles=['Tank','Healer','Damage','Other'].map((name,index)=>({
   name,count:accepted.filter(t=>['tank','healer','damage',null][index]===t[2]).length
 })).filter(r=>r.count);
 if(sort!=='role')roles.sort((a,b)=>(sort==='most'?b.count-a.count:sort==='least'?a.count-b.count:0)||a.name.localeCompare(b.name));
 const yes=seats.filter(t=>t[0]==='yes').length;
 const rows:Record<string,string>=r.format===357?
    liveLines357(s,yes,seats.length-yes,accepted.length,seats.filter(t=>t[1]==='bench').length,
      roles.map(x=>(r.art?roleLabel357(x.name):x.name)+' '+x.count).join(' · ')):{
   D:'<t:'+s.starts_at+':F> · '+s.duration_min+' minutes',
   C:yes+' Yes · '+(seats.length-yes)+' tentative',
   S:'Accepted · '+accepted.length+(s.capacity===null?'':' / '+s.capacity+' · '+Math.max(0,s.capacity-accepted.length)+' open'),
   R:'Accepted roles · '+(roles.map(x=>x.name+' '+x.count).join(' · ')||'No seats yet'),
   B:'Bench · '+seats.filter(t=>t[1]==='bench').length,
   K:s.cutoff>now()?'Sign up before <t:'+s.cutoff+':f>':'Signup deadline passed'
 };
 const label=s.title.replace(/[^\p{L}\p{M}\p{N} '\-:’]/gu,' ').replace(/\s+/g,' ').trim()||'Guild raid';
 const closed=s.cutoff<=now();
 Object.assign(rows,{
   T:'Starts <t:'+s.starts_at+':R>',
   O:s.capacity?'**Still to confirm**  '+Math.max(0,s.capacity-accepted.length)+' (includes holds)':'No fixed capacity',
   P:seatMeter403(s.capacity,accepted.length),
   W:'[View the original roster on Olympus](https://olympus.roachcouncil.com/#/community/calendar/'+encodeURIComponent(s.id)+'/roster)'
 });
 const lines=[...order].map(k=>rows[k]);
 if(closed&&!order.includes('K'))lines.push(rows.K);
 const description=(stop?inert:lines.join('\n'))+'\nOlympus Forever · Card '+r.mark;
 // A pause removes the event identity and its controls. Cards reviewed before
 // the WoW theme keep their prior byte representation through automatic edits.
 return {content:'',embeds:[{title:stop?'Raid card paused':label,description,color,...(!stop&&r.art?raidTheme357(r.art):{})}],
   components:stop||closed?[]:buttons(s.id,r.revision,r.thread),flags:0,allowed_mentions:{parse:[]}};
}
type Payload=ReturnType<typeof body>;
const digest=async(b:Payload)=>b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',
  new TextEncoder().encode(JSON.stringify([b.embeds[0],b.components])))));
const empty=(x:unknown)=>Array.isArray(x)&&!x.length;
async function verifyMessage(m:unknown,id:string,r:Receipt,message:string){
 if(!ownMessage(m,{guild,channel,host:''},bot)||m.id!==message)return null;
 const x=m as unknown as Record<string,unknown>;
 if(x.guild_id!==undefined&&x.guild_id!==guild||x.application_id!=null&&x.application_id!==bot||
   x.mention_everyone!==false||!empty(x.mentions)||!empty(x.mention_roles)||x.mention_channels!==undefined&&!empty(x.mention_channels)||
   x.sticker_items!==undefined&&!empty(x.sticker_items)||x.message_reference!=null||x.poll!=null||
   !Array.isArray(x.embeds)||x.embeds.length!==1||!Array.isArray(x.components)||
   x.flags!==undefined&&(typeof x.flags!=='number'||!Number.isInteger(x.flags)||x.flags<0||(x.flags&4)))return null;
 const components=x.components.length?buttons(id,r.revision,r.thread):[];
 const embed=x.embeds[0];
 if(!exactPayload({...m,embeds:[]},'',components)||!embed||embed.type!==undefined&&embed.type!=='rich'||
    embed.flags!==undefined&&embed.flags!==0||Object.keys(embed).some(k=>!['type','title','color','description','flags','id','author','thumbnail'].includes(k))||
    typeof embed.title!=='string'||typeof embed.description!=='string'||!Number.isInteger(embed.color)||
    !embed.description.endsWith('Card '+r.mark))return null;
 const theme=embed.author===undefined&&embed.thumbnail===undefined?{}:readTheme357(embed.author,embed.thumbnail,true);
 if(!theme)return null;
 return digest({content:'',components,embeds:[{title:embed.title,description:embed.description,color:embed.color,...theme}],allowed_mentions:{parse:[]},flags:0});
}
async function message(env:Env,id:string,r:Receipt,msg:string){
 const got=await discord(env,'GET',room+'/'+msg);
 return got.status===200?verifyMessage(got.value,id,r,msg):null;
}
const issuer=(env:Env,s:Source)=>sign(env.COOKIE_SECRET,'mirror-owner355',JSON.stringify([guild,channel,s.id,s.actor,s.birth,s.generation]));
const grant=(env:Env,s:Source,r:Receipt)=>sign(env.COOKIE_SECRET,'mirror-authority355',JSON.stringify([s.id,s.version,r.issuer,r.revision,r.starts,r.thread,r.design,r.mark,...(r.format===357?[357]:[]),...(r.art?[r.art]:[])]));
const seal=(env:Env,id:string,r:Receipt)=>sign(env.COOKIE_SECRET,'mirror-receipt355',JSON.stringify([id,r]));
async function receipt(env:Env,s:Source){
 if(!s.prior)return null;
 const {r,proof}=JSON.parse(s.prior) as {r:Receipt;proof:string};
 if(!r||proof!==await seal(env,s.id,r)||r.issuer!==await issuer(env,s)||!snow(r.thread)||
   r.message!==null&&!snow(r.message)||r.state==='live'&&!r.message)throw held();
 return r;
}
function actor(env:Env,s:Source,a?:GuildActor219){
 const sql=a?guildActorFence219(env,a,1):
   discordMemberFenceSql(1,s.generation,s.birth,discordCommandOwner225(env,s.actor,env.GUILD_ID));
 return {id:s.actor,sql};
}
const cardRef=(r:Receipt)=>r.mark+':'+r.nonce;
async function save(env:Env,s:Source,r:Receipt,a?:GuildActor219){
 const next=JSON.stringify({r,proof:await seal(env,s.id,r)});
 const write=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
  SELECT ?2,?3,unixepoch() WHERE ${actor(env,s,a).sql} AND
   (SELECT value FROM site_settings WHERE key=?2) IS ?4 AND
   EXISTS(SELECT 1 FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
    WHERE e.id=?5 AND e.created_by=?1 AND e.revision=?6 AND e.starts_at=?7 AND e.retain_until>unixepoch() AND u.session_version=?8
    AND ${eventNoticeFree384('e.id')})
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    WHERE site_settings.value=?4 AND site_settings.updated_by IS NULL`)
  .bind(s.actor,prefix+s.id,next,s.prior,s.id,s.revision,s.starts_at,s.version);
 const ok=r.state==='sending'&&!r.message?await claimPublic355(env,write,s,'card',cardRef(r)):(await write.run()).meta.changes===1;
 if(!ok)throw held();
 return {...s,prior:next};
}
export {read as mirrorSource355,ready as mirrorReady355,issuer as mirrorIssuer355,actor as mirrorActor355,
  verifyOriginal as mirrorStarter355,signup as mirrorOpen355};
export type {Source as MirrorSource355};
async function verifyOriginal(env:Env,s:Source,r:Pick<Receipt,'revision'|'starts'|'thread'>){
 const link=await reactionPost348(env,s.id,s.revision);
 if(!link||!signup(s)||r.revision!==s.revision||r.starts!==s.starts_at||link.thread!==r.thread)return false;
 const path='/channels/'+link.thread;
 const [thread,first]=await Promise.all([discord(env,'GET',path),discord(env,'GET',path+'/messages/'+link.thread)]);
 return thread.status===200&&first.status===200&&matchesStarter348(link.event,link.thread,thread.value,first.value)&&await signedRoster382(env,link.event,first.value);
}

async function ready(env:Env,s:Source,a?:GuildActor219){
 return (!a||a.guild===guild&&a.id===s.actor&&a.birth===s.birth&&a.generation===s.generation&&a.version===s.version)&&
   forumEnabled342(env)&&await boardPermit355(env,actor(env,s,a));
}
async function proposal(env:Env,s:Source,prior:Receipt|null,design:string){
 if(!signup(s)||!forumEnabled342(env)||prior&&(prior.revision>s.revision||prior.revision===s.revision&&prior.starts!==s.starts_at))return null;
 const post=await reactionPost348(env,s.id,s.revision).catch(()=>null);
 if(!post||prior&&post.thread!==prior.thread)return null;
 const mark=prior?.mark??(await sign(env.COOKIE_SECRET,'mirror-mark355',s.id)).slice(0,12);
 const r:Receipt={format:357,art:raidIcon357(s.title),state:'paused',message:prior?.message??null,digest:prior?.digest??'',target:'',thread:post.thread,revision:s.revision,
   starts:s.starts_at,design,mark,issuer:await issuer(env,s),grant:'',nonce:'',at:0,next:0};
 r.grant=await grant(env,s,r);
 return r;
}

// Only the attended confirmation can create. A crash after the claim
// requires an exact read of the original message, never a second POST.
async function publish(env:Env,s:Source,r:Receipt,stop:boolean,prior:Receipt|null,a?:GuildActor219,until=0):Promise<string>{
 const payload=body(s,r,stop),target=await digest(payload),old=r.message;
 if(!a&&!old||stop&&!old||!stop&&!signup(s)||!await ready(env,s,a)||r.grant!==await grant(env,s,r))throw held();
 // Before an edit Discord still has the previously signed button IDs. Keep
 // those distinct from the replacement IDs, including after a lost PATCH.
 if(old&&(!prior||prior.message!==old||prior.thread!==r.thread||prior.digest!==r.digest))throw held();
 if(!await boardRoom355(env,s.actor,true)||old&&await message(env,s.id,prior!,old)!==r.digest||
    !stop&&!await verifyOriginal(env,s,r))throw held();
 const base:Receipt={...r,state:stop?'paused':'live',target:'',nonce:randomToken(),at:now(),next:now()+240};
 if(a&&until<=now())throw held();
 if(old&&target===r.digest){
   await save(env,s,base,a);return base.state;
 }
 const before=prior&&r.revision!==prior.revision?{revision:prior.revision,starts:prior.starts}:undefined;
 const next={...base,state:'sending' as const,target,before};
 const claim=await save(env,s,next,a);
 let settle:Source=claim;
 const same=async()=>{
   const fresh=await read(env,s.id);
   if(!fresh||fresh.prior!==claim.prior||fresh.actor!==s.actor||fresh.birth!==s.birth||
     fresh.generation!==s.generation||fresh.version!==s.version)return 'held';
   // If the organizer saves another edit during a refresh, remember only
   // what was actually verified. The next sweep can catch up from that ID.
   if(!a&&old&&!stop&&fresh.revision>s.revision){settle=fresh;return 'newer';}
   if(fresh.revision!==s.revision||fresh.starts_at!==s.starts_at)return 'held';
   if(stop)return 'same';
   if(!signup(fresh)||(await reactionPost348(env,s.id,s.revision))?.thread!==r.thread)return 'held';
   if(await digest(body(fresh,r,false))===target)return 'same';
   return !a&&old?'newer':'held';
 };
 const refused:Receipt={...(prior??base),state:'held',target:''};
 let final:Receipt=refused,pointer:string|null=null;
 try{
   const check=await ready(env,s,a)&&(!old||await message(env,s.id,prior!,old)===r.digest)?await same():'held';
   if(check==='newer'&&prior)final={...prior,next:now()+240};
   if(check==='same'&&(!a||until>now())){
     final={...next,state:'unknown'};
     const result=old?await discord(env,'PATCH',room+'/'+old,payload):
       await discord(env,'POST',room,{...payload,nonce:next.nonce,enforce_nonce:true});
     if(knownRefusal(result.status))final=refused;
     else if(result.status===200&&ownMessage(result.value,{guild,channel,host:''},bot)&&(!old||old===result.value.id)&&
         await verifyMessage(result.value,s.id,r,result.value.id)===target){
       pointer=result.value.id;
       if(await message(env,s.id,r,pointer)===target&&await ready(env,s,a)&&await same()!=='held')
         final={...base,digest:target,message:pointer};
     }
   }
 }catch{/* Ambiguous success stays unknown. */}
 if(!old)await settlePublic355(env,s.id,'card',cardRef(next),pointer?'known':final.state==='held'?'refused':'unknown',pointer);
 await save(env,settle,final);
 return final.state;
}
const expiry=publicExpiry355(prefix,'card');
export const mirrorDue355=`(${expiry.due}) OR (key GLOB '${prefix}*' AND CASE WHEN json_valid(value) THEN
  json_extract(value,'$.blocked') IS NULL AND json_extract(value,'$.r.state')='live' AND json_extract(value,'$.r.next')<=unixepoch() END)`;

// One due mirror per sweep. Unchanged snapshots rotate to the end, preventing
// an old date or unavailable organizer from starving other approved dates.
export async function advanceMirror355(env:Env):Promise<string>{
 const enabled=forumEnabled342(env);
 const row=await env.DB.prepare('SELECT key,value,('+expiry.due+') expired FROM site_settings WHERE '+(enabled?mirrorDue355:expiry.due)+
   ' ORDER BY updated_at,key LIMIT 1').first<{key:string;value:string;expired:number}>();
 if(!row)return enabled?'idle':'disabled';
 if(row.expired)return expiry.run(env,row);
 const id=row.key.slice(prefix.length),s=await read(env,id);
 const block=async()=>{
   // Preserve a pre-existing message ID and its receipt on an account hold.
   await env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.blocked',1),updated_at=unixepoch()
     WHERE key=?1 AND value=?2`).bind(row.key,row.value).run();
   return 'held';
 };
 if(!s)return block();
 if(s.prior!==row.value)return 'raced';
 const r=await receipt(env,s).catch(()=>null);
 if(!r||r.state!=='live'||!r.message)return block();
 try{
   if(r.grant!==await grant(env,s,r))throw held();
   const close=!signup(s);
   if(!close&&s.revision>r.revision){
     // A different date's forum may have consumed this tick. Wait for
     // the same signed starter before publishing any updated title or time.
     const current=await reactionPost348(env,s.id,s.revision);
     if(!current){
       await save(env,s,{...r,next:now()+240});
       return 'waiting';
     }
     if(current.thread!==r.thread)throw held();
     const renewed={...r,revision:s.revision,starts:s.starts_at};
     renewed.grant=await grant(env,s,renewed);
     return await publish(env,s,renewed,false,r);
   }
   if(!close&&(s.revision!==r.revision||s.starts_at!==r.starts))throw held();
   if(!close&&await digest(body(s,r,false))===r.digest){
     if((await reactionPost348(env,s.id,s.revision))?.thread!==r.thread)throw held();
     await save(env,s,{...r,next:now()+240});
     return 'unchanged';
   }
   return await publish(env,s,r,close,r);
 }catch{
   // A fresh or uncertain claim will not match the old raw row.
   const next={...r,state:'held' as const};
   const replacement=JSON.stringify({r:next,proof:await seal(env,id,next)});
   await env.DB.prepare('UPDATE site_settings SET value=?3,updated_at=unixepoch() WHERE key=?1 AND value=?2')
     .bind(row.key,row.value,replacement).run();
   return 'held';
 }
}

export async function mirror355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 if(a.guild!==guild||!forumEnabled342(env)||!await guildStaffNow219(env,a))throw held();
 const s=await read(env,e.id);
 if(!s||s.actor!==a.id||s.revision!==e.revision||s.starts_at!==e.starts_at||a.birth!==s.birth||a.generation!==s.generation||a.version!==s.version)throw held();
 const old=await receipt(env,s);
 const notice=(text:string):OpsView343=>({title,lines:[text],actions:[home]});
 if(old&&(old.state==='sending'||old.state==='unknown')){
   const can=old.state==='unknown'||old.at+180<=now();
   if(value==='view')return {title,lines:['Unconfirmed delivery. No second post will be sent.',
     can?'Enter only the original message ID in #raid-announcements to check it.':'Wait three minutes before checking the original.',
     'Card '+old.mark+(old.message?' · '+old.message:'')],actions:[home],form:can};
   if(value!=='form'||!can||!snow(f.message)||f.order||f.color||f.sort||old.message&&old.message!==f.message||
      !await ready(env,s,a)||!await boardRoom355(env,a.id,true))throw held();
   const readback=await discord(env,'GET',room+'/'+f.message);
   if(readback.status!==200)throw held();
   let got=await verifyMessage(readback.value,s.id,old,f.message);
   if(!got&&old.before){
     // Read-only recovery of a failed edit where Discord kept the old buttons.
     got=await verifyMessage(readback.value,s.id,{...old,...old.before},f.message);
     if(got!==old.digest)throw held();
     Object.assign(old,old.before);
   }
   delete old.before;
   if(!got||got!==old.target&&got!==old.digest)throw held();
   if(!old.message)await settlePublic355(env,s.id,'card',cardRef(old),'known',f.message);
   await save(env,s,{...old,state:'held',message:f.message,digest:got,target:'',nonce:randomToken()},a);
   return notice('Original card identified. Refresh to review the next edit or replace its contents with a pause notice.');
 }
 const request=/^(apply|stop):([DCSRBKTOPW]{1,10}-[A-F0-9]{6}-(?:role|name|most|least)):(\d{10}):([\w-]{43})$/.exec(value);
 const presets={compact:'DTCRW-D9A84C-role',progress:'DTPORBW-24A38A-most',recruiting:'DKRPW-7389E6-least'};
 const preset=Object.entries(presets).find(([k])=>value==='design:'+k)?.[1];
 if(!preset&&!request&&value!=='view'&&value!=='form'||f.message)throw held();
 const current=old?.design??standard;
 const order=layout(current);
 const design=request?.[2]??preset??[f.order?.toUpperCase()||order.order,f.color?.replace(/^#/,'').toUpperCase()||current.split('-')[1],
   f.sort?.toLowerCase()||order.sort].join('-');
 const style=layout(design);
 const draft=await proposal(env,s,old,design);
 const until=request?Number(request[3]):Math.min(a.deadline,now()+180);
 const issue=async(r:Receipt,stop:boolean)=>{
   const action=(stop?'stop:':'apply:')+r.design+':'+until;
   const text=await digest(body(s,r,stop));
   const stamp=JSON.stringify([action,a.id,a.version,a.generation,a.birth,s.id,s.revision,s.prior,r.thread,text]);
   return action+':'+await sign(env.COOKIE_SECRET,'mirror-review355',stamp);
 };
 if(request){
   const stop=request[1]==='stop',r=stop?old:draft;
   if(!r||until<=now()||until>Math.min(a.deadline,now()+180)||value!==await issue(r,stop))throw held();
   if(stop)r.grant=await grant(env,s,r);
   const outcome=await publish(env,s,r,stop,old,a,until);
   return notice(outcome==='live'?'Live in #raid-announcements. The card follows this signup and updates in place.':
     outcome==='paused'?'Paused. The original announcement now shows the inactive notice.':
     'Publication is on hold. Refresh to check the original. Do not post another card.');
 }
 const actions:NonNullable<OpsView343['actions']>=[];
 const lines=[old?.state==='live'&&!JSON.parse(s.prior!).blocked?'Automatic edits on.':'Automatic edits off.',
   'One announcement in #raid-announcements links to the original #raid-signups post. The buttons share that date’s signup. No pings.'];
 if(old?.message)lines.push('https://discord.com/channels/'+guild+'/'+channel+'/'+old.message);
 if(old?.message&&old.state!=='paused'){
   lines.push('Pause replaces the original with “'+inert+'” and removes all buttons.');
   actions.push({label:'Pause and replace this card',value:await issue(old,true)});
 }
 if(!draft)return {title,lines:[...lines,'This card needs the current signup in the original thread. After an edit, wait for the signup to refresh. Paired dates stay separate.'],actions:[...actions,home]};
 const preview=body(s,draft,false).embeds[0]!;
 lines.push('Edit the line order · D date, C replies, S seats, R roles, B bench, K deadline, T countdown, O still to confirm, P seat bar, W website roster. Include each once. Sort accepted roles by role, name, most or least.',
  'Preview · '+style.order+' · #'+design.split('-')[1]+' · '+style.sort,
  s.cutoff<=now()?'Signups closed. Buttons return when signups reopen.':'Sign up · Tentative · Can’t make it · Remind me · Original signup',
   'The card follows the original signup as raid details and counts change. At the start or on cancellation, Olympus removes the buttons and marks the card inactive.');
 actions.unshift({label:old?.message?'Apply preview to this card':'Publish card and enable updates',value:await issue(draft,false)});
 for(const k of Object.keys(presets))actions.push({label:'Preview · '+k,value:'design:'+k});
 return {title,lines,actions:[...actions,home],form:true,card:{title:preview.title,color:preview.color,lines:preview.description.split('\n'),
   author:preview.author,thumbnail:preview.thumbnail}};
}
