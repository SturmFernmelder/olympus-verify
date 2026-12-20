import {apiJson} from './site-core';
import type {Env} from './env';
import {guildActorFence219, currentGuildActor219, type GuildActor219} from './guild-command-authority219';
import {webPlannerScope340} from './raid-web-authority340';
import {foreverMember343, sourceAccess343, resourceInventory394, resourceRead, snow343, wickDeny} from './raid-resources343-provider';
import {discord} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild, VERIFY_APP_ID as bot, holdsForeverQuarantine338} from './forever-discord';

// The 40-player office is intentionally narrower than scheduling authority.
// Neither a site officer flag nor a PRIME Raid Lead role implies this grant.
const leader='1578862258501460034', root='/guilds/'+guild;
const groups=['40','20 A','20 B','10 A1','10 A2','10 B1','10 B2'];
const teams=['A1','A2','B1','B2'];
const assistantSeats=['','','B','','A2','B1','B2'];
const access=1024|1048576, mute=1<<22;
type State={name:string; revision:string; ids:string[]; held:boolean; pilot?:true; retiring?:true};
type Obj=Record<string,unknown>;
function object(v:unknown): v is Obj {return !!v&&typeof v==='object'&&!Array.isArray(v);}
function ensure(yes:unknown):asserts yes {if(!yes)throw Error('division checks held');}
const roleName=(s:State,n:number)=>s.name+' · '+groups[n];
const title=(s:State)=>'Olympus · '+s.name;
const prefix='raid-tools343:division394:';
const key=(a:GuildActor219)=>prefix+a.birth+':'+(a.generation??'-');
type Division={id:string; key:string};
type Choice={name:string; revision:string};
const validRevision=(r:unknown)=>typeof r==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(r);
// Management never transfers the claim, its privacy scope or Discord overwrites.
const activeClaim=(source:'row'|'edit')=>`EXISTS(SELECT 1 FROM site_users u LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
  WHERE u.in_server=1 AND u.denied=0 AND (p.subject_id IS NULL OR p.state='active')
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')
  AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=u.discord_id AND m.banned=1)
  AND u.discord_id=${source==='row'?'w.updated_by':'?5'}
  AND ${source==='row'?'w.key':'?2'}='${prefix}'||u.account_incarnation||':'||coalesce(p.generation,'-'))`;
const failure=(message:string,status=409)=>apiJson({error:'division_held',message},status);
const format=(name:string)=>/^[\p{L}\p{N}][\p{L}\p{N} ’'-]{2,31}$/u.test(name)&&!/[0-9]{16}/.test(name);
function payload(s:State,a:GuildActor219,viewer:string,choices:Choice[]|undefined,delegated:boolean) {
 const steps=s.ids.length;
 return apiJson({ok:true,account:a.id,viewer,revision:s.revision,name:s.name,steps,total:15,choices,delegated,
   pilot:s.pilot===true,retiring:s.retiring===true,
   phase:s.held?'held':!s.name?'new':steps===15?'ready':'building',
   rooms:s.ids.slice(8).map((id,n)=>({label:roleName(s,n),link:'https://discord.com/channels/'+guild+'/'+id}))});
}
async function authority(env:Env,a:GuildActor219){
 const actor=await foreverMember343(env,a.id);
 if(!actor?.ok||a.guild!==guild)return;
 const proof=await resourceRead(env,root).catch(()=>null);
 const owner=proof?.status===200&&object(proof.value)&&proof.value.id===guild&&proof.value.owner_id===a.id;
 if((owner||actor.roles.includes(leader))&&await currentGuildActor219(env,a))return owner?'owner':'leader';
}
async function recheck(env:Env,a:GuildActor219,d:Division){
 const grant=await authority(env,a);
 ensure(grant==='owner'||(grant==='leader'&&d.id===a.id));
 return grant;
}
// Reserve every mutation before contacting Discord. A lost response leaves
// this exact generation locked. A second tab cannot replay an old creation.
async function persist(env:Env,a:GuildActor219,d:Division,s:State,held:boolean) {
 const next={...s,normalized:s.name.toLowerCase(),revision:crypto.randomUUID(),held};
 const saved=await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
   SELECT ?2,?3,?5,unixepoch() WHERE ${guildActorFence219(env,a,1)}
   AND (?5=?1 OR (?4<>'new' AND ${activeClaim('edit')}))
   AND (?4<>'new' OR NOT EXISTS(SELECT 1 FROM site_settings WHERE key GLOB 'raid-tools343:division394:*'
     AND value->>'normalized'=?3->>'normalized'))
   AND (?4='new' OR EXISTS(SELECT 1 FROM site_settings WHERE key=?2 AND updated_by=?5 AND value->>'revision'=?4))
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
   WHERE site_settings.updated_by=?5 AND site_settings.value->>'revision'=?4`)
   .bind(a.id,d.key,JSON.stringify(next),s.revision,d.id).run();
 ensure(saved.meta.changes===1);
 s.revision=next.revision;s.held=held;
}
const rule=(id:string,type:number,allow:number,deny=0)=>({id,type,allow:String(allow),deny:String(deny)});
function room(a:Division,s:State,n:number) {
 const rules=[rule(guild,0,0,access),rule(bot,1,access),rule(a.id,1,access|mute)];
 if(n<0)return {name:title(s),type:4,permission_overwrites:rules};
 return {name:roleName(s,n),type:2,parent_id:s.ids[7],user_limit:n===0?43:n<=2?23:13,
   permission_overwrites:[...rules,rule(s.ids[n],0,access)]};
}
function assistant(a:Division,s:State,n:number,r:Obj):string|undefined {
 const expect=room(a,s,n),list=r.permission_overwrites;
 ensure(r.guild_id===guild&&r.type===expect.type&&r.name===expect.name&&Array.isArray(list)&&list.every(object));
 if(n>=0)ensure(r.parent_id===s.ids[7]&&r.user_limit===expect.user_limit);
 const extras=list.slice();
 for(const rule of expect.permission_overwrites){
   const i=extras.findIndex(x=>x.id===rule.id&&x.type===rule.type&&x.allow===rule.allow&&x.deny===rule.deny);
   ensure(i>=0);extras.splice(i,1);
 }
 const wick=extras.findIndex(x=>snow343(x.id)&&holdsForeverQuarantine338([x.id])&&x.type===0&&x.allow==='0'&&x.deny===wickDeny);
 if(wick>=0)extras.splice(wick,1);
 if(!extras.length)return;
 const x=extras[0];
 ensure(assistantSeats[n]&&extras.length===1&&x.type===1&&snow343(x.id)&&x.id!==a.id&&x.id!==bot&&x.allow===String(mute)&&x.deny==='0');
 return x.id;
}
function safeRole(s:State,n:number,r:Obj){
 ensure(r.name===roleName(s,n)&&r.permissions==='0'&&r.managed===false&&r.mentionable===false&&r.hoist===false&&r.id!==guild);
}
async function inventory(env:Env,a:Division,s:State,cleanup=false) {
 const {roles:byId,channels,highest}=await resourceInventory394(env);
 const roles=[...byId.values()];
 ensure(channels.every(c=>object(c)&&snow343(c.id)&&c.guild_id===guild)&&new Set(channels.map(c=>c.id)).size===channels.length);
 const unique=(items:Obj[],id:string)=>{const matches=items.filter(r=>r.id===id);ensure(matches.length===1);return matches[0];};
 const assists=new Map<string,string>();
 for(let i=0;i<s.ids.length;i++){
   const id=s.ids[i];
   if(i<7){
     const owned=unique(roles,id);
     safeRole(s,i,owned);
     if(cleanup)ensure(owned.color===0&&owned.icon==null&&owned.unicode_emoji==null&&owned.tags==null);
     ensure(Number(owned.position)>0&&Number(owned.position)<highest);
   }
   else {
     const channel=unique(channels,id);
     const user=assistant(a,s,i-8,channel);
     if(cleanup)ensure(!channel.topic&&!channel.status&&channel.last_message_id==null&&!channel.nsfw);
     if(user)assists.set(assistantSeats[i-8],user);
   }
 }
 // Do not grant a team role if somebody has reused it for channel access elsewhere.
 for(const c of channels){
   ensure(Array.isArray(c.permission_overwrites)&&c.permission_overwrites.every(w=>object(w)&&snow343(w.id)&&(w.type===0||w.type===1)));
   for(const o of c.permission_overwrites)if(object(o)&&o.type===0&&typeof o.id==='string'){
     const index=s.ids.slice(0,7).indexOf(o.id);
     if(index>=0)ensure(c.id===s.ids[8+index]);
   }
 }
 if(cleanup){
   ensure(s.pilot&&!assists.size);
   if(s.ids[7])ensure(!channels.some(c=>c.parent_id===s.ids[7]&&!s.ids.slice(8).includes(String(c.id))));
   if(s.ids.length>8){
     const events=await resourceRead(env,root+'/scheduled-events');
     ensure(events.status===200&&Array.isArray(events.value)&&events.value.every(e=>object(e)&&!s.ids.includes(String(e.channel_id))));
   }
   if(s.ids.length){
     const r=await resourceRead(env,root+'/roles/member-counts'),counts=r.value;
     ensure(r.status===200&&object(counts)&&s.ids.slice(0,7).every(id=>counts[id]===0));
   }
 }else ensure(roles.length+Math.max(0,7-s.ids.length)<=250&&channels.length+Math.min(8,15-s.ids.length)<=500);
 for(const c of [...roles,...channels]){
   if(typeof c.name!=='string'||s.ids.includes(String(c.id)))continue;
   const label=c.name.toLowerCase();
   ensure(label!==title(s).toLowerCase()&&!groups.some((_,i)=>roleName(s,i).toLowerCase()===label));
 }
 return assists;
}
// A pilot can never be converted from a real team or delegated to another
// leader. Consume its own creation receipts in reverse order, one per request.
async function retirePilot(env:Env,a:GuildActor219,d:Division,s:State){
 ensure(d.id===a.id&&s.pilot&&/^Owner Test [a-f0-9]{8}$/.test(s.name));
 await inventory(env,d,s,true);
 const n=s.ids.length-1,id=s.ids[n];
 if(n>=8){
   const messages=await resourceRead(env,'/channels/'+id+'/messages?limit=1');
   ensure(messages.status===200&&Array.isArray(messages.value)&&messages.value.length===0);
 }
 ensure(await recheck(env,a,d)==='owner');
 if(id){
   s.retiring=true;
   await persist(env,a,d,s,true);
   const path=n<7?root+'/roles/'+id:'/channels/'+id;
   const result=await discord(env,'DELETE',path);
   if(result.status===429){
     await persist(env,a,d,s,false);
     return false;
   }
   if(n<7)ensure(result.status===204);
   else {
     ensure(result.status===200&&object(result.value)&&result.value.id===id);
     ensure(!assistant(d,s,n-8,result.value));
   }
   ensure((await resourceRead(env,path)).status===404);
   s.ids.pop();
   await persist(env,a,d,s,false);
 }
 if(!s.ids.length){
   const cleared=await env.DB.prepare(`DELETE FROM site_settings WHERE key=?2 AND updated_by=?1
     AND value->>'revision'=?3 AND value->>'pilot'=1 AND json_array_length(value,'$.ids')=0
     AND ${guildActorFence219(env,a,1)}`).bind(a.id,d.key,s.revision).run();
   ensure(cleared.meta.changes===1);
   s.revision='new';s.name='';delete s.pilot;delete s.retiring;
 }
 return true;
}
async function createStep(env:Env,a:Division,s:State){
 const step=s.ids.length,role=step<7;
 const data=role?{name:roleName(s,step),permissions:'0',mentionable:false,hoist:false}:room(a,s,step-8);
 const r=await discord(env,'POST',root+(role?'/roles':'/channels'),data);
 if(r.status===429)return false;
 ensure([200,201].includes(r.status)&&object(r.value)&&snow343(r.value.id)&&!s.ids.includes(r.value.id));
 if(role)safeRole(s,step,r.value);
 else ensure(!assistant(a,s,step-8,r.value));
 s.ids.push(r.value.id);
 return true;
}
async function assignment(env:Env,a:GuildActor219,d:Division,s:State,b:Obj,assists:Map<string,string>){
 const id=b.user,group=String(b.group),index=teams.indexOf(group),grant=b.op==='assign';
 const seat=b.assistant??'';
 ensure(snow343(id)&&id!==a.id&&id!==d.id&&id!==bot&&typeof b.group==='string'&&index>=0&&typeof seat==='string');
 ensure(!seat||(grant&&assistantSeats.includes(seat)&&group.startsWith(seat)&&(!assists.has(seat)||assists.get(seat)===id)));
 const wanted=[s.ids[0],s.ids[index<2?1:2],s.ids[3+index]];
 const member=await foreverMember343(env,id);
 ensure(member&&(!grant||(member.ok&&await sourceAccess343(env,id))));
 const owned=s.ids.slice(0,7).filter(r=>member.roles.includes(r));
 // Changing divisions is an explicit remove followed by an assignment.
 ensure(owned.every(r=>wanted.includes(r))&&(grant||owned.includes(wanted[2])));
 const change=grant?wanted.filter(r=>!owned.includes(r)):owned.reverse();
 const edits=grant?(seat&&!assists.has(seat)?[seat]:[]):[...assists].filter(([,v])=>v===id).map(([k])=>k);
 const method=grant?'PUT':'DELETE';
 const access=await recheck(env,a,d);
 await persist(env,a,d,s,true);
 // A role grant and an assistant permission are separate Discord calls.
 // If ownership transfers mid-change, stop and leave the reservation held.
 let sent=false;
 const write=async(path:string,body?:unknown)=>{
   if(sent&&access==='owner')ensure(await recheck(env,a,d)==='owner');
   sent=true;
   ensure((await discord(env,method,path,body)).status===204);
 };
 const delegate=async()=>{
   for(const label of edits){
     const path='/channels/'+s.ids[8+assistantSeats.indexOf(label)]+'/permissions/'+id;
     await write(path,grant?{type:1,allow:String(mute),deny:'0'}:undefined);
   }
 };
 if(!grant)await delegate();
 for(const role of change){
   await write(root+'/members/'+id+'/roles/'+role);
 }
 if(grant)await delegate();
 const after=await foreverMember343(env,id);
 const final=await inventory(env,d,s);
 ensure(after&&(!grant||after.ok)&&wanted.every(r=>after.roles.includes(r)===grant));
 ensure(edits.every(label=>grant?final.get(label)===id:!final.has(label)));
 await persist(env,a,d,s,false);
}
export async function division394(env:Env,a:GuildActor219,b:Obj) {
 try {
   const viewer=await webPlannerScope340(env,a);
   const grant=await authority(env,a),delegated=b.division!==undefined;
   if(!grant||(delegated&&grant!=='owner'))return failure('Only the Olympus Forever server owner and approved 40-player Raid Leaders can manage these rooms.',403);
   if(delegated)ensure(validRevision(b.division)&&b.op!=='claim');
   // Only a fresh server-owner proof opens the chooser. Its opaque references
   // expire on every change. Never accept a client-supplied claimant or key.
   const choices=grant==='owner'?(await env.DB.prepare(`SELECT w.value->>'name' name,w.value->>'revision' revision
     FROM site_settings w WHERE w.key GLOB '${prefix}*' AND w.updated_by<>?1
     AND ${activeClaim('row')}
     ORDER BY name COLLATE NOCASE`).bind(a.id).all<Choice>()).results:undefined;
   ensure(!choices||choices.every(c=>typeof c.name==='string'&&format(c.name)&&validRevision(c.revision)));
   const choice=choices?.find(c=>c.revision===b.division);
   if(delegated&&(!choice||choices?.filter(c=>c.revision===b.division).length!==1))return failure('That division changed. Check current divisions before continuing.');
   const row=await (choice?env.DB.prepare(`SELECT w.key,w.updated_by id,w.value FROM site_settings w
     WHERE w.key GLOB '${prefix}*' AND w.value->>'revision'=?1 AND w.updated_by<>?2
     AND ${activeClaim('row')}`).bind(choice.revision,a.id):
     env.DB.prepare('SELECT key,updated_by id,value FROM site_settings WHERE key=? AND updated_by=?').bind(key(a),a.id))
     .first<Division&{value:string}>();
   if(delegated)ensure(row&&snow343(row.id)&&row.id!==a.id);
   const d:Division=row??{id:a.id,key:key(a)};
   const s:State=row?JSON.parse(row.value):{name:'',revision:'new',ids:[],held:false};
   ensure(Array.isArray(s.ids)&&s.ids.length<=15&&s.ids.every(snow343)&&new Set(s.ids).size===s.ids.length&&
     (!row||typeof s.held==='boolean'&&typeof s.name==='string'&&format(s.name)&&validRevision(s.revision)));
   if(choice)ensure(choice.name===s.name&&choice.revision===s.revision);
   if(s.pilot)ensure(!delegated&&grant==='owner');
   if(b.op==='read')return payload(s,a,viewer,choices,delegated);
   if(s.held||b.viewer!==viewer||b.revision!==s.revision)return failure('Reopen Team voice rooms to review the current setup.');
   if(b.op==='pilot'||b.op==='claim'){
     ensure(!row&&!delegated);
     if(b.op==='pilot'){
       ensure(grant==='owner');
       s.pilot=true;
       s.name='Owner Test '+crypto.randomUUID().slice(0,8);
     }else{
       ensure(typeof b.name==='string');
       s.name=b.name.trim().normalize('NFC');
     }
     if(!format(s.name))return failure('Use 3–32 letters, digits, spaces, apostrophes or hyphens.',400);
     await inventory(env,d,s);
     const refreshed=await recheck(env,a,d);
     if(s.pilot)ensure(refreshed==='owner');
     await persist(env,a,d,s,false);
   }else if(b.op==='retirePilot'){
     ensure(row&&!delegated&&grant==='owner'&&s.pilot);
     if(!await retirePilot(env,a,d,s))return failure('Discord rate limit. Wait a minute and check the current division before finishing cleanup.');
   }else if(b.op==='advance'){
     ensure(row&&!s.retiring&&s.ids.length<15);
     await inventory(env,d,s);
     const refreshed=await recheck(env,a,d);
     if(s.pilot)ensure(refreshed==='owner');
     await persist(env,a,d,s,true);
     const done=await createStep(env,d,s);
     await persist(env,a,d,s,false);
     if(!done)return failure('Discord rate limit. Wait a minute and reopen Team voice rooms to resume.');
   }else if(b.op==='assign'||b.op==='remove'){
     ensure(row&&!s.pilot&&s.ids.length===15);
     await assignment(env,a,d,s,b,await inventory(env,d,s));
   }else return failure('Choose a team action.',400);
   if(choice)choice.revision=s.revision;
   return payload(s,a,viewer,choices,delegated);
 }catch{return failure('Team action held. Reopen the team to check progress. Ask staff to review any unfinished Discord changes.');}
}
