import {discordDate397} from './raid-server-time394';
/** .357 • An organizer's encounter board belongs to one occurrence. It is
 * independent of a player's in-game save, loot, attendance and seat. */
import type {Env} from './env';
import {now} from './db';
import {communityFeatures,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantSql226} from './guild-event-owner226';
import type {CalendarEvent219} from './guild-calendar219';
import {sign} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const title='Boss progression',prefix='raid-tools343:boss357:',max=20;
const states={planned:'Planned',active:'In progress',down:'Defeated',skipped:'Skipped'};
type State=keyof typeof states;
type Boss={name:string;state:State;at:number};
type Record357={kind:'board'|'draft';eventId:string;created:number;revision:number;starts:number;
  birth:string;generation:string|null;nonce:string;bosses:Boss[];retain:number;mac?:string};
const held=()=>new OpsInput343('Reopen Boss progression on the current raid. Only its active organizer can confirm the latest changes.');
const back={label:'Back to boss progression',value:'view'};
export const bossesForm357:OpsForm343={title:'Preview boss list',fields:[
  ['names','Boss names only, one per line (up to 20)',900,true],
  ['mode','Leave blank to add or type REPLACE',7,false]
]};
function bossName(raw:string){
  const s=raw.normalize('NFKC').trim().replace(/ +/g,' ');
  if(s.length>44||!/^[\p{L}\p{M}\p{N} ,&'’()–-]+$/u.test(s)||!/\p{L}/u.test(s)||/\d{6}|[a-z0-9-]{28}|\b(?:password|token|secret|credential|api key)\b/i.test(s))
    throw new OpsInput343('Use a short encounter name up to 44 characters. Omit player names, links, IDs, mentions and formatting.');
  return s;
}
function plan(current:Boss[],fields:Record<string,string>){
  const mode=(fields.mode||'add').toLowerCase();
  if(!['add','replace'].includes(mode))throw new OpsInput343('Leave the second field blank to add bosses, or enter REPLACE.');
  const list=mode==='add'?[...current]:[];
  for(const raw of fields.names!.split(/\r?\n/)){
    if(!raw.trim())continue;
    const name=bossName(raw),key=name.toLowerCase();
    if(list.some(b=>b.name.toLowerCase()===key))throw new OpsInput343('Each boss needs a distinct name. Add a wing or number to distinguish repeated encounters.');
    const prior=current.find(b=>b.name.toLowerCase()===key);
    list.push(prior?{...prior,name}:{name,state:'planned',at:0});
  }
  if(!list.length||list.length>max)throw new OpsInput343('Plan 1–20 encounters per occurrence.');
  if(JSON.stringify(current)===JSON.stringify(list))throw new OpsInput343('The encounter list is unchanged.');
  return list;
}
function parse(raw:string|null,e:CalendarEvent219,issuer:Row,kind:Record357['kind']){
  if(raw===null)return null;
  let v:Record357;
  try{v=JSON.parse(raw);}catch{throw held();}
  if(!v||v.kind!==kind||v.eventId!==e.id||v.created!==e.created_at||v.revision!==e.revision||v.starts!==e.starts_at||
      v.birth!==issuer.birth||v.generation!==issuer.generation||!Number.isSafeInteger(v.retain)||v.retain<=now()||v.retain>e.retain_until)return null;
  if(!/^[\w-]{22}$/.test(v.nonce)||!Array.isArray(v.bosses)||v.bosses.length>max||
     v.bosses.some(b=>!b||typeof b.name!=='string'||bossName(b.name)!==b.name||!Object.hasOwn(states,b.state)||
       !Number.isSafeInteger(b.at)||(b.state==='planned'?b.at!==0:b.at<e.starts_at||b.at>now()))||
     new Set(v.bosses.map(b=>b.name.toLowerCase())).size!==v.bosses.length)throw held();
  return v;
}
function describe(items:Boss[]){
  return [items.filter(b=>b.state==='down').length+' / '+items.length+' defeated',
    ...items.map((b,i)=>(i+1)+'. '+b.name+' · '+states[b.state]+(b.at?' · <t:'+b.at+':f>':''))];
}
type Row={own:number;raw:string|null;stage:string|null;birth:string;generation:string|null};
export async function bosses357(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
     !communityFeatures(env).has('events')||e.status!=='scheduled'||e.retain_until<=now()||
     !/^[A-Za-z0-9_-]{22}$/.test(e.id))throw held();
  const key=prefix+'board:'+e.id,draft=prefix+'draft:'+await sign(env.COOKIE_SECRET,'boss-preview357',JSON.stringify([a.guild,a.id,a.birth,a.generation]));
  const args=[e.id,e.revision,e.starts_at,e.created_at,e.retain_until,a.id,key,draft] as const;
  const scope=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.created_at=?4 AND e.retain_until=?5
    AND e.retain_until>unixepoch() AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%'
    AND NOT EXISTS (SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    AND ${eventParticipantSql226(env,'e.created_by')}
    AND NOT EXISTS (SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=e.created_by AND j.state<>'complete')`;
  const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.created_by=?6 AS own,u.account_incarnation birth,p.generation,
    (SELECT value FROM site_settings WHERE key=?7 AND updated_by=e.created_by) raw,
    (SELECT value FROM site_settings WHERE key=?8 AND updated_by=?6 AND e.created_by=?6) stage
    FROM community_events e JOIN site_users u ON u.discord_id=e.created_by
    LEFT JOIN privacy_subjects p ON p.subject_id=e.created_by WHERE ${scope}`).bind(...args)]);
  const row=read?.results[0] as Row|undefined;
  if(!row)throw held();
  const {raw,stage}=row,board=parse(raw,e,row,'board'),current=board?.bosses??[];
  const manager=row.own===1&&await guildStaffNow219(env,a);
  const date='Raid · '+discordDate397(e.starts_at);
  if(value==='view'){
    const lines=[date,...(current.length?describe(current):['No encounters recorded for this date.']),
      'Organizer updates for this raid only. Check your actual instance save in WoW.'];
    const actions:NonNullable<OpsView343['actions']>=[];
    if(manager){
      lines.push('Add one boss per line. REPLACE keeps matching results and removes omitted bosses. Changing the event retires this board.');
      if(current.length){
        if(e.starts_at>now())lines.push('Record results once the raid starts.');
        else current.forEach((b,i)=>actions.push({label:'Update '+(i+1)+' · '+b.name,value:'edit:'+board!.nonce+':'+i}));
        actions.push({label:'Review clearing this list',value:'clear:'+board!.nonce});
      }
    }
    return {title,lines,actions,form:manager,jump:['lockouts']};
  }
  if(!manager)throw held();

  // A pending list is private to one actor. Single-boss edits and clear actions
  // instead sign the exact current board and require no draft writes.
  const nonce=randomToken(),expires=Math.min(now()+180,a.deadline,e.retain_until);
  const proof=(data:unknown)=>sign(env.COOKIE_SECRET,'boss-action357',JSON.stringify([a.guild,a.id,a.version,a.birth,a.generation,...args,raw,data]));
  const issue=async(cmd:string,until=expires)=>cmd+':'+until+':'+await proof([cmd,until]);
  if(value.startsWith('edit:')||value.startsWith('clear:')){
    if(!board||!current.length)throw held();
    if(value==='clear:'+board.nonce)return {title,lines:[date,...describe(current),
      'Clear the entire encounter list and results for this date? The instance reset window stays unchanged.'],
      actions:[{label:'Confirm clear',value:await issue('reset')},back]};
    const i=Number(value.split(':')[2]),boss=current[i];
    if(!boss||value!=='edit:'+board.nonce+':'+i||e.starts_at>now())throw held();
    const actions=await Promise.all((Object.keys(states) as State[]).filter(k=>k!==boss.state)
      .map(async k=>({label:'Set '+states[k],value:await issue('mark:'+i+':'+k)})));
    return {title,lines:[date,boss.name+' · '+states[boss.state],'Choose a result to save for this encounter.'],actions:[...actions,back]};
  }

  let next:Boss[],until=expires;
  const preview=value==='form',commit=value.startsWith('save:');
  if(preview)next=plan(current,f);
  else if(commit){
    const proposed=parse(stage,e,row,'draft');
    if(!proposed||value!=='save:'+proposed.nonce||proposed.retain>expires||
       proposed.mac!==await proof([proposed.bosses,proposed.nonce,proposed.retain]))throw held();
    next=proposed.bosses;until=proposed.retain;
  }else{
    const parts=value.split(':'),cmd=parts.slice(0,-2).join(':');
    until=Number(parts.at(-2));
    if(!current.length||!Number.isSafeInteger(until)||until<=now()||until>expires||value!==await issue(cmd,until))throw held();
    if(cmd==='reset')next=[];
    else{
      const i=Number(parts[1]),state=parts[2] as State;
      if(cmd!=='mark:'+i+':'+state||!current[i]||!Object.hasOwn(states,state)||e.starts_at>now())throw held();
      next=current.map((b,n)=>i===n?{...b,state,at:state==='planned'?0:now()}:b);
    }
  }
  const data:Record357={eventId:e.id,revision:e.revision,starts:e.starts_at,created:e.created_at,birth:a.birth,generation:a.generation,
    nonce,bosses:next,kind:preview?'draft':'board',retain:preview?until:e.retain_until};
  if(preview)data.mac=await proof([next,nonce,until]);
  // Compare both values inside the fenced write. A cleared board keeps an
  // empty nonce-bearing record so no initial preview can be replayed. Count
  // any pending drafts too within the 64 x 8 private copy allowance.
  const write=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?9,?10,?6,unixepoch() FROM community_events e WHERE ${scope} AND e.created_by=?6 AND unixepoch()<?11
      AND (SELECT value FROM site_settings WHERE key=?7) IS ?12
      AND (SELECT value FROM site_settings WHERE key=?8) IS ?13
      AND ((?9=?8 AND ?13 IS NOT NULL) OR (?9=?7 AND ?12 IS NOT NULL) OR
        (SELECT COUNT(*) FROM site_settings WHERE updated_by=?6 AND key GLOB 'raid-tools343:boss357:*')<512)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
    WHERE site_settings.updated_by=?6`).bind(...args,preview?draft:key,JSON.stringify(data),until,raw,stage);
  const [written]=await guildActorBatch219(env,a,[write,...(commit?[env.DB.prepare(
    'DELETE FROM site_settings WHERE changes()=1 AND key=? AND value=? AND updated_by=?').bind(draft,stage,a.id)]:[])]);
  if(written?.meta.changes!==1)throw held();
  if(preview){
    const removed=current.filter(b=>!next.some(x=>x.name.toLowerCase()===b.name.toLowerCase()));
    return {title,lines:[date,...describe(next),...(removed.length?['Removed on save · '+removed.map(b=>b.name).join(', ')]:[]),
      'The saved board is visible to guild raid readers. Confirm by <t:'+until+':R>.'],
      actions:[{label:'Save boss list',value:'save:'+nonce},back]};
  }
  return {title,lines:[date,...(next.length?describe(next):['Encounter list cleared for this date.'])],actions:[back],jump:['lockouts']};
}
