import type { Env } from './env';
import { discord } from './community-event-delivery';
import { validForeverInstall, FOREVER_RAID_CHANNEL, OLYMPUS_FOREVER_ID } from './forever-discord';
import { divisions341, PRIME_CHARTER341 } from './raid-divisions341';
import { raidViewerAllows341 } from './raid-poll-audience340';

const view=1n<<10n, connect=1n<<20n;
const snow=(v:unknown):v is string=>typeof v==='string'&&/^[1-9]\d{16,19}$/.test(v);
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const category=/^Division I [-\u2010-\u2015\u2212] Mount Olympus$/u;

/** Only return a destination for an unambiguous, currently viewable and
 * connectable voice room. Never serialize the category inventory or overwrites. */
export function visiblePrimeVoice341(id:string,guild:unknown,member:unknown,channels:unknown){
  const links=new Map<string,string>();
  if(!obj(member)||member.communication_disabled_until!=null||!Array.isArray(channels)||channels.length>500||
    !channels.every(c=>obj(c)&&snow(c.id)&&c.guild_id===OLYMPUS_FOREVER_ID)||
    new Set(channels.map(c=>c.id)).size!==channels.length)return links;
  const parents=channels.filter(c=>c.type===4&&typeof c.name==='string'&&category.test(c.name));
  if(parents.length!==1||!raidViewerAllows341(id,guild,member,parents[0],view))return links;
  for(const d of divisions341(PRIME_CHARTER341)){
    const rooms=channels.filter(c=>c.parent_id===parents[0].id&&c.name===d.label&&c.type===2);
    if(rooms.length===1&&raidViewerAllows341(id,guild,member,rooms[0],view|connect))
      links.set(d.key,'https://discord.com/channels/'+OLYMPUS_FOREVER_ID+'/'+rooms[0].id);
  }
  return links;
}

/** Best effort only. A timeout, 429, refusal or incomplete response leaves the
 * authenticated roster usable with no voice URLs and no background retries. */
export async function readPrimeVoice341(env:Env,id:string):Promise<Map<string,string>> {
  if(!validForeverInstall(env)||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL||!env.DISCORD_BOT_TOKEN||!snow(id))return new Map();
  const path='/guilds/'+OLYMPUS_FOREVER_ID;
  try{
    const signal=AbortSignal.timeout(1300);
    const [guild,member,channels]=await Promise.all([path,path+'/members/'+id,path+'/channels']
      .map(resource=>discord(env,'GET',resource,undefined,signal)));
    if(signal.aborted||guild?.status!==200||member?.status!==200||channels?.status!==200)return new Map();
    return visiblePrimeVoice341(id,guild.value,member.value,channels.value);
  }catch{return new Map();}
}
