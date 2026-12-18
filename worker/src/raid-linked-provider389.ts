/** The owner's 17 Dec 2026 handoff covers only three existing Forever
 * listings. An ambiguous, missing or changed listing is never replaced.
 * Never use an Interested count, attendee list or title to claim an event. */
import type {Env} from './env';
import {now} from './db';
import {DISCORD_BOT_OWNER_225 as owner} from './discord-command-owner225';
import {OLYMPUS_FOREVER_ID as guild,FOREVER_RAID_CHANNEL} from './forever-discord';
import {snow343,resourceRead,SeatRead344} from './raid-resources343-provider';
import {eventsPath349,seconds349,type NativePlan349} from './raid-native349-provider';
import {links389} from './raid-linked-config389';

const helper='579155972115660803';
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
type Link=typeof links389[string];
type Listing=NativePlan349&{native:string;description:string;venue:string};
type Stage='config'|'inventory'|'missing'|'conflict'|'identity'|'links'|'timing'|'readback'|'changed'|'rate_limit'|'permission';
export class LinkedReadError389 extends Error {
  constructor(readonly stage:Stage){super('linked_event_read');}
}
function hold(stage:Stage):never{throw new LinkedReadError389(stage);}

async function get(env:Env,path:string,stage:'inventory'|'readback'){
  const r=await resourceRead(env,path).catch(err=>hold(err instanceof SeatRead344&&err.code===429?'rate_limit':stage));
  if(r.status===403||r.status===401)hold('permission');
  if(r.status!==200)hold(stage);
  return r.value;
}

// A substring (including one inside another URL) can block adoption but
// cannot authorize it. The original post or the calendar anchors the
// Raid-Helper link to this particular Olympus date.
function checkLinks(text:string,id:string,link:Link){
  const calendar='https://olympus.roachcouncil.com/#/community/calendar/';
  const notice='https://discord.com/channels/'+guild+'/'+FOREVER_RAID_CHANNEL+'/';
  const urls=text.split(/\s+/).map(word=>word.replace(/^<([^<>]+)>$/,'$1'));
  const calendars=urls.filter(x=>x.startsWith(calendar));
  const notices=urls.filter(x=>x.startsWith(notice));
  const signups=urls.filter(x=>/^https:\/\/raid-helper\.(xyz|dev)\//.test(x));
  if(calendars.some(x=>x!==calendar+id)||calendars.length>1||
     notices.some(x=>!link.notice||x!==notice+link.notice)||notices.length>1)hold('links');
  if(link.signup){
    if(!notices.length&&!calendars.length||signups.length!==1||
       signups[0]!=='https://raid-helper.xyz/event/'+link.signup&&
       signups[0]!=='https://raid-helper.dev/event/'+link.signup)hold('links');
  }else if(!calendars.length||signups.length)hold('links');
}

// During a running event the only operation allowed is removal of our
// previously authenticated public text. Discovery is always future-only.
function validate(item:unknown,id:string,link:Link,pinned:string|null,redact=false):Listing{
  const author=link.signup?helper:owner;
  const cleanup=redact&&pinned!==null;
  if(!obj(item)||!snow343(item.id)||item.guild_id!==guild||item.id===link.signup||item.id===link.notice||
     pinned!==null&&item.id!==pinned||link.native&&item.id!==link.native||
     item.creator_id!==author||item.creator!=null&&(!obj(item.creator)||item.creator.id!==author||
       (link.signup?item.creator.bot!==true:item.creator.bot!==undefined&&item.creator.bot!==false))||
     (item.status!==1&&!(cleanup&&item.status===2))||item.entity_type!==3||item.privacy_level!==2||item.channel_id!==null||item.recurrence_rule!=null||
     !obj(item.entity_metadata)||typeof item.entity_metadata.location!=='string'||
     !item.entity_metadata.location.trim()||item.entity_metadata.location.length>100||
     typeof item.name!=='string'||!item.name.trim()||item.name.length>100||
     typeof item.description!=='string'||item.description.length>1000)hold('identity');
  const starts=seconds349(item.scheduled_start_time),ends=seconds349(item.scheduled_end_time);
  if(!(ends>starts&&(cleanup?ends:starts)>now())||pinned===null&&(starts!==link.starts||ends!==link.ends))hold('timing');
  checkLinks(item.description,id,link);
  return {native:item.id,name:item.name,description:item.description,starts,ends,venue:item.entity_metadata.location};
}

export async function exactLinked389(env:Env,id:string,native:string,redact=false){
  return validate(await get(env,eventsPath349+'/'+native,'readback'),id,links389[id],native,redact);
}

export function linkedResponse389(id:string,native:string,response:unknown,redact=false){
  return validate(response,id,links389[id],native,redact);
}

// Discovery only. Before accepting the result or sending a PATCH the caller
// compares this snapshot to a fresh single-event read.
export async function linkedInventory390(env:Env,id:string,pinned:string|null,plan:NativePlan349,redact=false):Promise<Listing>{
  const link=links389[id];
  if(!Object.hasOwn(links389,id)||pinned!==null&&!snow343(pinned)||
     (link.signup?!snow343(link.signup)||!snow343(link.notice):!snow343(link.native)))hold('config');
  const inventory=await get(env,eventsPath349,'inventory');
  if(!Array.isArray(inventory)||inventory.length>100)hold('inventory');
  const ids=new Set<string>();
  let found:Listing|undefined;
  for(const item of inventory){
    if(!obj(item)||item.guild_id!==guild||!snow343(item.id)||ids.has(item.id)||
       typeof item.name!=='string'||!item.name.trim()||item.description!=null&&typeof item.description!=='string'||
       typeof item.scheduled_start_time!=='string'||!Number.isFinite(Date.parse(item.scheduled_start_time)))hold('inventory');
    ids.add(item.id);
    const text=item.description??'';
    if(item.id===pinned||item.id===link.native||text.includes(id)||
       link.signup&&text.includes(link.signup)||link.notice&&text.includes(link.notice)){
      if(found)hold('conflict');
      found=validate(item,id,link,pinned,redact);
    }else if(plan.starts===seconds349(item.scheduled_start_time)&&
      plan.name.normalize('NFKC').toLowerCase()===item.name.trim().normalize('NFKC').toLowerCase())hold('conflict');
  }
  if(!found)hold('missing');
  return found;
}
