import {discordDate397} from './raid-server-time394';
/** Private single-date reconciliation shared by the planner and Discord.
 * Resolve people by account inside SQL only. Labels are for display alone. */
import type {Env} from './env';
import {now} from './db';
import {communityFeatures} from './community-context';
import {scanLimit} from './community-directory';
import {destination} from './community-event-delivery';
import {secondsToIso} from './community-time';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {sign,verify} from './site-core';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

const size=10,title='RSVP & attendance review',purpose='raid-review350';
const held=()=>new OpsInput343('Reopen a retained guild raid you organized. Refresh the review if access, replies, attendance or dates changed.');
type Head={signup_generation:number;attendance_generation:number;started:number;capacity:number|null};
type Row={
  name:string;status:'yes'|'tentative'|'no'|null;decision:'accepted'|'bench'|'declined'|null;
  moved:number|null;overlap:number;state:'present'|'absent'|'excused'|'unknown'|null;reason:'late'|'left_early'|null;
};
const groups={
  moved:'Earlier date',missing:'Missing RSVP',no:'No / withdrawn',accepted:'Accepted Yes',
  tentative:'Accepted tentative',bench:'Waitlist',declined:'Declined by organizer',pending:'Undecided'
};
function group(r:Row):keyof typeof groups{
  if(r.moved)return 'moved';
  if(!r.status)return 'missing';
  if(r.status==='no')return 'no';
  if(r.decision==='accepted')return r.status==='yes'?'accepted':'tentative';
  return r.decision??'pending';
}
const seated=(r:Row)=>group(r)==='accepted'||group(r)==='tentative';
const missingMark=(r:Row)=>seated(r)&&(!r.state||r.state==='unknown');
const walkIn=(r:Row)=>r.state==='present'&&!seated(r);
const away=(r:Row)=>seated(r)&&(r.state==='absent'||r.state==='excused');
const label=(s:string)=>safeDiscordText219(plainDiscordLabel280(s,40)
  .replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\d{15,}/g,'…').replace(/https?:\S+/gi,'…').trim(),80)||'Raider';

// The keeper key ends at a hyphen. A matching prefix alone cannot
// establish a full community character selection on either signup.
const character=(alias:'s'|'y')=>`EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=p.discord_id
  AND c.status='member' AND c.verified_at>0
  AND (${alias}.character_key IS NULL OR (c.name_key=substr(${alias}.character_key,1,instr(${alias}.character_key||'-','-')-1)
    AND lower(c.name)=${alias}.character_key AND lower(${alias}.character_name)=${alias}.character_key))
  AND NOT EXISTS(SELECT 1 FROM characters duplicate WHERE duplicate.guid=c.guid AND duplicate.discord_id<>c.discord_id))`;

// All totals cells are server-defined tokens, ISO timestamps or counts. The
// disjoint RSVP buckets partition the date. Late and left early are subsets.
function csv(rows:Row[],start:number,started:boolean){
  const lines=['start_utc,rsvp_group,total,present,late,left_early,absent,excused,unknown,unrecorded,not_due,overlap'];
  for(const key of Object.keys(groups)){
    const bucket=rows.filter(r=>group(r)===key);
    const count=(test:(r:Row)=>boolean)=>bucket.filter(test).length;
    const state=(s:Row['state'])=>count(r=>r.state===s);
    lines.push([secondsToIso(start),key,bucket.length,state('present'),count(r=>r.reason==='late'),count(r=>r.reason==='left_early'),
      state('absent'),state('excused'),state('unknown'),started?state(null):0,started?0:bucket.length,count(r=>!!r.overlap)].join(','));
  }
  return lines.join('\r\n');
}

// The optional page export accepts only bounded literal labels. Reject
// ambiguous normalization, hidden formatting, contact strings, spreadsheet
// prefixes and anything that would need CSV quoting. Never guess a name.
function pageLabel(raw:string){
  if(raw.length>40||raw!==raw.normalize('NFKC')||!/^\p{L}[\p{L}\p{M}\p{Nd} '-]*$/u.test(raw)||
    /\p{Default_Ignorable_Code_Point}|(?:\p{Nd}[ -]*){7}/u.test(raw)||label(raw)!==raw)return '';
  return raw;
}
function pageCsv(rows:Row[],started:boolean){
  return ['Roster_label,review_group,reply,attendance,overlap',...rows.map(r=>{
    const bucket=group(r);
    const reply=bucket==='bench'||bucket==='pending'?r.status:'';
    return [pageLabel(r.name),bucket,reply,started?r.reason??r.state??'unrecorded':'not_due',r.overlap?1:0].join(',');
  })].join('\r\n');
}

export async function review350(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  const features=communityFeatures(env);
  const page=/^(?:list|csv):(\d{1,2}):([1-9]\d{0,3}):(\d{10}):([\w-]{43})$/.exec(value);
  const mode=value.startsWith('csv:')?'csv':'list';
  const filter=page?Number(page[1]):0,n=page?Number(page[2]):1,until=page?Number(page[3]):now()+180;
  if(!page&&value!=='view'||until<=now()||until>now()+180||!validForeverInstall(env)||
    a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
    !features.has('events')||!features.has('attendance')||!await guildStaffNow219(env,a))throw held();

  const owned=(alias:'e'|'f')=>`${alias}.created_by=?1 AND ${alias}.retain_until>unixepoch()
    AND ${alias}.status='scheduled' AND ${alias}.op_id NOT LIKE 'team316:%'
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=${alias}.id)`;
  const gate=`${owned('e')} AND e.id=?2 AND e.revision=?3 AND e.starts_at=?4
    AND ${eventParticipantSql226(env,'?1')}
    AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=?1 AND c.verified_at>0 AND c.status='member')
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?1 AND j.state<>'complete')`;
  const args=[a.id,e.id,e.revision,e.starts_at] as const,limit=scanLimit(env);
  // The union keeps walk-ins. Previous-time attendance cannot turn a moved
  // raid into an absence. A conflict reveals no other date, title or roster.
  // In the correlated overlap check, CROSS JOIN keeps the member signup
  // index first, avoiding a scan of the organizer's dates for each seat.
  const [head,result]=await guildActorBatch219(env,a,[
    env.DB.prepare(`SELECT e.signup_generation,e.attendance_generation,e.starts_at<=unixepoch() started,e.capacity
      FROM community_events e WHERE ${gate}`).bind(...args),
    env.DB.prepare(`WITH people AS (
      SELECT discord_id FROM community_event_signups WHERE event_id=?2
      UNION
      SELECT discord_id FROM community_event_attendance WHERE event_id=?2 AND recorded_at BETWEEN ?4 AND unixepoch()
    )
    SELECT CASE WHEN s.character_key IS NULL THEN ${eventParticipantNameSql226(env,'u')} ELSE s.character_name END name,
      s.status,s.decision,s.rsvp_starts_at<>e.starts_at moved,x.state,x.reason_code reason,
      CASE WHEN s.status='yes' AND s.rsvp_starts_at=e.starts_at AND s.decision='accepted' THEN EXISTS(
        SELECT 1 FROM community_event_signups y CROSS JOIN community_events f ON f.id=y.event_id
        WHERE y.discord_id=p.discord_id AND f.id<>e.id AND ${owned('f')}
          AND f.starts_at<e.ends_at AND f.ends_at>e.starts_at AND y.rsvp_starts_at=f.starts_at
          AND y.status='yes' AND y.decision='accepted' AND (y.character_key IS NULL OR ${character('y')})
      ) ELSE 0 END overlap
    FROM community_events e JOIN people p ON 1 JOIN site_users u ON u.discord_id=p.discord_id
    LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=p.discord_id
    LEFT JOIN community_event_attendance x ON x.event_id=e.id AND x.discord_id=p.discord_id
      AND x.recorded_at BETWEEN e.starts_at AND unixepoch()
    WHERE ${gate} AND ${eventParticipantSql226(env,'p.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=p.discord_id AND j.state<>'complete')
      AND ${character('s')}
    ORDER BY p.discord_id LIMIT ?5`).bind(...args,limit+1)
  ]);
  const date=head?.results[0] as Head|undefined,rows=result?.results as Row[]|undefined;
  if(!date||!rows)throw held();
  if(rows.length>limit)throw new OpsInput343('The date exceeds the roster review limit. No partial totals or CSV were returned.');
  const started=!!date.started;
  const filters:[string,(r:Row)=>boolean][]=[
    ['Needs review',r=>!!r.overlap||r.moved===1||group(r)==='tentative'||group(r)==='pending'||
      started&&(missingMark(r)||walkIn(r)||away(r)||!r.status)],
    ['All eligible records',()=>true],['Overlapping seats',r=>!!r.overlap],
    ['Needs attendance',r=>started&&missingMark(r)],['Present without seat',walkIn],['Seated but away',away],
    ...Object.entries(groups).map(([key,text]):[string,(r:Row)=>boolean]=>[text,r=>group(r)===key])
  ];
  const selected=filters[filter];
  if(!selected)throw held();
  const snapshot=await sign(env.COOKIE_SECRET,purpose,JSON.stringify([...args,a.birth,a.generation,a.version,date,rows]));
  const data=(kind:string,f:number,i:number)=>[snapshot,kind,f,i,until].join(':');
  if(page&&!await verify(env.COOKIE_SECRET,purpose,data(mode,filter,n),page[4]!))throw held();
  const matches=rows.filter(selected[1]).sort((a,b)=>a.name.localeCompare(b.name));
  const pages=Math.max(1,Math.ceil(matches.length/size));
  if(n>pages||mode==='csv'&&!matches.length)throw held();
  const visible=matches.slice((n-1)*size,n*size);
  const count=(key:keyof typeof groups)=>rows.filter(r=>group(r)===key).length;
  const lines=[
    discordDate397(e.starts_at)+' · '+rows.length+' eligible records · '+(date.capacity===null?'no capacity set':'capacity '+date.capacity),
    count('accepted')+' accepted Yes · '+count('tentative')+' accepted tentative · '+count('bench')+' waitlisted · '+count('pending')+' undecided',
    count('no')+' No / withdrawn · '+count('moved')+' earlier date · '+count('missing')+' attendance records without an RSVP',
    started?rows.filter(missingMark).length+' seats need attendance · '+rows.filter(walkIn).length+' present without a seat. Verify attendance before awarding points.':
      'Confirm changed times and tentative seats before assigning. For missing replies from a prior raid, open Missing replies.',
    'Overlap checks accepted Yes seats on your own guild dates. Use Instance lockouts for reset windows.',
    selected[0]+' · '+matches.length+' · page '+n+'/'+pages,
    ...(!matches.length?['No eligible records match this filter.']:[]),
    ...visible.map(r=>'• '+label(r.name)+' · '+groups[group(r)]+
      (r.status&&(group(r)==='bench'||group(r)==='pending')?' ('+r.status+')':'')+
      (started?' · '+(r.reason?.replace('_',' ')??r.state??'unrecorded'):'')+(r.overlap?' · overlapping seat':'')),
    'Use Bring my Raid-Helper RSVP for import counts. This review only reads Olympus records.',
    mode==='csv'?'Private CSV for this page only. Unsafe labels are blank. Keep it private and use the roster to confirm identities.':
      'CSV covers every eligible record on this date. Late and left early count as present.'
  ];
  const choices:[string,number,number,('list'|'csv')?][]=[];
  if(visible.length)choices.push(mode==='list'?['Export this page only',filter,n,'csv']:['Back to date totals',filter,n,'list']);
  if(n>1)choices.push(['Previous page',filter,n-1]);
  if(n<pages)choices.push(['Next page',filter,n+1]);
  filters.forEach(([name,test],i)=>{if(i!==filter)choices.push([name+' ('+rows.filter(test).length+')',i,1]);});
  const actions=await Promise.all(choices.map(async([name,f,i,kind='list'])=>({label:name,
    value:[kind,f,i,until,await sign(env.COOKIE_SECRET,purpose,data(kind,f,i))].join(':')})));
  actions.push({label:'Refresh review',value:'view'});
  return {title,lines,actions,copy:mode==='csv'?pageCsv(visible,started):csv(rows,e.starts_at,started)};
}
