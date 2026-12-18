/** The reminder and transfer preview require the same Forever forum access.
 * Only the signed actor is checked, never the publisher or an organizer. */
import type {Env} from './env';
import {discord} from './community-event-delivery';
import {FOREVER_RAID_SIGNUPS as forum,OLYMPUS_FOREVER_ID as guild,validForeverInstall} from './forever-discord';
import {raidViewerAllows341} from './raid-poll-audience340';
import {transferId391} from './raid-transfer-source391';
import {links389} from './raid-linked-config389';
import {pendingLegacy392} from './raid-legacy392';
import {currentGuildActor219,type GuildActor219} from './guild-command-authority219';

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export async function readableTransfers392(env:Env,account:string,threads:string[]):Promise<Set<string>>{
 const allowed=new Set<string>();
 if(!validForeverInstall(env)||!transferId391.test(account)||!threads.length||threads.length>2||
    threads.some(id=>!transferId391.test(id)))return allowed;
 const path='/guilds/'+guild;
 const [group,member,parent,...posts]=await Promise.all(
   [path,path+'/members/'+account,'/channels/'+forum,...threads.map(id=>'/channels/'+id)]
     .map(p=>discord(env,'GET',p)));
 if(group?.status!==200||member?.status!==200||parent?.status!==200||!record(parent.value)||
    parent.value.id!==forum||parent.value.type!==15||
    !raidViewerAllows341(account,group.value,member.value,parent.value,(1n<<10n)|(1n<<16n)))return allowed;
 for(const [i,{status,value:t}] of posts.entries()){
   if(status===200&&record(t)&&typeof t.id==='string'&&t.id===threads[i]&&t.type===11&&
      t.guild_id===guild&&t.parent_id===forum&&record(t.thread_metadata)&&
      t.thread_metadata.archived===false&&t.thread_metadata.locked===false)allowed.add(t.id);
 }
 return allowed;
}

export async function privateReminders392(env:Env,a:GuildActor219){
 if(a.guild!==guild)return [];
 const candidates=await pendingLegacy392(env,a.id);
 if(!candidates.length)return [];
 const allowed=await readableTransfers392(env,a.id,candidates.map(e=>links389[e.id]!.signup!));
 if(!allowed.size)return [];
 // An answer, cutoff or access change during the Discord read wins.
 const current=await pendingLegacy392(env,a.id);
 if(!await currentGuildActor219(env,a))return [];
 return current.flatMap(e=>{
   const date=links389[e.id];
   return date?.signup&&allowed.has(date.signup)?[{...e,startsAt:date.starts}]:[];
 });
}
