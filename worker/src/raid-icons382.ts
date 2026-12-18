/** The public roster can use the nine website class icons as application
 * emoji. Reading a card never provisions, edits or deletes any emoji. */
import type {Env} from './env';
import {now} from './db';
import {API,credentialFetch,DISCORD_BOT_USER_AGENT,readInteractionBody} from './discord';
import {validForeverInstall,VERIFY_APP_ID,FOREVER_RAID_CHANNEL} from './forever-discord';

const classes=['druid','hunter','mage','paladin','priest','rogue','shaman','warlock','warrior'] as const;
// The private hub and Discord transport can initialize in either order (.392).
const endpoint=()=>API+'/applications/'+VERIFY_APP_ID+'/emojis';
const host='olympus.roachcouncil.com';
const emojiName=(cls:string)=>'olv_class_'+cls;
const installed=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&
  env.SITE_HOST===host&&!!env.DISCORD_BOT_TOKEN;
type Icon={name:string;id:string;animated?:boolean;available?:boolean;managed?:boolean};

function emoji(x:unknown):x is Icon {
  const i=x as Partial<Icon>;
  return typeof i?.name==='string'&&/^[A-Za-z0-9_]{2,32}$/.test(i.name)&&
    typeof i.id==='string'&&/^[1-9]\d{16,19}$/.test(i.id)&&
    [i.animated,i.managed,i.available].every(v=>v===undefined||typeof v==='boolean');
}
function usable(i:Icon|undefined,name:string):i is Icon {
  return i?.name===name&&!i.animated&&!i.managed&&i.available!==false;
}

// No REST retries here. A timeout on create can mean Discord already has
// the image. Keep the reservation in that case, including across isolates.
async function request(env:Env,body?:{name:string;image:string}){
  const r=await credentialFetch(endpoint(),{
    method:body?'POST':'GET',
    headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'Content-Type':'application/json','User-Agent':DISCORD_BOT_USER_AGENT},
    body:body?JSON.stringify(body):undefined
  });
  if((r.status!==200&&!(body&&r.status===201))||!/^application\/json(?:\s*;|$)/i.test(r.headers.get('Content-Type')??'')){
    await r.body?.cancel();
    return null;
  }
  const raw=await readInteractionBody(r,body?8192:1024*1024);
  if(!raw)return null;
  const left=r.headers.get('X-RateLimit-Remaining');
  return {value:JSON.parse(raw) as unknown,canContinue:!r.headers.has('Retry-After')&&(left===null||/^[1-9]\d*$/.test(left))};
}

async function inventory(env:Env){
  const response=await request(env);
  const data=response?.value as {items?:unknown};
  // A partial or ambiguous inventory cannot prove that anything is missing.
  if(!response||!Array.isArray(data?.items)||data.items.length>2000||Object.keys(data).length!==1)return null;
  const names=new Map<string,Icon>(),ids=new Set<string>();
  for(const item of data.items){
    if(!emoji(item)||names.has(item.name.toLowerCase())||ids.has(item.id))return null;
    names.set(item.name.toLowerCase(),item);
    ids.add(item.id);
  }
  return {names,ids,canContinue:response.canContinue};
}

export async function raidIcons382(env:Env):Promise<Record<string,string>> {
  const icons:Record<string,string>={};
  if(!installed(env))return icons;
  try{
    const list=await inventory(env);
    for(const cls of classes){
      const name=emojiName(cls),item=list?.names.get(name);
      if(usable(item,name))icons[cls]='<:'+name+':'+item.id+'>';
    }
  }catch{/* The local class glyphs always work. */}
  return icons;
}

async function image(env:Env,cls:typeof classes[number]){
  const r=await env.ASSETS.fetch('https://'+host+'/static/wow/class-'+cls+'.png',{redirect:'manual'});
  if(r.status!==200||r.redirected||r.headers.get('content-type')?.split(';')[0]!=='image/png')return null;
  const png=new Uint8Array(await r.arrayBuffer()),view=new DataView(png.buffer);
  if(png.length<45||png.length>16384||view.getUint32(0)!==0x89504e47||view.getUint32(4)!==0x0d0a1a0a||
     view.getUint32(8)!==13||view.getUint32(12)!==0x49484452||view.getUint32(16)!==64||view.getUint32(20)!==64||
     view.getUint32(png.length-8)!==0x49454e44||view.getUint32(png.length-4)!==0xae426082)return null;
  return 'data:image/png;base64,'+btoa(String.fromCharCode(...png));
}

/** Only the posted Forever forum refresh calls this. The owner's approval
 * covers this release window, the exact application and these nine names.
 * Stop on exhausted buckets or ambiguous results. Each create is at most
 * once, even if a response is lost, a refresh races, or an icon disappears. */
export async function setupRaidIcons382(env:Env):Promise<void> {
  // 17 December 2026 through 24 December 2026 UTC, with a bounded refresh.
  const deadline=Math.min(1798156800,now()+25);
  const open=()=>installed(env)&&env.EVENT_DISCORD_DELIVERY==='on'&&now()>=1797465600&&now()<deadline;
  if(!open())return;
  try{
    let list=await inventory(env);
    for(const cls of classes){
      if(!list?.canContinue||list.ids.size>=2000||!open())return;
      const name=emojiName(cls);
      if(list.names.has(name))continue;
      const uri=await image(env,cls);
      if(!uri||!open())return;
      const key='raid-icons382:'+VERIFY_APP_ID+':'+name;
      const reserved=await env.DB.prepare(
        "INSERT INTO site_settings(key,value,updated_at) VALUES(?1,'issued',unixepoch()) ON CONFLICT(key) DO NOTHING RETURNING key"
      ).bind(key).first<string>('key');
      if(reserved!==key||!open())return;
      const result=await request(env,{name,image:uri});
      if(!result||!emoji(result.value)||!usable(result.value,name)||list.ids.has(result.value.id)||
        !result.canContinue||!open())return;
      const next=await inventory(env);
      const created=next?.names.get(name);
      if(!usable(created,name)||created.id!==result.value.id)return;
      list=next;
    }
  }catch{/* Cosmetic setup must never block the calendar or cause a retry. */}
}
