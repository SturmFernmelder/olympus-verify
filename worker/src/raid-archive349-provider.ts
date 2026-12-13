/** Never operate on a thread ID supplied in an interaction. The caller supplies
 * the retained forum receipt and repeats the D1 checks just before PATCH. */
import type {Env} from './env';
import {discord, knownRefusal} from './community-event-delivery';
import {FOREVER_RAID_SIGNUPS as forum, OLYMPUS_FOREVER_ID as guild, VERIFY_APP_ID as bot,
  holdsForeverQuarantine338} from './forever-discord';
import {memberAllows, raidViewerAllows341} from './raid-poll-audience340';
import {matchesStarter348, type ForumEvent342} from './raid-forum-provider342';
import {resourceRead, snow343, SeatRead344} from './raid-resources343-provider';

const read=(1n<<10n)|(1n<<16n);
const manage=1n<<34n;
const obj=(v:unknown):v is Record<string,unknown>=>!!v && typeof v==='object' && !Array.isArray(v);
const venue='/guilds/'+guild;
type Post={event:ForumEvent342;thread:string;actor:string};
export type ArchiveResult349='changed'|'access'|'permissions'|'thread'|'read'|'archived'|'already'|'unknown'|'refused';

async function get(env:Env,path:string){
  const r=await resourceRead(env,path);
  return r.status===200?r.value:null;
}

function archived(t:unknown,p:Post){
  return obj(t)&&t.id===p.thread&&t.guild_id===guild&&t.parent_id===forum&&t.type===11&&t.owner_id===bot&&
    obj(t.thread_metadata)&&t.thread_metadata.archived===true;
}

export async function inspectArchive349(env:Env,p:Post){
  if(!snow343(p.thread)||!snow343(p.actor)||p.thread===forum||p.thread===guild)return 'thread';
  const path='/channels/'+p.thread;
  const [me,g,m,c,a]=await Promise.all(['/users/@me',venue,venue+'/members/'+bot,'/channels/'+forum,
    venue+'/members/'+p.actor].map(id=>get(env,id)));
  if(!obj(me)||me.id!==bot||me.bot!==true||!obj(c)||c.id!==forum||c.type!==15||
     !obj(m)||!obj(m.user)||m.user.bot!==true||m.communication_disabled_until!=null||
     !Array.isArray(m.roles)||holdsForeverQuarantine338(m.roles)||!memberAllows(bot,g,m,c,read|manage))return 'permissions';
  if(!raidViewerAllows341(p.actor,g,a,c,read))return 'access';
  const [t,starter]=await Promise.all([get(env,path),get(env,path+'/messages/'+p.thread)]);
  if(archived(t,p))return matchesStarter348(p.event,p.thread,t,starter,true)?'already':'thread';
  return matchesStarter348(p.event,p.thread,t,starter)?'ready':'thread';
}

export async function sendArchive349(env:Env,p:Post,current:()=>Promise<boolean>):Promise<ArchiveResult349>{
  let result:ArchiveResult349='read';
  try{
    const review=await inspectArchive349(env,p);
    if(review!=='ready')return review;
    if(!await current())return 'changed';
    // Discord has no conditional PATCH here. Never retry a lost response,
    // even if a later read still shows the thread active.
    result='unknown';
    const path='/channels/'+p.thread;
    const response=await discord(env,'PATCH',path,{archived:true});
    if(knownRefusal(response.status))return 'refused';
    if(response.status!==200||!archived(response.value,p))return result;
    if(archived(await get(env,path),p))return 'archived';
  }catch(err){
    if(result!=='unknown'&&err instanceof SeatRead344)return 'read';
  }
  return result;
}
