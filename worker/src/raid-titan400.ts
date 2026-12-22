import {bosses404} from '../public/static/titan-bosses404.js';
import {weekMonday} from '../public/static/weekly-time394.js';
import {APPLICATION_SPECS_219} from './application-specs219';
import {cleanTimeZone} from './site-data';
import {DISCORD_BOT_OWNER_225} from './discord-command-owner225';
import {rolesFor402,flexFor402} from '../public/static/titan-roles402.js';

// Bind invitations to immutable Discord accounts, never a handle, role, or link.
// These are account selectors, not secrets or bearer credentials.
const invited=new Set([
  '545f0fec53f043d9c0d2dd095cfb250937ef7c94577dda94ec654e40616c3966',
  '2ecfc7b46b8078c038ae3a28d68c83955770cdf435adf1fd77e67c6239c7dbde'
]);
async function digest(text:string) {
  const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
  return [...bytes].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export async function invited400(id:string) {
  return id===DISCORD_BOT_OWNER_225 || invited.has(await digest('titan400/'+id));
}
export const character400=(id:string)=>'c.discord_id='+id+" AND c.status='member' AND c.verified_at IS NOT NULL "+
  'AND c.guid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM characters d WHERE d.guid=c.guid AND d.name_key<>c.name_key)';

const name=(v:unknown):v is string=>typeof v==='string'&&/^\p{L}[\p{L}\p{M}'’-]{0,23}$/u.test(v);
function fields(v:unknown,limit:number):v is string {
  return typeof v==='string' && v.trim()===v && v.length<=limit &&
    /^[\p{L}\p{M}\p{N} .,'’!?():+&/-]*$/u.test(v) && !/\d{12}/.test(v);
}
function subset<T>(v:unknown,options:readonly T[]):v is T[] {
  return Array.isArray(v)&&v.length<=options.length&&new Set(v).size===v.length&&v.every(x=>options.includes(x));
}
export function titanAnswer400(input:unknown) {
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  if(Object.keys(input).sort().join(',')!=='cls,first,flex,guild,hours,last,lead,linked,notes,other,otherTeams,role,sizes,spec,standby,zone')return null;
  const {first,last,guild,linked,cls,spec,role,flex,sizes,other,otherTeams,lead,standby,notes,zone,hours}=input as Record<string,unknown>;
  if(!name(first)||!name(last)||!fields(guild,48)||!guild||typeof linked!=='boolean'||
    (linked && guild!=='OLYMPUS PRIME')||typeof cls!=='string'||!Object.hasOwn(APPLICATION_SPECS_219,cls)||
    typeof spec!=='string'||!APPLICATION_SPECS_219[cls]!.some(v=>v.key===spec)||
    typeof role!=='string'||!rolesFor402(cls,spec).includes(role)||!subset(flex,flexFor402(cls,role))||
    !subset(sizes,[40,20,10])||!subset(other,[40,20,10])||other.some(s=>sizes.includes(s))||
    !otherTeams||typeof otherTeams!=='object'||Array.isArray(otherTeams)||Object.keys(otherTeams).length!==other.length||
    !Object.entries(otherTeams).every(([size,team])=>other.some(n=>String(n)===size)&&(team==='olympus'||team==='outside'))||
    !subset(lead,[20,10])||lead.some(s=>!sizes.includes(s))||typeof standby!=='boolean'||!fields(notes,160)||
    typeof zone!=='string'||zone!==cleanTimeZone(zone)||typeof hours!=='string'||!/^[01]{168}$/.test(hours))return null;
  return {zone,hours:hours.match(/.{12}/g)!.join(' '),sizes,profile:{first,last,guild,linked,cls,spec,role,flex,lead,other,otherTeams,standby,notes}};
}
const holidayWeeks404=new Set(['2026-12-21','2026-12-28']);
export function titanAnswer404(input:unknown,at?:number) {
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const {holidays,clears,noRegularHours=false,...usual}=input as Record<string,unknown>;
  const answer=titanAnswer400(usual);
  // .408: a blank usual grid also represents an untouched form. Require
  // explicit confirmation on save, without changing any stored reply.
  if(!answer||noRegularHours!==(usual.hours==='0'.repeat(168)))return null;
  if(!holidays||typeof holidays!=='object'||Array.isArray(holidays))return null;
  const masks:Record<string,string>={};
  for(const [date,mask] of Object.entries(holidays)){
    if(!holidayWeeks404.has(date)||typeof mask!=='string'||!/^[01]{168}$/.test(mask))return null;
    masks[date]=mask.match(/.{12}/g)!.join(' ');
  }
  // A supplied zero grid means unavailable. A missing grid is permitted
  // only after the whole week has passed in the respondent's own zone.
  const monday=weekMonday(answer.zone,at);
  for(const date of holidayWeeks404)if(date>=monday&&!Object.hasOwn(masks,date))return null;
  // Require a deliberate answer for each interested raid. An own key
  // containing [] records "None yet". An omitted size is never a zero.
  if(!clears||typeof clears!=='object'||Array.isArray(clears)||
     Object.keys(clears).length!==answer.sizes.length)return null;
  const reports:Record<string,string[]>={};
  for(const size of answer.sizes){
    if(!Object.hasOwn(clears,size))return null;
    const names=(clears as Record<string,unknown>)[size];
    const options=bosses404[size];
    if(!options||!subset(names,options))return null;
    reports[size]=options.filter(boss=>names.includes(boss));
  }
  return {...answer,profile:{...answer.profile,holidays:masks,clears:reports}};
}
export function titanProfile404(profile:string){
  const p=JSON.parse(profile);
  if(p.holidays) p.holidays=Object.fromEntries(Object.entries(p.holidays as Record<string,string>)
    .map(([date,mask])=>[date,mask.replaceAll(' ','')]));
  return p;
}
type PilotRow={ref402?:string;name:string;profile:string;verified:number;key:string;hours:string;sizes:string;zone:string;history:string;updated:number};
type Attendance406={responses:number;attended:number;noShows:number;lastAttended:number|null;lastNoShow:number|null};
export async function person400(r:PilotRow,viewer:string) {
  const p=titanProfile404(r.profile);
  // An empty array is the existing no-history-authority marker, also used
  // internally by draft validation. Only a successful planner read can
  // produce an object, including an empty one for no matching dates.
  const counts=JSON.parse(r.history) as Record<number,Attendance406>|[];
  const sizes=JSON.parse(r.sizes) as number[],all=[10,20,40];
  const attendance=Array.isArray(counts)?null:Object.fromEntries(all.map(n=>[n,
    counts[n]??{responses:0,attended:0,noShows:0,lastAttended:null,lastNoShow:null}]));
  // Date arrays support the internal cross-source union only, never a planner response.
  if(attendance)for(const count of Object.values(attendance))delete (count as Attendance406 & {dates411?:number[]}).dates411;
  const history=all.filter(n=>sizes.includes(n)&&(attendance?.[n]?.attended??0)>0);
  // Persisted seats belong to the chosen character on this account. A new
  // character or loss of a verified link requires a fresh organizer choice.
  const id=(await digest(JSON.stringify(['draft401',viewer,r.key,p.first,p.last,p.guild,p.cls,p.linked,r.verified]))).slice(0,24);
  const sharedId=(await digest(JSON.stringify(['titan402',r.key,r.ref402??'',p.first,p.last,p.guild,p.cls,p.linked,r.verified]))).slice(0,24);
  return {id,sharedId,accountLabel:r.name,name:p.first+' '+p.last,
    linked:p.linked===true,verified:r.verified===1,first:p.first,last:p.last,guild:p.guild,cls:p.cls,spec:p.spec,role:p.role,flex:p.flex,
    lead:p.lead,other:p.other,otherTeams:p.otherTeams??{},standby:p.standby,notes:p.notes,sizes,history,attendance,
    hours:r.hours,zone:r.zone,updated:r.updated,clears:p.clears as Record<string,string[]>|undefined,holidays:p.holidays as Record<string,string>|undefined};
}
