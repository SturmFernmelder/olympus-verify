/** Owner-only guild profile changes. No global Discord user endpoint and no
 * external image downloads. Uploads are supplied twice so unconfirmed image
 * bytes never need to be persisted. The confirmation binds their digest. */
import type {Env} from './env';
import {now} from './db';
import {b64u,sign} from './site-core';
import {randomToken} from './community-context';
import {discord} from './community-event-delivery';
import {discordCommandOwner225} from './discord-command-owner225';
import {OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,validForeverInstall,holdsForeverQuarantine338} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const key='raid-brand348:'+guild;
const path='/guilds/'+guild+'/members/';
const title='Forever bot appearance';
const assets={avatar:'/static/olympus-icon.png',banner:'/static/wow/login/olympus-dark-portal-wide.webp'};
const ops={avatar:'Use the Olympus icon',banner:'Use the Olympus portal banner',clearAvatar:'Reset this server’s avatar',clearBanner:'Reset this server’s banner',review:'Acknowledge the current profile'};
const unavailable=()=>new OpsInput343('Check the current Olympus Verify profile and bot access in Forever, then reopen this tool.');
const hash=(v:unknown)=>v==null||typeof v==='string'&&/^(?:a_)?[a-f0-9]{32}$/.test(v);
export function currentBrand348(data:unknown){
 const m=data as {user?:{id?:string;bot?:boolean};roles?:unknown;pending?:boolean;communication_disabled_until?:string;avatar?:string;banner?:string};
 if(m?.user?.id!==bot||m.user.bot!==true||!Array.isArray(m.roles)||m.roles.some(r=>typeof r!=='string'||!/^\d{17,20}$/.test(r))||
    holdsForeverQuarantine338(m.roles)||m.communication_disabled_until!=null||(m.pending??false)!==false||
    !Object.hasOwn(m,'avatar')||!Object.hasOwn(m,'banner')||!hash(m.avatar)||!hash(m.banner))throw unavailable();
 return {avatar:m.avatar??null,banner:m.banner??null};
}
async function current(env:Env){
 const res=await discord(env,'GET',path+bot);
 if(res.status!==200)throw unavailable();
 return currentBrand348(res.value);
}
export async function brandImage348(env:Env,k:keyof typeof assets){
 const r=await env.ASSETS.fetch('https://'+env.SITE_HOST+assets[k],{redirect:'error'});
 const mime=k==='avatar'?'image/png':'image/webp';
 if(r.status!==200||r.headers.get('content-type')?.split(';')[0]!==mime)throw unavailable();
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(!bytes.length||bytes.length>524288)throw unavailable();
 let text='';
 for(let j=0;j<bytes.length;j+=8192)text+=String.fromCharCode(...bytes.subarray(j,j+8192));
 return {digest:b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))),uri:'data:'+mime+';base64,'+btoa(text)};
}
export const brandForm354:OpsForm343={title:'Custom Forever avatar or banner',fields:[
 ['choice','avatar, banner or signed confirmation',80,true],
 ['webp','Static WebP base64 · first 3,900 characters',3900,true],
 ['b','Continuation 2 (optional)',3900,false],
 ['c','Continuation 3 (optional)',3900,false],
 ['d','Continuation 4 (optional)',3900,false]
]};
// One lossy frame without EXIF, scriptable content, remote references or
// animation. Verify dimensions before send. Discord performs the final decode.
async function customBrand354(f:Record<string,string>,avatar:boolean){
 const encoded=[f.webp,f.b,f.c,f.d].join('');
 const invalid=()=>new OpsInput343('Use a still WebP without metadata, up to 11,700 bytes. Crop to a square for the avatar or 5:2 for a banner.');
 if(!encoded||encoded.length>15600||!/^[a-zA-Z0-9+/]+={0,2}$/.test(encoded))throw invalid();
 let data:string;
 try{data=atob(encoded);}catch{throw invalid();}
 if(btoa(data)!==encoded||data.length<30||data.slice(0,4)!=='RIFF'||data.slice(8,16)!=='WEBPVP8 '||
    data.slice(23,26)!=='\x9d\x01\x2a')throw invalid();
 const bytes=Uint8Array.from(data,x=>x.charCodeAt(0)),v=new DataView(bytes.buffer);
 const size=v.getUint32(16,true),w=v.getUint16(26,true),h=v.getUint16(28,true);
 if(v.getUint32(4,true)!==data.length-8||20+size+(size%2)!==data.length||size<10||
    (v.getUint8(20)&17)!==16||w<64||h<64||w>1280||h>512||(avatar?w!==h:w*2!==h*5))throw invalid();
 const digest=b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));
 return {digest,uri:'data:image/webp;base64,'+encoded,caption:w+' × '+h+' · '+bytes.length+' bytes · '+digest.slice(0,12)};
}
export async function brand348(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>={}):Promise<OpsView343>{
 const guard=async()=>{
   if(a.guild!==guild||!validForeverInstall(env)||!discordCommandOwner225(env,a.id,env.GUILD_ID)||!await guildStaffNow219(env,a))throw unavailable();
 };
 await guard();
 const [prior]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT value FROM site_settings WHERE key=?').bind(key)]);
 const raw=(prior!.results[0] as {value:string}|undefined)?.value??null;
 const record=raw?JSON.parse(raw):null;
 const before=await current(env);
 const lines=['Olympus Verify in Olympus Forever only. Its global profile and other servers stay unchanged.',
   'Avatar · '+(before.avatar?'custom':'inherited')+'   Banner · '+(before.banner?'custom':'inherited')];
 const allowed=Object.entries(ops).filter(([k])=>record?.pending?k==='review'&&record.at<now()-120:k!=='review');
 if(record?.pending)lines.push('A prior request is unresolved. Compare the profile in Discord. After two minutes acknowledge what you see before requesting any other change.');
 if(value==='view')return {title,lines:record?.pending?lines:[...lines,
   'To use your own image, select a file on the site or paste a static WebP in base64 here. Use a square avatar or a 5:2 banner, up to 11,700 bytes.'],
   actions:allowed.map(([value,label])=>({value,label})),form:!record?.pending};
 const upload=value==='form',choice=upload?fields.choice??'':value;
 if(upload&&!/^(avatar|banner)(:[0-9]{10}:[a-zA-Z0-9_-]{43})?$/.test(choice))throw unavailable();
 const [id,stamp,check,...extra]=choice.split(':');
 if(!id||extra.length||!allowed.some(([k])=>k===id))throw unavailable();
 const op=id as keyof typeof ops,until=stamp?Number(stamp):Math.min(a.deadline,now()+120);
 const field=op.toLowerCase().endsWith('avatar')?'avatar':'banner',custom=upload?await customBrand354(fields,field==='avatar'):null;
 const image=custom??(op===field?await brandImage348(env,field):null);
 const mac=await sign(env.COOKIE_SECRET,'raid-brand348',JSON.stringify([e.id,e.revision,guild,bot,a.id,a.birth,a.version,a.generation,op,before,image?.digest,raw,until]));
 if(!stamp&&custom)return {title:'Review new '+field,form:true,lines:[...lines,custom.caption,
   'This replaces the Forever '+field+' for everyone. Keep a separate copy of any prior image. No change has been sent.',
   'Confirm within two minutes. In Discord, resubmit the identical image with the line below as your first field.'],
   copy:op+':'+until+':'+mac,actions:[{label:'Cancel upload',value:'view'}]};
 if(!stamp)return {title,lines:[...lines,ops[op]+'.',op==='review'?'Only releases the local hold. No message or profile change.':
   'This is visible across Forever. Replacing a custom image does not save a copy. Reset uses the global profile.'],
   actions:[{label:'Confirm · '+ops[op],value:op+':'+until+':'+mac},{label:'Cancel',value:'view'}]};
 if(!Number.isSafeInteger(until)||until<=now()||mac!==check)throw unavailable();
 async function save(old:string|null,pending:boolean){
  const data=JSON.stringify({nonce:randomToken(),at:now(),pending,op});
  const [res]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?1,?2,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3
      AND EXISTS(SELECT 1 FROM community_events WHERE id=?4 AND revision=?5 AND retain_until>unixepoch())
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.value=?3`)
    .bind(key,data,old,e.id,e.revision)]);
  if(!res?.meta.changes)throw unavailable();
  return data;
 }
 await guard();
 const claim=await save(raw,op!=='review');
 if(op==='review')return {title,lines:[...lines,'Review recorded. No profile change.']};
 try{
  if(until<=now()||JSON.stringify(await current(env))!==JSON.stringify(before))throw unavailable();
  await guard();
  if(until<=now())throw unavailable();
  const res=await discord(env,'PATCH',path+'@me',{[field]:image?.uri??null});
  if(res.status!==200)throw unavailable();
  const expected=currentBrand348(res.value),after=await current(env);
  if(JSON.stringify(after)!==JSON.stringify(expected)||after[field]===before[field]||Boolean(after[field])!==!!image||
      after[field==='avatar'?'banner':'avatar']!==before[field==='avatar'?'banner':'avatar'])throw unavailable();
  await save(claim,false);
  return {title,lines:['Discord confirmed the server profile change.']};
 }catch{return {title,lines:['No change confirmed. The preset may already be set. Inspect the Forever profile before acknowledging the hold. Olympus will not repeat this request.']};}
}
