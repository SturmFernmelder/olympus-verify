import {apiJson} from './site-core';
import type {Env} from './env';
import {guildActorFence219, currentGuildActor219, type GuildActor219} from './guild-command-authority219';
import {webPlannerScope340} from './raid-web-authority340';
import {foreverMember343, sourceAccess343, resourceInventory394, snow343, wickDeny} from './raid-resources343-provider';
import {discord} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild, VERIFY_APP_ID as bot, holdsForeverQuarantine338} from './forever-discord';

// The 40-player office is intentionally narrower than scheduling authority.
// Neither a site officer flag nor a PRIME Raid Lead role implies this grant.
const leader='1578862258501460034', root='/guilds/'+guild;
const groups=['40','20 A','20 B','10 A1','10 A2','10 B1','10 B2'];
const teams=['A1','A2','B1','B2'];
const assistantSeats=['','','B','','A2','B1','B2'];
const access=1024|1048576, mute=1<<22;
type State={name:string; revision:string; ids:string[]; held:boolean};
type Obj=Record<string,unknown>;
function object(v:unknown): v is Obj {return !!v&&typeof v==='object'&&!Array.isArray(v);}
function ensure(yes:unknown):asserts yes {if(!yes)throw Error('division checks held');}
const roleName=(s:State,n:number)=>s.name+' · '+groups[n];
const title=(s:State)=>'Olympus · '+s.name;
const key=(a:GuildActor219)=>'raid-tools343:division394:'+a.birth+':'+(a.generation??'-');
const failure=(message:string,status=409)=>apiJson({error:'division_held',message},status);
const format=(name:string)=>/^[\p{L}\p{N}][\p{L}\p{N} ’'-]{2,31}$/u.test(name)&&!/[0-9]{16}/.test(name);
function payload(s:State,a:GuildActor219,viewer:string) {
 const steps=s.ids.length;
 return apiJson({ok:true,account:a.id,viewer,revision:s.revision,name:s.name,steps,total:15,
   phase:s.held?'held':!s.name?'new':steps===15?'ready':'building',
   rooms:s.ids.slice(8).map((id,n)=>({label:roleName(s,n),link:'https://discord.com/channels/'+guild+'/'+id}))});
}
async function allowed(env:Env,a:GuildActor219){
 const actor=await foreverMember343(env,a.id);
 return actor?.ok&&actor.roles.includes(leader)&&await currentGuildActor219(env,a);
}
// Reserve every mutation before contacting Discord. A lost response leaves
// this exact generation locked. A second tab cannot replay an old creation.
async function persist(env:Env,a:GuildActor219,s:State,held:boolean) {
 const next={...s,normalized:s.name.toLowerCase(),revision:crypto.randomUUID(),held};
 const saved=await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
   SELECT ?2,?3,?1,unixepoch() WHERE ${guildActorFence219(env,a,1)}
   AND (?4<>'new' OR NOT EXISTS(SELECT 1 FROM site_settings WHERE key GLOB 'raid-tools343:division394:*'
     AND value->>'normalized'=?3->>'normalized'))
   AND (?4='new' OR EXISTS(SELECT 1 FROM site_settings WHERE key=?2 AND updated_by=?1 AND value->>'revision'=?4))
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
   WHERE site_settings.updated_by=?1 AND site_settings.value->>'revision'=?4`)
   .bind(a.id,key(a),JSON.stringify(next),s.revision).run();
 ensure(saved.meta.changes===1);
 s.revision=next.revision;s.held=held;
}
const rule=(id:string,type:number,allow:number,deny=0)=>({id,type,allow:String(allow),deny:String(deny)});
function room(a:GuildActor219,s:State,n:number) {
 const rules=[rule(guild,0,0,access),rule(bot,1,access),rule(a.id,1,access|mute)];
 if(n<0)return {name:title(s),type:4,permission_overwrites:rules};
 return {name:roleName(s,n),type:2,parent_id:s.ids[7],user_limit:n===0?43:n<=2?23:13,
   permission_overwrites:[...rules,rule(s.ids[n],0,access)]};
}
function assistant(a:GuildActor219,s:State,n:number,r:Obj):string|undefined {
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
async function inventory(env:Env,a:GuildActor219,s:State) {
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
     ensure(Number(owned.position)>0&&Number(owned.position)<highest);
   }
   else {
     const user=assistant(a,s,i-8,unique(channels,id));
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
 ensure(roles.length+Math.max(0,7-s.ids.length)<=250&&channels.length+Math.min(8,15-s.ids.length)<=500);
 for(const c of [...roles,...channels]){
   if(typeof c.name!=='string'||s.ids.includes(String(c.id)))continue;
   const label=c.name.toLowerCase();
   ensure(label!==title(s).toLowerCase()&&!groups.some((_,i)=>roleName(s,i).toLowerCase()===label));
 }
 return assists;
}
async function createStep(env:Env,a:GuildActor219,s:State){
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
async function assignment(env:Env,a:GuildActor219,s:State,b:Obj,assists:Map<string,string>){
 const id=b.user,group=String(b.group),index=teams.indexOf(group),grant=b.op==='assign';
 const seat=b.assistant??'';
 ensure(snow343(id)&&id!==a.id&&id!==bot&&typeof b.group==='string'&&index>=0&&typeof seat==='string');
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
 ensure(await allowed(env,a));
 await persist(env,a,s,true);
 const delegate=async()=>{
   for(const label of edits){
     const path='/channels/'+s.ids[8+assistantSeats.indexOf(label)]+'/permissions/'+id;
     ensure((await discord(env,method,path,grant?{type:1,allow:String(mute),deny:'0'}:undefined)).status===204);
   }
 };
 if(!grant)await delegate();
 for(const role of change){
   ensure((await discord(env,method,root+'/members/'+id+'/roles/'+role)).status===204);
 }
 if(grant)await delegate();
 const after=await foreverMember343(env,id);
 const final=await inventory(env,a,s);
 ensure(after&&(!grant||after.ok)&&wanted.every(r=>after.roles.includes(r)===grant));
 ensure(edits.every(label=>grant?final.get(label)===id:!final.has(label)));
 await persist(env,a,s,false);
}
export async function division394(env:Env,a:GuildActor219,b:Obj) {
 try {
   const viewer=await webPlannerScope340(env,a);
   if(!(await allowed(env,a)))return failure('An approved 40-player Raid Leader in Olympus Forever can manage these rooms.',403);
   const row=await env.DB.prepare('SELECT value FROM site_settings WHERE key=? AND updated_by=?').bind(key(a),a.id).first<{value:string}>();
   const s:State=row?JSON.parse(row.value):{name:'',revision:'new',ids:[],held:false};
   ensure(Array.isArray(s.ids)&&s.ids.length<=15&&s.ids.every(snow343)&&new Set(s.ids).size===s.ids.length&&(!row||format(s.name)));
   if(b.op==='read')return payload(s,a,viewer);
   if(s.held||b.viewer!==viewer||b.revision!==s.revision)return failure('Reopen Team voice rooms to review the current setup.');
   if(b.op==='claim'){
     ensure(!row&&typeof b.name==='string');
     s.name=b.name.trim().normalize('NFC');
     if(!format(s.name))return failure('Use 3–32 letters, digits, spaces, apostrophes or hyphens.',400);
     await inventory(env,a,s);
     await persist(env,a,s,false);
   }else if(b.op==='advance'){
     ensure(row&&s.ids.length<15);
     await inventory(env,a,s);
     ensure(await allowed(env,a));
     await persist(env,a,s,true);
     const done=await createStep(env,a,s);
     await persist(env,a,s,false);
     if(!done)return failure('Discord rate limit. Wait a minute and reopen Team voice rooms to resume.');
   }else if(b.op==='assign'||b.op==='remove'){
     ensure(row&&s.ids.length===15);
     await assignment(env,a,s,b,await inventory(env,a,s));
   }else return failure('Choose a team action.',400);
   return payload(s,a,viewer);
 }catch{return failure('Team action held. Reopen the team to check progress. Ask staff to review any unfinished Discord changes.');}
}
