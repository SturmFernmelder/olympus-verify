import {discordDate397} from './raid-server-time394';
/** Build .356. Forever groups delegate a fixed set of preparation tasks.
 * They are never an organizer proof and never change Discord permissions.
 * Only role IDs and anonymous task state survive a request. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {discordCommandOwner225} from './discord-command-owner225';
import {OLYMPUS_FOREVER_ID as guild,holdsForeverQuarantine338,validForeverInstall} from './forever-discord';
import {foreverMember343,sourceAccess343,resourceRead,snow343} from './raid-resources343-provider';
import {qualifiesSql,randomToken} from './community-context';
import {now} from './db';
import {sign} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const policy='raid-groups356:forever',draft='raid-tools343:group-review356',board='raid-tools343:prep356:';
const keys=['raiders','assistants','managers'] as const;
const labels={raiders:'Raiders',assistants:'Assistants',managers:'Managers'};
type Roles=Record<typeof keys[number],string[]>;
const empty:Roles={raiders:[],assistants:[],managers:[]};
const idsOf=(v:Roles)=>keys.flatMap(k=>v[k]);
const stale=()=>new OpsInput343('Reopen raid permissions to check the current groups, date and preparation status.');
const unavailable=()=>new OpsInput343('Could not confirm your guild access and Forever roles. Check your memberships and try again.');
const limits='These groups only share preparation tasks. Scheduling, signups, roster decisions, attendance, posts and Discord permissions stay unchanged.';
const duties=[
  'Raiders can mark shared supplies ready. Assistants can also coordinate assembly and reopen tasks.',
  'Managers can also set priorities, confirm the tactical plan and sign off. Existing organizers retain every preparation control.'
];
export const groupForm356:OpsForm343={title:'Review permission groups',fields:[
  ['raiders','Raider role IDs · blank keeps, off clears',130,false],
  ['assistants','Assistant IDs · blank keeps, off clears',130,false],
  ['managers','Manager IDs · blank keeps, off clears',130,false]
]};

// A role must exist in this guild on both review and confirmation. Never
// authenticate by display name or accept an integration or temporary seat.
async function inventory(env:Env){
  const result=await resourceRead(env,'/guilds/'+guild);
  const server=result.value as {id?:string;roles?:unknown[]}|null;
  if(result.status!==200||server?.id!==guild||!Array.isArray(server.roles)||server.roles.length>250)throw unavailable();
  const seen=new Set<string>(),names=new Map<string,string>();
  for(const row of server.roles){
    const role=row as {id?:string;managed?:boolean;name?:string;position?:number;tags?:unknown}|null;
    if(!role||!snow343(role.id)||seen.has(role.id))throw unavailable();
    seen.add(role.id);
    if(role.id!==guild&&!holdsForeverQuarantine338([role.id])&&role.managed===false&&role.tags==null&&
       typeof role.position==='number'&&Number.isSafeInteger(role.position)&&role.position>0&&typeof role.name==='string'&&role.name.trim()&&
       role.name.length<=200&&!role.name.startsWith('Olympus raid '))names.set(role.id,role.name);
  }
  if(!seen.has(guild))throw unavailable();
  return names;
}
function checked(v:Roles){
  if(!v||typeof v!=='object'||Object.keys(v).length!==keys.length)throw stale();
  const used=new Set<string>();
  for(const k of keys){
    if(!Array.isArray(v?.[k])||v[k].length>6)throw new OpsInput343('Choose up to six IDs per group.');
    for(const id of v[k]){
      if(!snow343(id)||id===guild||holdsForeverQuarantine338([id])||used.has(id))
        throw new OpsInput343('Use different Forever role IDs for each group. Everyone and quarantine roles are unavailable.');
      used.add(id);
    }
  }
  return v;
}
function parse(raw:string|null){
  try{return JSON.parse(raw??'null');}catch{throw stale();}
}
function roleText(names:Map<string,string>,id:string){
  // Strip control characters, mentions, link delimiters and Markdown.
  const name=names.get(id)?.replace(/[^\p{L}\p{M}\p{N} -]/gu,' ').trim();
  return (name?Array.from(name).slice(0,24).join(''):names.has(id)?'Role':'Unavailable')+' ('+id+')';
}

// A renamed seat role may still be active or held for cleanup. Consult
// those receipts by role ID before offering it and inside each grant write.
const temporary=`SELECT CASE WHEN json_valid(value) THEN json_extract(value,'$.role') END AS seat_role
  FROM site_settings WHERE key GLOB 'raid-resources343:*'`;

/** Use the same event, account, organizer and settings predicates when
 * displaying and committing. Only the board accepts delegated controls. */
async function open(env:Env,a:GuildActor219,e:CalendarEvent219,settings:boolean){
  if(!validForeverInstall(env)||a.guild!==guild||settings&&!discordCommandOwner225(env,a.id,env.GUILD_ID))throw stale();
  const [manager,member,source,names]=await Promise.all([
    retainedRaidOrganizer331(env,a,e,6),foreverMember343(env,a.id),sourceAccess343(env,a.id),inventory(env)
  ]).catch(()=>{throw unavailable();});
  if(!member?.ok||!source)throw unavailable();
  if(settings&&(!manager||!await guildStaffNow219(env,a)))throw stale();
  const slot=settings?draft:board+e.id;
  const event={starts:e.starts_at,retain:e.retain_until,slot,policy};
  const gate=`e.id=?1 AND e.revision=?2 AND e.starts_at=json_extract(?3,'$.starts')
    AND e.retain_until=json_extract(?3,'$.retain') AND e.retain_until>unixepoch()
    AND e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    AND ${qualifiesSql('?5')} AND (${manager?.sql??'1'})
    AND EXISTS(SELECT 1 FROM characters WHERE discord_id=?5 AND status='member' AND verified_at IS NOT NULL)
    AND NOT EXISTS(SELECT 1 FROM site_settings WHERE key IN (json_extract(?3,'$.slot'),json_extract(?3,'$.policy')) AND updated_by IS NOT NULL)`;
  const keyValue=(key:'slot'|'policy')=>`(SELECT value FROM site_settings WHERE key=json_extract(?3,'$.${key}'))`;
  const active="e.status='scheduled' AND e.starts_at>unixepoch()";
  const [result,reserved]=await guildActorBatch219(env,a,[
    env.DB.prepare(`SELECT ${keyValue('policy')} raw,(SELECT value FROM site_settings WHERE key=?4) local,
      ${active} active FROM community_events e WHERE ${gate}`)
      .bind(e.id,e.revision,JSON.stringify(event),slot,a.id,...(manager?.values??[])),
    env.DB.prepare(`SELECT DISTINCT seat_role FROM (${temporary}) WHERE seat_role IN (SELECT value FROM json_each(?1))`)
      .bind(JSON.stringify([...names.keys()]))
  ]);
  for(const r of reserved.results as {seat_role:string}[])names.delete(r.seat_role);
  const row=result.results[0] as {raw:string|null;local:string|null;active:number}|undefined;
  if(!row)throw stale();
  const stored=parse(row.raw);
  if(row.raw!==null&&!/^[\w-]{22}$/.test(stored?.revision))throw stale();
  const roles=checked(row.raw===null?empty:stored.roles);
  const identity=[guild,a.id,a.version,a.birth,a.generation,e.id,e.revision,event,row.raw];
  async function write(key:string,next:object,until:number,grants:string[]=[]){
    const args=JSON.stringify({...event,key,raw:row!.raw,local:row!.local,until,grants});
    const [changed]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
      SELECT json_extract(?3,'$.key'),?4,unixepoch() FROM community_events e
      WHERE ${gate} AND ${active} AND json_extract(?3,'$.until')>unixepoch()
        AND NOT EXISTS(SELECT 1 FROM (${temporary}) WHERE seat_role IN (SELECT value FROM json_each(?3,'$.grants')))
        AND ${keyValue('policy')} IS json_extract(?3,'$.raw') AND ${keyValue('slot')} IS json_extract(?3,'$.local')
      ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by IS NULL`)
      .bind(e.id,e.revision,args,JSON.stringify(next),a.id,...(manager?.values??[]))]);
    if(changed.meta.changes!==1)throw stale();
  }
  return {roles,names,held:member.roles,organizer:!!manager,identity,write,local:row.local,active:!!row.active};
}

export async function groupSettings356(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
  const {roles,names,identity,write,local,active}=await open(env,a,e,true);
  const title='Forever permission groups',back={label:'Back to permission groups',value:'view'};
  const describe=(v:Roles)=>keys.map(k=>labels[k]+' · '+(v[k].map(id=>roleText(names,id)).join(', ')||'off'));
  if(!active)return {title,lines:[...describe(roles),'Choose an upcoming raid to change these server-wide settings.']};
  if(value==='view')return {title,form:true,jump:['groups'],lines:[...describe(roles),...duties,limits,
    'Each list accepts up to six comma-separated Forever role IDs. A blank keeps its list. Type off to clear one. Changes apply across upcoming guild raids.'],
    actions:[{label:'Browse eligible Forever roles',value:'roles:0'},
      ...keys.map(k=>({label:'Review reset · '+labels[k],value:'reset:'+k})),{label:'Review reset · all groups',value:'reset:all'}]};
  if(/^roles:\d{1,2}$/.test(value)){
    const page=Number(value.split(':')[1]),start=page*12,ids=[...names.keys()];
    if(page&&start>=ids.length)throw stale();
    return {title,form:true,lines:['Eligible Forever roles · page '+(page+1)+' of '+Math.max(1,Math.ceil(ids.length/12)),
      ...ids.slice(start,start+12).map(id=>roleText(names,id)),ids.length?'Enter IDs in the group form.':'No eligible roles found.'],
      actions:[...(page?[{label:'Previous roles',value:'roles:'+(page-1)}]:[]),
        ...(start+12<ids.length?[{label:'More roles',value:'roles:'+(page+1)}]:[]),back]};
  }
  const proof=(next:Roles,nonce:string,retain:number)=>{
    const ids=idsOf(next);
    if(ids.some(id=>!names.has(id)))throw new OpsInput343('Choose current roles from Browse eligible Forever roles. Clear any unavailable entries.');
    return sign(env.COOKIE_SECRET,'raid-groups356',JSON.stringify([identity,next,ids.map(id=>names.get(id)),nonce,retain]));
  };
  if(value==='form'||value.startsWith('reset:')){
    const reset=keys.find(k=>value==='reset:'+k);
    if(!reset&&value!=='reset:all'&&value!=='form')throw stale();
    const next={...roles};
    for(const k of keys){
      if(value==='reset:all'||reset===k||f[k]==='off')next[k]=[];
      else if(f[k])next[k]=f[k].split(/[,\s]+/);
    }
    checked(next);
    const nonce=randomToken(),retain=Math.min(now()+180,a.deadline);
    await write(draft,{next,nonce,retain,mac:await proof(next,nonce,retain)},retain,idsOf(next));
    return {title,lines:['Current groups',...describe(roles),'Proposed groups for all upcoming guild raids',...describe(next),...duties,limits],
      actions:[{label:'Apply permission groups',value:'save:'+nonce},{label:'Discard review',value:'cancel:'+nonce}]};
  }
  const review=parse(local);
  if(!review||review.retain<=now()||!['save:'+review.nonce,'cancel:'+review.nonce].includes(value)||
     review.mac!==await proof(checked(review.next),review.nonce,review.retain))throw stale();
  if(value.startsWith('cancel:')){
    await write(draft,{retain:0},review.retain);
    return {title,lines:['Review discarded. Permission groups are unchanged.'],actions:[back]};
  }
  await write(policy,{roles:review.next,revision:randomToken()},review.retain,idsOf(review.next));
  return {title,lines:['Saved for all upcoming guild raids.',...describe(review.next),limits],actions:[back],jump:['groups']};
}

const steps=[
  {name:'Flasks and potions stocked',level:1},
  {name:'Raid food stocked',level:1},
  {name:'Repair supplies packed',level:1},
  {name:'Summon team arranged',level:2},
  {name:'Voice check arranged',level:2},
  {name:'Interrupt and cooldown plan agreed',level:3}
];
type Prep={done:boolean[];priority:number|null;approved:boolean};
function checklist(local:string|null,e:CalendarEvent219):Prep{
  const v=parse(local);
  // An edit or reschedule starts a fresh checklist. Never carry a sign-off
  // over to the next version, even if it has the same start time.
  if(!v||v.revision!==e.revision||v.starts!==e.starts_at||v.retain!==e.retain_until)
    return {done:steps.map(()=>false),priority:null,approved:false};
  const p:Prep=v.prep;
  if(!Array.isArray(p?.done)||p.done.length!==steps.length||p.done.some(d=>typeof d!=='boolean')||
     typeof p.approved!=='boolean'||p.approved&&!p.done.every(Boolean)||
     p.priority!==null&&(!Number.isInteger(p.priority)||!steps[p.priority]||p.done[p.priority]))throw stale();
  return p;
}
function choices(p:Prep,level:number){
  const options:{label:string;next:Prep}[]=[];
  if(!p.approved){
    steps.forEach(({name,level:required},i)=>{
      const done=p.done[i];
      if(level>=required&&(!done||level>=2))options.push({
        label:(done?'Reopen · ':'Mark ready · ')+name,
        next:{...p,done:p.done.map((v,n)=>i===n?!v:v),priority:p.priority===i?null:p.priority}
      });
      if(!done&&level>=3&&p.priority!==i)options.push({label:'Prioritize · '+name,next:{...p,priority:i}});
    });
    if(level>=3&&p.priority!==null)options.push({label:'Clear priority',next:{...p,priority:null}});
  }
  if(level>=3&&p.done.every(Boolean))options.push({label:p.approved?'Reopen preparation':'Sign off preparation',next:{...p,approved:!p.approved}});
  return options;
}
export async function groups356(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  const {roles,names,held,organizer,identity,write,local,active}=await open(env,a,e,false);
  const grants=idsOf(roles).filter(id=>names.has(id)&&held.includes(id));
  const matches=keys.filter(k=>roles[k].some(id=>grants.includes(id)));
  const level=organizer?3:Math.max(0,...matches.map(k=>keys.indexOf(k)+1));
  const title='My raid permissions & prep';
  const access=['My Forever groups · '+(matches.map(k=>labels[k]).join(', ')||'none'),
    'Preparation access · '+(organizer?'Event organizer':level?labels[keys[level-1]]:'No delegated tasks')];
  if(!active||!level){
    if(value!=='view')throw stale();
    return {title,lines:[...access,...duties,limits,...(active?[]:['Preparation is available before a scheduled raid starts.'])]};
  }
  const prep=checklist(local,e),actions=choices(prep,level);
  const summary=(p:Prep)=>[
    ...access,...duties,'Shared checklist · '+discordDate397(e.starts_at)+' · '+p.done.filter(Boolean).length+' of '+steps.length+' ready',
    ...steps.map((s,i)=>(p.done[i]?'Ready':p.priority===i?'Priority':'Open')+' · '+s.name),
    p.approved?'Signed off. A manager or organizer can reopen preparation.':
      p.done.every(Boolean)?'Waiting for manager or organizer sign-off.':'Check each task with the group before marking it ready.',
    'Only the task status is shared. Editing the raid resets these checks.',limits
  ];
  // The actor's current role level determines the transitions on every
  // request. Even another allowed transition cannot reuse a stale control.
  const action=async(i:number,until:number)=>i+':'+until+':'+await sign(env.COOKIE_SECRET,'raid-prep356',
    JSON.stringify([identity,local,organizer,matches,i,actions[i]?.next,until]));
  if(value==='view'){
    const until=Math.min(now()+180,a.deadline,e.starts_at);
    return {title,lines:summary(prep),actions:[...await Promise.all(actions.map(async({label},i)=>({label,value:await action(i,until)}))),
      {label:'Refresh preparation',value:'view'}]};
  }
  const [i,until]=value.split(':').map(Number);
  if(!Number.isInteger(i)||!actions[i]||!Number.isSafeInteger(until)||until<=now()||value!==await action(i,until))throw stale();
  const {next,label}=actions[i];
  await write(board+e.id,{prep:next,starts:e.starts_at,revision:e.revision,retain:e.retain_until,nonce:randomToken()},until,organizer?[]:grants);
  return {title,lines:['Saved · '+label,...summary(next)],actions:[{label:'Continue preparation',value:'view'}]};
}
