import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {override355} from './raid-options355';
import {now} from './db';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {discordCommandOwner225} from './discord-command-owner225';
import {randomToken} from './community-context';
import {sign} from './site-core';
import {canonicalZone316} from './raid-team-times316';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const shared='raid-defaults348:forever';
const personal='raid-tools343:prefs348:';
const langs=['en','de','es','fr','pt','it','nl','pl','sv','tr','ko','ja','zh'];
// Order is deliberately fixed. Only labels change, never the stored RSVP.
const labels:Record<string,string> = {
 en:'Tank|Healer|Melee|Ranged|Tentative|Bench|Absent',
 de:'Tank|Heiler|Nahkampf|Fernkampf|Vielleicht|Ersatzbank|Abwesend',
 es:'Tanque|Sanador|Cuerpo a cuerpo|A distancia|Tal vez|Reserva|Ausente',
 fr:'Tank|Soigneur|Corps à corps|À distance|Incertain|Réserve|Absent',
 pt:'Tanque|Curandeiro|Corpo a corpo|À distância|Talvez|Reserva|Ausente',
 it:'Difensore|Guaritore|Mischia|A distanza|Forse|Riserva|Assente',
 nl:'Tank|Genezer|Dichtbij|Op afstand|Misschien|Reserve|Afwezig',
 pl:'Obrońca|Uzdrowiciel|Walka wręcz|Dystans|Może|Rezerwa|Nieobecność',
 sv:'Tank|Helare|Närstrid|Distans|Kanske|Reserv|Frånvarande',
 tr:'Tank|Şifacı|Yakın dövüş|Menzilli|Belki|Yedek|Katılmıyor',
 ko:'방어|치유|근거리|원거리|미정|대기|불참',
 ja:'タンク|ヒーラー|近接|遠隔|未定|補欠|欠席',
 zh:'坦克|治疗|近战|远程|待定|替补|缺席'
};
export const signupLabels348=(lang:string)=>(Object.hasOwn(labels,lang)?labels[lang]!:labels.en!).split('|');
const dates=['dmy','mdy','iso','long'];
const mentions=['consent','accepted','none'];
const idleOptions={channel:'Forum default','60':'1 hour','1440':'1 day','4320':'3 days','10080':'7 days'};
type Idle=keyof typeof idleOptions;
const isIdle=(v:unknown):v is Idle=>typeof v==='string'&&Object.hasOwn(idleOptions,v);
export const forumDefaultsSql348="(SELECT value FROM site_settings WHERE key='raid-defaults348:forever' AND updated_by IS NULL)";
export function forumIdle348(raw:string|null){
  const v=JSON.parse(raw??'{}').idle??'channel';
  if(!isIdle(v))throw stale();
  return v==='channel'?undefined:Number(v);
}
const defaults={idle:'channel',zone:'UTC',lang:'en',date:'long',clock:'24',mentions:'consent'};
type Pref=typeof defaults;
type Settings=Partial<Pref>&{retain?:number;nonce?:string};
const stale=()=>new OpsInput343('Refresh preferences and review the current values before saving.');
const owner=(env:Env,a:GuildActor219)=>a.guild===OLYMPUS_FOREVER_ID&&discordCommandOwner225(env,a.id,env.GUILD_ID);
const keyFor=async(env:Env,a:GuildActor219)=>personal+await sign(env.COOKIE_SECRET,'raid-prefs348',JSON.stringify([a.id,a.birth,a.generation]));
export const prefsForm348:OpsForm343={title:'Save my display settings',fields:[
 ['zone','Time zone, e.g. America/Chicago',64,false],
 ['lang','Date and RSVP language, e.g. en, de, es',2,false],
 ['date','Date order · dmy, mdy, iso or long',4,false],
 ['clock','Clock · 12 or 24',2,false]
]};
export const defaultsForm348:OpsForm343={title:'Review server defaults',fields:[
 ...prefsForm348.fields,['mentions','Reminder mentions · consent, accepted or none',8,false]
]};
function parse(p:Record<string,string>,admin:boolean){
  const out:Settings={};
  try{if(p.zone)out.zone=canonicalZone316(p.zone);}catch{throw new OpsInput343('Enter an IANA time zone such as America/Chicago or UTC.');}
  for(const [k,values] of [['lang',langs],['date',dates],['clock',['12','24']],['mentions',mentions]] as const){
    if(!admin&&k==='mentions')continue;
    const v=p[k]?.toLowerCase();if(!v)continue;
    if(!(values as readonly string[]).includes(v))throw new OpsInput343('Choose '+k+' from '+values.join(', ')+'.');
    out[k]=v;
  }
  if(admin&&p.idle){
    if(!isIdle(p.idle))throw stale();
    out.idle=p.idle;
  }
  return out;
}
async function read(env:Env,a:GuildActor219){
  const key=await keyFor(env,a);
  const [row]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT
   (SELECT value FROM site_settings WHERE key=?1 AND updated_by IS NULL) base,
   (SELECT value FROM site_settings WHERE key=?2 AND updated_by=?3) mine`).bind(shared,key,a.id)]);
  const {base,mine}=row!.results[0] as {base:string|null;mine:string|null};
  const server:Settings=JSON.parse(base??'{}'),own:Settings=JSON.parse(mine??'{}');
  return {key,base,mine,server,own:own.retain&&own.retain>now()?own:{}};
}
export {defaults as preferenceDefaults354,parse as parsePreferences354};
/** Change only this organizer's zone. Never restore expired settings or overwrite a concurrent edit. */
export async function saveRaidZone380(env:Env,a:GuildActor219,zone:string,until:number):Promise<boolean>{
  if(a.guild!==OLYMPUS_FOREVER_ID||!Number.isSafeInteger(until)||until<=now()||until>a.deadline)return false;
  const canonical=canonicalZone316(zone);
  const r=await read(env,a);
  const saved=JSON.stringify({...r.own,zone:canonical,nonce:randomToken(),retain:now()+365*86400});
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?1,?2,?3,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?4
      AND (?5 IS NULL OR ?5>unixepoch()) AND ?6>unixepoch()
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
      WHERE site_settings.updated_by IS excluded.updated_by AND site_settings.value=?4`)
    .bind(r.key,saved,a.id,r.mine,r.own.retain??null,until)]);
  return result?.meta.changes===1;
}
export async function effective348(env:Env,a:GuildActor219,e?:CalendarEvent219):Promise<Pref>{
  const r=await read(env,a),lang=e?(await override355(env,e)).lang:undefined;
  return {...defaults,...r.server,...(lang?{lang}:{}),...r.own};
}
export function local348(at:number,p:Pref){
  const f=new Intl.DateTimeFormat(p.lang,{timeZone:p.zone,calendar:'gregory',numberingSystem:'latn',
    year:'numeric',month:p.date==='long'?'long':'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:p.clock==='12'?'h12':'h23'});
  const d=new Date(at*1000);
  if(p.date==='long')return f.format(d)+' · '+p.zone;
  const o=Object.fromEntries(f.formatToParts(d).map(k=>[k.type,k.value]));
  const date=p.date==='iso'?[o.year,o.month,o.day].join('-'):p.date==='mdy'?[o.month,o.day,o.year].join('/'):[o.day,o.month,o.year].join('/');
  return date+' '+o.hour+':'+o.minute+(o.dayPeriod?' '+o.dayPeriod:'')+' · '+p.zone;
}
async function preferences(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>,admin:boolean):Promise<OpsView343>{
  if(a.guild!==OLYMPUS_FOREVER_ID||admin&&(!owner(env,a)||!await guildStaffNow219(env,a)))throw stale();
  const r=await read(env,a),key=admin?shared:r.key,raw=admin?r.base:r.mine;
  const title=admin?'Forever raid defaults':'My raid preferences';
  const bits=admin?r.server:r.own;
  const base={...defaults,...(admin?{}:r.server)};
  const format=(p:Pref)=>[local348(e.starts_at,p),p.lang+' · '+p.date+' · '+p.clock+'h'+(admin?' · mentions '+p.mentions+' · forum idle time '+idleOptions[p.idle as Idle]:'')];
  const current={...base,...bits};
  const auth=async(until:number,command:string)=>sign(env.COOKIE_SECRET,'raid-defaults348',JSON.stringify([a.id,a.version,a.birth,a.generation,e.id,e.revision,key,r.base,raw,command,until]));
  if(value==='view'){
    const until=now()+120;
    const active=admin?current:await effective348(env,a,e);
    return {title,form:true,lines:[...format(current),
      'Your raid start above uses these date settings. Raid timers use this zone for entries without a time zone. Discord timestamps still use the viewer’s own device.',
      'Enter the complete set. Blank fields use '+(admin?'the original defaults.':'the server defaults. Your override lasts one year.'),
      'Date, RSVP and absence languages · '+langs.join(', '),'Signup choices · '+signupLabels348(active.lang).join(' · '),'This date · '+active.lang+' · '+local348(e.starts_at,active),...(admin?['Consent mentions only opted-in Yes replies. Accepted further limits them to accepted seats. None suppresses all mentions. No new reminder is created.']:[])],
      actions:[{label:admin?'Review reset to original defaults':'Use server settings',value:'reset:'+until+':'+await auth(until,'reset')},
        ...await Promise.all(langs.filter(lang=>lang!==current.lang).map(async lang=>({label:(admin?'Review language · ':'Set language · ')+
          new Intl.DisplayNames([lang],{type:'language'}).of(lang)+' ('+lang+')',value:'lang:'+lang+':'+until+':'+await auth(until,'lang:'+lang)}))),
        ...(admin?Object.entries(idleOptions).filter(([v])=>v!==current.idle).map(([v,label])=>({label:'Review inactive threads · '+label,value:'idle:'+v})):[])]};
  }
  let p:Settings,preview:string|null=null;
  if(value==='form'||value.startsWith('lang:')||admin&&value.startsWith('idle:')){
    if(value.startsWith('lang:')){
      const [,lang,expiry]=value.split(':'),until=Number(expiry);
      if(!lang||!langs.includes(lang)||until<=now()||!Number.isSafeInteger(until)||value!=='lang:'+lang+':'+until+':'+await auth(until,'lang:'+lang))throw stale();
      const {zone,date,clock,mentions,idle}=bits;
      p=parse({zone:zone??'',lang,date:date??'',clock:clock??'',mentions:mentions??'',idle:idle??''},admin);
    }else if(value!=='form'){
      const idle=value.slice(5);
      if(!isIdle(idle))throw stale();
      const {zone,lang,date,clock,mentions}=current;
      p=parse({zone,lang,date,clock,mentions,idle},true);
    }else p=parse(admin?{...f,idle:f.idle??current.idle}:f,admin);
    if(admin){
      // The owner previews an exact replacement. Never put a long or editable
      // JSON document in a Discord component; stage only the bounded proposal.
      const until=now()+180,nonce=randomToken(),candidate=JSON.stringify(p);
      const proof=await auth(until,nonce+candidate);
      await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
          VALUES('raid-tools343:defaults-preview',?1,unixepoch()) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`)
        .bind(JSON.stringify({nonce,proof,retain:until,candidate}))]);
      return {title,lines:['Review Forever defaults',...format({...defaults,...p}),'The idle limit applies when Olympus creates a signup thread, including queued posts. Discord may archive it before raid night. Existing threads and opt-ins do not change.'],
       actions:[{label:'Apply Forever defaults',value:'save:'+nonce},{label:'Cancel',value:'view'}]};
    }
  }else if(value.startsWith('save:')&&admin){
    const [data]=await guildActorBatch219(env,a,[env.DB.prepare("SELECT value FROM site_settings WHERE key='raid-tools343:defaults-preview'")]);
    preview=(data?.results[0] as {value:string}|undefined)?.value??null;
    const v=JSON.parse(preview??'null');
    if(!v||value!=='save:'+v.nonce||v.retain<=now()||v.proof!==await auth(v.retain,v.nonce+v.candidate))throw stale();
    p=parse(JSON.parse(v.candidate),true);
  }else{
    const [,stamp]=value.split(':'),until=Number(stamp);
    if(!Number.isSafeInteger(until)||until<=now()||value!=='reset:'+until+':'+await auth(until,'reset'))throw stale();
    if(admin){
      const reset=await preferences(env,a,e,'form',{idle:'channel'},true);
      return {...reset,lines:['Restore UTC, English, long dates and a 24-hour clock. Mentions follow individual consent. New signup threads inherit the forum idle limit.']};
    }
    p={};
  }
  if(admin&&!await guildStaffNow219(env,a))throw stale();
  const saved=JSON.stringify({...p,nonce:randomToken(),...(admin?{}:{retain:now()+(Object.keys(p).length?365*86400:300)})});
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
   SELECT ?1,?2,?3,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?4
    AND (SELECT value FROM site_settings WHERE key='raid-defaults348:forever' AND updated_by IS NULL) IS ?8
    AND (?3 IS NOT NULL OR EXISTS(SELECT 1 FROM site_settings WHERE key='raid-tools343:defaults-preview'
      AND value=?7 AND json_extract(value,'$.retain')>unixepoch()))
    AND EXISTS(SELECT 1 FROM community_events WHERE id=?5 AND revision=?6 AND retain_until>unixepoch())
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    WHERE site_settings.updated_by IS excluded.updated_by AND site_settings.value=?4`)
    .bind(key,saved,admin?null:a.id,raw,e.id,e.revision,preview,r.base)]);
  if(!result?.meta.changes)throw stale();
  return {title,lines:['Saved.',...format({...base,...p})],actions:[{label:'Review settings',value:'view'}]};
}
export const prefs348=(env:Env,a:GuildActor219,e:CalendarEvent219,v:string,f:Record<string,string>)=>preferences(env,a,e,v,f,false);
export const defaults348=(env:Env,a:GuildActor219,e:CalendarEvent219,v:string,f:Record<string,string>)=>preferences(env,a,e,v,f,true);
