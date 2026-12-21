/** Reversible guild-calendar cleanup. Every preview is private and binds the
 * selected rows, answer revisions, organizer, dates, retention and page state.
 * Never restore external effects, change another person's RSVP or touch a
 * paired/recurring/published date through the date management tool. */
import type {Env} from './env';
import {now} from './db';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {randomToken,qualifiesSql} from './community-context';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {EVENT_RETENTION_S} from './community-events';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
import {seatPolicySql335} from './raid-seat-policy335';
import {sign} from './site-core';

const home={label:'Refresh list',value:'view'};
const held=()=>new OpsInput343('Reopen a retained guild raid you created. Refresh the list if dates, replies or permissions changed.');
const display=(s:string)=>safeDiscordText219(plainDiscordLabel280(s.replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\d{15,}/g,'…').replace(/https?:\S+/gi,'…'),44),88);
export const cleanupForm354:OpsForm343={title:'Review dates',fields:[
  ['mode','Cancel or restore',7,true],['rows','Row numbers separated by commas',75,true]
]};
export const releaseForm354:OpsForm343={title:'Review seats',fields:[
  ['mode','Bench or decline',7,true],['rows','Row numbers separated by commas',75,true]
]};
const gate=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.created_by=?5 AND ${qualifiesSql('?5')}
  AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const active=gate+" AND e.status='scheduled' AND e.starts_at>unixepoch()";
const windows=`h.created_by=?5 AND h.starts_at>unixepoch() AND h.retain_until>unixepoch()
 AND h.ends_at<=MIN(h.retain_until,unixepoch()+${EVENT_RETENTION_S})
 AND h.op_id NOT LIKE 'team316:%' AND h.publication_closed=0 AND h.reminder_closed=0
 AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=h.id)
 AND NOT EXISTS(SELECT 1 FROM community_event_deliveries d WHERE d.event_id=h.id)
 AND NOT EXISTS(SELECT 1 FROM community_event_reminders r WHERE r.event_id=h.id)
 AND NOT EXISTS(SELECT 1 FROM community_event_changes c WHERE c.event_id=h.id AND json_extract(c.fields,'$[0]') IN ('seriesMember336','seriesTemplate336'))
 AND NOT EXISTS(SELECT 1 FROM site_settings z WHERE z.key IN ('raid-tools343:transfer:'||h.id,'raid-forum342:'||h.id,
  'event-announce384:'||h.id,'raid-linked389:'||h.id,'raid-mirror355:'||h.id,
  'raid-native349:'||h.id,'raid-resources343:'||h.id,'raid-tools343:archive349:'||h.id))
 AND (h.status='scheduled' OR h.retain_until>=h.ends_at AND
   NOT EXISTS(SELECT 1 FROM community_events replacement
    WHERE replacement.starts_at=h.starts_at AND replacement.title=h.title COLLATE NOCASE
      AND replacement.status='scheduled' AND replacement.op_id NOT LIKE 'team316:%') AND
   (SELECT actor FROM community_event_changes c WHERE c.event_id=h.id AND c.action='cancelled' ORDER BY id DESC LIMIT 1)=?5)`;
const perPage=15;
type Entry=[id:string,name:string,state:string,at:number,revision:number,generation:number,extra:string|number,extra2:number|string];
function snapshot(env:Env,dates:boolean){
  const source=dates?`SELECT h.id id,h.title name,h.status state,h.starts_at stamp,h.revision rev,
    h.signup_generation gen,h.retain_until extra,(SELECT COUNT(*) FROM community_event_signups s WHERE s.event_id=h.id) qty
    FROM community_events h WHERE ${windows}`:
    `SELECT s.discord_id id,${eventParticipantNameSql226(env,'u')} name,
    COALESCE(s.decision,'undecided') state,s.updated_at stamp,s.revision rev,s.decision_revision gen,
    u.account_incarnation extra,s.status qty FROM community_event_signups s JOIN site_users u ON u.discord_id=s.discord_id
    WHERE s.event_id=?1 AND s.rsvp_starts_at=?3 AND s.status IN ('yes','tentative') AND s.decision IS NOT 'declined'
    AND ${eventParticipantSql226(env,'s.discord_id')}
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')`;
  return `(SELECT json_group_array(json_array(id,name,state,stamp,rev,gen,extra,qty)) FROM (
    ${source} ORDER BY stamp,id LIMIT ${perPage+1} OFFSET ?4))`;
}
function readMask(input:string){
  let mask=0;
  for(const v of input.split(',').map(t=>t.trim())){
    if(!/^[1-9]\d{0,3}$/.test(v))throw held();
    const n=(Number(v)-1)%perPage;
    if(mask&(1<<n))throw held();
    mask|=1<<n;
  }
  return mask;
}
const modes=['cancel','restore','bench','decline'];
export function cleanup354(dates:boolean){
 return async(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>=>{
  const title=dates?'Date cleanup & recovery':'Release seats';
  const action=/^apply:(\d):(\d{1,4}):(\d{1,5}):(\d{10}):([\w-]{43})$/.exec(value);
  // A shortcut is a signed selection to review. It is never a confirmation.
  // A stale page must not silently select a different person in the same row.
  const pick=/^review:([0-3]):(\d{1,4}):(\d{1,5}):(\d{10}):([\w-]{43})$/.exec(value);
  const page=/^page:(\d{1,4})$/.exec(value);
  const selecting=value==='form'||!!action||!!pick;
  if(!selecting&&!page&&value!=='view'||!await guildStaffNow219(env,a))throw held();
  const op=pick?Number(pick[1]):action?Number(action[1]):modes.indexOf((fields.mode??'').toLowerCase());
  const rows=fields.rows??'';
  const index=value==='form'?Math.floor((Number(rows.split(',')[0])-1)/perPage):Number(pick?.[2]??action?.[2]??page?.[1]??0);
  if(!Number.isInteger(index)||index<0||index>666||value==='form'&&rows.split(',').some(t=>Math.floor((Number(t)-1)/perPage)!==index))
    throw new OpsInput343('Choose numbered rows from one page at a time.');
  const offset=index*perPage,params=[e.id,e.revision,e.starts_at,offset,a.id],snap=snapshot(env,dates),where=dates?gate:active;
  const [source]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${snap} list FROM community_events e WHERE ${where}`).bind(...params)]);
  const raw=(source?.results[0] as {list?:unknown}|undefined)?.list;
  if(typeof raw!=='string')throw held();
  const all=JSON.parse(raw) as Entry[],list=all.slice(0,perPage);
  const describe=(r:Entry,i:number)=>(i+1+offset)+'. '+display(r[1])+' · '+r[2]+
    (dates?' · <t:'+r[3]+':F> · '+r[7]+' replies · '+r[0]:' · '+r[7]+' · revision '+r[5]);
  if(!selecting){
    const lines=dates?['Your standalone raids ending in the next 30 days, ordered by time. Published, paired and series dates stay separate.',
      'Restore only dates you cancelled with room for the full event before its retention limit. Dates with a scheduled replacement stay hidden. History and replies remain.']:
      ['Current replies, oldest first. Decline releases a seat and bench moves it to the waitlist. Neither erases a reply.'];
    lines.push(...list.map(describe));
    if(!list.length)lines.push('No matching rows.');
    const actions=[];
    if(index)actions.push({label:'Previous page',value:'page:'+(index-1)});
    if(all.length>list.length)actions.push({label:'Next page',value:'page:'+(index+1)});
    const until=Math.min(a.deadline,now()+180);
    const preview=async(label:string,verb:number,mask:number)=>{
      if(!mask)return;
      const command=['review',verb,index,mask,until].join(':');
      const seal=await sign(env.COOKIE_SECRET,'raid-cleanup-pick403',JSON.stringify([a.birth,a.generation,a.version,...params,command,raw]));
      actions.push({label:plainDiscordLabel280(label,88),value:command+':'+seal});
    };
    if(dates){
      lines.push('Cancel or restore by row, or preview a batch for this page. Permanent removal remains an administrator action for expired, cancelled dates without protected records.');
      for(const [verb,state] of ['scheduled','cancelled'].entries()){
        const mask=list.reduce((m,r,i)=>r[2]===state?m|(1<<i):m,0);
        if(mask&(mask-1))await preview(verb?'Review restoring cancelled dates':'Review cancelling scheduled dates',verb,mask);
      }
    }
    for(const [i,r] of list.entries()){
      const verb=dates?Number(r[2]==='cancelled'):3;
      await preview('Review '+modes[verb]+' · '+(i+offset+1)+' · '+display(r[1]),verb,1<<i);
    }
    return {title,lines,form:!!list.length,actions};
  }
  const mask=pick?Number(pick[3]):action?Number(action[3]):readMask(rows);
  if(pick&&(Number(pick[4])<=now()||Number(pick[4])>now()+180||pick[5]!==await sign(env.COOKIE_SECRET,'raid-cleanup-pick403',
    JSON.stringify([a.birth,a.generation,a.version,...params,value.slice(0,-44),raw]))))throw held();
  if(!modes[op]||dates!==(op<2)||!mask||mask>>list.length)throw held();
  const chosen=list.map((entry,i)=>({entry,i})).filter(x=>mask&(1<<x.i));
  // Never restore both cancelled copies of one slot in the same batch.
  // The materialized snapshot also rechecks competing scheduled dates.
  if(op===1&&new Set(chosen.map(({entry:r})=>r[3]+'|'+r[1].toLowerCase())).size!==chosen.length)
    throw new OpsInput343('Restore one copy of each raid title and start time.');
  if(chosen.some(({entry:r})=>dates?r[2]!==['scheduled','cancelled'][op]:op===2&&r[2]==='bench'))
    throw new OpsInput343('Choose rows eligible for the same change. Check their current status.');
  const until=action?Number(action[4]):Math.min(now()+180,a.deadline);
  if(until<=now()||until>Math.min(now()+180,a.deadline))throw held();
  const command=['apply',op,index,mask,until].join(':');
  const seal=await sign(env.COOKIE_SECRET,'raid-cleanup354',JSON.stringify([a.birth,a.generation,a.version,...params,command,raw]));
  const verb=modes[op]!;
  if(!action)return {title:'Review '+verb,lines:[
    'Check each row before confirming. No changes have been made.',
    ...chosen.map(x=>describe(x.entry,x.i)),dates?(op===1?'Existing replies stay on their dates. Restoring a public date can resume automatic publication, including its first announcement and reminders.':'Existing replies stay on their dates. This cancellation sends no notices.'):
      'Decisions update the organizer roster. The waitlist and decline rules of this raid still apply.'],
    actions:[{label:'Confirm '+verb+' · '+chosen.length,value:command+':'+seal},home]};
  if(action[5]!==seal||!await guildStaffNow219(env,a))throw held();
  const selected=JSON.stringify(chosen.map(x=>x.entry[0]));
  const admit=`WITH admitted AS MATERIALIZED (
    SELECT 1 FROM community_events e WHERE ${where} AND unixepoch()<?6 AND ${snap}=?7) `;
  const nonce=randomToken();
  const statements=dates?[
    env.DB.prepare(admit+`UPDATE community_events SET status=?9,nonce=?10,revision=revision+1,updated_at=unixepoch(),
      retain_until=CASE WHEN ?9='cancelled' THEN MIN(retain_until,unixepoch()+${EVENT_RETENTION_S}) ELSE retain_until END
      WHERE EXISTS(SELECT 1 FROM admitted) AND id IN (SELECT value FROM json_each(?8))`)
      .bind(...params,until,raw,selected,op===0?'cancelled':'scheduled',nonce),
    env.DB.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
      SELECT id,?1,?2,unixepoch(),?3 FROM community_events WHERE id IN (SELECT value FROM json_each(?4)) AND nonce=?5`)
      .bind(op===0?'cancelled':'updated',a.id,JSON.stringify(op===0?[]:['status']),selected,nonce),
    env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT unixepoch(),?1,?2,id,NULL
      FROM community_events WHERE id IN (SELECT value FROM json_each(?3)) AND nonce=?4`)
      .bind(a.id,op===0?'community.event_cancelled':'community.event_restored',selected,nonce)
  ]:[
    // This action only releases seats. Preserve the same status and decision
    // semantics as rosterDecisionSql for bench and declined.
    env.DB.prepare(admit+`UPDATE community_event_signups SET decision=?9,decided_by=?5,decided_at=unixepoch(),
      decision_revision=decision_revision+1,status=CASE WHEN status='yes' AND ${seatPolicySql335('?1')} IS NOT NULL
        THEN 'tentative' ELSE status END
      WHERE EXISTS(SELECT 1 FROM admitted) AND event_id=?1 AND discord_id IN (SELECT value FROM json_each(?8))`)
      .bind(...params,until,raw,selected,op===2?'bench':'declined'),
    env.DB.prepare('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?1 AND changes()=?2')
      .bind(e.id,chosen.length),
    env.DB.prepare(`INSERT INTO audit(ts,actor,action,subject,details) SELECT unixepoch(),?1,'community.roster_decided',?2,?3 WHERE changes()=1`)
      .bind(a.id,e.id,JSON.stringify({entries:chosen.length}))
  ];
  const [changed]=await guildActorBatch219(env,a,statements);
  if(changed?.meta.changes!==chosen.length)throw held();
  return {title,lines:['Confirmed '+verb+' · '+chosen.length+'. Reopen the calendar to review the current records.']};
 };
}
