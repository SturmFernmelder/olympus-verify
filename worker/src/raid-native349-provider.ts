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
export const seconds349=(v:unknown)=>{
  if(typeof v!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.0{1,6})?(?:Z|\+00:00)$/.test(v))return NaN;
  const n=Date.parse(v)/1000;
  return Number.isSafeInteger(n)&&iso(n).slice(0,19)===v.slice(0,19)?n:NaN;
};
const unavailable=()=>new OpsInput343('Check the original Discord event and bot access in Olympus Forever. A missing or edited event cannot be replaced automatically.');

export type NativePlan349={name:string;starts:number;ends:number};
export type NativeEvent349=NativePlan349&{id:string;status:number;digest:string;copy?:string};
// Bind each version of the public text to this occurrence. Store only the
// keyed digest. Legacy receipts continue to require their exact original.
export const nativeCopy387=(env:Env,id:string,mark:string,text:string)=>
  sign(env.COOKIE_SECRET,'raid-native-description387',JSON.stringify([guild,bot,id,mark,text]));
async function matches387(env:Env,id:string,mark:string,text:unknown,copy?:string){
  if(typeof text!=='string'||text.length>1000)return false;
  return copy===undefined?text===description(id,mark):
    text.endsWith('\nOlympus '+mark)&&await nativeCopy387(env,id,mark,text)===copy;
}
export const nativeDigest349=(env:Env,p:NativePlan349)=>sign(env.COOKIE_SECRET,'raid-native-payload349',
  JSON.stringify([p.name,p.starts,p.ends]));
// Keep the pre-.384 description byte-for-byte for all previously sealed
// events. The new marks cannot match a legacy 12-character mark.
function description(id:string,mark:string){
  if(/^[er]384_[\w-]{12}$/.test(mark)){
    const detail='https://olympus.roachcouncil.com/#/community/calendar/'+id;
    return (mark.startsWith('e')?'Open the guild calendar for event details.':'Sign up in /raid hub or on Olympus.')+
      ' Interested in Discord does not reserve a seat.\n'+detail+'\nOlympus '+mark;
  }
  return 'Sign up in /raid hub → Open event by ID → '+id+
    '. Interested in Discord does not reserve a seat. · Olympus '+mark;
}
export const nativePayload349=(p:NativePlan349,id:string,mark:string)=>({
  name:p.name,scheduled_start_time:iso(p.starts),scheduled_end_time:iso(p.ends),
  entity_metadata:{location},privacy_level:2,entity_type:3,channel_id:null,description:description(id,mark)
});

export async function nativeBot349(env:Env,creating:boolean,foreign=false,trackRead=false){
  const [self,group,member]=await Promise.all(['/users/@me',server,server+'/members/'+bot].map(p=>
    trackRead?resourceRead(env,p):discord(env,'GET',p)));
  const b=self.value,m=member.value;
  // No channel overwrite can grant a guild-level permission. Use the common
  // Discord role validator with no overwrites, plus the installation hold.
  const has=(bit:bigint)=>memberAllows(bot,group.value,m,{guild_id:guild,id:guild,permission_overwrites:[]},1n<<bit);
  if(self.status!==200||!obj(b)||b.id!==bot||b.bot!==true||group.status!==200||member.status!==200||
    !obj(m)||!obj(m.user)||m.user.bot!==true||!Array.isArray(m.roles)||holdsForeverQuarantine338(m.roles)||
    m.communication_disabled_until!=null||!(foreign?has(33n):has(44n)||!creating&&has(33n)))
    throw new OpsInput343('Check '+(foreign?'Manage':'Create')+' Events on Olympus Verify in Forever and resolve any moderator hold. No permission changes are made here.');
}

export async function readNative349(env:Env,id:string,mark:string,expected:string,copy?:string,prior?:{digest:string;copy?:string}){
  if(!snow343(expected))throw unavailable();
  const reply=await resourceRead(env,eventsPath349+'/'+expected);
  if(reply.status!==200)throw unavailable();
  // An uncertain PATCH may still be serving its authenticated original.
  // Only an attended recovery or the immediate readback can accept this pair.
  if(prior&&obj(reply.value)&&await matches387(env,id,mark,reply.value.description,prior.copy)){
    const old=await ownedNative349(env,id,mark,expected,reply.value,prior.copy);
    if(old.digest===prior.digest)return old;
  }
  return ownedNative349(env,id,mark,expected,reply.value,copy);
}

export async function ownedNative349(env:Env,id:string,mark:string,expected:string|null,v:unknown,copy?:string):Promise<NativeEvent349>{
  if(!obj(v)||!snow343(v.id)||expected!==null&&v.id!==expected||v.creator_id!==bot||v.guild_id!==guild||
     v.creator!=null&&(!obj(v.creator)||v.creator.id!==bot||v.creator.bot!==true)||
     v.entity_type!==3||v.channel_id!==null||v.privacy_level!==2||v.recurrence_rule!=null||v.image!=null||
     !await matches387(env,id,mark,v.description,copy)||!obj(v.entity_metadata)||v.entity_metadata.location!==location||
     typeof v.name!=='string'||!v.name||v.name.length>80||typeof v.status!=='number'||![1,2,3,4].includes(v.status))throw unavailable();
  const starts=seconds349(v.scheduled_start_time),ends=seconds349(v.scheduled_end_time);
  if(!(ends>starts))throw unavailable();
  const p={starts,ends,name:v.name};
  return {...p,id:v.id,status:v.status,copy,digest:await nativeDigest349(env,p)};
}

export class NativeCollision384 extends OpsInput343 {
  constructor(readonly match?:string){
    super('A Forever event already refers to this date or has a matching title and time. Check the Events list before publishing.');
  }
}

// Discord may return only the next start for a repeating series. Check
// plausible later dates too, allowing an hour for offset transitions.
// An unrelated midday series must not suppress every evening raid.
function overlaps384(rule:unknown,first:number,at:number){
  if(first===at)return true;
  if(rule==null||first>at)return false;
  const days=Math.round((at-first)/86400);
  const offset=at-first-days*86400;
  if(Math.abs(offset)>3600)return false;
  if(obj(rule)&&rule.frequency===2&&(rule.interval===1||rule.interval===2))
    return days%(7*rule.interval)===0;
  if(obj(rule)&&rule.frequency===3&&Array.isArray(rule.by_weekday)&&rule.by_weekday.length)
    return rule.by_weekday.includes((new Date((at-offset)*1000).getUTCDay()+6)%7);
  return true;
}

// The same dungeon may have a different sponsor, team or punctuation
// on the older calendar. A possible match blocks publication but never
// grants permission to edit the other organizer's event or link to it.
function duplicate384(item:Record<string,unknown>,p:NativePlan349,transfer?:string){
  const words=(name:string):string[]=>name.normalize('NFKC').toLowerCase().match(/[\p{N}\p{L}]+/gu)??[];
  const left=words(String(item.name)),right=words(p.name);
  const same=left.length>0&&left.join(' ')===right.join(' ');
  const at=Date.parse(String(item.scheduled_start_time))/1000;
  const ref=!!transfer&&String(item.description??'').split(/\D+/).includes(transfer);
  const terms=(tokens:string[])=>new Set(tokens.filter(word=>word.length>=4&&
    !/^(?:raid|raids|olympus|forever|prime|workman|guild|night|event|friday|saturday|sunday)$/.test(word))
    .map(word=>word.replace(/^(barrow|deep)s$/,'$1')));
  const keywords=terms(left);
  const related=[...terms(right)].some(word=>keywords.has(word));
  if(ref||((same||related)&&overlaps384(item.recurrence_rule,at,p.starts))) {
    return new NativeCollision384(same&&at===p.starts&&item.status===1&&item.entity_type===3&&item.privacy_level===2&&
      item.channel_id===null&&item.recurrence_rule==null?String(item.id):undefined);
  }
}

// An external event has no POST idempotency key. List only for collision
// detection, original ownership or recovery of our marked, bot-created event.
// An update must find that exact ID in the same fresh inventory used to
// clear collisions. A missing row can never turn an update into a create.
export async function inventory349(env:Env,id:string,mark:string,p?:NativePlan349,exclude?:string,auto?:{transfer?:string},copy?:string){
  const {status,value}=await discord(env,'GET',eventsPath349);
  if(status!==200||!Array.isArray(value)||value.length>100)throw unavailable();
  const ids=new Set<string>(),found:string[]=[];
  let original:NativeEvent349|undefined,collision:NativeCollision384|undefined;
  for(const item of value){
    if(!obj(item)||!snow343(item.id)||ids.has(item.id)||item.guild_id!==guild||typeof item.name!=='string'||
       !Number.isFinite(Date.parse(String(item.scheduled_start_time)))||item.description!=null&&typeof item.description!=='string')throw unavailable();
    ids.add(item.id);
    if(item.id===exclude){
      original=await ownedNative349(env,id,mark,exclude,item,copy);
      continue;
    }
    if(p){
      const duplicate=auto?duplicate384(item,p,auto.transfer):undefined;
      if(duplicate||(item.description??'').includes(id)||item.name.trim().toLowerCase()===p.name.toLowerCase()&&
        Date.parse(String(item.scheduled_start_time))===p.starts*1000)
        collision=(collision||!duplicate)?new NativeCollision384():duplicate;
    }
    if(!exclude&&!p&&await matches387(env,id,mark,item.description,copy))found.push(item.id);
  }
  if(collision)throw collision;
  if(p&&!exclude&&value.length>=100)throw new OpsInput343('Forever already has 100 scheduled or active events. Wait for a place to open.');
  if(exclude?!original:!p&&found.length!==1)throw unavailable();
  return {original,found:found[0]};
}
