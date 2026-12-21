/** Shared, presentation-only adapters. Neither format carries identities,
 * destinations, live responses, approval tokens or publish instructions.
 * The existing OLY1 and quick parsers still validate every translated field. */
import {OpsInput343} from './raid-ops-types343';

export function seatMeter403(capacity:number|null,seats:number){
 if(!capacity)return seats+' confirmed · No fixed capacity';
 const n=Math.min(10,Math.floor(seats*10/capacity));
 return '▰'.repeat(n)+'▱'.repeat(10-n)+'  '+seats+'/'+capacity+' confirmed';
}

const format='olympus-template/1';
const invalid=()=>new OpsInput343('Use the exported Olympus JSON fields and types. Limit each value to one line and omit account or delivery data.');
export function jsonTemplate403(oly:string){
 const [header,mode,...rest]=oly.split('\n');
 const [,minutes,capacity,tanks,healers,damage]=header!.split(' ').map(Number);
 const lines=(k:string)=>rest.filter(l=>l.startsWith(k+' ')).map(l=>l.slice(k.length+1));
 const text=JSON.stringify({format,minutes,capacity,tanks,healers,damage,mode,limits:lines('limit'),questions:lines('ask'),icons:lines('icon')},null,1);
 // Preserve complete input lines across the four Discord text fields.
 let parts=1,total=0;
 for(const line of text.split('\n')){
   if(total+line.length>500){parts++;total=0;}
   total+=line.length+1;
 }
 if(parts>4)throw new OpsInput343('This preset exceeds the JSON transfer size. Export its compact OLY1 version.');
 return text;
}
export function fromJSON403(text:string){
 if(!text.trimStart().startsWith('{'))return text;
 let v;
 try{v=JSON.parse(text);}catch{throw invalid();}
 if(!v||v.format!==format||Object.keys(v).length!==10||!['manual','auto'].includes(v.mode))throw invalid();
 const nums=[v.minutes,v.capacity,v.tanks,v.healers,v.damage];
 if(!nums.every(n=>Number.isInteger(n)&&n>=0&&n<=720))throw invalid();
 function lines(key:string,values:unknown){
   if(!Array.isArray(values)||values.some(x=>typeof x!=='string'||!x||x.trim()!==x||/[\p{Cc}\u2028\u2029]/u.test(x)))throw invalid();
   return values.map(x=>key+' '+x);
 }
 return ['OLY1 '+nums.join(' '),v.mode,...lines('limit',v.limits),...lines('ask',v.questions),...lines('icon',v.icons)].join('\n');
}

const help=()=>new OpsInput343('Use one key=value per line starting with OLY2. Include date, time, zone and title. Copy a starter for available fields.');
export function quickLines403(text:string){
 if(!/^OLY2\r?\n/.test(text))return {line:text,goals:undefined};
 const v=new Map<string,string>();
 const optional=['slot','min','cap','roles','lead'];
 for(const line of text.split(/\r?\n/).slice(1)){
   if(!line.trim())continue;
   const i=line.indexOf('='),k=line.slice(0,i).trim(),x=line.slice(i+1).trim();
   if(i<1||!x||v.has(k)||!['date','time','zone','title','notes','goals',...optional].includes(k)||
      /[|\p{Cc}]/u.test(x)||!['title','notes','goals'].includes(k)&&/\s/.test(x))throw help();
   v.set(k,x);
 }
 if(!['date','time','zone','title'].every(k=>v.has(k)))throw help();
 const parts=[v.get('date'),v.get('time'),v.get('zone'),...optional.filter(k=>v.has(k)).map(k=>k+'='+v.get(k))];
 return {line:[parts.join(' '),v.get('title'),v.get('notes')??''].join(' | '),goals:v.get('goals')};
}
export function quickStarter403(local:string,zone:string,n:number){
 const [date,time]=local.replace('T',' ').split(' ');
 return ['OLY2','date='+date,'time='+time,'zone='+zone,'title=Guild raid','min=180','cap='+n,
   'roles='+(n===40?'2/8/30':n===20?'2/4/14':'2/2/6'),'lead=30','goals=priest/holy=1, warrior=1',
   'notes=Please arrive early'].join('\n');
}
