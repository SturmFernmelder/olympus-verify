import type {Env} from './env';
import type {Interaction} from './discord';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {now} from './db';
import {DB_NOW,communityFeatures,qualifiesSql,type CommunityContext} from './community-context';
import {unionSql226} from './community-events';
import {scanLimit} from './community-directory';
import {readCalendar219} from './guild-calendar219';
import {attendanceLabel339,labelSql339} from './raid-attendance-label-data339';
import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {eventParticipantSql226} from './guild-event-owner226';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {discordRaidContext,teamRead} from './raid-team-authority330';
import {raidTeamInvitationSql316,raidTeamManagerSql316} from './raid-teams316';
import {handleRaidTeamCalendar316} from './raid-team-calendar316';
import {validForeverInstall,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL} from './forever-discord';

const alerts341={calendar:[],early:[15],hour:[60],day:[1440],both:[1440,60,15]} as const;
export type CalendarKind341=keyof typeof alerts341;
type Kind='guild'|'guildatt'|'team'|'teamatt'|CalendarKind341;
export const calendarKind341=(k:string):k is CalendarKind341=>Object.hasOwn(alerts341,k);
type Button=Extract<HubRow222['components'][number],{type:2}>;
type Output={pages:string[];label:string;switchTo?:Kind};
const eid=/^[A-Za-z0-9_-]{22}$/,enc=new TextEncoder();
function control(a:GuildActor219,kind:Kind,ref:string,page:number,anchor:string,until:number):string{
 return ['r222',a.id,until,'e331',kind,ref,page,anchor].join(':');
}
const button=(label:string,custom_id:string):Button=>({type:2,style:2,label,custom_id});
export function raidExportButton331(a:GuildActor219,kind:'calendar'|'guild'|'team',ref='-'):Button{
 return button(kind==='calendar'?'My calendar (.ics)':'Export roster (.csv)',control(a,kind,ref,0,'-',a.deadline));
}
export const isRaidExport331=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='e331';
function parse(i:Interaction,a:GuildActor219){
 const match=/^r222:([1-9]\d{16,19}):(\d{10}):e331:(guild|guildatt|team|teamatt|calendar|early|hour|day|both):(-|[A-Za-z0-9_-]{22}):(0|[1-9]\d{0,3}):(-|[a-f0-9]{16})$/.exec(i.data?.custom_id??'');
 if(i.type!==3||i.data?.component_type!==2||!match||match[1]!==a.id||Number(match[2])<=now()||Number(match[2])>a.deadline||
   calendarKind341(match[3]!)!==(match[4]==='-')||(match[6]==='-'&&Number(match[5])>0))throw Error('Open the export again from your raid hub.');
 return {kind:match[3] as Kind,ref:match[4]!,page:Number(match[5]),anchor:match[6]!,until:Number(match[2])};
}
export const cleanLabel=(value:unknown):string=>{
 if(typeof value!=='string')return '';
 const s=value.normalize('NFKC').trim();
 // Only calendar labels and roster display fields reach this formatter. Suppress
 // formulas, code fences, contact strings, raw IDs and hidden direction changes.
 if(!s||/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}`@]/u.test(s)||/^[=+\-]/.test(s)||/(?:https?:\/\/|www\.|discord\.(?:gg|com)\/|mailto:|[\p{L}\d]#\d{4}\b|(?:\d[\s.()-]*){7,}|<[^>]+>)/iu.test(s))return '';
 return Array.from(s).slice(0,80).join('');
};
export const encodeCsv=(cells:string[])=>cells.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',');
function csvPages(headers:string[],rows:string[][],pageLength=1470):string[]{
 const head=encodeCsv(headers);
 const pages:string[]=[];let part=head;
 for(const cells of rows){
   const line=encodeCsv(cells);
   if(part.length+line.length+2>pageLength){pages.push(part);part=head;}
   part+='\r\n'+line;
 }
 pages.push(part);return pages;
}
type ExportRow={present:1|null;label:string|null;character:string|null;status:string|null;role:string|null;decision:string|null;state:string|null;reason_code:string|null};
const field=(v:unknown,allowed:readonly string[],fallback='')=>typeof v==='string'&&allowed.includes(v)?v:fallback;
function recordedAttendance(state:unknown,reason:unknown,label:string|undefined):string[]{
 const observed=field(state,attendees,'unrecorded');
 const outcome=observed==='present'?field(reason,['late','left_early'],observed):observed;
 return [observed,outcome,cleanLabel(label)||outcome];
}
const attendanceHeaders=['Name','RSVP','Attendance','Observed outcome','Attendance label'];
const attendees=['present','absent','excused','unknown'];
async function guildCsv(env:Env,a:GuildActor219,kind:'guild'|'guildatt',ref:string,until:number,pageLength=1470):Promise<Output>{
 const event=(await readCalendar219(env,a,ref))[0];
 if(!event)throw Error('Choose a current guild event.');
 const auth=await retainedRaidOrganizer331(env,a,event,6);
 if(!auth)throw Error('Exporting this guild event requires its current organizer or a senior event manager.');
 const canReadAttendance=communityFeatures(env).has('attendance')&&event.starts_at<=now(),attendance=kind==='guildatt';
 if(attendance&&!canReadAttendance)throw Error('Attendance export requires a started raid and enabled attendance.');
 // Export the chosen character or a distinct guild nickname. An absent display
 // label must not fall back to the member's Discord login or unrelated alts.
 const nickname="CASE WHEN u.nick IS NOT NULL AND lower(trim(u.nick))<>lower(trim(COALESCE(u.username,''))) THEN u.nick END";
 const query=attendance?`SELECT 1 present,${nickname} label,s.character_name character,x.rsvp status,NULL role,NULL decision,x.state,x.reason_code,x.discord_id sort
   FROM (${unionSql226(env,true)}) x JOIN site_users u ON u.discord_id=x.discord_id LEFT JOIN community_event_signups s ON s.event_id=?1 AND s.discord_id=x.discord_id`:
   `SELECT 1 present,${nickname} label,s.character_name character,s.status,
   COALESCE(${rsvpPreferenceSql219()},s.raid_role) role,s.decision,NULL state,NULL reason_code,s.discord_id sort
   FROM community_event_signups s JOIN site_users u ON u.discord_id=s.discord_id WHERE s.event_id=?1 AND ${eventParticipantSql226(env,'s.discord_id')}`;
 const limit=scanLimit(env);
 const scope=`e.id=?1 AND e.revision=?2 AND e.retain_until>${DB_NOW} AND e.op_id NOT LIKE 'team316:%'
   AND ?4>${DB_NOW} AND (${auth.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,a,5)}
   ${attendance?'AND e.starts_at<='+DB_NOW:''}`;
 const params=[ref,event.revision,limit+1,until,a.id,...auth.values];
 const reads=[env.DB.prepare(`SELECT r.present,r.label,r.character,r.status,r.role,r.decision,r.state,r.reason_code
   FROM community_events e LEFT JOIN (${query}) r ON 1 WHERE ${scope} ORDER BY r.sort LIMIT ?3`).bind(...params)];
 if(attendance)reads.push(env.DB.prepare(`SELECT ${labelSql339('e')} config FROM community_events e WHERE ${scope}`).bind(...params));
 const data=await guildActorBatch219(env,a,reads);
 const configRow=data[1]?.results[0] as {config:string|null}|undefined;
 const config=configRow?.config;
 if(attendance&&config===undefined)throw Error('The current attendance labels could not be confirmed.');
 const all=data[0]!.results as ExportRow[];
 if(!all.length||all.length>limit)throw Error('The current complete roster could not be exported.');
 const rows=all.filter(r=>r.present===1).map(r=>{
   const name=cleanLabel(r.character)||cleanLabel(r.label)||'Name withheld';
   const status=field(r.status,['yes','tentative','no'],'unrecorded');
   return attendance?[name,status,...recordedAttendance(r.state,r.reason_code,r.state?attendanceLabel339(config,r.state,r.reason_code):undefined)]:[name,status,field(r.role,['tank','healer','damage','melee','ranged','tentative','bench','absent']),field(r.decision,['accepted','bench','declined'],'unassigned')];
 });
 return {label:attendance?'Guild attendance':'Guild signup roster',pages:csvPages(attendance?attendanceHeaders:['Name','RSVP','Raid preference','Assignment'],rows,pageLength),
  switchTo:attendance?'guild':canReadAttendance?'guildatt':undefined};
}
async function teamCsv(env:Env,a:GuildActor219,kind:'team'|'teamatt',ref:string,until:number,site?:CommunityContext):Promise<Output>{
 const ctx=site??discordRaidContext(env,a,until);
 const lookup=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT x.team_id FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id
    WHERE x.event_id=?1 AND e.retain_until>${DB_NOW} AND ${raidTeamManagerSql316('x.team_id','?2')}`).bind(ref,a.id)]);
 if(typeof lookup==='symbol')throw Error('Current team organizer access is required.');
 const team=(lookup[0]?.results[0] as {team_id:string}|undefined)?.team_id;
 if(!team)throw Error('Only a current manager of this team can export its roster.');
 const response=await handleRaidTeamCalendar316(new Request('https://guild.invalid/api/community/raid-teams/'+team+'/calendar?eventId='+ref),env,ctx);
 if(!response.ok)throw Error('Open the current team calendar and choose a raid.');
 const list=await response.json<{events:{eventId:string;canManage:number;startsAt:number}[];attendanceEnabled:boolean;
   roster:{name:string;role:string;answer:string|null;groupNumber:number;attendance?:string|null;attendanceReason?:string|null;attendanceLabel?:string|null}[]}>();
 const e=list.events[0],attendance=kind==='teamatt';
 if(list.events.length!==1||e?.eventId!==ref||e.canManage!==1||!Array.isArray(list.roster)||list.roster.length>200)throw Error('Current team organizer access is required.');
 const canReadAttendance=list.attendanceEnabled&&e.startsAt<=now();
 if(attendance&&!canReadAttendance)throw Error('Attendance export requires a started raid and enabled attendance.');
 const rows=list.roster.map(r=>{
   const name=cleanLabel(r.name)||'Name withheld',answer=field(r.answer,['confirmed','unavailable','tentative','late','substitute','waitlisted'],'unanswered');
   return attendance?[name,answer,...recordedAttendance(r.attendance,r.attendanceReason,r.attendanceLabel??undefined)]:
     [name,field(r.role,['tank','healer','damage','melee','ranged','flex']),Number.isSafeInteger(r.groupNumber)&&r.groupNumber>=1&&r.groupNumber<=8?String(r.groupNumber):'',answer];
 });
 return {label:attendance?'Team attendance':'Team invitations',pages:csvPages(attendance?attendanceHeaders:['Name','Role','Group','RSVP'],rows,site?Infinity:1470),
   switchTo:attendance?'team':canReadAttendance?'teamatt':undefined};
}
type CalendarRow={id:string;title:string;starts_at:number;ends_at:number;updated_at:number};
const date=(n:number)=>new Date(n*1000).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
function fold(line:string){
 const lines:string[]=[];let current='',bytes=0;
 for(const ch of line){const n=enc.encode(ch).length;if(bytes+n>75){lines.push(current);current=' ';bytes=1;}current+=ch;bytes+=n;}
 lines.push(current);return lines.join('\r\n');
}
async function calendar(env:Env,a:GuildActor219,until:number,kind:CalendarKind341,site?:CommunityContext):Promise<Output>{
 const ctx=site??discordRaidContext(env,a,until),eligible=eventParticipantSql226(env,'?1');
 const time=`e.status='scheduled' AND e.starts_at>${DB_NOW} AND e.starts_at<=${DB_NOW}+604800 AND e.retain_until>${DB_NOW}`;
 const data=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT id,title,starts_at,ends_at,updated_at FROM (
   SELECT e.id,e.title,e.starts_at,e.ends_at,e.updated_at FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
   WHERE s.discord_id=?1 AND s.status IN ('yes','tentative') AND s.rsvp_starts_at=e.starts_at AND e.op_id NOT LIKE 'team316:%' AND ${time} AND ${eligible}
   UNION ALL SELECT e.id,x.title,e.starts_at,e.ends_at,e.updated_at FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id
   JOIN raid_teams316 t ON t.id=x.team_id WHERE t.status<>'inactive' AND ${time} AND ${raidTeamInvitationSql316('x.event_id','x.team_id','?1')}
   AND NOT EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=?1 AND s.status='no' AND s.rsvp_starts_at=e.starts_at)
  ) ORDER BY starts_at,id LIMIT 129`).bind(a.id)]);
 if(typeof data==='symbol')throw Error('Verify your current guild membership to export your calendar.');
 const raids=data[0]!.results as CalendarRow[];
 if(raids.length>128)throw Error('Your seven-day calendar exceeds the 128-event export limit.');
 const start='BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Olympus//Raid calendar//EN\r\nCALSCALE:GREGORIAN',end='\r\nEND:VCALENDAR\r\n';
 const pages:string[]=[];let part=start;
 for(const r of raids){
   if(!eid.test(r.id)||![r.starts_at,r.ends_at,r.updated_at].every(Number.isSafeInteger)||r.ends_at<=r.starts_at)throw Error('A calendar entry could not be confirmed.');
   const title=(cleanLabel(r.title)||'Olympus raid').replace(/\\/g,'\\\\').replace(/([;,])/g,'\\$1');
   const entry=['BEGIN:VEVENT','UID:'+r.id+'@olympus.roachcouncil.com','DTSTAMP:'+date(r.updated_at),'DTSTART:'+date(r.starts_at),'DTEND:'+date(r.ends_at),
     'SUMMARY:'+title,'CLASS:PRIVATE',...alerts341[kind].flatMap(minutes=>[
       'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Olympus raid reminder','TRIGGER:-PT'+minutes+'M','END:VALARM'
     ]),'END:VEVENT'].map(fold).join('\r\n');
   if(!site&&part.length+entry.length+end.length+2>1470){pages.push(part+end);part=start;}
   part+='\r\n'+entry;
 }
 pages.push(part+end);
 const selected=alerts341[kind];
 return {label:'My raid calendar · next seven days · '+(selected.length?selected.join(', ')+' min before':'no alerts'),pages};
}
/** Called with an original website session and its own service witness; a file contains all admitted rows. */
export async function plannerFile340(env:Env,a:GuildActor219,ctx:CommunityContext,kind:Kind,ref:string){
 if(!ctx.subject||ctx.subject.discordId!==a.id||!ctx.capabilities.confirmedGuildData||!ctx.features.has('events')||a.guild!==OLYMPUS_FOREVER_ID)throw Error('Open your signed-in raid planner.');
 const out=calendarKind341(kind)?await calendar(env,a,a.deadline,kind,ctx):kind==='team'||kind==='teamatt'?await teamCsv(env,a,kind,ref,a.deadline,ctx):await guildCsv(env,a,kind,ref,a.deadline,Infinity);
 if(out.pages.length!==1||a.deadline<=now())throw Error('Open a fresh raid download.');
 return out.pages[0]!;
}
export async function raidExport331(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const p=parse(i,a);
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==OLYMPUS_FOREVER_ID||env.FOREVER_RAID_CHANNEL_ID!==FOREVER_RAID_CHANNEL)
   throw Error('Use the raid export controls inside Olympus Forever.');
 if(!communityFeatures(env).has('events'))throw Error('The raid calendar is switched off.');
 const out=calendarKind341(p.kind)?await calendar(env,a,p.until,p.kind):p.kind==='team'||p.kind==='teamatt'?await teamCsv(env,a,p.kind,p.ref,p.until):await guildCsv(env,a,p.kind,p.ref,p.until);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(JSON.stringify([p.kind,p.ref,out.pages])))).slice(0,8),v=>v.toString(16).padStart(2,'0')).join('');
 if((p.anchor!=='-'&&p.anchor!==hash)||p.page>=out.pages.length||p.until<=now())throw Error('The export changed or expired. Open a fresh export before combining pages.');
 const nav:Button[]=[];
 if(p.page>0)nav.push(button('Previous export page',control(a,p.kind,p.ref,p.page-1,hash,p.until)));
 if(p.page+1<out.pages.length)nav.push(button('Next export page',control(a,p.kind,p.ref,p.page+1,hash,p.until)));
 if(out.switchTo)nav.push(button(out.switchTo.endsWith('att')?'Export attendance (.csv)':'Export roster (.csv)',control(a,out.switchTo,p.ref,0,'-',p.until)));
 nav.push(button('Raid hub',['r222',a.id,p.until,'hub','-',0,1].join(':')));
 const isCalendar=calendarKind341(p.kind);
 const options=[['calendar','No alerts'],['day','1 day'],['hour','1 hour'],['early','15 min'],['both','All three']] as const;
 const alerts=options.map(([k,title])=>({...button(title,control(a,k,'-',0,'-',p.until)),style:k===p.kind?1:2}));
 const hint=isCalendar?'Copy the block into a UTF-8 .ics file and import it into your calendar. Each page is a complete file.':
   'Copy into a UTF-8 .csv file. Keep only the first header when combining pages.';
 return {content:out.label+' · '+(p.page+1)+'/'+out.pages.length+'\n'+hint+'\n```'+(isCalendar?'ics':'csv')+'\n'+out.pages[p.page]+'\n```',
   components:[...(isCalendar?[{type:1 as const,components:alerts}]:[]),{type:1,components:nav}]};
}
