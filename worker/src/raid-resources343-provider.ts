import type {Env} from './env';
import {now} from './db';
import {discord} from './community-event-delivery';
import {validForeverInstall,ASMONGOLD_ID,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,holdsForeverQuarantine338} from './forever-discord';
import {heldBlockingRole} from './roles';
import {hasCanonicalMemberAccess233} from './canonical-ranks233';
import {discordCommandOwner225} from './discord-command-owner225';

const path='/guilds/'+guild;
const view=1n<<10n,history=1n<<16n,connect=1n<<20n,send=1n<<11n;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
export const snow343=(x:unknown):x is string=>typeof x==='string'&&/^[1-9]\d{16,19}$/.test(x);
const unique=(xs:unknown[])=>new Set(xs).size===xs.length;
export type Owned343={name:string;voice:boolean;role?:string;room?:string;roomShape?:string;grants:string[]};
export class Uncertain343 extends Error {}
// Only read-only transport failures can be reconsidered on a later tick.
// A provider mutation with an unclear result still needs manual review.
export class SeatRead344 extends Error {
  constructor(readonly code:number){super('Discord resource read unavailable');}
}
export async function resourceRead(env:Env,p:string){
  const r=await discord(env,'GET',p).catch(()=>{throw new SeatRead344(0);});
  // A timeout during a successful GET body read is also an unavailable read.
  // The caller still treats all failed post-write readbacks as uncertain.
  if(r.status===200&&r.value==null)throw new SeatRead344(0);
  if(r.status===429||r.status>=500&&r.status<=599)throw new SeatRead344(r.status);
  return r;
}
const hold=()=>new Error('resource proof unavailable');
const roleBody=(q:Owned343)=>({name:q.name,permissions:'0',mentionable:false,hoist:false});
function roomBody(q:Owned343){
  if(!q.role)throw hold();
  return {name:q.name,type:2,user_limit:40,permission_overwrites:[
    {id:guild,type:0,allow:'0',deny:String(view|connect|send)},
    {id:q.role,type:0,allow:String(view|connect),deny:'0'},
    {id:bot,type:1,allow:String(view|history|connect),deny:'0'}
  ]};
}
function exactRole(q:Owned343,r:Record<string,unknown>){
  return snow343(r.id)&&r.id!==guild&&r.name===q.name&&r.permissions==='0'&&r.managed===false&&
    r.mentionable===false&&r.hoist===false&&r.tags==null&&r.icon==null&&r.unicode_emoji==null&&
    (r.flags??0)===0&&(r.color??0)===0&&(r.colors==null||obj(r.colors)&&r.colors.primary_color===0&&
      r.colors.secondary_color==null&&r.colors.tertiary_color==null);
}
// Discord may choose the initial bitrate and region. Pin those actual settings
// instead of guessing defaults, and refuse to retire a repurposed voice room.
const roomShape=(c:Record<string,unknown>)=>JSON.stringify([c.bitrate,c.rtc_region,c.video_quality_mode??1,c.flags??0,c.rate_limit_per_user??0]);
// Forever's Wick adds this one deny-only Quarantine overwrite asynchronously.
export const wickDeny=String(1n|view|send|(1n<<35n)|(1n<<36n)|(1n<<38n));
function roomRules(q:Owned343,actual:unknown){
  const required=roomBody(q).permission_overwrites;
  if(!Array.isArray(actual)||actual.length<required.length||actual.length>required.length+1)return false;
  if(!required.every(w=>actual.some(a=>obj(a)&&a.id===w.id&&a.type===w.type&&a.allow===w.allow&&a.deny===w.deny)))return false;
  return actual.length===required.length||actual.some(a=>obj(a)&&snow343(a.id)&&holdsForeverQuarantine338([a.id])&&
    a.type===0&&a.allow==='0'&&a.deny===wickDeny);
}
function exactRoom(q:Owned343,c:Record<string,unknown>){
  return snow343(c.id)&&c.guild_id===guild&&c.type===2&&c.name===q.name&&c.parent_id==null&&c.user_limit===40&&
    c.last_message_id==null&&c.topic==null&&c.status==null&&!c.nsfw&&(!q.room||q.roomShape===roomShape(c))&&roomRules(q,c.permission_overwrites);
}
async function get(env:Env,p:string){
  const r=await resourceRead(env,p);
  if(r.status!==200||!obj(r.value))throw hold();
  return r.value;
}
// Discord may keep a past timestamp after a timeout ends. Allow only
// canonical UTC values from a fully elapsed second. Date.parse by itself
// normalizes impossible calendar dates and accepts local times.
function expiredTimeout(value:unknown){
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/.test(value))return false;
  const seconds=value.slice(0,19),ms=Date.parse(seconds+'Z');
  return Number.isFinite(ms)&&ms<now()*1000&&new Date(ms).toISOString().slice(0,19)===seconds;
}
export function member(m:unknown,id:string,isBot=false){
  if(!obj(m)||!obj(m.user)||m.user.id!==id||(m.user.bot??false)!==isBot||
      !Array.isArray(m.roles)||m.roles.length>250||!m.roles.every(snow343)||!unique(m.roles))throw hold();
  const expired=!isBot&&expiredTimeout(m.communication_disabled_until);
  return {roles:m.roles,expired,ok:(m.pending??false)===false&&
    (m.communication_disabled_until==null||expired)&&!holdsForeverQuarantine338(m.roles)};
}
// Consume the same two fresh replies for staff, membership and timeout
// checks. Do not keep a user cache across requests, dates or writes.
export async function deliveryRoles350(env:Env,id:string){
  if(!validForeverInstall(env)||!snow343(id))return null;
  const [forever,source]=await Promise.all([path,'/guilds/'+ASMONGOLD_ID].map(async base=>{
    const reply=await resourceRead(env,base+'/members/'+id);
    const m=reply.value;
    if(reply.status!==200||!obj(m)||!obj(m.user)||m.user.bot!==undefined&&m.user.bot!==false||
       m.pending!==undefined&&m.pending!==false)return null;
    const result=member(m,id);
    if(!result.ok||base===path&&(typeof m.user.username!=='string'||!m.user.username))return null;
    return result.roles;
  }));
  return forever&&source&&sourceAllowed350(env,id,source)?source:null;
}
function sourceAllowed350(env:Env,id:string,roles:string[]){
  return !heldBlockingRole(env,roles)&&(hasCanonicalMemberAccess233(env,roles)||discordCommandOwner225(env,id,ASMONGOLD_ID));
}
export async function foreverMember343(env:Env,id:string){
  if(!snow343(id))throw hold();
  const result=await resourceRead(env,path+'/members/'+id);
  if(result.status===404)return null;
  if(result.status!==200)throw hold();
  return member(result.value,id);
}
async function sourceSeat(env:Env,id:string){
  if(!snow343(id))throw hold();
  const result=await resourceRead(env,'/guilds/'+ASMONGOLD_ID+'/members/'+id);
  if(result.status===404)return null;
  if(result.status!==200)throw hold();
  const m=member(result.value,id);
  return {expired:m.expired,ok:m.ok&&sourceAllowed350(env,id,m.roles)};
}
export async function sourceAccess343(env:Env,id:string){
  return (await sourceSeat(env,id))?.ok===true;
}
// Private to the requesting organizer. Never persist or return another
// raider's status, role IDs, timestamp or moderation history.
export async function ownSeatAccess347(env:Env,id:string){
  const [forever,source]=await Promise.all([foreverMember343(env,id),sourceSeat(env,id)]);
  return [forever,source].map((m,i)=>(i?'Asmongold':'Olympus Forever')+' · '+
    (!m?'Membership missing. Check the signed-in Discord account.':
      !m.ok?'Access unavailable. Check server screening, restrictions and guild access with a moderator.':
      m.expired?'Access confirmed. A past timeout has expired.':'Access confirmed.'));
}

export class InventoryHold346 extends Error {
  constructor(readonly check:'role'|'voice'|'reuse'|'holders'){super('Discord inventory mismatch');}
}

// Never follow a display name to an existing object. Names are a second check
// on the signed, bot-created IDs. Unexpected use outside this event freezes it.
export async function resourceInventory394(env:Env){
  const [self,g,m,response]=await Promise.all([get(env,'/users/@me'),get(env,path),get(env,path+'/members/'+bot),resourceRead(env,path+'/channels')]);
  const actor=member(m,bot,true),channels=response.value;
  if(self.id!==bot||self.bot!==true||!actor.ok||g.id!==guild||!Array.isArray(g.roles)||g.roles.length>250||
      response.status!==200||!Array.isArray(channels)||channels.length>500)throw hold();
  let highest=0,permissions=0n;
  const roles=new Map<string,Record<string,unknown>>();
  for(const r of g.roles){
    if(!obj(r)||!snow343(r.id)||roles.has(r.id)||typeof r.permissions!=='string'||!/^\d{1,20}$/.test(r.permissions)||
       typeof r.position!=='number'||!Number.isSafeInteger(r.position)||r.position<0)throw hold();
    roles.set(r.id,r);
    if(r.id===guild||actor.roles.includes(r.id)){
      highest=Math.max(highest,r.position);
      permissions|=BigInt(r.permissions);
    }

  }
  // GET Guild Channels omits channels hidden from the bot. Without full
  // visibility we could miss an unrelated role overwrite. Never change the
  // installation's permissions or mistake a quarantine for a missing grant.
  if(!roles.has(guild)||!actor.roles.every(r=>roles.has(r))||!(permissions&8n)||!highest)throw hold();
  return {roles,channels:channels as Record<string,unknown>[],highest};
}
export async function inventory343(env:Env,q:Owned343){
  const {roles,channels,highest}=await resourceInventory394(env);
  for(const r of roles.values())if(r.name===q.name&&r.id!==q.role)throw new InventoryHold346('reuse');
  const owned=q.role&&roles.get(q.role);
  if(q.role&&(!owned||!exactRole(q,owned)||Number(owned.position)<1||Number(owned.position)>=highest))throw new InventoryHold346('role');
  const ids=new Set<string>();
  for(const c of channels){
    if(!obj(c)||!snow343(c.id)||ids.has(c.id)||c.guild_id!==guild||!Array.isArray(c.permission_overwrites))throw hold();
    ids.add(c.id);
    if(c.id===q.room){
      if(!exactRoom(q,c))throw new InventoryHold346('voice');
    }else if(c.name===q.name||c.permission_overwrites.some(w=>!obj(w)||!snow343(w.id)||w.id===q.role))throw new InventoryHold346('reuse');
  }
  if(q.room&&!ids.has(q.room))throw new InventoryHold346('voice');
  if(!q.role)return 0;
  const counts=await get(env,path+'/roles/member-counts'),count=counts[q.role];
  if(typeof count!=='number'||!Number.isSafeInteger(count)||count<0||count>q.grants.length)throw new InventoryHold346('holders');
  return count;
}

export async function emptyRoom343(env:Env,q:Owned343){
  if(!q.room)throw hold();
  const p='/channels/'+q.room;
  const [c,history]=await Promise.all([get(env,p),resourceRead(env,p+'/messages?limit=1')]);
  if(c.id!==q.room||!exactRoom(q,c)||history.status!==200||!Array.isArray(history.value)||history.value.length)throw hold();
}

// Each request is attempted once, with a durable claim already written. A
// transport failure and a write with a missing readback have the same outcome.
export async function effect343(env:Env,q:Owned343,operation:'role'|'room'|'retireRoom'|'retireRole'|'assign'|'revoke',id?:string){
  const rolePath=path+'/roles';
  try{
    if(operation==='role'||operation==='room'){
      const isRole=operation==='role';
      const r=await discord(env,'POST',isRole?rolePath:path+'/channels',isRole?roleBody(q):roomBody(q));
      if(![200,201].includes(r.status)||!obj(r.value)||!snow343(r.value.id)||
          !(isRole?exactRole(q,r.value):exactRoom(q,r.value)))throw hold();
      if(isRole)q.role=r.value.id;
      else{q.room=r.value.id;q.roomShape=roomShape(r.value);}
      await inventory343(env,q);
    }else if(operation==='retireRoom'&&q.room){
      const p='/channels/'+q.room,r=await discord(env,'DELETE',p);
      if(r.status!==200||!obj(r.value)||r.value.id!==q.room||!exactRoom(q,r.value)||(await discord(env,'GET',p)).status!==404)throw hold();
      delete q.room;delete q.roomShape;
      await inventory343(env,q);
    }else if(operation==='retireRole'&&q.role&&!q.room){
      const p=rolePath+'/'+q.role;
      if((await discord(env,'DELETE',p)).status!==204||(await discord(env,'GET',p)).status!==404)throw hold();
      delete q.role;
      q.grants=[];
      await inventory343(env,q);
    }else if((operation==='assign'||operation==='revoke')&&q.role&&snow343(id)){
      const grant=operation==='assign';
      if((await discord(env,grant?'PUT':'DELETE',path+'/members/'+id+'/roles/'+q.role)).status!==204)throw hold();
      const after=await foreverMember343(env,id);
      if(!after||after.roles.includes(q.role)!==grant||grant&&!after.ok)throw hold();
    }else throw hold();
  }catch{throw new Uncertain343();}
}
