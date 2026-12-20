import {seriesRule336} from './raid-series336';
import {discordDate397,serverSlot397} from './raid-server-time394';
import {cadenceLabel354,cadenceField354} from './raid-cadence354';
import { now } from './db';
import {attendanceLabels339,labelSql339,outcomes339,type Outcome339} from './raid-attendance-label-data339';
import {attendanceUnlocked219} from './guild-calendar-metadata219';
import {foreverRaidMode,OLYMPUS_FOREVER_ID} from './forever-discord';
import type { Env } from './env';
import type { Interaction } from './discord';
import { DB_NOW } from './community-context';
import type { GuildActor219 } from './guild-command-authority219';
import { plainDiscordLabel280, safeDiscordText219 } from './guild-utilities219';
import type { HubAnswer222, HubRow222 } from './raid-hub222';
import {raidExportButton331} from './raid-exports331';
import {teamSeriesView338,setTeamSeries338} from './raid-team-series338';
import {currentEmoji338,parseForm338,readForm338} from './raid-signup-form-data338';
import {questionButton338} from './raid-signup-questions338';
import {checkedSeatPolicy335,seatPolicyLabel335} from './raid-seat-policy335';
import { discordRaidContext, teamRead } from './raid-team-authority330';
import { raidTeams316, writeRaidTeam316, raidTeamOccurrenceVisible316, raidTeamManagerSql316, RAID_TEAM_ID316 } from './raid-teams316';
import { handleRaidTeamCalendar316, writeRaidTeamCalendar316 } from './raid-team-calendar316';
import { divisions341, PRIME_CHARTER341, type DivisionRoster341 } from './raid-divisions341';

type Button = Extract<HubRow222['components'][number],{type:2}>;
type Option = {label:string;value:string;description?:string};
const eventId=/^[A-Za-z0-9_-]{22}$/;
const base='https://guild.invalid/api/community/raid-teams';
interface Control {action:string; id:string; rev:number; page:number; until:number}
function controlId(actor:GuildActor219, c:Control) {
  const id=RAID_TEAM_ID316.test(c.id)?c.id.replace(/-/g,''):c.id;
  return ['r222',actor.id,c.until,'t330',c.action,id,c.rev.toString(36),c.page.toString(36)].join(':');
}
export function teamHubButton(a:GuildActor219):Button {
  return {type:2,style:1,label:'Raid teams',custom_id:controlId(a,{action:'teams',id:'-',rev:0,page:1,until:a.deadline})};
}
export function isTeamControl(i:Interaction) {return i.data?.custom_id?.split(':')[3]==='t330';}
function parse(a:GuildActor219,i:Interaction):Control {
  const v=(i.data?.custom_id??'').split(':');
  const id=(v[5]??'').replace(/^([\da-f]{8})([\da-f]{4})([\da-f]{4})([\da-f]{4})([\da-f]{12})$/i,'$1-$2-$3-$4-$5');
  const rev=parseInt(v[6]??'',36),page=parseInt(v[7]??'',36);
  if(v.length!==8||v[0]!=='r222'||v[1]!==a.id||v[3]!=='t330'||!/^\d{10}$/.test(v[2]!)||
    Number(v[2])<=now()||Number(v[2])>a.deadline||!/^\w{2,14}$/.test(v[4]!)||
    !(id==='-'||RAID_TEAM_ID316.test(id)||eventId.test(id))||!/^([0-9a-z]{1,6})$/.test(v[6]!)||rev>2147483647||
    !/^[1-9a-z][0-9a-z]{0,5}$/.test(v[7]!)||page>(['classrsvp','saveclass'].includes(v[4]!)?2147483648:9999))throw Error('This control expired. Open /raid hub again.');
  return {action:v[4]!,id,rev,page,until:Number(v[2])};
}
function choice(i:Interaction) {
  if(i.type!==3||i.data?.component_type!==3||i.data.values?.length!==1||typeof i.data.values[0]!=='string') throw Error('Choose one current option.');
  return i.data.values[0];
}
const row=(...components:HubRow222['components']):HubRow222=>({type:1,components});
const label=(v:unknown,n=95)=>plainDiscordLabel280(v,n)||'Not specified';
const txt=(v:unknown,n=400)=>safeDiscordText219(v,n)||'Not specified';
type Entry=[key:string,label:string,max:number,optional?:boolean];
const forms:Record<string,{title:string;save:string;fields:Entry[]}>={
  search:{title:'Find a raider or team',save:'findresults',fields:[
    ['query','Name, availability, style or specialization',100,true],['role','Tank, healer, melee, ranged or flex',6,true],['class','Raider class',40,true]]},
  profile:{title:'Your public raider profile',save:'saveprofile',fields:[
    ['character','Your verified character',80],['role','Tank, healer, melee, ranged or flex',6],['specialty','Class / specialization',123,true],
    ['availability','Weekly availability',240,true],['notes','Notes visible to verified guild members',400,true]]},
  charter:{title:'Found a raid team',save:'savecharter',fields:[
    ['name','Team name',64],['character','Your verified character (starts as flex)',80],
    ['schedule','Raid schedule',240],['zone','IANA time zone, e.g. America/Chicago',64],['loot','Loot rules',500]]},
  teamedit:{title:'Edit team charter',save:'saveteamedit',fields:[
    ['schedule','Raid schedule',240],['zone','IANA time zone',64],['loot','Loot rules',1000],
    ['capacity','Maximum primary seats (1–100)',3],['status','forming/recruiting/full/reserves/inactive',10]]},
  details:{title:'Team recruitment details',save:'savedetails',fields:[
    ['style','Raid style or philosophy',80,true],['needs','Recruiting needs',160,true],['roles','Roles: tank, healer, melee, ranged, flex',45,true],
    ['expectations','Team expectations',1000,true],['windows','Weekly windows, e.g. Mon 19:00-22:00',180,true]]},
  apply:{title:'Apply to this raid team',save:'saveapply',fields:[
    ['character','Your verified character name',80],['role','Tank, healer, melee, ranged or flex',6],['note','Note to the team',500,true]]},
  schedule:{title:'Schedule team raids',save:'saveschedule',fields:[
    ['title','Raid title',80],['start','Charter local time (YYYY-MM-DDTHH:mm)',16],['duration','Duration in minutes (15–720)',3],
    ['repeat','Weeks; groups; capacity; assembly minutes',80,true],['prep','Preparation for the team',500,true]]},
  ruledraid:{title:'Schedule with automatic seats',save:'saveruled',fields:[
    ['title','Raid title',80],['start','Charter local time (YYYY-MM-DDTHH:mm)',16],['timing','Minutes; weeks; groups; seats; assembly',100],
    ['slot','Team template: progression, farm or pickup',16],['rules','Seat limits, capacity only, or reuse',900]]},
  formraid:{title:'Schedule with signup questions',save:'saveformraid',fields:[
    ['title','Raid title',80],['start','Charter local time (YYYY-MM-DDTHH:mm)',16],['timing','Minutes; weeks; groups; seats; assembly',100],
    ['questions','Optional questions, one per line (max 3)',138,true],['icons','RSVP icons, e.g. confirmed=✅ (one per line)',360,true]]},
  classrsvp:{title:'Confirm your team raid seat',save:'saveclass',fields:[
    ['class','Character class',15],['spec','Specialization, when a cap requires it',24,true],['flex','Flexible seat: tank, healer or damage',7,true]]},
  deadline:{title:'Set team raid signup deadline',save:'setcutoff',fields:[['minutes','Minutes before start (0–43200, 0 = at start)',5]]},
  edittags:{title:'Edit team attendance labels',save:'savetags',fields:[['labels','One outcome=label per line (blank resets)',360,true]]},
  seriesrule:{title:'Recurring private team raid',save:'saveseries',fields:[['start','Next local start (YYYY-MM-DDTHH:mm)',16],['zone','IANA time zone, e.g. America/Chicago',64],['weeks','Repeat · 1–3 weeks or 1d–24d',3]]},
  seriesstop:{title:'Stop future private team dates',save:'endseries',fields:[['confirm','Type STOP to end the series',4]]},
  cancel:{title:'Cancel this team raid',save:'savecancel',fields:[['confirm','Type CANCEL to cancel this occurrence',6]]},
  edit:{title:'Edit this occurrence',save:'saveedit',fields:[
    ['title','Raid title',80],['start','Local start (YYYY-MM-DDTHH:mm)',16],['duration','Duration in minutes (15–720)',3],
    ['assembly','Assembly minutes before start (0–120)',3],['prep','Preparation for the team',500,true]]},
};
export function raidTeamModal330(i:Interaction,a:GuildActor219,tagValue?:string) {
  if(i.type!==3)return null;
  const c=parse(a,i);if(!Object.hasOwn(forms,c.action)||c.action==='edittags'&&tagValue===undefined)return null;
  const form=forms[c.action]!;
  const division=c.page>1&&['schedule','ruledraid','formraid'].includes(c.action)?divisions341(c.id).find(d=>d.mask===c.page-1):undefined;
  return {type:9,data:{custom_id:controlId(a,{...c,action:form.save}),title:division?'Schedule '+division.label:form.title,
    components:form.fields.map(([custom_id,label,max_length,optional])=>({type:1,
      components:[{type:4,custom_id,style:max_length>100?2:1,max_length,required:!optional,...(custom_id==='labels'&&tagValue!==undefined?{value:tagValue}:{}),
        label:division&&custom_id==='repeat'?'Weeks and assembly minutes':division&&custom_id==='timing'?'Minutes, weeks and assembly minutes':label,
        ...(division&&custom_id==='repeat'?{value:'1; 15'}:
          division&&custom_id==='timing'?{value:'120; 1; 15'}:
          custom_id==='repeat'?{placeholder:'1; all; 40; 15   or   4; 1,3; 10; 5'}:custom_id==='timing'?{placeholder:'120; 4; all; 40; 15'}:
          custom_id==='rules'?{placeholder:'role/healer=4, priest=3, priest/holy=2, or reuse'}:{})}]}))}};
}
export async function raidTeamAttendanceModal339(env:Env,i:Interaction,a:GuildActor219){
  if(i.type!==3||i.data?.component_type!==2||i.data.custom_id?.split(':')[4]!=='edittags')return null;
  const c=parse(a,i);
  if(!c.rev||!foreverRaidMode(env)||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild)throw Error('Open the current team raid in Forever.');
  const ctx=discordRaidContext(env,a,c.until);
  if(!ctx.features.has('attendance')||!ctx.features.has('events'))throw Error('Team attendance is disabled.');
  const rows=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT ${labelSql339('e')} labels FROM community_events e JOIN raid_team_events316 x ON e.id=x.event_id
    JOIN raid_teams316 t ON t.id=x.team_id WHERE e.id=?1 AND e.revision=?2 AND e.op_id='team316:'||e.id AND t.status<>'inactive'
    AND ${raidTeamManagerSql316('t.id','?3')} AND e.status='scheduled' AND e.retain_until>unixepoch() AND e.attendance_generation=0 AND ${attendanceUnlocked219('e.id')}
    AND NOT EXISTS(SELECT 1 FROM community_event_attendance a WHERE a.event_id=e.id)`).bind(c.id,c.rev,a.id)]);
  if(!Array.isArray(rows)||!rows[0]?.results[0])throw Error('Open an unlocked team raid you currently manage.');
  const labels=attendanceLabels339((rows[0].results[0] as {labels:string|null}).labels);
  return raidTeamModal330(i,a,outcomes339.map((s,n)=>s+'='+labels[n]).join('\n'));
}
function fields(i:Interaction,action:string) {
  const def=Object.values(forms).find(f=>f.save===action),rows=i.data?.components;
  if(i.type!==5||!def||!Array.isArray(rows)||rows.length!==def.fields.length)throw Error('Open the form again.');
  const result:Record<string,string>={};
  for(const r of rows){
    const f=r.components?.[0],entry=def.fields.find(d=>d[0]===f?.custom_id);
    if(r.type!==1||r.components?.length!==1||f?.type!==4||!entry||Object.hasOwn(result,entry[0])||typeof f.value!=='string'||
      f.value.length>entry[2]||(!entry[3]&&!f.value.trim()))throw Error('Complete each field in the current form.');
    result[entry[0]]=f.value.trim();
  }
  return result;
}
interface Team {id:string;name:string;schedule:string;status:string;capacity:number;primaryOccupied:number;timezone:string;loot:string;expectations:string;needs:string;revision:number;roleNeeds:string[];philosophy:string;weeklyWindows:unknown[]}
interface Seat {id:string;character:string;state:string;role:string;revision:number;groupNumber:number|null;isOfficer:number;isLeader?:number;note?:string}
interface Profile {character:string;role:string;playerClass:string;spec:string;availability:string;notes:string;guid?:string;listed?:number;revision?:number}
interface Directory { teams:Team[];players:Profile[];profile:Profile|null;characters:{name:string;guid:string}[];nextTeams:number|null;nextPlayers:number|null }
interface Detail {team:Team;canManage:boolean;canViewRoster:boolean;isLeader:boolean;mine:Seat|null;characters:{name:string;guid:string}[];members:Seat[];applications:Seat[];divisions:DivisionRoster341[]}
interface Occurrence {eventId:string;title:string;teamName:string;revision:number;durationMin:number;startsAt:number;signupClosesAt:number;timezone:string;status:string;loot:string;preparation:string;expectations:string;groupLabel:string;canRespond:number;canManage:number;answer:string|null;rsvpRevision:number;assemblyMinutes:number;seatPolicy:string|null;signupForm:string|null;attendanceMutable?:number;attendanceLabels?:string[]}
interface Calendar {events:Occurrence[];next:string|null;attendanceEnabled:boolean;roster:{seatId:string;name:string;role:string;groupNumber:number;answer:string|null;attendance?:string|null;attendanceReason?:'late'|'left_early'|null;attendanceLabel?:string|null;attendanceRevision?:number;signupRevision:number|null;decisionRevision:number|null;requestedSeat:number}[]}
async function data<T>(response:Response):Promise<T> {
  const body=await response.json() as T&{message?:string};
  if(!response.ok)throw Error(typeof body.message==='string'?body.message.slice(0,280):'This raid team or invitation is unavailable.');
  return body;
}
function numberField(value:string|undefined) {
  if(!value||!/^\d{1,3}$/.test(value))throw Error('Enter a whole number in the requested range.');
  return Number(value);
}
export async function raidTeamHub330(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
  const c=parse(a,i),ctx=discordRaidContext(env,a,c.until);
  const foreverAttendance=foreverRaidMode(env)&&a.guild===OLYMPUS_FOREVER_ID&&i.guild_id===a.guild;
  const legacyAttendance=!foreverRaidMode(env)&&a.guild===env.GUILD_ID&&i.guild_id===a.guild;
  const attendanceOutcomes:readonly Outcome339[]=foreverAttendance?outcomes339:legacyAttendance?['present','absent','excused','unknown']:[];
  if(!ctx.features.has('events'))throw Error('The guild calendar is switched off.');
  const cid=(action:string,id='-',rev=0,page=1)=>controlId(a,{action,id,rev,page,until:c.until});
  const button=(title:string,action:string,id='-',rev=0,page=1):Button=>({type:2,style:2,label:title,custom_id:cid(action,id,rev,page)});
  const select=(title:string,action:string,options:Option[],id='-',rev=0)=>row({type:3,custom_id:cid(action,id,rev),placeholder:title,min_values:1,max_values:1,options});
  const back=row(button('All raid teams','teams'),{type:2,style:2,label:'Raid hub',custom_id:['r222',a.id,c.until,'hub','-',0,1].join(':')});
  const locate=(id:string)=>new Request(base+'/'+id);
  const getTeam=(id:string)=>raidTeams316(foreverAttendance&&id===PRIME_CHARTER341&&['division','divisionpage'].includes(c.action)?
    new Request(base+'/'+id+'?voice=1'):locate(id),env,ctx).then(data<Detail>);
  const getCalendar=(team:string,event?:string,after?:string,division?:string)=>{
    const url=new URL(base+'/'+team+'/calendar');
    if(event)url.searchParams.set('eventId',event);
    if(after)url.searchParams.set('after',after);
    if(division)url.searchParams.set('division',division);
    return handleRaidTeamCalendar316(new Request(url),env,ctx).then(data<Calendar>);
  };
  const components:HubRow222[]=[];
  const controls=(hasMore:boolean,action:string,id:string,rev=0)=>{
    const nav:Button[]=[];
    if(c.page>1)nav.push(button('Previous',action,id,rev,c.page-1));
    if(hasMore&&c.page<9999)nav.push(button('Next',action,id,rev,c.page+1));
    if(nav.length)components.push(row(...nav));
  };
  let action=c.action,id=c.id,outcome='';
  if(action==='teamchoice'){id=choice(i);action='team';}
  if(action==='eventchoice'){id=choice(i);action='event';}
  if(['players','findresults','myprofile','saveprofile','hideprofile'].includes(action)){
    const q=new URLSearchParams({playerPage:String(c.page)});
    if(action==='findresults'){
      const f=fields(i,action);
      if(f.query)q.set('q',f.query);
      if(f.role){q.set('role',f.role.toLowerCase());q.set('teamRole',f.role.toLowerCase());}
      if(f.class)q.set('class',f.class);
    }
    const listing=await raidTeams316(new Request(base+'?'+q),env,ctx).then(data<Directory>);
    const profile=listing.profile;
    if(action==='saveprofile'||action==='hideprofile'){
      const f=action==='saveprofile'?fields(i,action):null;
      const character=f?listing.characters.filter(k=>k.name.normalize('NFC').toLowerCase()===f.character!.normalize('NFC').toLowerCase()):[];
      if(f&&character.length!==1)throw Error('Enter exactly one of your current verified characters.');
      if(!f&&!profile)throw Error('There is no saved profile.');
      const specialty=(f?.specialty??'').split('/').map(s=>s.trim());
      if(specialty.length>2)throw Error('Enter class / specialization, or leave the field blank.');
      await data(await writeRaidTeam316(new Request(base),env,ctx,null,f?{action:'profile',guid:character[0]!.guid,role:f.role!.toLowerCase(),
        playerClass:specialty[0],spec:specialty[1],availability:f.availability,notes:f.notes,listed:true,revision:c.rev}:
        {...profile,action:'profile',listed:false,revision:c.rev}));
      return {content:f?'Your raider profile is listed.':'Your raider profile is hidden.',components:[row(button('My raider profile','myprofile')),back]};
    }
    if(action==='myprofile'){
      const personal=[button('Publish / edit my profile…','profile','-',profile?.revision??0)];
      if(profile?.listed)personal.push(button('Hide my profile','hideprofile','-',profile.revision));
      return {embeds:[{title:'Your raider profile',description:profile?txt(profile.character)+' · '+(profile.listed?'listed':'hidden')+' · '+txt(profile.role):'No profile saved.',
        fields:[{name:'Your verified characters',value:txt(listing.characters.map(k=>k.name).join(', '),1000)}]}],components:[row(...personal),back]};
    }
    if(action==='findresults'&&listing.teams.length)components.push(select('Choose a matching raid team','teamchoice',listing.teams.map(t=>({label:label(t.name),value:t.id}))));
    const byCharacter=new Map(listing.players.map(p=>[p.character,p]));
    if(byCharacter.size)components.push(select('Read a listed raider profile','readprofile',Array.from(byCharacter.values(),p=>({label:label(p.character),value:p.character,
      description:label([p.role,p.playerClass,p.spec,p.availability].filter(Boolean).join(' · '))}))));
    if(action==='players')controls(!!listing.nextPlayers,'players','-');
    components.push(row(button('Search raiders and teams…','search'),button('My raider profile','myprofile')),back);
    return {embeds:[{title:action==='findresults'?'Raid recruitment search':'Looking for a raid team',description:listing.players.length||action==='findresults'&&listing.teams.length?
      'Choose a result to see details.'+(action==='findresults'&&(listing.nextPlayers||listing.nextTeams)?' More matches exist. Narrow your search to see them.':''):'No matching listed raiders or teams.'}],components};
  }
  if(action==='readprofile'){
    const name=choice(i);
    const listing=await raidTeams316(new Request(base+'?playerName='+encodeURIComponent(name)),env,ctx).then(data<Directory>);
    const matches=listing.players.filter(p=>p.character===name);
    if(matches.length!==1)throw Error('This raider profile is no longer uniquely available. Search again.');
    const p=matches[0]!;
    return {embeds:[{title:txt(p.character,80),description:txt([p.role,p.playerClass,p.spec].filter(Boolean).join(' · ')),
      fields:[{name:'Availability',value:txt(p.availability,240)},{name:'Player notes',value:txt(p.notes,400)}]}],components:[row(button('Listed raiders','players')),back]};
  }
  if(action==='savecharter'){
    const f=fields(i,action),listing=await raidTeams316(new Request(base),env,ctx).then(data<{characters:{name:string;guid:string}[]}>);
    const chars=listing.characters.filter(k=>k.name.normalize('NFC').toLowerCase()===f.character!.normalize('NFC').toLowerCase());
    if(chars.length!==1)throw Error('Enter the exact name of one of your verified guild characters.');
    if(!i.id||!/^\d{17,20}$/.test(i.id))throw Error('Open a fresh charter form.');
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('discord-charter:'+a.id+':'+i.id))).slice(0,16);
    digest[6]=((digest[6]??0)&15)|64;digest[8]=((digest[8]??0)&63)|128;
    const hex=Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('');
    id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    const saved=await writeRaidTeam316(new Request(base),env,ctx,null,{action:'create',id,guid:chars[0]!.guid,role:'flex',capacity:40,
      status:'forming',name:f.name,schedule:f.schedule,timezone:f.zone,loot:f.loot});
    if(!saved.ok){const replay=saved.status===409?await raidTeams316(locate(id),env,ctx):null;
      if(!replay?.ok||!(await data<Detail>(replay)).isLeader)await data(saved);}
    outcome='Charter created with 40 primary places. Use Edit charter to change its capacity or open recruitment.';action='team';
  }
  if(action==='teams'){
    const request=new Request(base+'?teamPage='+c.page);
    const listing=await raidTeams316(request,env,ctx).then(data<{teams:Team[];nextTeams:number|null}>);
    if(listing.teams.length)components.push(select('Choose a raid team','teamchoice',listing.teams.map(t=>({label:label(t.name),value:t.id,
      description:label(t.status+' · '+Math.max(0,t.capacity-t.primaryOccupied)+' open primary places')}))));
    controls(!!listing.nextTeams,'teams','-');components.push(row(button('Found a 40-seat team…','charter'),button('Listed raiders','players'),button('Search raiders and teams…','search'),button('My raider profile','myprofile')),back);
    return {embeds:[{title:'Raid team directory',description:listing.teams.length?'Choose a team to read its charter, apply, or open your private invitations.':'No raid teams on this page.'}],components};
  }
  const decisions:Record<string,string>={primary:'offered_primary',reserve:'offered_reserve',waitlist:'waitlisted',decline:'declined'};
  const teamVerb=/^(assign|do|ok)(primary|reserve|waitlist|decline|group[0-8]|lead[1-8]|deputy|revoke|transfer|remove)$/;
  if(['team','calendar','members','division','divisionpage','picklead','saveapply','saveschedule','saveruled','saveformraid','saveteamedit','savedetails','apps','manage','accept','withdraw','overconfirm','leave','forget','confirmleave','confirmforget'].includes(action)||
    teamVerb.test(action)){
    if(!RAID_TEAM_ID316.test(id))throw Error('Choose a current raid team.');
    let d=await getTeam(id);
    const unassignedLead=(s:Seat)=>s.state==='primary'&&!s.groupNumber&&(s.isLeader===1||s.isOfficer===1);
    if(action==='picklead'){
      const split=d.divisions.find(v=>v.mask===c.page-1);
      if(!foreverAttendance||!d.canManage||!split||c.rev!==d.team.revision||!d.members.some(unassignedLead))throw Error('Open the current roster to check its leadership.');
      return {content:'Choose a group, then seat an unassigned charter leader or team officer. No new permissions are granted.',
        components:[select('Choose a group for a leader','manage',split.groups.map(g=>({label:'Group '+g,value:'lead'+g})),id),
          row(button('Team charter','team',id))]};
    }
    if(action==='savedetails'){
      const f=fields(i,action),days=['mon','tue','wed','thu','fri','sat','sun'];
      const windows=(f.windows||'').split(/[,\n]/).map(w=>w.trim()).filter(Boolean).map(w=>{
        const m=/^(mon|tue|wed|thu|fri|sat|sun)\s+(\d\d:\d\d)-(\d\d:\d\d)$/i.exec(w);
        if(!m)throw Error('Enter comma-separated windows such as Mon 19:00-22:00.');
        return {day:days.indexOf(m[1]!.toLowerCase())+1,start:m[2],end:m[3]};
      });
      await data(await writeRaidTeam316(locate(id),env,ctx,id,{...d.team,action:'edit',revision:c.rev,philosophy:f.style,needs:f.needs,
        roleNeeds:(f.roles||'').toLowerCase().split(',').map(r=>r.trim()).filter(Boolean),expectations:f.expectations,weeklyWindows:windows}));
      outcome='Recruitment details updated.';
    }
    if(action==='saveteamedit'){
      const f=fields(i,action),t=d.team;
      await data(await writeRaidTeam316(locate(id),env,ctx,id,{...t,action:'edit',revision:c.rev,
        schedule:f.schedule,timezone:f.zone,loot:f.loot,capacity:numberField(f.capacity),status:f.status!.toLowerCase()}));
      outcome='Charter updated.';
    }
    if(action==='manage'){
      const selected=choice(i);
      if(!teamVerb.test('assign'+selected))throw Error('Choose an available team action.');
      action='assign'+selected;
    }
    const management=teamVerb.exec(action);
    if(management){
      if(!d.canManage)throw Error('This action requires a current team manager.');
      const [,step,verb]=management,lead=verb!.startsWith('lead'),group=lead||verb!.startsWith('group');
      if(lead&&(!foreverAttendance||!d.divisions.length))throw Error('Open the current 40-player team in Olympus Forever.');
      const officerAction=['deputy','revoke','transfer'].includes(verb!);
      if(officerAction&&!d.isLeader)throw Error('Only the current charter leader may change team leadership.');
      const seats=lead?d.members.filter(unassignedLead):group?d.members.filter(s=>s.state==='primary'):Object.hasOwn(decisions,verb!)?d.applications:
        d.members.filter(s=>s.id!==d.mine?.id&&(verb!=='deputy'||!s.isOfficer)&&(verb!=='revoke'||s.isOfficer));
      if(step==='assign'){
        const page=seats.slice((c.page-1)*25,c.page*25);
        if(page.length)components.push(select(lead?'Seat a leader in group '+verb!.slice(-1):'Choose a character for '+verb,'do'+verb,page.map(s=>({label:label(s.character),value:s.id+':'+s.revision,
          description:label(s.state+' · '+s.role+(group?' · group '+(s.groupNumber??'unassigned'):''))})),id,d.team.revision));
        controls(c.page*25<seats.length,action,id);components.push(row(button('Team charter','team',id)));
        return {embeds:[{title:'Team roster · '+verb,description:page.length?'Select one person to record this decision.':'Nobody is eligible on this page.'}],components};
      }
      const [seatId,revision]=choice(i).split(':'),s=seats.find(v=>v.id===seatId&&String(v.revision)===revision);
      if(!s||c.rev!==d.team.revision)throw Error('The team or seat changed. Open the charter again.');
      const confirm=['decline','remove','transfer'].includes(verb!);
      if(step==='ok'&&!confirm)throw Error('Choose an available team action.');
      if(step==='do'&&confirm){
        const name=label(s.character,70);
        return {content:'Confirm '+verb+' for '+txt(s.character,70)+' on '+txt(d.team.name,70)+'.',
          components:[select('Confirm '+verb,'ok'+verb,[{label:name,value:s.id+':'+s.revision}],id,c.rev),row(button('Cancel','team',id))]};
      }
      const receipt=confirm&&i.id&&/^\d{17,20}$/.test(i.id)?i.id.padStart(22,'d'):undefined;
      if(confirm&&!receipt)throw Error('Open a new team decision to record this confirmation.');
      const body=group?{action:'group',groupNumber:Number(verb!.slice(-1))||null}:
        Object.hasOwn(decisions,verb!)?{action:'decide',state:decisions[verb!],operationId:receipt}:
        ['deputy','revoke'].includes(verb!)?{action:'officer',enabled:verb==='deputy'}:
        {action:verb,operationId:receipt,charterRevision:c.rev};
      await data(await writeRaidTeam316(locate(id),env,ctx,id,{...body,seatId:s.id,revision:s.revision}));
      outcome='Team decision recorded for '+txt(s.character,80)+'.';
    }
    if(['leave','forget','confirmleave','confirmforget'].includes(action)){
      const seat=d.mine,depart=action.endsWith('leave');
      if(!seat||seat.revision!==c.rev|| (depart?(!['primary','reserve'].includes(seat.state)||d.isLeader):!['declined','withdrawn'].includes(seat.state)))throw Error('Open the latest charter to review your seat.');
      if(!action.startsWith('confirm'))return {content:depart?'Leave this raid team and give up your private team invitations?':'Delete your closed application on this team?',
        components:[row(button(depart?'Confirm leave team':'Delete closed application','confirm'+action,id,c.rev),button('Cancel','team',id))]};
      await data(await writeRaidTeam316(locate(id),env,ctx,id,{action:depart?'leave':'forget',seatId:seat.id,revision:c.rev}));
      outcome=depart?'You left this raid team.':'Your closed application was deleted.';
    }
    if(action==='apps'){
      if(!d.canManage)throw Error('Only current team managers can read applications.');
      const applications=d.applications.slice((c.page-1)*5,c.page*5);
      controls(c.page*5<d.applications.length,'apps',id);components.push(row(button('Team charter','team',id)));
      return {embeds:[{title:txt(d.team.name,80)+' · applications',description:applications.length?'Use the charter’s team actions to make a decision.':'No open applications.',
        fields:applications.map(s=>({name:txt(s.character,70)+' · '+s.state,value:txt(s.role,20)+' · '+txt(s.note||'No note',500)}))}],components};
    }
    if(['accept','withdraw','overconfirm'].includes(action)){
      const seat=d.mine;
      if(!seat||seat.revision!==c.rev)throw Error('The offer or application changed. Open the charter again.');
      const state=action==='withdraw'?'withdrawn':seat.state==='offered_primary'?'primary':seat.state==='offered_reserve'?'reserve':null;
      if(!state)throw Error('There is no current offer for this seat.');
      const response=await writeRaidTeam316(locate(id),env,ctx,id,{action:'respond',state,seatId:seat.id,revision:seat.revision,confirmOverlap:action==='overconfirm'});
      if(!response.ok&&action==='accept'&&(await response.clone().json() as {error?:string}).error==='other_primary_commitment'){
        return {content:'Another primary team overlaps this schedule. Confirm only if you intend to keep both places.',
          components:[row(button('Accept both commitments','overconfirm',id,seat.revision),button('Back to charter','team',id))]};
      }
      await data(response);outcome=state==='withdrawn'?'Your application was withdrawn.':'Your seat is confirmed.';
    }
    if(action==='saveapply'){
      const f=fields(i,action),name=f.character!.normalize('NFC').toLowerCase(),chars=d.characters.filter(k=>k.name.normalize('NFC').toLowerCase()===name);
      if(chars.length!==1)throw Error('Enter one of the verified character names on the team card.');
      await data(await writeRaidTeam316(locate(id),env,ctx,id,{action:'apply',guid:chars[0]!.guid,role:f.role!.toLowerCase(),note:f.note,revision:c.rev}));
      outcome='Your application was submitted.';
    }
    if(action==='saveschedule'||action==='saveruled'||action==='saveformraid'){
      const f=fields(i,action),op=i.id;
      if(typeof op!=='string'||!/^\d{17,20}$/.test(op))throw Error('Open a fresh scheduling form.');
      const ruled=action==='saveruled',withForm=action==='saveformraid';
      if((ruled||withForm)&&(a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild))throw Error('Open the Olympus Forever team calendar.');
      const options=(ruled||withForm?f.timing!:(f.repeat||'1')).split(';').map(v=>v.trim());
      const duration=ruled||withForm?options.shift():f.duration;
      if(c.page>1){
        // The chosen split is immutable in this modal. Never fall back to whole-team
        // scheduling if the charter changed, the seat list is empty or text is cleared.
        const split=d.divisions.find(v=>v.mask===c.page-1);
        if(!foreverAttendance||!split?.seatIds.length||!d.canManage||c.rev!==d.team.revision)throw Error('Reopen the current raid roster and check its assigned groups.');
        if(options.length>2)throw Error('Enter the number of weeks and assembly minutes, separated by a semicolon.');
        options.splice(1,0,split.groups.join(','),String(split.size));
      }
      if(options.length>4)throw Error('Use weeks; groups; capacity; assembly minutes.');
      const [weeks='1',group='all',capacity=String(d.team.capacity),assembly='0']=options;
      const groups=group.toLowerCase()==='all'?[]:group.split(',').map(n=>numberField(n.trim()));
      await data(await writeRaidTeamCalendar316(env,ctx,id,{action:'schedule',opId:op.padStart(22,'i'),teamRevision:c.rev,title:f.title,
        localStart:f.start,timezone:d.team.timezone,durationMin:numberField(duration),occurrences:numberField(weeks),groups,capacity:numberField(capacity),
        assemblyMinutes:numberField(assembly),preparation:f.prep??'',...(ruled?{seatSlot:f.slot!.toLowerCase(),seatRules:f.rules}: {}),
        ...(withForm?{signupForm:parseForm338(f.questions!,f.icons!,'team')}:{})}));
      outcome='Scheduled. Open the team calendar to see each occurrence.';
    }
    if(outcome)d=await getTeam(id);
    const t=d.team;
    const splitMenu=()=>{
      if(foreverAttendance&&d.canViewRoster&&d.divisions.length)components.push(select('40 / 20 / 10 rosters and schedules','division',d.divisions.map(v=>({
        label:v.label,value:v.key,description:v.seatIds.length+' assigned · Groups '+v.groups.join(', '),
      })),id));
    };
    if(action==='division'||action==='divisionpage'){
      if(!foreverAttendance||!d.canViewRoster)throw Error('Open the team roster as a current member in Olympus Forever.');
      const key=action==='division'?choice(i):null;
      const split=d.divisions.find(v=>key!==null?v.key===key:v.mask===c.rev);
      if(!split||c.page>3)throw Error('Choose a current raid roster.');
      const first=await getCalendar(id,undefined,undefined,split.key);
      const events=first.next&&c.page>2?[...first.events,...(await getCalendar(id,undefined,first.next,split.key)).events]:first.events;
      const page=events.slice((c.page-1)*25,c.page*25);
      const seats=d.members.filter(m=>split.seatIds.includes(m.id));
      const fields=split.groups.map(g=>{
        const members=seats.filter(s=>s.groupNumber===g);
        return {name:'Group '+g+' · '+members.length+'/5',value:members.map(s=>txt(s.character,64)+' · '+txt(s.role,12)+(split.leads.includes(s.character)?' · lead':'')).join('\n')||'Unassigned'};
      });
      splitMenu();
      if(page.length)components.push(select('Open a raid on this schedule','eventchoice',page.map(e=>({label:label(e.title),value:e.eventId,
        description:label(serverSlot397(e.startsAt)+' · '+e.status)}))));
      controls(c.page*25<events.length||!!first.next&&c.page===2,'divisionpage',id,split.mask);
      if(d.canManage&&seats.length&&t.status!=='inactive')components.push(row(button('Schedule this roster…','schedule',id,t.revision,split.mask+1),
        button('With seat limits…','ruledraid',id,t.revision,split.mask+1),button('With signup form…','formraid',id,t.revision,split.mask+1)));
      components.push(row(...(d.canManage&&d.members.some(unassignedLead)?[button('Seat a raid leader…','picklead',id,t.revision,split.mask+1)]:[]),
        button('Team roster','members',id),button('Team calendar','calendar',id),button('Team charter','team',id),
        ...(split.voiceUrl?[{type:2 as const,style:5,label:'Open voice room',url:split.voiceUrl}]:[])));
      const lead=split.key==='main'?'Charter leader':'Leader and officers in these groups';
      return {embeds:[{title:txt(t.name,72)+' · '+split.label,description:seats.length+'/'+split.size+' assigned · '+lead+' — '+
        (split.leads.length?txt(split.leads.join(', '),440):'Unassigned')+'\n'+
        (page.length?'Open a scheduled raid below for details.':'No visible raids for this roster on this page.')+
        (!seats.length&&d.canManage?' Use Team charter → Team roster actions to assign primary seats.':''),fields}],components};
    }
    if(action==='members'){
      if(!d.canViewRoster)throw Error('This roster is available to current team members.');
      const page=d.members.slice((c.page-1)*20,c.page*20);
      splitMenu();
      controls(c.page*20<d.members.length,'members',id);components.push(row(button('Team charter','team',id)));
      return {embeds:[{title:txt(t.name,75)+' · team roster',description:page.map(s=>txt(s.character,70)+' · '+txt(s.role,16)+' · '+txt(s.state,16)+(s.groupNumber?' · group '+s.groupNumber:'')).join('\n')||'No current seats.'}],components};
    }
    if(action==='calendar'){
      // The ledger retains at most 64 occurrences per charter and returns the first 50.
      const first=await getCalendar(id);
      const events=first.next&&c.page>2?[...first.events,...(await getCalendar(id,undefined,first.next)).events]:first.events;
      const page=events.slice((c.page-1)*25,c.page*25);
      if(page.length)components.push(select('Choose a private occurrence','eventchoice',page.map(e=>({label:label(e.title),value:e.eventId,
        description:label(serverSlot397(e.startsAt)+' · '+e.groupLabel+' · '+e.status)}))));
      controls(c.page*25<events.length||!!first.next&&c.page===2,'calendar',id);
      splitMenu();
      if(d.canManage)components.push(row(button('Schedule team raids…','schedule',id,t.revision),...(a.guild===OLYMPUS_FOREVER_ID?[button('Schedule with seat limits…','ruledraid',id,t.revision),button('Schedule with signup form…','formraid',id,t.revision)]:[])));
      components.push(row(button('Team charter','team',id)));
      return {embeds:[{title:txt(t.name,75)+' · team raids',description:page.length?'Choose an occurrence for preparation, invitations and RSVP.':'You have no visible occurrences on this page.'}],components};
    }
    const actions=[button('Team calendar','calendar',id)];
    if(d.canViewRoster)actions.push(button('Team roster','members',id));
    if(d.mine&&['primary','reserve'].includes(d.mine.state)&&!d.isLeader)actions.push(button('Leave team…','leave',id,d.mine.revision));
    if(d.mine&&['withdrawn','declined'].includes(d.mine.state))actions.push(button('Delete closed application…','forget',id,d.mine.revision));
    if(['forming','recruiting','reserves'].includes(t.status)&&(!d.mine||['withdrawn','declined'].includes(d.mine.state))&&d.characters.length)
      actions.push(button('Apply to team…','apply',id,d.mine?.revision??0));
    if(d.canManage)actions.push(button('Schedule team raids…','schedule',id,t.revision));
    components.push(row(...actions));
    if(d.mine&&['submitted','waitlisted','offered_primary','offered_reserve'].includes(d.mine.state)){
      const own=[button('Withdraw application','withdraw',id,d.mine.revision)];
      if(d.mine.state.startsWith('offered_'))own.unshift(button('Accept seat offer','accept',id,d.mine.revision));
      components.push(row(...own));
    }
    if(d.canManage){
      const items=[['Offer primary','primary'],['Offer reserve','reserve'],['Waitlist applicant','waitlist'],['Decline applicant','decline'],
        ['Remove from raid team…','remove'],...(d.isLeader?[['Appoint team officer','deputy'],['Stand down team officer','revoke'],['Transfer leadership…','transfer']]:[]),
        ['Clear subgroup','group0'],...Array.from({length:8},(_,k)=>['Assign to group '+(k+1),'group'+(k+1)])];
      components.push(row(button('Read applications','apps',id),button('Edit charter…','teamedit',id,d.team.revision),button('Recruitment details…','details',id,d.team.revision)),
        select('Team roster actions','manage',items.map(([label,value])=>({label:label!,value:value!})),id));
    }
    if(components.length<4)splitMenu();
    components.push(back);
    return {content:outcome||undefined,embeds:[{title:txt(t.name,80),description:txt(t.schedule,250)+' · '+txt(t.timezone,70)+'\n'+txt(t.status,20)+' · '+Math.max(0,t.capacity-t.primaryOccupied)+' open primary places',
      fields:[...(id===PRIME_CHARTER341&&t.capacity===40?[{name:'Division I · Mount Olympus',value:'PRIME 40 · A and B 20 · A1, A2, B1 and B2 10. A manager assigns each primary seat to a group of five.'}]:[]),
      {name:'Loot rules',value:txt(t.loot,990)},{name:'Expectations',value:txt(t.expectations,990)},{name:'Recruiting',value:txt([t.needs,...t.roleNeeds].filter(Boolean).join(' · '),240)},
      {name:'Your application / seat',value:txt(d.mine?.state??'No application',40)},{name:'Your verified characters',value:txt(d.characters.map(k=>k.name).join(', '),900)}]}],components};
  }

  if(!eventId.test(id)||!['event','response','saveclass','saveseat','holdseat','saveedit','savecancel','setcutoff','invites','savetags','observe',...outcomes339,'series','saveseries','endseries'].includes(action))throw Error('Open a current team raid.');
  const lookup=await teamRead(env,ctx,'confirmedGuildData',[env.DB.prepare(`SELECT x.team_id FROM raid_team_events316 x JOIN community_events e ON e.id=x.event_id
    WHERE x.event_id=?1 AND e.retain_until>${DB_NOW} AND ${raidTeamOccurrenceVisible316('x.event_id','x.team_id','?2')}`).bind(id,a.id)]);
  if(typeof lookup==='symbol')throw Error('This invitation is unavailable.');
  const team=(lookup[0]?.results[0] as {team_id?:string}|undefined)?.team_id;
  if(!team)throw Error('This invitation is unavailable.');
  let calendar=await getCalendar(team,id),e=calendar.events[0]!;
  if(c.rev&&e.revision!==c.rev)throw Error('This occurrence changed. Open it again before acting.');
  if(['series','saveseries','endseries'].includes(action)){
    if(!c.rev||!e.canManage||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild)throw Error('Open a private team raid you manage in Olympus Forever.');
    if(action==='endseries'||action==='saveseries'){
      const f=fields(i,action);
      if(action==='endseries'&&f.confirm!=='STOP')throw Error('Type STOP to end future scheduling.');
      await setTeamSeries338(env,a,id,c.rev,c.page-1,action==='endseries'?null:{zone:f.zone!,wall:f.start!,weeks:cadenceField354(f.weeks!)});
      if(action==='endseries')return {content:'Future scheduling has stopped. Each existing team raid keeps its own invitations and roster.',components:[row(button('This team raid','event',id))]};
    }
    const view=await teamSeriesView338(env,a,id),s=view.s;
    const actions=[button('This team raid','event',id)];
    if(view.e.own&&(s||e.status==='scheduled'&&e.startsAt>now()))actions.push(button(s?'Change future dates…':'Start private series…','seriesrule',id,c.rev,(s?.rev??0)+1));
    if(s)actions.push(button('Stop future dates…','seriesstop',id,c.rev,s.rev+1));
    return {content:s?(s.held?'Scheduling is on hold. Check the originating manager’s team and Discord access, subgroup seats and calendar limits, or choose a free time for this subgroup. ':'')+
      'Repeats '+cadenceLabel354(s.weeks).toLowerCase()+' in '+s.zone+'. Next local date: '+s.wall.replace('T',' ')+' · '+discordDate397(seriesRule336(s.zone,s.wall,s.weeks).first)+'. Existing occurrences can be edited individually.':
      'Start a private recurring series from this raid. Olympus stages dates 21 days ahead, invites current members of the selected subgroup and leaves each RSVP to its player. Repeated or skipped local hours are omitted.',
      components:[row(...actions)]};
  }
  if(action==='saveseat'||action==='holdseat'){
    if(a.guild!==OLYMPUS_FOREVER_ID||!e.canManage||!e.seatPolicy||!c.rev)throw Error('Open the current invitations for a team raid you manage.');
    const selected=choice(i),p=calendar.roster.find(person=>person.requestedSeat&&[person.seatId,person.signupRevision,person.decisionRevision].join(':')===selected);
    if(!p)throw Error('The signup changed. Open the current invitations.');
    await data(await writeRaidTeamCalendar316(env,ctx,team,{action:'decideSeat',eventId:id,revision:c.rev,seatId:p.seatId,
      signupRevision:p.signupRevision,decisionRevision:p.decisionRevision,decision:action==='saveseat'?'accepted':'bench'}));
    outcome=txt(p.name,90)+(action==='saveseat'?' has a confirmed seat.':' is on the waitlist.');action='invites';
  }
  const outcomeLabel=(state:Outcome339)=>foreverAttendance?e.attendanceLabels?.[outcomes339.indexOf(state)]??state:state;
  if(action==='savetags'){
    if(!foreverAttendance||!e.canManage||!e.attendanceMutable)throw Error('Open an unlocked team raid you currently manage.');
    await data(await writeRaidTeamCalendar316(env,ctx,team,{action:'attendanceLabels',eventId:id,revision:c.rev,labels:fields(i,action).labels}));
    action='invites';outcome='Attendance labels updated.';
  }
  if(action==='observe'||outcomes339.includes(action as Outcome339)){
    if(!attendanceOutcomes.length||!calendar.attendanceEnabled||!e.canManage||e.startsAt>now()||e.status!=='scheduled'||!c.rev||action!=='observe'&&!attendanceOutcomes.includes(action as Outcome339))throw Error('Select a started team raid you manage in its current Discord server.');
    if(action==='observe'){
      const state=choice(i);
      if(!attendanceOutcomes.includes(state as Outcome339))throw Error('Choose the observed attendance.');
      const options=calendar.roster.slice((c.page-1)*25,c.page*25).map(p=>({label:label(p.name),value:p.seatId+':'+p.attendanceRevision}));
      if(options.length)components.push(select('Record '+outcomeLabel(state as Outcome339)+' for one invitee',state,options,id,c.rev));
      // A paged invitation view carries the offset into this attendance selector.
      components.push(row(button('Return to invitations','invites',id,c.rev,c.page)));
      return {content:'Choose the member whose attendance you observed.',components};
    }
    const [seatId,revision]=choice(i).split(':'),person=calendar.roster.find(p=>p.seatId===seatId&&String(p.attendanceRevision)===revision);
    if(!person)throw Error('Open the current invitations before recording attendance.');
    await data(await writeRaidTeamCalendar316(env,ctx,team,{action:'attendance',eventId:id,revision:c.rev,seatId,attendanceRevision:person.attendanceRevision,state:action}));
    outcome='Attendance recorded: '+outcomeLabel(action as Outcome339)+'.';action='invites';
  }
  if(action==='response'){
    const match=/^(confirmed|tentative|unavailable|late|substitute):(\d{1,10})$/.exec(choice(i));
    if(!match||!c.rev)throw Error('Choose a current RSVP.');
    const saved=await data<{answer:string}>(await writeRaidTeamCalendar316(env,ctx,team,{action:'rsvp',eventId:id,revision:c.rev,rsvpRevision:Number(match[2]),answer:match[1]}));
    outcome=saved.answer==='waitlisted'?'You are on the waitlist. Open Confirm with class/spec to add missing details or check an available seat.':'Your RSVP was saved.';
  }
  if(action==='saveclass'){
    if(a.guild!==OLYMPUS_FOREVER_ID||!e.seatPolicy)throw Error('Open an Olympus Forever team raid with automatic seats.');
    const f=fields(i,action);
    const saved=await data<{answer:string}>(await writeRaidTeamCalendar316(env,ctx,team,{action:'rsvp',eventId:id,revision:c.rev,rsvpRevision:c.page-1,answer:'confirmed',
      playerClass:f.class!.toLowerCase(),spec:f.spec?.toLowerCase()||undefined,flexRole:f.flex?.toLowerCase()||undefined}));
    outcome=saved.answer==='waitlisted'?'Your details are saved. You are waitlisted under this raid’s current seat limits.':'Your seat is confirmed.';
  }
  if(action==='setcutoff'){
    if(a.guild!==OLYMPUS_FOREVER_ID)throw Error('Use the team calendar in Olympus Forever.');
    const f=fields(i,action);
    if(!/^(0|[1-9]\d{0,4})$/.test(f.minutes!))throw Error('Enter whole minutes before the start.');
    await data(await writeRaidTeamCalendar316(env,ctx,team,{action:'deadline',eventId:id,revision:c.rev,minutes:Number(f.minutes)}));
    outcome='Signup deadline updated.';
  }
  if(action==='saveedit'||action==='savecancel'){
    const f=fields(i,action);
    if(action==='savecancel'&&f.confirm!=='CANCEL')throw Error('The raid is still scheduled. Type CANCEL to confirm.');
    await data(await writeRaidTeamCalendar316(env,ctx,team,action==='savecancel'?{action:'cancel',eventId:id,revision:c.rev}:
      {action:'edit',eventId:id,revision:c.rev,title:f.title,localStart:f.start,timezone:e.timezone,durationMin:numberField(f.duration),assemblyMinutes:numberField(f.assembly),preparation:f.prep}));
    outcome=action==='savecancel'?'Occurrence cancelled.':'Occurrence updated.';
  }
  if(outcome){calendar=await getCalendar(team,id);e=calendar.events[0]!;}
  if(action==='invites'){
    const page=calendar.roster.slice((c.page-1)*25,c.page*25);controls(c.page*25<calendar.roster.length,'invites',id,e.revision);
    if(e.canManage&&e.seatPolicy&&e.status==='scheduled'&&e.startsAt>now()&&a.guild===OLYMPUS_FOREVER_ID){
      for(const verb of ['saveseat','holdseat']){
        const options=page.filter(p=>p.requestedSeat&&(p.answer==='waitlisted')===(verb==='saveseat')).map(p=>({
          label:label(p.name),description:label(p.role+' · '+p.answer),value:[p.seatId,p.signupRevision,p.decisionRevision].join(':')}));
        if(options.length)components.push(select(verb==='saveseat'?'Confirm a waitlisted signup':'Move a confirmed signup to waitlist',verb,options,id,e.revision));
      }
    }
    if(attendanceOutcomes.length&&calendar.attendanceEnabled&&e.canManage&&e.startsAt<=now()&&e.status==='scheduled'&&page.length)components.push(row({type:3,
      custom_id:cid('observe',id,e.revision,c.page),placeholder:'Record attendance on this page',min_values:1,max_values:1,
      options:attendanceOutcomes.map(state=>({label:outcomeLabel(state),value:state}))}));
    components.push(row(button('Raid details','event',id),...(foreverAttendance&&e.canManage&&e.attendanceMutable?[button('Edit attendance labels…','edittags',id,e.revision)]:[])));
    return {content:outcome||undefined,embeds:[{title:txt(e.title,80)+' · invitations',description:page.map(p=>txt(p.name,70)+' · '+txt(p.role,16)+' · '+txt(p.answer??'No response',30)+(p.attendance?' · '+txt(foreverAttendance?p.attendanceLabel??p.attendance:p.attendance,24):'')).join('\n')||'No visible invitations.'}],components};
  }
  const form=e.signupForm&&a.guild===OLYMPUS_FOREVER_ID?readForm338(JSON.parse(e.signupForm),'team'):null;
  if(e.canRespond){
    const icons=form?await currentEmoji338(env,form):{};
    components.push(select('Your team raid RSVP','response',(e.signupClosesAt<=now()?['unavailable']:['confirmed','tentative','unavailable','late','substitute']).map(s=>({label:s,value:s+':'+e.rsvpRevision,...(icons[s]?{emoji:icons[s]}:{})})),id,e.revision));
  }
  if(e.canRespond&&e.seatPolicy&&e.signupClosesAt>now()&&a.guild===OLYMPUS_FOREVER_ID)components.push(row(button('Confirm with class/spec…','classrsvp',id,e.revision,e.rsvpRevision+1)));
  const questionnaire={id,revision:e.revision,team:true as const};
  components.push(row(button('View invitations','invites',id,e.revision),button('Team calendar','calendar',team),...(e.canManage?[raidExportButton331(a,'team',id)]:[]),
    ...(form?.questions.length&&e.status==='scheduled'?[...(e.canRespond||e.answer?[questionButton338(a,questionnaire)]:[]),...(e.canManage?[questionButton338(a,questionnaire,true)]:[])]:[])));
  if(e.canManage){
    const upcoming=e.status==='scheduled'&&e.startsAt>now();
    const actions=upcoming?[button('Edit this raid…','edit',id,e.revision),button('Cancel this raid…','cancel',id,e.revision)]:[];
    if(a.guild===OLYMPUS_FOREVER_ID){
      if(upcoming)actions.push(button('Signup deadline…','deadline',id,e.revision));
      actions.push(button('Recurring team series','series',id,e.revision));
    }
    if(actions.length)components.push(row(...actions));
  }
  return {content:outcome||undefined,embeds:[{title:txt(e.title,80),description:discordDate397(e.startsAt)+' · '+e.durationMin+' minutes · '+txt(e.groupLabel,60)+' · '+txt(e.status,20),
    fields:[{name:'Your RSVP',value:txt(e.answer??'No response',24)},{name:'Signups close',value:discordDate397(e.signupClosesAt)},{name:'Assemble',value:discordDate397((e.startsAt-e.assemblyMinutes*60))},
      {name:'Preparation',value:txt(e.preparation,600)},{name:'Loot rules',value:txt(e.loot,990)},{name:'Expectations',value:txt(e.expectations,990)},
      ...(e.seatPolicy?[{name:'Automatic seats',value:txt(seatPolicyLabel335(checkedSeatPolicy335(JSON.parse(e.seatPolicy))),1000)}]:[])]}],components};
}
