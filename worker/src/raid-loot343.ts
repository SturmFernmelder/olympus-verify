import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantSql226} from './guild-event-owner226';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {qualifiesSql} from './community-context';
import {reference343,stale343} from './raid-reference343';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const soft='https://softres.it/raid/',logs='https://www.warcraftlogs.com/reports/';
const valid=/^([a-zA-Z0-9]{5,16})?\.([a-zA-Z0-9]{16})?$/;
export const connectionsForm343:OpsForm343={title:'Preview public raid links',fields:[
 ['soft','SoftRes raid URL or CLEAR',80,false],['logs','Public Warcraft Logs report URL or CLEAR',90,false]]};
function readLink(text:string,prefix:string,prior:string){
 if(text==='CLEAR')return '';
 if(!text)return prior;
 const url=text.replace(/^https:\/\/warcraftlogs\.com\//,'https://www.warcraftlogs.com/');
 if(!url.startsWith(prefix)||!/^[A-Za-z0-9]+$/.test(url.slice(prefix.length)))throw new OpsInput343('Use a public '+prefix+' URL without a query, fragment, access key or admin path.');
 return url.slice(prefix.length);
}
function links(data:string){
 const m=valid.exec(data);if(!m)stale343();
 const out=[];
 if(m[1])out.push({label:'Open SoftRes',url:soft+m[1]});
 if(m[2])out.push({label:'Open Warcraft Logs',url:logs+m[2]});
 return out;
}
export async function connections343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
 const ref=await reference343(env,a,e,'loot',value),prior=ref.valid?.data??'.';
 const title='SoftRes & Warcraft Logs',form=e.status==='scheduled'&&ref.manager;
 if(value==='view'){
   const items=links(prior);
   return {title,links:items,lines:[items.length?'Open the raid’s shared pages below.':'No pages have been shared for this date.',
     ...(form?['Share public pages only. Leave a field empty to keep it or type CLEAR to disconnect. Never paste an organizer key or an unlisted report.']:[])],form};
 }
 if(!form)stale343();
 if(value==='form'){
   const [s,l]=prior.split('.');
   const data=readLink(fields.soft!,soft,s!)+'.'+readLink(fields.logs!,logs,l!);
   if(!valid.test(data)||data===prior)throw new OpsInput343('Enter a changed public link. Check the SoftRes raid ID and the 16-character Warcraft Logs report code.');
   return {title,lines:['Anyone who can open this guild event will see these links.',...links(data).map(l=>l.url),
     ...(!data.split('.')[0]?['No SoftRes link.']:[]),...(!data.split('.')[1]?['No Warcraft Logs link.']:[])],
     actions:[{label:'Save these raid links',value:await ref.token('c',data)}]};
 }
 const data=value.slice(11).split(':')[0]!;
 const items=links(data);await ref.commit(data);
 return {title,lines:['Saved the shared links for this date.'],links:items};
}

export const exchangeForm343:OpsForm343={title:'Check the roster',fields:[
 ['format','Type SOFTRES or LOGS',7,true],['rows','CSV with header or one character per line',500,true],
 ['more','Continue the list here if needed',500,false],['end','Final lines if needed',500,false]]};
const clean=(s:string)=>s.trim().normalize('NFC').toLowerCase();
const bad=()=>new OpsInput343('Use complete character names. SoftRes needs ItemId,Name,Class,Note,Plus and one row per item. Use five columns and keep each item on one line.');
// Support CSV exported with quoted headers, commas in notes and doubled
// quotes. Do not retain the note or try to repair a truncated or split row.
export function softResRow349(row:string){
 const cells:string[]=[];
 for(let i=0;;){
   let cell='';
   if(row[i]==='"'){
     i++;
     for(;;){
       if(i>=row.length)throw bad();
       if(row[i]!=='"'){cell+=row[i++];continue;}
       i++;
       if(row[i]!=='"')break;
       cell+='"';i++;
     }
   }else{
     while(i<row.length&&row[i]!==','){
       if(row[i]==='"')throw bad();
       cell+=row[i++];
     }
   }
   cells.push(cell);
   if(i===row.length)break;
   if(row[i++]!==','||cells.length>=5)throw bad();
 }
 if(cells.length!==5)throw bad();
 return cells;
}
export async function exchange343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 const title='Compare with accepted seats';
 if(value==='view')return {title,form:true,lines:['SOFTRES checks a SoftRes CSV export. LOGS checks a character list from a Warcraft Logs report, one full name per line. Split long lists between complete rows.',
   'This private comparison never changes attendance, signups or loot. Only exact character names are compared.']};
 const m=await retainedRaidOrganizer331(env,a,e,6);if(value!=='form'||!m)stale343();
 const rows=[f.rows,f.more,f.end].filter(Boolean).join('\n').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 const csv=f.format?.toUpperCase()==='SOFTRES';
 if(csv?softResRow349(rows.shift()??'').join(',')!=='ItemId,Name,Class,Note,Plus':f.format?.toUpperCase()!=='LOGS')throw bad();
 if(!rows.length||rows.length>100)throw bad();
 const names=new Set<string>(),items=new Set<string>();
 for(const row of rows){
   const parts=csv?softResRow349(row):[row];
   if(csv&&!/^[1-9]\d{0,7}$/.test(parts[0]!))throw bad();
   const name=clean(csv?parts[1]!:row);
   if(!/^[\p{L}][\p{L}\p{M} '\u2019-]{0,63}$/u.test(name))throw bad();
   names.add(name);if(csv)items.add(parts[0]!);
 }
 const seats=await comparisonSeats350(env,a,e,m);
 const missing=seats.filter(s=>s&&!names.has(s));
 const matched=Array.from(names).filter(n=>seats.filter(s=>s===n).length===1);
 return {title,lines:[names.size+' distinct names · '+matched.length+' unique matches'+(csv?' · '+items.size+' distinct items':''),
   (names.size-matched.length)+' unmatched or ambiguous names · '+seats.filter(s=>!s).length+' seats without a character.',
   ...(missing.length?['Accepted characters missing from this list (first 15)',missing.slice(0,15).map(s=>/^[\p{L}\p{M} '\u2019-]{1,64}$/u.test(s)?s:'[check roster]').join(', ')]:[]),
   'Names alone cannot prove attendance. Review this result before recording it.'],form:true};
}

export async function comparisonSeats350(env:Env,a:GuildActor219,e:CalendarEvent219,m:NonNullable<Awaited<ReturnType<typeof retainedRaidOrganizer331>>>){
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.character_name FROM community_event_signups s
 JOIN community_events e ON s.event_id=e.id WHERE e.id=?1 AND e.revision=?2 AND e.retain_until>unixepoch()
 AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at=?4
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
 AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
 AND s.status='yes' AND s.decision='accepted' AND s.rsvp_starts_at=e.starts_at
 AND ?3>unixepoch() AND (${m.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,a,5)}
 AND ${eventParticipantSql226(env,'s.discord_id')} LIMIT 101`).bind(e.id,e.revision,a.deadline,e.starts_at,a.id,...m.values)]);
 if(!result||result.results.length>100)stale343();
 return (result.results as {character_name:unknown}[]).map(s=>typeof s.character_name==='string'?clean(s.character_name):'');
}
