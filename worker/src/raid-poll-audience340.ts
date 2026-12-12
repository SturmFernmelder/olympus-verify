import type {Env} from './env';
import {discord} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL,FOREVER_RAID_SIGNUPS,OLYMPUS_FOREVER_ID,VERIFY_APP_ID,holdsForeverQuarantine338,validForeverInstall} from './forever-discord';

const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const snow=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{16,19}$/.test(v);
const bits=(v:unknown):v is string=>typeof v==='string'&&/^(?:0|[1-9]\d{0,19})$/.test(v);
const read=(1n<<10n)|(1n<<16n);

/** Evaluate this member's actual View Channel and Read Message History permissions.
 * A bot's ability to read the message does not qualify a website reader. */
export async function canReadRaidPolls340(env:Env,id:string):Promise<boolean>{
 if(!validForeverInstall(env)||!snow(id))return false;
 const path='/guilds/'+OLYMPUS_FOREVER_ID;
 const [group,member,room]=await Promise.all([discord(env,'GET',path),discord(env,'GET',path+'/members/'+id),discord(env,'GET','/channels/'+FOREVER_RAID_CHANNEL)]);
 if([group,member,room].some(r=>r.status!==200))return false;
 const c=room.value;
 return record(c)&&c.id===FOREVER_RAID_CHANNEL&&[0,5].includes(c.type as number)&&raidViewerAllows341(id,group.value,member.value,c,read);
}

/** Callers first bind a specific room and Discord venue. Evaluate overwrites on
 * that exact room for the requesting account, never for the bot identity. */
export function raidViewerAllows341(id:string,g:unknown,m:unknown,c:unknown,required:bigint):boolean{
 if(!record(m)||!record(m.user)||(m.user.bot!==undefined&&m.user.bot!==false))return false;
 return memberAllows(id,g,m,c,required);
}

/** Discord forum creation uses Send Messages. Read Message History is needed
 * for the independent starter readback. The moderator hold overrides Admin. */
export function raidPublisherAllows342(g:unknown,m:unknown,c:unknown):boolean{
 if(!record(c)||c.id!==FOREVER_RAID_SIGNUPS||c.type!==15||!record(m)||!record(m.user)||m.user.bot!==true||
  m.communication_disabled_until!=null||!Array.isArray(m.roles)||holdsForeverQuarantine338(m.roles))return false;
 return memberAllows(VERIFY_APP_ID,g,m,c,read|(1n<<11n));
}

export function memberAllows(id:string,g:unknown,m:unknown,c:unknown,required:bigint):boolean{
 if(!snow(id)||required<=0n)return false;
 if(!record(g)||g.id!==OLYMPUS_FOREVER_ID||!snow(g.owner_id)||!Array.isArray(g.roles)||g.roles.length>250||
  !record(m)||!record(m.user)||m.user.id!==id||(m.pending!==undefined&&m.pending!==false)||
  !Array.isArray(m.roles)||m.roles.length>249||!m.roles.every(snow)||m.roles.includes(g.id)||new Set(m.roles).size!==m.roles.length||
  !record(c)||!snow(c.id)||c.guild_id!==g.id||!Array.isArray(c.permission_overwrites)||c.permission_overwrites.length>1000)return false;
 const roles=new Map<string,bigint>();
 for(const role of g.roles){if(!record(role)||!snow(role.id)||!bits(role.permissions)||roles.has(role.id))return false;roles.set(role.id,BigInt(role.permissions));}
 if(!roles.has(g.id)||m.roles.some(k=>!roles.has(k)))return false;
 const grants=new Map<string,{type:number;allow:bigint;deny:bigint}>();
 for(const ow of c.permission_overwrites){
  if(!record(ow)||!snow(ow.id)||(ow.type!==0&&ow.type!==1)||!bits(ow.allow)||!bits(ow.deny)||grants.has(ow.id)||
    (ow.type===0)!==roles.has(ow.id)||(BigInt(ow.allow)&BigInt(ow.deny))!==0n)return false;
  grants.set(ow.id,{type:ow.type,allow:BigInt(ow.allow),deny:BigInt(ow.deny)});
 }
 let effective=roles.get(g.id)!;
 for(const k of m.roles)effective|=roles.get(k)!;
 if(g.owner_id===id||(effective&8n)!==0n)return true;
 const everyone=grants.get(g.id);
 if(everyone?.type===0)effective=(effective&~everyone.deny)|everyone.allow;
 let roleAllow=0n,roleDeny=0n;
 for(const k of m.roles){const ow=grants.get(k);if(ow?.type===0){roleAllow|=ow.allow;roleDeny|=ow.deny;}}
 effective=(effective&~roleDeny)|roleAllow;
 const personal=grants.get(id);
 if(personal?.type===1)effective=(effective&~personal.deny)|personal.allow;
 return (effective&required)===required;
}
