/** Only individual, guild-only external events in Olympus Forever. Discord's
 * Interested list is deliberately never fetched or used as a signup source. */
import type {Env} from './env';
import {discord} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,holdsForeverQuarantine338} from './forever-discord';
import {memberAllows} from './raid-poll-audience340';
import {snow343,resourceRead} from './raid-resources343-provider';
import {OpsInput343} from './raid-ops-types343';
import {sign} from './site-core';

const server='/guilds/'+guild;
export const eventsPath349=server+'/scheduled-events';
const location='World of Warcraft · Olympus Forever';
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const iso=(at:number)=>new Date(1000*at).toISOString();
const seconds=(v:unknown)=>{
  if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.0{1,6})?(?:Z|\+00:00)$/.test(v))return NaN;
  const n=Date.parse(v)/1000;
  return Number.isSafeInteger(n)&&iso(n).slice(0,19)===v.slice(0,19)?n:NaN;
};
const unavailable=()=>new OpsInput343('Check the original Discord event and bot access in Olympus Forever. A missing or edited event cannot be replaced automatically.');

export type NativePlan349={name:string;starts:number;ends:number};
export type NativeEvent349=NativePlan349&{id:string;status:number;digest:string};
export const nativeDigest349=(env:Env,p:NativePlan349)=>sign(env.COOKIE_SECRET,'raid-native-payload349',
  JSON.stringify([p.name,p.starts,p.ends]));
const description=(id:string,mark:string)=>'Sign up in /raid hub → Open event by ID → '+id+
  '. Interested in Discord does not reserve a seat. · Olympus '+mark;
export const nativePayload349=(p:NativePlan349,id:string,mark:string)=>({
  name:p.name,scheduled_start_time:iso(p.starts),scheduled_end_time:iso(p.ends),
  entity_metadata:{location},privacy_level:2,entity_type:3,channel_id:null,description:description(id,mark)
});

export async function nativeBot349(env:Env,creating:boolean){
  const [self,group,member]=await Promise.all(['/users/@me',server,server+'/members/'+bot].map(p=>discord(env,'GET',p)));
  const b=self.value,m=member.value;
  // No channel overwrite can grant a guild-level permission. Use the common
  // Discord role validator with no overwrites, plus the installation hold.
  const has=(bit:bigint)=>memberAllows(bot,group.value,m,{guild_id:guild,id:guild,permission_overwrites:[]},1n<<bit);
  if(self.status!==200||!obj(b)||b.id!==bot||b.bot!==true||group.status!==200||member.status!==200||
    !obj(m)||!obj(m.user)||m.user.bot!==true||!Array.isArray(m.roles)||holdsForeverQuarantine338(m.roles)||
    m.communication_disabled_until!=null||!(has(44n)||!creating&&has(33n)))
    throw new OpsInput343('Check Create Events on Olympus Verify in Forever and resolve any moderator hold. No permission changes are made here.');
}

export async function readNative349(env:Env,id:string,mark:string,expected:string){
  if(!snow343(expected))throw unavailable();
  const reply=await resourceRead(env,eventsPath349+'/'+expected);
  if(reply.status!==200)throw unavailable();
  return ownedNative349(env,id,mark,expected,reply.value);
}

export async function ownedNative349(env:Env,id:string,mark:string,expected:string|null,v:unknown):Promise<NativeEvent349>{
  if(!obj(v)||!snow343(v.id)||expected!==null&&v.id!==expected||v.creator_id!==bot||v.guild_id!==guild||
     v.creator!=null&&(!obj(v.creator)||v.creator.id!==bot||v.creator.bot!==true)||
     v.entity_type!==3||v.channel_id!==null||v.privacy_level!==2||v.recurrence_rule!=null||v.image!=null||
     v.description!==description(id,mark)||!obj(v.entity_metadata)||v.entity_metadata.location!==location||
     typeof v.name!=='string'||!v.name||v.name.length>80||typeof v.status!=='number'||![1,2,3,4].includes(v.status))throw unavailable();
  const starts=seconds(v.scheduled_start_time),ends=seconds(v.scheduled_end_time);
  if(!(ends>starts))throw unavailable();
  const p={starts,ends,name:v.name};
  return {...p,id:v.id,status:v.status,digest:await nativeDigest349(env,p)};
}

// An external event has no POST idempotency key. List only for collision
// detection, original ownership or recovery of our marked, bot-created event.
// An update must find that exact ID in the same fresh inventory used to
// clear collisions. A missing row can never turn an update into a create.
export async function inventory349(env:Env,id:string,mark:string,p?:NativePlan349,exclude?:string){
  const {status,value}=await discord(env,'GET',eventsPath349);
  if(status!==200||!Array.isArray(value)||value.length>100)throw unavailable();
  const ids=new Set<string>(),found:string[]=[];
  let original:NativeEvent349|undefined;
  for(const item of value){
    if(!obj(item)||!snow343(item.id)||ids.has(item.id)||item.guild_id!==guild||typeof item.name!=='string'||
       !Number.isFinite(Date.parse(String(item.scheduled_start_time)))||item.description!=null&&typeof item.description!=='string')throw unavailable();
    ids.add(item.id);
    if(item.id===exclude){
      original=await ownedNative349(env,id,mark,exclude,item);
      continue;
    }
    if(p&&((item.description??'').includes(id)||item.name.trim().toLowerCase()===p.name.toLowerCase()&&
      Date.parse(String(item.scheduled_start_time))===p.starts*1000))
      throw new OpsInput343('Another Forever event has this raid reference or the same title and start. Check the Events list before publishing.');
    if(item.description===description(id,mark))found.push(item.id);
  }
  if(p&&!exclude&&value.length>=100)throw new OpsInput343('Forever already has 100 scheduled or active events. Wait for a place to open.');
  if(exclude?!original:!p&&found.length!==1)throw unavailable();
  return {original,found:found[0]};
}
