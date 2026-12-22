import {discordDate397,discordWindow397} from './raid-server-time394';
/** Discord dates use native timestamps in message bodies. Select options and
 * footers are plain text, so never put Discord timestamp markup in those. */
import type {CalendarEvent219} from './guild-calendar219';
import {attendanceLabel339} from './raid-attendance-label-data339';
import {safeDiscordText219,plainDiscordLabel280,type GuildEmbed219} from './guild-utilities219';
import {checkedSeatPolicy335,seatPolicyLabel335} from './raid-seat-policy335';
import {now} from './db';
import {siteMemberLink} from './site-return';
import {localTime357} from './raid-search357';
import {palette357,raidTheme357,raidIcon357,roleLabel357} from './raid-theme357';

const privateFooter='Private controls expire after three minutes. Reopen /raid hub to refresh.';
const ratio=(n:number,capacity:number|null)=>capacity==null?String(n):n+' / '+capacity;
const clock=(e:CalendarEvent219,relative=false)=>discordWindow397(e.starts_at,e.starts_at+60*e.duration_min,'f',relative);
const active=(e:CalendarEvent219)=>e.status==='scheduled'&&e.starts_at>now();
const open=(e:CalendarEvent219)=>active(e)&&e.signup_cutoff>now();
const manual=(e:CalendarEvent219)=>e.guild_raid===1&&!e.seat_policy;
const color=(e:CalendarEvent219)=>e.status==='cancelled'?palette357.cancelled:!open(e)?palette357.closed:
  e.capacity!=null&&(manual(e)?e.accepted:e.yes)>=e.capacity?palette357.full:palette357.open;
function remaining(e:CalendarEvent219):string{
 if(e.capacity===null)return 'No signup cap';
 if(manual(e)){
   const seats=Math.max(0,e.capacity-e.accepted);
   return 'Signups open · '+(seats===0?'Roster filled':seats===1?'1 unassigned seat':seats+' unassigned seats');
 }
 const left=Math.max(0,e.capacity-e.yes);
 return left===1?'1 signup spot left':left+' signup spots left';
}
// Keep truncation inside the user's text. A cut escape or surrogate at the
// boundary must not absorb a roster separator or break the response payload.
const clean=(value:unknown,limit:number)=>safeDiscordText219(value,limit)
  .replace(/[\uD800-\uDBFF]$/,'').replace(/\\+$/,'').replace(/[\[\]]/gu,' ').trim();
const title=(e:CalendarEvent219)=>clean(e.title,100)||'Guild event';
const nameOf=(raw:unknown)=>typeof raw==='string'?clean(raw.slice(0,1).toUpperCase()+raw.slice(1),20):'';
const concise=(e:CalendarEvent219)=>e.status==='cancelled'?'Cancelled':!active(e)?(e.starts_at+e.duration_min*60<=now()?'Ended':'In progress'):
  !open(e)?'Signups closed':remaining(e);
const rank=(e:CalendarEvent219)=>ratio(e.confirmed??0,e.capacity)+' confirmed · '+(e.waitlisted??0)+' waitlisted';
const own=(e:CalendarEvent219)=>{
 if(!e.my_answer)return '';
 if(e.my_answer==='no')return e.guild_raid&&e.my_earlier?'Unavailable at the previous time':'Absent';
 if(e.my_earlier)return 'Earlier start · '+nameOf(e.my_answer);
 const answer=e.my_role==='bench'?'Bench requested':e.my_role&&e.my_answer==='yes'?roleLabel357(nameOf(e.my_role)):nameOf(e.my_answer);
 return answer+' · '+(e.my_decision==='accepted'?(e.my_answer==='yes'?'Confirmed':'Seat unconfirmed · open raid'):
  e.my_decision==='bench'?'Waitlisted':e.my_decision==='declined'?'Declined':'Awaiting decision');
};

export function pickLabel357(e:CalendarEvent219){
 const time=localTime357(e.starts_at).label;
 return plainDiscordLabel280(time+' · '+concise(e)+(own(e)?' · '+own(e):''),100);
}

export function calendarEmbed357(events:CalendarEvent219[],url:string,page:number,history=false,listHost?:string):GuildEmbed219{
 const list=!!listHost;
 const available=events.slice(0,5);
 const hint=history?'Choose a past date to review your attendance.':list?
   'Buttons apply to the first raid only. Use /raid hub to choose another date.':
   'Choose a date to sign up or confirm an offered seat. Raider approval alone does not sign you up. Try `/raid hub find` with `Fri Hyjal`.';
 return {
   ...raidTheme357(raidIcon357()),title:(history?'Raid history':'Upcoming raids')+(page>1?' · Page '+page:''),url,color:history?palette357.closed:palette357.gold,
   description:available.length?hint:history?'No past events remain in the calendar history.':'No upcoming Olympus events are currently scheduled.',
   fields:available.map((e,n)=>({
     name:(n+1)+'  ·  '+title(e),
     value:[clock(e),concise(e)+' · '+rank(e),own(e)?'**You**  '+own(e):'',
       listHost?'[View details]('+siteMemberLink(listHost,'community/calendar/'+e.id)+') · ID  `'+e.id+'`':''].filter(Boolean).join('\n')
   })),
   footer:{text:list?'Signup requests and confirmed seats are counted separately.':privateFooter}
 };
}

function statusLine(e:CalendarEvent219):string{
 if(e.status==='cancelled')return '**Cancelled**';
 if(!active(e))return e.starts_at+60*e.duration_min<=now()?'Raid ended':'Raid in progress';
 if(!open(e))return '**Signups closed** · You can still withdraw before the start.';
 return '**'+remaining(e)+'** · '+e.yes+' Yes'+(e.signup_cutoff!==e.starts_at?' · Closes '+discordDate397(e.signup_cutoff,'f'):'');
}
function headline(e:CalendarEvent219){
 const confirmed=e.confirmed??0;
 const other=confirmed-(e.tank??0)-(e.healer??0)-(e.damage??0);
 const lines=[
  clock(e,active(e)),
  statusLine(e),
  '**Roster**  '+rank(e)+(e.provisional?' · '+e.provisional+' unconfirmed':''),
  confirmed?roleLabel357('Tank')+' '+e.tank+'  ·  '+roleLabel357('Healer')+' '+e.healer+'  ·  '+roleLabel357('Damage')+' '+e.damage+(other>0?'  ·  Other '+other:''):'',
  e.earlier?e.earlier+' '+(e.earlier===1?'reply predates':'replies predate')+' the time change.':'',
  own(e)?'**You**  '+own(e)+(e.my_earlier&&(e.guild_raid||e.my_answer!=='no')&&open(e)?' · RSVP again for the new time, even if your answer is the same.':''):'',
  e.own_attendance?'Your recorded attendance: '+clean(attendanceLabel339(e.attendance_labels,e.own_attendance,e.own_reason),25):''
 ];
 return lines.filter(Boolean).join('\n');
}
export function eventEmbed357(e:CalendarEvent219,url:string,privateHub=false):GuildEmbed219{
 const fields:NonNullable<GuildEmbed219['fields']>=[];
 const details=clean(e.details,900);
 if(details)fields.push({name:'Preparation',value:details});
 if(e.seat_policy)fields.push({name:'Automatic seat rules',value:seatPolicyLabel335(checkedSeatPolicy335(JSON.parse(e.seat_policy)))});
 fields.push({name:'Event ID',value:'`'+e.id+'`'});
 return {...raidTheme357(raidIcon357(e.title)),title:title(e),url,color:color(e),description:headline(e),fields,
   footer:{text:(manual(e)?'Sign up to show interest. Leaders offer seats regardless of signup order.':'Bench requests require an organizer decision.')+(privateHub?' '+privateFooter:'')}};
}

const groups=['Confirmed','Unconfirmed seats','Officer waitlist','Awaiting decision','Declined','Earlier start','Absent'];
type Row=Record<string,unknown>;
function section(r:Row){
 if(r.status==='no')return 6;
 if(r.earlier)return 5;
 if(r.decision==='accepted')return r.status==='yes'?0:1;
 return r.decision==='bench'?2:r.decision==='declined'?4:3;
}
export function rosterEmbed357(e:CalendarEvent219,url:string,rows:Row[],page:number,privateHub=false):GuildEmbed219{
 const fields:NonNullable<GuildEmbed219['fields']>=[];
 const people=rows.slice(0,20);
 // Group only this page. Keep the query order within each group, including
 // the officer's waitlist, and keep Discord's 1,024-unit field limit.
 for(const [index,label] of groups.entries()){
   const members=people.filter(r=>section(r)===index);
   if(!members.length)continue;
   let value='',part=0;
   const add=()=>fields.push({name:label+(part++?' · continued':' · '+members.length),value});
   for(const r of members){
     const player=clean(r.display_name,60)||'Member';
     const character=!privateHub&&r.character_name?' / '+clean(r.character_name,40)+' (declared)':'';
     const pick=r.status==='no'?'Absent':nameOf(r.preference??r.raid_role??r.status);
     const choice=pick==='Bench'?'Bench request':roleLabel357(pick);
     const previous=index===5&&r.decision?' · Previously '+(r.decision==='bench'?'waitlisted':nameOf(r.decision).toLowerCase()):'';
     const party=index===0&&typeof r.party==='number'&&Number.isInteger(r.party)&&r.party>=1&&r.party<=20?' · Group '+r.party:'';
     const line='**'+player+'**'+character+' · '+choice+party+previous+
       (r.attendance_visible===1&&e.starts_at<=now()?' · Your attendance '+(r.attendance?clean(attendanceLabel339(e.attendance_labels,r.attendance,r.reason_code),25):'unrecorded'):'');
     if(value.length+line.length+1>1024){add();value='';}
     value+=(value?'\n':'')+line;
   }
   add();
 }
 const scope='Page '+page+' · '+people.length+' shown'+(rows.length>20?' · More on the next page':'');
 return {...raidTheme357(raidIcon357(e.title)),title:title(e)+' · Roster',url,color:color(e),description:headline(e)+'\n\n'+(people.length?scope:'No current eligible signups on this page.'),fields,
   footer:{text:'Bench requests and waitlist decisions are separate.'+(privateHub?' '+privateFooter:'')}};
}
