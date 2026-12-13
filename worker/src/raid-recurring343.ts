import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import type {GuildActor219} from './guild-command-authority219';
import {guildActorBatch219,guildActorFence219} from './guild-command-authority219';
import {now} from './db';
import {sign} from './site-core';
import {randomToken} from './community-context';
import {FOREVER_RAID_SIGNUPS} from './forever-discord';
import {safeDiscordText219} from './guild-utilities219';
import {forumEnabled342,queueSeriesPost343} from './raid-forum342';
import {forumPreview342} from './raid-forum-provider342';
import {weeklyRaidStarts316} from './raid-team-calendar316';
import {nextSeries336,seriesView336} from './raid-series336';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const chicago='America/Chicago';
const prefix='raid-series336:';
const day=86400;
type Timing={days:number;time:string};
type Series={zone:string;weeks:number;revision:number;publication?:Publication343};
type Origin={actor:string;birth:string;generation:string|null;version:number;signature:string};
type Profile={duration:number;title:string;cutoff:number};
export type Publication343=Timing&{nonce:string;seal:string};
export const recurringForm343:OpsForm343={
  title:'Preview recurring signup posts',
  fields:[['days','Days before each raid (1–14)',2,true],['time','Chicago time (HH:mm, 24-hour clock)',5,true]]
};

const validClock=(time:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(time);
const label=(p:Timing)=>p.days===0?'Preceding Sunday at noon in Chicago':
  p.days+' day'+(p.days===1?'':'s')+' before each raid at '+p.time+' in Chicago';
const stamp=(at:number)=>new Intl.DateTimeFormat('en-US',{timeZone:chicago,month:'short',day:'numeric',
  year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(new Date(at*1000));

// Chicago calendar days, not multiples of 24 elapsed hours. Sunday raids use
// the prior Sunday. A skipped or repeated wall hour omits only this post.
export function publicationTime343(starts:number,p:Timing):number|null {
  if(!Number.isSafeInteger(p.days)||p.days<0||p.days>14||!validClock(p.time)||(p.days===0&&p.time!=='12:00'))return null;
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:chicago,year:'numeric',month:'numeric',day:'numeric'})
    .formatToParts(starts*1000).map(k=>[k.type,k.value]));
  const wall=Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day));
  const days=p.days||new Date(wall).getUTCDay()||7;
  const date=new Date(wall-days*day*1000).toISOString().slice(0,10);
  try{return weeklyRaidStarts316(date+'T'+p.time,chicago,1)[0]??null;}catch{return null;}
}

const seal=(env:Env,id:string,s:Series,o:Origin,p:Timing&{nonce:string})=>
  sign(env.COOKIE_SECRET,'raid-series-publication343',JSON.stringify([
    id,s.zone,s.weeks,s.revision,o.actor,o.birth,o.generation,o.version,o.signature,
    p.days,p.time,p.nonce,FOREVER_RAID_SIGNUPS
  ]));

export {seal as seriesSeal349};

// In the same transaction as changing or deleting the rule. A lost CAS leaves
// the matching rule present and cannot cancel its posts. Never touch a manual
// schedule, another series, a claim in flight or an uncertain/posted receipt.
export function cancelQueued343(env:Env,key:string,prior?:Publication343):D1PreparedStatement[]{
  if(!prior||!prior.seal)return [];
  return [env.DB.prepare(`UPDATE site_settings
    SET value=json_remove(json_set(value,'$.state','none','$.token','','$.proof',''),'$.series','$.seal'),
        updated_at=unixepoch()
    WHERE key GLOB 'raid-forum342:*' AND CASE WHEN json_valid(value) THEN
      json_extract(value,'$.state')='queued' AND json_extract(value,'$.series')=?1
      AND json_extract(value,'$.seal')=?2 END
      AND NOT EXISTS(SELECT 1 FROM site_settings s WHERE s.key=?3 AND json_extract(s.value,'$.publication.seal')=?2)`)
    .bind(key.slice(prefix.length),prior.seal,key)];
}

// The original immutable template and current account have already been checked
// for calendar creation. Opting in is an additional, separately revocable grant.
export async function prepareSeriesPost343(env:Env,id:string,s:Series,o:Origin,profile:Profile,
  e:{id:string;nonce:string;starts:number;retain:number}):Promise<D1PreparedStatement|null>{
  const p=s.publication;
  if(!p||!forumEnabled342(env)||p.seal!==await seal(env,id,s,o,p))return null;
  const due=publicationTime343(e.starts,p);
  if(due===null||due<now()+300||due>e.starts-300||due>=e.starts-60*profile.cutoff)return null;
  return queueSeriesPost343(env,{id:e.id,revision:1,title:profile.title,duration_min:profile.duration,
    starts_at:e.starts,retain:e.retain,actor:o.actor,birth:o.birth,generation:o.generation,version:o.version},
    e.nonce,id,p.seal,due);
}

const changed=()=>new OpsInput343('The series changed. Open it again to review the current posting rule.');
const title='Recurring signup posts';
const scope='Only new dates created after confirmation get a post in #raid-signups. Existing dates keep their own controls. Check for overlapping Raid-Helper schedules before enabling.';
const impact='A rule or series change clears pending automatic posts. It leaves manual schedules, posts already in progress and previous signups alone.';
const allowed='Use the preceding Sunday at noon or enter 1–14 days and Chicago time in HH:mm format.';

export async function recurring343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  const {s,raw,e:current}=await seriesView336(env,a,e.id);
  if(!current.own||current.revision!==e.revision)throw changed();
  if(!s||!raw)return {title,lines:['Start a recurring guild series first, then open this control to authorize posts.',scope]};
  const key=raw.key,id=key.slice(prefix.length),prior=s.publication,db=env.DB;
  const [data,queue]=await guildActorBatch219(env,a,[
    db.prepare(`SELECT json_extract(h.fields,'$[1]') signature,json_extract(h.fields,'$[2]') profile
      FROM community_events e JOIN community_event_changes h ON h.event_id=e.id
      WHERE e.id=?1 AND e.created_by=?2 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
      AND h.actor IS NULL AND json_extract(h.fields,'$[0]')='seriesTemplate336' LIMIT 2`).bind(s.anchor,a.id),
    db.prepare(`SELECT COUNT(*) AS n, MIN(json_extract(value,'$.due')) AS due FROM site_settings
      WHERE key GLOB 'raid-forum342:*' AND CASE WHEN json_valid(value) THEN
        json_extract(value,'$.state')='queued' AND json_extract(value,'$.series')=?1 END`).bind(id)
  ]);
  const record=data?.results[0] as {profile:string;signature:string}|undefined;
  if(!record||data?.results.length!==1)throw changed();
  const origin:Origin={actor:a.id,birth:a.birth,generation:a.generation,version:a.version,signature:record.signature};
  const queued=queue!.results[0] as {n:number;due:number|null};
  const lines=[prior?'Current rule · '+label(prior):'Automatic publication is off.',
    'Queued automatic posts · '+queued.n+(queued.due?' · earliest '+stamp(queued.due):'')];
  const token=(code:string)=>sign(env.COOKIE_SECRET,'raid-post-confirm343',JSON.stringify([
    id,origin,e.id,e.revision,raw.value,FOREVER_RAID_SIGNUPS,code
  ]));
  async function save(next:Publication343|undefined){
    const updated=JSON.stringify({...s,revision:s!.revision+1,publication:next});
    const guard=guildActorFence219(env,a,2);
    const [result]=await guildActorBatch219(env,a,[
      db.prepare(`UPDATE site_settings SET value=?4,updated_at=unixepoch(),updated_by=NULL
        WHERE key=?1 AND value=?3 AND ${guard}
        AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?5 AND e.revision=?6 AND e.created_by=?2
          AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%')
        AND EXISTS(SELECT 1 FROM community_events e JOIN community_event_changes h ON h.event_id=e.id
          WHERE e.id=?7 AND e.created_by=?2 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
          AND h.actor IS NULL AND json_extract(h.fields,'$[0]')='seriesTemplate336'
          AND json_extract(h.fields,'$[1]')=?8 AND json_extract(h.fields,'$[2]')=?9)`)
        .bind(key,a.id,raw!.value,updated,e.id,e.revision,s!.anchor,record!.signature,record!.profile),
      db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
        SELECT ?1,'updated',?2,unixepoch(),json_array('seriesPublication343',?3) WHERE changes()=1`)
        .bind(e.id,a.id,next?'enable':'disable'),
      ...cancelQueued343(env,key,prior)
    ]);
    if(result?.meta.changes!==1)throw changed();
  }
  const refreshing=[{label:'Refresh series status',value:'view'}];
  if(prior&&value==='off'+await token('off')){
    await save(undefined);
    return {title,lines:['Automatic posts are off. Pending automatic dates were cleared.',impact],actions:refreshing};
  }
  const actions:NonNullable<OpsView343['actions']>=[];
  if(prior)actions.push({label:'Turn off and clear queued automatic posts',value:'off'+await token('off')});
  const ready=forumEnabled342(env)&&s.status==='active'&&record.signature===await sign(env.COOKIE_SECRET,
    'weekly-raid-series-336',JSON.stringify([id,a.id,a.birth,a.generation,record.profile]));
  if(!ready){
    if(value!=='view')throw changed();
    return {title,lines:[...lines,'Posting is held. Check the series organizer, active schedule and Forever delivery settings.'],actions};
  }
  if(prior&&prior.seal!==await seal(env,id,s,origin,prior)){
    lines.push('Authorization changed. Preview and confirm the rule again for future dates.');
  }
  if(value==='view'){
    actions.unshift({label:'Preview preceding Sunday at noon · Chicago',value:'sunday'});
    return {title,lines:[...lines,scope,impact,'For custom timing enter 1–14 days before each raid and a Chicago time.'],actions,form:true};
  }
  const confirm=/^go(\d{2})(\d{2})(\d{2})([\w-]{43})$/.exec(value);
  let timing:Timing;
  if(value==='sunday')timing={days:0,time:'12:00'};
  else if(value==='form'&&/^(?:[1-9]|1[0-4])$/.test(fields.days??'')&&validClock(fields.time??'')){
    timing={days:Number(fields.days),time:fields.time!};
  }else if(confirm){
    timing={days:Number(confirm[1]),time:confirm[2]+':'+confirm[3]};
    if(timing.days>14||!validClock(timing.time)||(!timing.days&&timing.time!=='12:00'))throw changed();
  }else throw new OpsInput343(allowed);

  const code='go'+String(timing.days).padStart(2,'0')+timing.time.replace(':','');
  const approval=code+await token(code);
  const profile=JSON.parse(record.profile) as Profile;
  const next=nextSeries336(s,now()).at;
  try{forumPreview342({id:e.id,title:profile.title,revision:1,starts_at:next,duration_min:profile.duration});}
  catch{throw new OpsInput343('Use a plain title without mentions when starting a recurring guild series.');}
  const due=publicationTime343(next,timing);
  if(due!==null&&due>=next-60*profile.cutoff){
    throw new OpsInput343('The post would come after signups close. Choose an earlier time.');
  }
  if(confirm){
    if(value!==approval)throw changed();
    const p={...timing,nonce:randomToken()};
    await save({...p,seal:await seal(env,id,{...s,revision:s.revision+1},origin,p)});
    return {title,lines:['Enabled · '+label(timing),scope,impact],actions:refreshing};
  }
  const when=due===null||due<now()+300||due>next-300?
    'The next date will be skipped because the posting time is too close, past or ambiguous.':
    'Next post · '+stamp(due);
  return {title,lines:[
    'Preview · '+label(timing),'Raid · '+safeDiscordText219(profile.title,80)+' · '+profile.duration+' minutes',
    'Next raid · '+stamp(next),when,scope,impact,
    'Each new occurrence gets at most one signup thread. Missed times and skipped or repeated clock hours are omitted.',
    'If a delivery is uncertain, check the original forum thread with a moderator before taking further action.'
  ],actions:[{label:prior?'Replace rule and clear old queued dates':'Confirm posts for new dates',value:approval},...refreshing]};
}
