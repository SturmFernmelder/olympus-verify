import type { Interaction } from './discord';
import { AVAIL_REFERENCE, availBits, availHex, cleanTimeZone, parseCharacterName, CLASS_KEY_SET, ROLE_KEYS, REGION_KEYS } from './site-data';

export type Character = {character:string;level:number;class:string;role:string;region:string};
const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const input = (id:string,label:string,max:number,value='',hint='',long=false,required=true,min?:number) => ({
  type:18,label,...(hint ? {description:hint} : {}),
  component:{type:4,custom_id:id,style:long?2:1,max_length:max,required,...(value?{value}:{}),...(min?{min_length:min}:{})}
});
export const select = (id:string,label:string,choices:readonly {key:string;label:string}[],value?:string|null) => ({
  type:18,label,component:{type:3,custom_id:id,min_values:1,max_values:1,
    options:choices.map(c=>({label:c.label,value:c.key,...(c.key===value?{default:true}:{})}))}
});
export function field(i:Interaction,id:string):string {
  type Entry = {custom_id?:string;value?:string;values?:string[]};
  for (const row of (i.data?.components ?? []) as {component?:Entry;components?:Entry[]}[]) {
    const entry = (row.component?[row.component]:row.components??[]).find(v=>v.custom_id===id);
    if (entry) return (typeof entry.value==='string'?entry.value:entry.values?.length===1?entry.values[0]:'')?.trim()??'';
  }
  return '';
}
export function characterFields(values:string[]):Character|string {
  if (values.length!==5) return 'Enter character name, level, class, role and region separated by vertical bars.';
  const [name,lvl,cls,role,region]=values.map(s=>s.trim());
  const character=parseCharacterName(name);
  if ('error' in character) return character.error;
  if (!/^(?:[1-9]|[1-5][0-9]|60)$/.test(lvl)) return 'Enter your current level from 1 to 60.';
  if (!CLASS_KEY_SET.has(cls)&&cls!=='undecided'||!ROLE_KEYS.has(role)||!REGION_KEYS.has(region)) return 'Reopen Character and choose your class, role and region.';
  return {character:character.name,level:Number(lvl),class:cls,role,region};
}
export const characterSummary = (c:Character) => [c.character,c.level,c.class,c.role,c.region].join(' | ');

/** Match the website's canonical reference week, including its partial-hour offset rounding. */
function zoneOffset(zone:string) {
  const at=new Date(AVAIL_REFERENCE*1000);
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:zone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).formatToParts(at).map(p=>[p.type,p.value]));
  return Math.round((Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour%24,+parts.minute)-at.getTime())/60000);
}
const utcIndex = (local:number,offset:number) => (Math.floor(local-offset/60)%168+168)%168;
export function scheduleFields(value:string):{avail:string;availTz:string}|string {
  const pieces=value.split('|');
  const zone=pieces.length===2?cleanTimeZone(pieces[0]):null;
  if (!zone) return 'Start your schedule with UTC or an IANA time zone, for example America/Chicago | Mon 18-21; Sat 12-18.';
  let offset:number;
  try { offset=zoneOffset(zone); } catch { return 'Use UTC or an IANA time zone such as America/Chicago.'; }
  const bits=Array<number>(168).fill(0);
  for(const part of pieces[1].split(/[;,\n]+/).map(v=>v.trim()).filter(Boolean)){
    const match=/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{1,2})\s*[-–]\s*(\d{1,2})$/i.exec(part);
    if (!match) return 'Use three-letter weekdays and 24-hour ranges, for example Tue 18-21; Sat 21-24.';
    const day=DAYS.findIndex(d=>d.toLowerCase()===match[1].toLowerCase()),start=Number(match[2]),end=Number(match[3]);
    if(start>23||end>24||start===end)return 'Give each range a start from 0 to 23 and a different end from 0 to 24.';
    for(let h=start;h<(end<start?24+end:end);h++)bits[utcIndex(day*24+h,offset)]=1;
  }
  if(bits.filter(Boolean).length<3)return 'Enter at least three hours of weekly availability.';
  return {avail:availHex(bits),availTz:zone};
}
export function scheduleText(hex?:string|null,timezone?:string|null) {
  const bits=availBits(hex);
  if(!bits)return '';
  let zone=timezone??'UTC',offset=0;
  try{offset=zoneOffset(zone);}catch{zone='UTC';}
  const ranges:string[]=[];
  for(let d=0;d<7;d++){
    for(let hour=0;hour<24;){
      if(!bits[utcIndex(d*24+hour,offset)]){hour++;continue;}
      const first=hour++;
      while(hour<24&&bits[utcIndex(d*24+hour,offset)])hour++;
      ranges.push(DAYS[d]+' '+first+'-'+hour);
    }
  }
  return zone+' | '+ranges.join('; ');
}
