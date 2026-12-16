import {localLabel380} from './raid-zones380';

/** Page over civil days in the selected city. Adding 24 hours to actual raid
 * instants instead would skip/repeat dates at some clock transitions. */
const day=86400;
const dayAt=(ymd:string)=>Date.parse(ymd+'T00:00:00Z')/1000;
const dateOf=(at:number)=>new Date(at*1000).toISOString().slice(0,10);
const two=(n:number)=>String(n).padStart(2,'0');
const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric'});
export function calendar381(at:number,zone:string,limit:number,wall:string|undefined,page:number){
  const first=dayAt(localLabel380(at,zone).slice(0,10));
  const last=dayAt(localLabel380(limit,zone).slice(0,10));
  const count=Math.floor((last-first)/day)+1;
  if(count<1||count>370)throw Error('Reopen the raid calendar to choose a future date.');
  // The freeform route can also hand back a skipped local hour for correction.
  const parsed=/^(\d{4}-\d{2}-\d{2})[ T](\d\d?):(\d\d)(?: ?([ap]m))?$/i.exec(wall??'');
  const selected=parsed?dayAt(parsed[1]):first+day;
  const value=dateOf(Math.max(first,Math.min(last,selected)));
  const h=parsed?(parsed[4]?+parsed[2]%12+(parsed[4].toLowerCase()==='pm'?12:0):+parsed[2]):20;
  const m=parsed?+parsed[3]:0;
  const pages=Math.ceil(count/25);
  if(page===999)page=Math.floor((dayAt(value)-first)/day/25);
  if(!Number.isInteger(page)||page<0||page>=pages)throw Error('Open the date picker again.');
  const dates=Array.from({length:Math.min(25,count-page*25)},(_,i)=>{
    const n=page*25+i,t=first+n*day;
    return {label:(n===0?'Today · ':n===1?'Tomorrow · ':'')+dateFormat.format(t*1000),value:dateOf(t)};
  });
  const hours=Array.from({length:24},(_,i)=>({value:two(i),label:two(i)+':00 · '+(i%12||12)+(i<12?' AM':' PM')}));
  const minutes=[...new Set([...Array.from({length:12},(_,i)=>i*5),m])].sort((x,y)=>x-y)
    .map(i=>({value:two(i),label:':'+two(i)}));
  return {dates,hours,minutes,page,pages,date:value,hour:two(h),minute:two(m)};
}
