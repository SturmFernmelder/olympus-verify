import type { Env } from './env';
import { communityFeatures, DB_NOW } from './community-context';
import { guildActorBatch219, type GuildActor219 } from './guild-command-authority219';
import { plainDiscordLabel280 } from './guild-utilities219';

type SearchEvent = {id:string; title:string; starts_at:number; capacity:number|null; role_targets:string|null};
const central = new Intl.DateTimeFormat('en-US', {
  timeZone:'America/Chicago', weekday:'long', year:'numeric', month:'numeric', day:'numeric',
  hour:'numeric', minute:'2-digit', hour12:true, timeZoneName:'short'
});
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const fold = (value:string) => value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase();
// Use the guild's wall time for plain option labels. Discord only resolves
// viewer-local timestamps inside the full event embed.
export function localTime357(seconds:number) {
  const parts=Object.fromEntries(central.formatToParts(seconds*1000).map(p=>[p.type,p.value]));
  const {weekday,month,day,year,hour,minute,dayPeriod}=parts;
  const m=months[Number(month)-1]!, iso=year+'-'+month!.padStart(2,'0')+'-'+day!.padStart(2,'0');
  const clock=hour+(minute==='00'?'':':'+minute)+dayPeriod!.toLowerCase();
  return {
    label: weekday!.slice(0,3)+' '+m.slice(0,3)+' '+day+' · '+clock+' '+parts.timeZoneName,
    terms: [weekday!.toLowerCase(),m.toLowerCase(),day!,year!,clock,iso,month+'/'+day,month+'/'+day+'/'+year]
  };
}
const tokens = (input:string):string[] => fold(input)
  .replace(/\b(\d+)[ -]?(?:man|players?|persons?|p)\b/g,'$1p')
  .replace(/\b(\d{1,2})\s+(am|pm)\b/g,'$1$2')
  .replace(/\b([a-z])\/(\d+)\b/g,'$1$2')
  .replace(/\b0?(\d{1,2})\/0?(\d{1,2})(?=\/|\b)/g,'$1/$2')
  .match(/\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{4})?|\d{1,2}:\d{2}(?:am|pm)?|[\p{L}\p{N}]+/gu)??[];

// Bind the day to the month. A request for Dec 20 must not match every
// 20-player December raid, and 12/1 must not match 12/18.
function requestedDate(words:string[]):string|undefined {
  for (const [n,word] of words.entries()) {
    if (/^\d{1,2}\/\d{1,2}(?:\/\d{4})?$/.test(word)||/^\d{4}-\d{2}-\d{2}$/.test(word)) return word;
    const month=months.findIndex(m=>word===m.toLowerCase()||word===m.slice(0,3).toLowerCase());
    if(month===-1) continue;
    for(const day of [words[n+1],words[n-1]])if(day&&/^\d{1,2}$/.test(day))return (month+1)+'/'+Number(day);
  }
}
function goals(value:string|null):string[] {
  if (!value) return [];
  let roles;
  try { roles=JSON.parse(value); } catch { return []; }
  const positive=(key:string)=>Number.isInteger(roles?.[key])&&roles[key]>0;
  return [...(positive('tank')?['tank']:[]),...(positive('healer')?['healer']:[]),...(positive('damage')?['damage','dps']:[])];
}

/** Search only the guild calendar. The same actor probe and visibility scope
 * apply to keystrokes and to a submitted query. No names or RSVP data needed. */
export async function findGuildRaids357(env:Env,a:GuildActor219,input:string) {
  if (!communityFeatures(env).has('events')||input.length>80) return {matches:[],more:false};
  const term=input.trim(), words=tokens(term), text=fold(term);
  const date=requestedDate(words);
  const fields='id,title,starts_at,capacity,role_targets';
  const eligible="op_id NOT LIKE 'team316:%' AND status='scheduled' AND starts_at>"+DB_NOW+' AND retain_until>'+DB_NOW;
  // Mirror the 100 five-event pages in the hub. Preserve literal title and
  // case-sensitive ID lookup even beyond that window on a busy calendar.
  const query='SELECT '+fields+' FROM community_events WHERE '+eligible;
  const [page]=await guildActorBatch219(env,a,[env.DB.prepare(query+' ORDER BY starts_at,id LIMIT ?1').bind(term?501:26)]);
  const rows=page!.results as unknown as SearchEvent[];
  const overflow=rows.length>500;
  if(overflow){
    const [extra]=await guildActorBatch219(env,a,[env.DB.prepare(query+' AND (id=?1 OR instr(lower(title),lower(?1))>0) ORDER BY id=?1 DESC,starts_at,id LIMIT 25').bind(term)]);
    const seen=new Set(rows.map(r=>r.id));
    for(const r of extra!.results as unknown as SearchEvent[])if(!seen.has(r.id))rows.push(r);
  }
  const ranked=rows.flatMap(e=>{
    const {label,terms}=localTime357(e.starts_at);
    if(date&&!terms.includes(date))return [];
    const title=tokens(e.title),size=e.capacity==null?'':e.capacity+'p';
    const goalsForEvent=goals(e.role_targets);
    const keys=[...title,...terms,...goalsForEvent,...(size?[size,String(e.capacity)]:[])];
    const literal=fold(e.title).includes(text);
    const has=(word:string)=>keys.some(k=>k===word||(/^\d+$/.test(word)?Number(word).toString()===k:k.startsWith(word)));
    if(e.id!==term&&!literal&&(!words.length||!words.every(has)))return [];
    const rank=e.id===term?0:literal?1:words.every(w=>title.includes(w))?2:3;
    const goal=goalsForEvent.find(k=>words.some(w=>k.startsWith(w)));
    const suffix=(size?' · '+size:'')+(goal?' · '+goal+' target':'');
    const info=label+suffix;
    const name=label+' · '+plainDiscordLabel280(e.title,97-info.length).trimEnd()+suffix;
    return [{id:e.id,rank,name,info,title:plainDiscordLabel280(e.title,80)}];
  }).sort((x,y)=>x.rank-y.rank);
  return {matches:ranked.slice(0,25),more:ranked.length>25||overflow};
}
