import {discordDate397} from './raid-server-time394';
/** .345 · 12 December 2026. Discord renders these relative timestamps itself.
 * Shared timers are fixed milestones, never a scheduled message or signup. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {communityFeatures,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {sign,verify} from './site-core';
import {weeklyRaidStarts316} from './raid-team-calendar316';
import {effective348,local348} from './raid-preferences348';
import {canonicalZone316} from './raid-team-times316';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const timersForm345:OpsForm343={title:'Preview a Discord timestamp',fields:[
  ['when','YYYY-MM-DD HH:mm, +30s, +15m or +1h',16,true],
  ['zone','Time zone (blank uses raid preferences)',64,false]
]};
const slots=['Invites','Ready check','Pull','Break','Resume','Loot'];
const title='Raid timers',purpose='raid-timer345',back={label:'Back to timers',value:'view'};
const stale=()=>new OpsInput343('The raid, timers or your access changed. Open Raid timers again.');
const stamp=(at:number)=>discordDate397(at)+' · <t:'+at+':R>';
const current=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.ends_at=?4 AND e.status='scheduled'
  AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;

function instant(fields:Record<string,string>):number{
  const short=/^\+([1-9]\d{0,4})(s|h)$/i.exec(fields.when??'');
  if(short){
    const seconds=Number(short[1])*(short[2]!.toLowerCase()==='h'?3600:1);
    if(seconds<=86400)return now()+seconds;
  }
  const minutes=/^\+([1-9]\d{0,3})m$/i.exec(fields.when??'');
  if(minutes&&Number(minutes[1])<=1440)return now()+Number(minutes[1])*60;
  try{
    const zone=canonicalZone316(fields.zone||'UTC');
    const at=weeklyRaidStarts316(fields.when!.replace(' ','T'),zone,1)[0]!;
    if(Number.isSafeInteger(at)&&at>=0)return at;
  }catch{/* Never echo arbitrary text from the form. */}
  throw new OpsInput343('Enter a real date from 1970 and an IANA time zone, or +1m to +1440m. Use UTC for a skipped or repeated local hour.');
}

type Saved={starts:number;revision:number;retain:number;nonce:string;times:(number|null)[]};
function previous(raw:string|null,e:CalendarEvent219,retain:number):(number|null)[]{
  const empty=()=>slots.map(()=>null);
  if(raw===null)return empty();
  let q:Saved;
  try{q=JSON.parse(raw);}catch{throw stale();}
  if(!q||!Number.isSafeInteger(q.starts)||!Number.isSafeInteger(q.revision)||!Number.isSafeInteger(q.retain)||typeof q.nonce!=='string'||
    !/^[\w-]{22}$/.test(q.nonce)||!Array.isArray(q.times)||q.times.length!==slots.length||
    q.times.some(t=>t!==null&&(!Number.isSafeInteger(t)||t<=0||t>q.retain)))throw stale();
  // Moving the event never carries an old countdown to its new date.
  return q.starts===e.starts_at&&q.revision===e.revision&&q.retain===retain&&retain>now()?q.times:empty();
}

// Calendar visibility applies to every row. Never export stale revisions,
// expired dates, private team titles, or the contents of a timer draft.
async function agenda403(env:Env,a:GuildActor219,page:number):Promise<OpsView343>{
  const [res]=await guildActorBatch219(env,a,[env.DB.prepare(`
    SELECT e.title,j.key AS slot,j.value AS at FROM community_events e
    JOIN site_settings s ON s.key='raid-tools343:timers:'||e.id AND s.updated_by IS NULL
    JOIN json_each(CASE WHEN json_valid(s.value) THEN s.value END,'$.times') j
    WHERE e.status='scheduled' AND e.op_id NOT LIKE 'team316:%'
      AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
      AND CASE WHEN json_valid(s.value) THEN json_extract(s.value,'$.revision')=e.revision
        AND json_extract(s.value,'$.starts')=e.starts_at
        AND json_extract(s.value,'$.retain')=min(e.ends_at,e.retain_until)
        AND json_array_length(s.value,'$.times')=6 END
      AND j.type='integer' AND j.key BETWEEN 0 AND 5 AND j.value>unixepoch()
      AND j.value<=min(e.ends_at,e.retain_until)
    ORDER BY j.value,e.id,j.key LIMIT 13 OFFSET ?1`).bind(page*12)]);
  const entries=res!.results as {title:string;slot:number;at:number}[],actions=[back];
  if(page)actions.push({label:'Earlier timers',value:'agenda:'+(page-1)});
  if(entries.length>12)actions.push({label:'Later timers',value:'agenda:'+(page+1)});
  const lines=entries.slice(0,12).map(t=>slots[t.slot]+' · '+safeDiscordText219(plainDiscordLabel280(t.title,48),98)+' · '+stamp(t.at));
  return {title:'Upcoming guild timers',lines:lines.length?lines:['No more scheduled milestones.'],actions};
}

export async function timers345(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
     !communityFeatures(env).has('events')||!/^[\w-]{22}$/.test(e.id))throw stale();
  const key='raid-tools343:timers:'+e.id,args=[e.id,e.revision,e.starts_at,e.starts_at+60*e.duration_min,a.id,key] as const;
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.created_by=?5 own,
    MIN(e.ends_at,e.retain_until) AS retain,(SELECT value FROM site_settings WHERE key=?6) raw
    FROM community_events e WHERE ${current}`).bind(...args)]);
  const row=result?.results[0] as {own:number;retain:number;raw:string|null}|undefined;
  if(!row)throw stale();
  const times=previous(row.raw,e,row.retain),actions:NonNullable<OpsView343['actions']>=[];
  const manages=row.own===1&&row.retain>now()&&await guildStaffNow219(env,a);
  const data=(op:string)=>JSON.stringify([...args,a.birth,a.version,a.generation,row.raw,op]);
  const option=async(label:string,verb:string,index:number,at:number)=>{
    const op=[verb,index,at,now()+180].join(':');
    actions.push({label,value:op+':'+await sign(env.COOKIE_SECRET,purpose,data(op))});
  };

  const agenda=/^agenda:(0|[1-9]\d{0,4})$/.exec(value);
  if(agenda)return agenda403(env,a,Number(agenda[1]));
  // These three offsets only fill empty slots. The signed mask prevents
  // a clock boundary from silently reducing a reviewed set.
  const setup=[e.starts_at-900,e.starts_at-300,e.starts_at];
  const mask=setup.reduce((m,t,i)=>times[i]===null&&t>now()&&t<=row.retain?m|(1<<i):m,0);
  const additions=setup.flatMap((at,i)=>mask&(1<<i)?[{at,i}]:[]);
  if(value==='template'||value==='clearall'){
    const add=value==='template';
    if(!manages||!(add?additions.length:times.some(t=>t!==null)))throw stale();
    await option(add?'Add these milestones':'Remove all milestones',add?'preset':'clear',add?mask:0,e.starts_at);
    return {title,actions:[...actions,back],lines:[add?'Fill only the open countdowns below.':'Remove these milestones for everyone?',
      ...(add?additions:times.flatMap((at,i)=>at===null?[]:[{at,i}])).map(({at,i})=>slots[i]+' · '+stamp(at)),
      'Existing calendar downloads and separately scheduled channel reminders stay unchanged.']};
  }
  if(value==='alarms'){
    const active=times.flatMap((t,i)=>t!==null&&t>now()?[{t,i}]:[]);
    if(!active.length)throw stale();
    const utc=(seconds:number)=>new Date(seconds*1000).toISOString().replace(/[-:]/g,'').replace('.000Z','Z');
    const copy=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Olympus//Milestones//EN',
      ...active.flatMap(({t,i})=>['BEGIN:VEVENT','UID:'+e.id+'-'+i+'@timers.olympus.roachcouncil.com',
        'SEQUENCE:'+e.revision,'DTSTAMP:'+utc(now()),'DTSTART:'+utc(t),'DTEND:'+utc(t+60),
        'SUMMARY:Olympus '+slots[i],'CLASS:PRIVATE','BEGIN:VALARM','TRIGGER:PT0S','ACTION:DISPLAY',
        'DESCRIPTION:Olympus '+slots[i],'END:VALARM','END:VEVENT']),'END:VCALENDAR',''].join('\r\n');
    return {title:'Milestone alarms',lines:[active.length+' future countdowns · UTC .ics.',
      'Import privately and enable calendar reminders. These alarms stay on your device. Replace earlier copies when the schedule changes.'],
      copy,actions:[back]};
  }
  if(value==='view'){
    const prefs=await effective348(env,a);
    const lines=['Raid starts · '+stamp(e.starts_at),'Your settings · '+local348(e.starts_at,prefs)],copy=[...lines];
    const list=times.flatMap((t,i)=>t===null?[]:[{t,i}]).sort((a,b)=>a.t-b.t);
    for(const {t,i} of list){
      const line=slots[i]+' · '+stamp(t);
      lines.push(line);copy.push(line);
      if(manages)await option('Review removal · '+slots[i],'review',i,t);
    }
    if(list.some(({t})=>t>now()))actions.push({label:'Export personal calendar alarms',value:'alarms'});
    actions.push({label:'All upcoming guild timers',value:'agenda:0'});
    if(manages&&mask)actions.push({label:'Preview invites, ready check and pull',value:'template'});
    if(manages&&list.length)actions.push({label:'Review clearing this raid’s timers',value:'clearall'});
    lines.push('Preview any time to copy Discord formatting. Relative times update in Discord. No alerts are sent.');
    if(manages)lines.push('To share a countdown here, preview a future time up to the raid end and choose a milestone. Editing the event clears its timers.');
    return {title,lines,actions,copy:copy.join('\n'),form:true,jump:manages?['reminders']:[]};
  }
  if(value==='form'){
    const prefs=await effective348(env,a);
    const at=instant({...fields,zone:fields.zone||prefs.zone}),lines=[stamp(at),local348(at,prefs),new Date(at*1000).toISOString().slice(0,19).replace('T',' ')+' UTC',
      'Copy a format below for Discord. The last one updates automatically. Nothing has been saved or posted.'];
    if(manages&&at>now()&&at<=row.retain){
      lines.push('Choose a milestone to share this time with everyone who can view this raid.');
      for(const [i,label] of slots.entries()){
        if(times[i]!==null)lines.push(label+' currently · '+stamp(times[i]!));
        await option((times[i]===null?'Save · ':'Replace · ')+label,'save',i,at);
      }
    }
    return {title:'Discord time preview',lines,actions:[...actions,back],form:true,
      copy:['t','T','d','D','f','F','R'].map(code=>'<t:'+at+':'+code+'>').join('\n')};
  }

  const op=/^(save|review|drop|preset|clear):(\d):(\d{10}):(\d{10}):([\w-]{43})$/.exec(value);
  if(!manages||!op||op[1]!=='preset'&&Number(op[2])>=slots.length||Number(op[4])<=now()||Number(op[4])>now()+180||
    !await verify(env.COOKIE_SECRET,purpose,data(value.slice(0,-44)),op[5]!))throw stale();
  const i=Number(op[2]),at=Number(op[3]),until=Number(op[4]),save=op[1]==='save';
  let cutoff=save?at:row.retain;
  if(op[1]==='preset'){
    if(!mask||mask!==i||at!==e.starts_at)throw stale();
    for(const m of additions)times[m.i]=m.at;
    cutoff=additions[0]!.at;
  }else if(op[1]==='clear'){
    times.fill(null);
  }else{
  if(save?at<=now()||at>row.retain:times[i]!==at)throw stale();
  if(op[1]==='review'){
    await option('Remove · '+slots[i],'drop',i,at);
    return {title,lines:['Remove '+slots[i]+' · '+stamp(at)+' for this raid? Copied timestamps will stay in existing messages.'],actions:[...actions,back]};
  }
  times[i]=save?at:null;
  }
  // Keep a fresh version even on last removal so an old save cannot reappear.
  const next:Saved={starts:e.starts_at,revision:e.revision,retain:row.retain,nonce:randomToken(),times};
  const [changed]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?6,?7,unixepoch() FROM community_events e WHERE ${current} AND e.created_by=?5
      AND MIN(e.ends_at,e.retain_until)=?8 AND unixepoch()<MIN(?8,?9,?10)
      AND (SELECT value FROM site_settings WHERE key=?6) IS ?11
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?11`)
    .bind(...args,JSON.stringify(next),row.retain,until,cutoff,row.raw)]);
  if(changed?.meta.changes!==1)throw stale();
  return timers345(env,a,e,'view',{});
}
