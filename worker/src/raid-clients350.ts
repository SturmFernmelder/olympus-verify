/** Private, read-only file exchange. Never follow URLs, save imported data,
 * award loot, infer identities, or turn a report into attendance. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {comparisonSeats350,softResRow349} from './raid-loot343';
import {acceptedReserves350} from './raid-reserves343';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {sign} from './site-core';
import {now} from './db';

const title='Check client files';
const header='ItemId,Name,Class,Note,Plus';
export const clientsForm350:OpsForm343={title:'Compare one file',fields:[
  ['file','SoftRes, Gargul, Logs or calendar',4000,true]
]};
const back={label:'Check another file',value:'view'};
const wrong=()=>new OpsInput343('Use a complete SoftRes CSV, Gargul export, Warcraft Logs player JSON or UTC .ics file. Limit 4,000 characters. Omit credentials and private notes.');
const wrongRaid=()=>new OpsInput343('This file belongs to another Olympus raid. Open that event or choose its updated file.');
const stamp=(sec:number)=>new Date(sec*1000).toISOString().replace(/[-:]/g,'').replace('.000Z','Z');
const uid=(e:CalendarEvent219)=>e.id+'@planner.olympus.roachcouncil.com';
const times=(e:CalendarEvent219)=>({start:stamp(e.starts_at),end:stamp(e.starts_at+e.duration_min*60)});

// A separate UID namespace avoids overwriting the member's own alerts.
// Omit the user-supplied title, event notes, contact details and feed keys.
function calendar(e:CalendarEvent219){
  const {start,end}=times(e);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Olympus//Organizer snapshot//EN','BEGIN:VEVENT',
    'UID:'+uid(e),'SEQUENCE:'+e.revision,'DTSTAMP:'+stamp(e.created_at),'DTSTART:'+start,'DTEND:'+end,
    'CLASS:PRIVATE','SUMMARY:Olympus Forever raid','END:VEVENT','END:VCALENDAR',''].join('\r\n');
}
function compareCalendar(e:CalendarEvent219,text:string){
  const lines=text.replace(/\r?\n[ \t]/g,'').split(/\r?\n/);
  const begin=lines.indexOf('BEGIN:VEVENT'),end=lines.indexOf('END:VEVENT');
  if(lines[0]!=='BEGIN:VCALENDAR'||lines.at(-1)!=='END:VCALENDAR'||begin<2||end<=begin||
     lines.filter(x=>/^(BEGIN|END):/i.test(x)).join()!=='BEGIN:VCALENDAR,BEGIN:VEVENT,END:VEVENT,END:VCALENDAR'||
     !lines.slice(1,begin).includes('VERSION:2.0')||
     lines.some(x=>/^(?:METHOD|STATUS|RRULE|RDATE|EXDATE|EXRULE|RECURRENCE-ID|DURATION|ATTENDEE|ORGANIZER|ATTACH)[;:]/i.test(x)))throw wrong();
  if(lines.some((line,index)=>(index<=begin||index>=end)&&/^(?:DTSTART|DTEND|UID)[;:]/i.test(line)))throw wrong();
  const field=(key:string)=>{
    const rows=lines.slice(begin+1,end).filter(l=>new RegExp('^'+key+'[;:]','i').test(l));
    if(rows.length!==1||!rows[0]!.startsWith(key+':'))throw wrong();
    return rows[0]!.slice(key.length+1);
  };
  const fileId=field('UID'),start=field('DTSTART'),finish=field('DTEND');
  if(!fileId||![start,finish].every(s=>{
    if(!/^\d{8}T\d{6}Z$/.test(s))return false;
    const sec=Date.parse(s.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/,'$1-$2-$3T$4:$5:$6Z'))/1000;
    return Number.isSafeInteger(sec)&&stamp(sec)===s;
  })||start>=finish)throw wrong();
  if(/@(?:planner\.)?olympus\.roachcouncil\.com$/i.test(fileId)&&fileId!==uid(e)&&fileId!==e.id+'@olympus.roachcouncil.com')throw wrongRaid();
  const expected=times(e);
  return ['One UTC calendar event. Only its times are compared.',
    'Start '+(start===expected.start?'matches':'differs')+' · End '+(finish===expected.end?'matches':'differs'),
    'Olympus expects '+expected.start+' to '+expected.end+'.'];
}

type Choice={name:string;item:number;cls:string};
function key(name:unknown){
  if(typeof name!=='string'||!/^\p{L}[\p{L}\p{M} '\u2019-]{0,63}$/u.test(name))throw wrong();
  return name.trim().normalize('NFC').toLowerCase();
}
function choice(name:unknown,item:unknown,cls:unknown):Choice{
  if(typeof item!=='number'||!Number.isSafeInteger(item)||item<=0||item>99999999||
    typeof cls!=='string'||!/^[a-zA-Z -]{1,24}$/.test(cls))throw wrong();
  return {name:key(name),item,cls:cls.toLowerCase().replace(/[ -]/g,'')};
}
function csv(text:string){
  const [head,...rows]=text.split(/\r?\n/);
  if(softResRow349(head!).join(',')!==header||!rows.length||rows.length>600)throw wrong();
  return rows.map(line=>{
    const [id,name,cls]=softResRow349(line);
    if(!/^[1-9]\d{0,7}$/.test(id!))throw wrong();
    return choice(name,Number(id),cls);
  });
}
function object(value:unknown):Record<string,unknown>{
  if(!value||typeof value!=='object'||Array.isArray(value))throw wrong();
  return value as Record<string,unknown>;
}
function parse(text:string):unknown{
  try{return JSON.parse(text);}catch{throw wrong();}
}
// Public Logs V2 masterData. Require actor type so pets/NPCs can never
// inflate the count. Duplicated names cannot receive a unique match.
function players(text:string){
  const report=object(parse(text));
  if('errors' in report)throw wrong();
  if(['data','masterData','actors'].filter(k=>k in report).length!==1)throw wrong();
  const master='data' in report?object(object(object(object(report.data).reportData).report).masterData):
    'masterData' in report?object(report.masterData):report;
  if('errors' in master)throw wrong();
  const actors=master.actors;
  if(!Array.isArray(actors)||actors.length>200)throw wrong();
  const names:string[]=[];
  for(const row of actors){
    const actor=object(row);
    if(actor.type==='Player')names.push(key(actor.name));
    else if(actor.type!=='NPC'&&actor.type!=='Pet')throw wrong();
  }
  if(!names.length||names.length>100)throw wrong();
  return names;
}

async function unpack(text:string){
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(text)||text.length%4)throw wrong();
  try{
    const binary=atob(text);
    if(btoa(binary)!==text)throw wrong();
    const encoded=Uint8Array.from(binary,c=>c.charCodeAt(0));
    const reader=new Response(encoded).body!.pipeThrough(new DecompressionStream('deflate')).getReader();
    const bytes=new Uint8Array(65536);
    let used=0;
    for(;;){
      const {value,done}=await reader.read();if(done)break;
      if(used+value.length>bytes.length){await reader.cancel();throw wrong();}
      bytes.set(value,used);used+=value.length;
    }
    return object(parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:false}).decode(bytes.subarray(0,used))));
  }catch{throw wrong();}
}
export async function personalGargul403(e:CalendarEvent219,text:string,character:string){
  const name=key(character);
  const mine=(await gargul(e,text,true)).filter(x=>x.name===name);
  if(mine.length!==1)throw new OpsInput343('Choose exactly one reserve for your verified character.');
  const {item,cls}=mine[0]!;
  return 'ItemId,Name,Class,Note,Plus\n'+item+','+name+','+cls+',,0';
}
async function gargul(e:CalendarEvent219,text:string,personal=false){
  const data=await unpack(text);
  const meta=object(data.metadata);
  if(typeof meta.id==='string'&&meta.id.startsWith('olympus-')&&(meta.id!=='olympus-'+e.id||meta.raidStartsAt!==e.starts_at))throw wrongRaid();
  if(!Array.isArray(data.softreserves)||!data.softreserves.length||data.softreserves.length>100||!Array.isArray(data.hardreserves))throw wrong();
  if(personal&&data.hardreserves.length)throw wrong();
  const choices:Choice[]=[];
  for(const player of data.softreserves){
    const row=object(player);
    if(personal&&(row.plusOnes!==undefined&&row.plusOnes!==0||row.note!==undefined&&row.note!==''))throw wrong();
    if(!Array.isArray(row.items)||!row.items.length||row.items.length>6)throw wrong();
    for(const item of row.items)choices.push(choice(row.name,object(item).id,row.class));
  }
  return choices;
}
function comparePlayers(names:string[],seats:string[]){
  const distinct=[...new Set(names)];
  const matches=distinct.filter(n=>names.indexOf(n)===names.lastIndexOf(n)&&seats.indexOf(n)!==-1&&seats.indexOf(n)===seats.lastIndexOf(n));
  const missing=seats.filter(s=>s&&!distinct.includes(s));
  return [distinct.length+' distinct names · '+matches.length+' unique seat matches · '+(distinct.length-matches.length)+' unmatched or ambiguous.',
    missing.length+' accepted characters missing · '+seats.filter(s=>!s).length+' accepted seats without a name.',
    ...(missing.length?['First missing characters · '+missing.slice(0,15).map(n=>/^\p{L}[\p{L}\p{M} '\u2019-]{0,63}$/u.test(n)?n:'[check roster]').join(', ')]:[])];
}
type Snapshot=Awaited<ReturnType<typeof acceptedReserves350>>;
function compareItems(rows:Choice[],data:Snapshot){
  let exact=0,missing=0;
  const review:string[]=[];
  for(const r of data.softreserves){
    const expected=choice(r.name,r.items[0]!.id,r.class);
    const imported=rows.filter(x=>x.name===expected.name);
    if(imported.length===1&&imported[0]!.item===expected.item&&imported[0]!.cls===expected.cls)exact++;
    else{if(!imported.length)missing++;review.push(r.name);}
  }
  return [exact+' exact name, class and item matches · '+missing+' missing · '+(review.length-missing)+' changed or multiple.',
    (rows.length-exact)+' input choices without a unique exact reserve · '+data.held+' held Olympus reserves excluded.',
    ...(review.length?['Check Olympus choices · '+review.slice(0,12).join(', ')]:[]),
    'Only soft reserves are compared. Notes, plus-ones and hard reserves are ignored.'];
}

async function csvExport(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  const {softreserves,held}=await acceptedReserves350(env,a,e);
  const lines=[softreserves.length+' accepted reserves · '+held+' held and excluded. Keep this file private.'];
  if(!softreserves.length)return {title,lines,actions:[back]};
  const rows=softreserves.map(r=>{
    const item=r.items[0]!.id;
    // A CSV field must never begin with a formula or require quoting. These
    // columns contain neither contact data nor free text from signup notes.
    if(!/^\p{L}[\p{L} '-]{0,39}$/u.test(r.name)||!/^[a-z]{1,24}$/.test(r.class)||!/^[1-9]\d{0,7}$/.test(String(item)))throw wrong();
    return [item,r.name,r.class,'',0].join(',');
  });
  const pageSize=40,pages=Math.ceil(rows.length/pageSize),page=value==='csv'?1:Number(value.split(':')[1]);
  const seal=await sign(env.COOKIE_SECRET,'raid-client-pages350',JSON.stringify([a.id,e.id,e.revision,rows,held]));
  const token=(part:number)=>'csv:'+part+':'+seal;
  if(!Number.isInteger(page)||page>pages||page<1||value!=='csv'&&value!==token(page))
    throw new OpsInput343('The reserve list changed. Discard earlier pages and start a new CSV export.');
  return {title:'SoftRes CSV · '+page+' of '+pages,lines:[...lines,
    'Each page includes its own header. For a combined file keep the first header only. Use Reserves & Gargul for the game import.'],
    copy:[header,...rows.slice((page-1)*pageSize,page*pageSize)].join('\r\n')+'\r\n',
    actions:[...(page<pages?[{label:'Next CSV page',value:token(page+1)}]:[]),back]};
}

export async function clients350(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
  const manager=validForeverInstall(env)&&a.guild===OLYMPUS_FOREVER_ID&&await retainedRaidOrganizer331(env,a,e,6);
  if(!manager||e.status!=='scheduled')throw new OpsInput343('Open a current Forever raid you organize.');
  const [verified]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT 1 FROM community_events e
    WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.duration_min=?4 AND e.status='scheduled'
      AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%' AND (${manager.sql})
      AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
      AND ${guildActorFence219(env,a,5)}`).bind(e.id,e.revision,e.starts_at,e.duration_min,a.id,...manager.values)]);
  if(!verified?.results.length)throw new OpsInput343('Open a current Forever raid you organize.');
  const active=e.starts_at+e.duration_min*60>now();
  const closed=()=>new OpsInput343('Reserve checks close when the raid ends. You can still compare Warcraft Logs players or calendar times.');
  if(value==='view')return {title,form:true,lines:[
    'Compare one SoftRes CSV, Gargul block, Warcraft Logs player JSON or single UTC calendar event. Use full names. Limit 4,000 characters.',
    'For Logs, use masterData.actors with name and type. For CSV, use '+header+'. For a calendar, omit alerts and recurring rules.',
    'Remove secrets and notes first. Olympus reads this once and sends nothing to other services. No signup, attendance or loot changes.',
    ...(!active?[closed().message]:[])
  ],actions:[...(active?[{label:'Export reserve CSV',value:'csv'}]:[]),{label:'Export private calendar event',value:'calendar'}]};
  if(value==='calendar')return {title:'Private event snapshot',lines:[
    'Save this block as UTF-8 olympus.ics. It includes the raid time only, with a generic title. If the time changes, replace the old entry.'
  ],copy:calendar(e),actions:[back]};
  if(value==='csv'||value.startsWith('csv:')){if(!active)throw closed();return csvExport(env,a,e,value);}
  if(value!=='form'||!f.file||f.file.length>4000||f.file.includes('\0'))throw wrong();
  const text=f.file.trim();
  if(text.startsWith('BEGIN:VCALENDAR'))return {title,lines:compareCalendar(e,text),actions:[back]};
  if(text.startsWith('{')){
    const names=players(text);
    const seats=await comparisonSeats350(env,a,e,manager);
    return {title:'Warcraft Logs players',lines:[...comparePlayers(names,seats),
      'Player names alone cannot prove attendance. Resolve any ambiguous names with the raiders.'],actions:[back]};
  }
  if(!active)throw closed();
  const isCSV=text.includes(',');
  const choices=isCSV?csv(text):await gargul(e,text);
  const data=await acceptedReserves350(env,a,e);
  const seats=await comparisonSeats350(env,a,e,manager);
  return {title:isCSV?'SoftRes CSV':'Gargul reserves',
    lines:[...comparePlayers([...new Set(choices.map(r=>r.name))],seats),...compareItems(choices,data)],actions:[back]};
}
