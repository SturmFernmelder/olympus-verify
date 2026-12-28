/** Private, current Forever calendar cards. The public signup starter contains
 * only the previously approved date fields and stateless buttons. Never put
 * this reader's result in a public response, thread, receipt or audit field. */
import type {Env} from './env';
import type {raidOrganizerFence307} from './guild-roster-decisions307';
import {now} from './db';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {readCalendar219,rosterClassSql381,ROSTER_PAGE_219,type CalendarEvent219} from './guild-calendar219';
import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {eventParticipantSql226,eventParticipantNameSql226} from './guild-event-owner226';
import {attendanceLabel339} from './raid-attendance-label-data339';
import {safeDiscordText219,type GuildEmbed219} from './guild-utilities219';
import {currentGroups376} from './raid-groups376';
import {eventEmbed357,rosterEmbed357} from './raid-display357';
import {readRaidMeta381,STAFF_PREVIEW381} from './raid-meta381';
import {roleLabel357,roleOption357} from './raid-theme357';

type Manager381=Awaited<ReturnType<typeof raidOrganizerFence307>>;
type Seat381={label:string;status:string;decision:string|null;role:string|null;party:number|null;cls:string|null};
const classes=new Map([
 ['druid','🐾'],['hunter','🐺'],['mage','❄️'],['paladin','🔨'],['priest','✨'],
 ['rogue','🥷'],['shaman','⚡'],['warlock','🟣'],['warrior','🪓']
]);

/** Use the same admitted display names as View roster. A declared class is
 * private to that signup and to an organizer with a current SQL fence. Never
 * select character names, notes, spec text, account IDs or attendance here.
 * The organizer fence must have ?5 as actor and ?6 as first War Head value. */
async function seats381(env:Env,a:GuildActor219,e:CalendarEvent219,manager:Manager381) {
  const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH ${currentGroups376(env)}
    SELECT ${eventParticipantNameSql226(env,'u')} AS label,s.status,s.decision,g.party,
      COALESCE(${rsvpPreferenceSql219()},s.raid_role) AS role,
      ${rosterClassSql381(env,a,manager)} AS cls
    FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
    JOIN site_users u ON u.discord_id=s.discord_id
    LEFT JOIN groups376 g ON g.discord_id=s.discord_id
    LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
    WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND ?4>unixepoch()
      AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.retain_until>unixepoch()
      AND s.rsvp_starts_at=e.starts_at AND s.status IN ('yes','tentative') AND s.decision IS NOT 'declined'
      AND ${eventParticipantSql226(env,'s.discord_id')}
    ORDER BY CASE WHEN g.party IS NOT NULL THEN 0 WHEN s.decision='accepted' AND s.status='yes' THEN 1
      WHEN s.decision='accepted' THEN 2 WHEN s.decision='bench' THEN 5
      WHEN s.status='yes' THEN 3 ELSE 4 END, g.party, s.updated_at, s.discord_id
    LIMIT 41`).bind(e.id,e.revision,e.starts_at,a.deadline,a.id,...(manager?.values??[]))]);
  return rows!.results as Seat381[];
}

function heading(s:Seat381){
  if(s.party!=null)return 'Group '+s.party;
  if(s.decision==='accepted')return s.status==='yes'?'Confirmed · ungrouped':'Seat offered';
  if(s.decision==='bench')return 'Officer waitlist';
  if(s.role==='bench')return 'Bench requested';
  if(s.status==='tentative')return 'Tentative';
  return 'Awaiting decision';
}
function clean381(text:unknown,limit:number){
  const plain=String(text??'').replace(/[\u202a-\u202e\u2066-\u2069\[\]]/giu,' ').replace(/\d{17,20}/gu,'').trim();
  return safeDiscordText219(plain,limit).replace(/[\uD800-\uDBFF]$/,'').replace(/\\+$/,'').trim();
}
function player381(s:Seat381) {
  return [s.cls&&classes.get(s.cls),clean381(s.label,44)||'Member'].filter(Boolean).join(' ');
}
function seat(s:Seat381) {
  const role=roleOption357(s.role??'').emoji?.name??(s.role==='bench'?'🪑':s.status==='tentative'?'⏳':'•');
  return role+' '+player381(s);
}
const roleGroups381=['Tank','Healer','Melee','Ranged','Flexible','Absent'];
function roleGroup381(s:Seat381){
  if(s.status==='no')return 'Absent';
  return roleGroups381.find(key=>key.toLowerCase()===s.role&&key!=='Absent')??'Flexible';
}
function byRole381(){
  return new Map(roleGroups381.map(key=>[roleLabel357(key),[] as string[]]));
}
function status381(s:Seat381,earlier=false){
  if(s.status==='no')return 'Absent';
  if(earlier){
    const previous=s.decision==='accepted'?'accepted':s.decision==='bench'?'waitlisted':s.decision==='declined'?'declined':'';
    return 'Earlier start'+(previous?' · Previously '+previous:'');
  }
  if(s.decision==='accepted'&&s.status==='yes'){
    return 'Confirmed'+(s.party!=null&&Number.isInteger(s.party)&&s.party>=1&&s.party<=20?' · Group '+s.party:'');
  }
  if(s.decision==='accepted')return 'Unconfirmed seat';
  if(s.decision==='declined')return 'Declined';
  if(s.decision==='bench')return 'Officer waitlist';
  return s.status==='tentative'?'Tentative':'Awaiting decision';
}
function roleLine381(s:Seat381,character='',earlier=false){
  const choice=s.status==='no'?'':s.role==='bench'?' · Bench request':s.role==='damage'?' · Damage':'';
  return player381(s)+character+choice+' · '+status381(s,earlier);
}
function addSeats(card:GuildEmbed219,rows:Seat381[]) {
  if(!rows.length)return;
  const parties=rows.some(s=>s.party!=null);
  const buckets=parties?new Map<string,string[]>():byRole381();
  for(const s of rows.slice(0,40)){
    const key=parties?heading(s):roleLabel357(roleGroup381(s));
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key)!.push(parties?seat(s):roleLine381(s));
  }
  const fields=card.fields??=[];
  const last=fields.pop(); // Keep Event ID at the bottom.
  let left=5600-(card.title.length+(card.description?.length??0)+(card.author?.name.length??0)+
    (card.footer?.text.length??0)+fields.reduce((n,f)=>n+f.name.length+f.value.length,0));
  let more=rows.length>40;
  // Exactly five rows per inline field even if nobody has been grouped yet.
  outer:for(const [key,lines] of buckets){
    for(let n=0;n<lines.length;n+=5){
      const name=key+(n?' · continued':' · '+lines.length);
      const value=lines.slice(n,n+5).join('\n');
      left-=name.length+value.length;
      if(left<0||fields.length>=23){more=true;break outer;}
      fields.push({name,value,inline:true});
    }
  }
  if(more)fields.push({name:'More signups',value:'Open View roster for the full list.'});
  if(last)fields.push(last);
}

// Only the private Forever detail has a trusted link to this date and the viewer’s own reply.
export function eventHelp381(e:CalendarEvent219){
  const at=now();
  if(e.status!=='scheduled'||e.starts_at<=at||!(e.guild_raid||e.community_event))return '';
  const signup=e.signup_cutoff>at
    ? 'Use one RSVP for this event.'+(e.signup_cutoff===e.starts_at?' Signups close at the start.':'')+
      ' If yours is missing, ask the host to check before retrying.'
    : 'Ask the host about any missing reply.';
  const guide=e.community_event
    ? 'Open the event title to check for reservation details. Ask the host about any missing deadline, meeting spot or layer contact and whether a code is required. Keep codes private.'
    : 'After you reply, check **You** for your seat status. Check the run thread or ask the host about a fresh run or continuation, lockout, required prep, next roster update and standby release.';
  return '\n\n'+guide+'\n'+signup;
}

export async function raidDetail381(env:Env,a:GuildActor219,event:CalendarEvent219,url:string,
  manager:Manager381=null):Promise<GuildEmbed219>{
  if(a.guild!==OLYMPUS_FOREVER_ID)return eventEmbed357(event,url,true);
  // The create readback omits the optional aggregate projection. Do not show
  // zero confirmed when a repeated confirmation refers to an existing raid.
  const e=event.confirmed==null?(await readCalendar219(env,a,event.id,1,false,true))[0]:event;
  if(!e||e.revision!==event.revision)throw Error('The date changed. Open /raid hub for its current roster.');
  const card=eventEmbed357(e,url,true);
  const [,seats]=await Promise.all([
    decorate381(env,a,e,card),
    e.status==='scheduled'&&e.starts_at+60*e.duration_min>now()?seats381(env,a,e,manager):[]
  ]);
  card.description=(card.description??'')+eventHelp381(e);
  addSeats(card,seats);
  return card;
}

export async function raidRoster381(env:Env,a:GuildActor219,e:CalendarEvent219,url:string,
  rows:Record<string,unknown>[],page:number,privateHub=false):Promise<GuildEmbed219>{
  const card=rosterEmbed357(e,url,rows,page,privateHub);
  if(a.guild!==OLYMPUS_FOREVER_ID)return card;
  await decorate381(env,a,e,card);
  // Preserve the private summary, pagination, and the distinction between
  // slash-command declared names and the more restricted hub view.
  const sections=byRole381();
  for(const r of rows.slice(0,ROSTER_PAGE_219)){
    const s:Seat381={label:String(r.display_name??''),status:String(r.status),decision:typeof r.decision==='string'?r.decision:null,
      role:String(r.preference??r.raid_role??''),party:typeof r.party==='number'?r.party:null,cls:typeof r.cls==='string'?r.cls:null};
    const character=!privateHub&&r.character_name?clean381(r.character_name,40):'';
    const attendance=r.attendance_visible===1&&e.starts_at<=now()?' · Your attendance '+
      (r.attendance?clean381(attendanceLabel339(e.attendance_labels,r.attendance,r.reason_code),25):'unrecorded'):'';
    sections.get(roleLabel357(roleGroup381(s)))!.push(roleLine381(s,character?' / '+character+' (declared)':'',!!r.earlier)+attendance);
  }
  card.fields=[];
  for(const [role,lines] of sections){
    for(let i=0;i<lines.length;i+=5){
      card.fields.push({name:role+(i?' · continued':' · '+lines.length),value:lines.slice(i,i+5).join('\n'),inline:true});
    }
  }
  return card;
}

function targetLine(raw:string|null|undefined){
  if(!raw)return '';
  try{
    const t=JSON.parse(raw);
    const parts=['tank','healer','damage'].filter(k=>Number.isInteger(t[k])&&t[k]>=0&&t[k]<=100);
    return parts.length?'**Target mix**  '+parts.map(k=>roleOption357(k).emoji?.name+' '+t[k]+' '+k).join('   '):'';
  }catch{return '';}
}

async function decorate381(env:Env,a:GuildActor219,e:CalendarEvent219,card:GuildEmbed219){
  const meta=await readRaidMeta381(env,e.id,a.id);
  const hours=Math.floor(e.duration_min/60),minutes=e.duration_min%60;
  const duration=[hours?hours+'h':'',minutes?minutes+'m':''].filter(Boolean).join(' ');
  card.description=(card.description??'').replace('<t:'+e.starts_at+':f>', '<t:'+e.starts_at+':F>')
    .replace(':t>',':t> · '+duration);
  const mix=targetLine(e.role_targets);
  if(mix)card.description+='\n'+mix;
  if(meta){
    const owner=meta.leader&&meta.leader===meta.creator;
    const label=meta.postId===STAFF_PREVIEW381?'Staff preview':'Posting channel';
    const where=[meta.leader?'👑 **'+(owner?'Creator & raid leader':'Raid leader')+'**  '+meta.leader:'',
      meta.channelId&&meta.channelId!==meta.postId?'🔊 **Meeting room**  '+meta.channel:''];
    const origin=['📍 '+label+'  '+meta.post,!owner&&meta.creator?'Created by '+meta.creator:'',meta.source];
    card.description+='\n'+[where.filter(Boolean).join('   '),origin.filter(Boolean).join(' · ')].filter(Boolean).join('\n');
  }
}
