import {discordDate397} from './raid-server-time394';
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {communityFeatures,qualifiesSql,randomToken} from './community-context';
import {snow343,resourceRead} from './raid-resources343-provider';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {sign,verify} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const drawForm345:OpsForm343={title:'Roll privately',fields:[
  ['dice','Try 2d6+3, draw 15 or voice 2',24,true]
]};
const title='Dice & seat draw';
const held=()=>new OpsInput343('Reopen Dice & seat draw to check the current raid, eligible seats and your access.');
const badDice=()=>new OpsInput343('Use 1–20 dice with 2–1,000,000 sides. Keep up to the number rolled and add or subtract up to 1,000,000.');
const back={label:'Back to dice and draws',value:'view'};

// Reuse the private tool's bounded rejection sampler, including for each
// shrinking pool. A private expression never enters a recorded d100 round.
async function roll(count:number,sides:number):Promise<number[]>{
  // Keep the browser-shared module out of unrelated verification startup.
  const {calculateRaidTool341}=await import('../public/static/raid-utilities341.js');
  try{
    const r=calculateRaidTool341('dice',{count:String(count),sides:String(sides)},now());
    if('values' in r)return r.values;
  }catch{/* Return only the input guidance. */}
  throw badDice();
}
async function personal(text:string):Promise<OpsView343>{
  const m=/^([1-9]\d?)?d([1-9]\d{0,6})(?:k([hl])([1-9]\d?))?([+-](?:0|[1-9]\d{0,6}))?$/i.exec(text);
  if(!m)throw badDice();
  const count=Number(m[1]??1),keep=Number(m[4]??count),offset=Number(m[5]??0);
  if(keep>count||Math.abs(offset)>1_000_000)throw badDice();
  const values=await roll(count,Number(m[2]));
  const picked=m[3]?[...values].sort(m[3].toLowerCase()==='h'?(a,b)=>b-a:(a,b)=>a-b).slice(0,keep):values;
  const total=picked.reduce((sum,v)=>sum+v,offset);
  const lines=[text+' · total '+total,'Rolled '+values.join(', ')];
  if(m[3])lines.push('Kept '+picked.join(', '));
  lines.push('Private result only. No d100 round or seat draw was recorded.');
  return {title,lines,form:true,actions:[back]};
}

type Seat=[string,string,string|null,string];
type Record345={at:number;retain:number;receipt:string;picks:number[];voiceCount?:number;seal:string};
// This ordered snapshot stays in the request. Include account incarnations and
// privacy generations so a recycled account cannot inherit a previous result.
const pool=(env:Env)=>`(SELECT json_group_array(json_array(id,birth,generation,label)) FROM (
  SELECT s.discord_id id,u.account_incarnation birth,p.generation,${eventParticipantNameSql226(env,'u')} label
  FROM community_event_signups s JOIN site_users u ON u.discord_id=s.discord_id
  LEFT JOIN privacy_subjects p ON p.subject_id=s.discord_id
  WHERE s.event_id=e.id AND s.status='yes' AND s.decision='accepted' AND s.rsvp_starts_at=e.starts_at
    AND ${eventParticipantSql226(env,'s.discord_id')}
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
  ORDER BY s.discord_id LIMIT 101))`;
const scope=`e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.retain_until=?4 AND e.retain_until>unixepoch()
  AND e.status='scheduled' AND e.op_id NOT LIKE 'team316:%'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const label=(name:string)=>safeDiscordText219(plainDiscordLabel280(name,64).replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' '),128).trim()||'Member';

// Stay in the organizer's room. Only the final count and picked seat
// offsets are sealed, never a list of channels or voice participation.
async function voicePool355(env:Env,actor:string,seats:Seat[]){
  const unavailable=()=>new OpsInput343('Join an Olympus Forever voice channel. Check that Olympus Verify can see the channel and retry the preview.');
  async function room(id:string){
    if(!snow343(id))throw unavailable();
    const r=await resourceRead(env,'/guilds/'+OLYMPUS_FOREVER_ID+'/voice-states/'+id).catch(()=>{throw unavailable();});
    if(r.status===404&&r.value===10065)return null;
    const v=r.value as {guild_id?:string;user_id?:string;channel_id?:string}|null;
    if(r.status!==200||v?.guild_id!==OLYMPUS_FOREVER_ID||v.user_id!==id||!snow343(v.channel_id))throw unavailable();
    return v.channel_id;
  }
  const channel=await room(actor);
  if(!channel)throw unavailable();
  const indices:number[]=[];
  for(let i=0;i<seats.length;i+=4){
    const batch=await Promise.all(seats.slice(i,i+4).map(([id])=>id===actor?channel:room(id)));
    batch.forEach((c,j)=>{if(c===channel)indices.push(i+j);});
  }
  if(await room(actor)!==channel)throw unavailable();
  return {channel,indices};
}

export async function draw345(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  const selected=/^r([2-9]):(.+)$/.exec(value);
  const round=Number(selected?.[1]??1);
  const response=await drawRound403(env,a,e,selected?.[2]??value,fields,round);
  if(!selected)return response;
  return {...response,title:title+' · Draw '+round,form:false,actions:[
    ...(response.actions??[]).map(op=>({...op,value:'r'+round+':'+op.value})),
    {label:'All draws',value:'view'}]};
}
async function drawRound403(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>,round:number):Promise<OpsView343>{
  if(!validForeverInstall(env)||destination(env)?.guild!==OLYMPUS_FOREVER_ID||a.guild!==OLYMPUS_FOREVER_ID||
     !communityFeatures(env).has('events')||!/^[A-Za-z0-9_-]{22}$/.test(e.id))throw held();
  const args=[e.id,e.revision,e.starts_at,e.retain_until] as const;
  const lines=['Roll privately with 1–20 dice of 2–1,000,000 sides. Try 2d6+3, 4d6kh3 to keep the highest three or 2d20kl1 to keep the lowest.',
    'For a recorded d100, use the raid’s roll rounds.'];
  const request=value==='form'?/^(draw|voice) ([1-9]\d?|100)$/i.exec(fields.dice??''):null;
  if(request)value=(request[1].toLowerCase()==='voice'?'voice:':'pick:')+request[2];
  const manager=value==='form'?null:await retainedRaidOrganizer331(env,a,e,7);
  if(!manager){
    if(round!==1)throw held();
    const [allowed]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT 1 FROM community_events e WHERE ${scope}`).bind(...args)]);
    if(!allowed?.results.length)throw held();
    if(value==='form')return personal(fields.dice);
    if(value!=='view')throw held();
    return {title,lines,form:true};
  }

  const first='raid-tools343:draw:'+e.id+':'+e.starts_at;
  const key=round===1?first:first+':r'+round;
  const argsWithManager=[...args,a.id,key,...manager.values];
  const where=`${scope} AND ${qualifiesSql('?5')} AND (${manager.sql})`;
  const [read]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${pool(env)} seats,e.ends_at ends,
    (SELECT value FROM site_settings WHERE key=substr(?6,1,length(?6)-3) AND updated_by IS NULL) anchor,
    (SELECT value FROM site_settings WHERE key=?6) prior FROM community_events e WHERE ${where}`).bind(...argsWithManager)]);
  const row=read?.results[0] as {seats:string;ends:number;prior:string|null;anchor:string|null}|undefined;
  if(!row)throw held();
  const seats:Seat[]=JSON.parse(row.seats),n=seats.length;
  const identities=seats.map(([id,birth,generation])=>[id,birth,generation]);
  const evidence=(r:Omit<Record345,'seal'>,receiptKey=key)=>JSON.stringify([receiptKey,r.at,r.retain,r.receipt,r.picks,identities,...(r.voiceCount===undefined?[]:[r.voiceCount])]);
  // Slot one remains immutable. Extra slots cannot bypass a changed or
  // damaged primary drawing, or overwrite earlier results.
  if(round!==1){
    if(!row.anchor)throw held();
    let anchor:Record345;
    try{anchor=JSON.parse(row.anchor);}catch{throw held();}
    if(!anchor||!await verify(env.COOKIE_SECRET,'raid-draw345',evidence(anchor,first),anchor.seal))throw held();
  }
  if(row.prior!==null){
    const page=/^result:([1-9])$/.exec(value);
    if(value!=='view'&&!page)throw held();
    let r:Record345;
    try{r=JSON.parse(row.prior);}catch{throw held();}
    if(!r||!Array.isArray(r.picks)||!r.picks.length||r.picks.length>100||new Set(r.picks).size!==r.picks.length||
       !r.picks.every(i=>Number.isInteger(i)&&i>=0&&i<n)||!await verify(env.COOKIE_SECRET,'raid-draw345',evidence(r),r.seal))
      return {title,lines:[...lines,'A draw exists but its receipt or eligible roster changed. Results are withheld. No redraw is available.'],form:true};
    const part=Number(page?.[1]??0),offset=part*16;
    if(offset>=r.picks.length)throw held();
    lines.push('Organizer draw · '+(r.voiceCount===undefined?n:r.voiceCount+' in voice of '+n)+' eligible accepted Yes seats · <t:'+r.at+':F>','Receipt '+r.receipt,
      ...r.picks.slice(offset,offset+16).map((i,j)=>(offset+j+1)+'. '+label(seats[i][3])+' · pool position '+(i+1)),
      'Draw '+round+' of 9 · Each draw keeps a separate receipt. No seats or rewards were changed.');
    const actions=[];
    if(part)actions.push({label:'First picks',value:'view'});
    if(offset+16<r.picks.length)actions.push({label:'Next picks',value:'result:'+(part+1)});
    if(round===1)for(let i=2;i<=9;i++)actions.push({label:'Open draw '+i,value:'r'+i+':view'});
    return {title,lines,form:true,actions};
  }
  if(n<1||n>100||row.ends<=now()){
    if(value!=='view')throw held();
    return {title,lines:[...lines,'A draw needs 1–100 eligible accepted Yes seats and must occur before the raid ends.'],form:true};
  }
  if(value==='view'){
    lines.push('Organizer draw · '+n+' eligible accepted Yes seats for this start. Preview without replacement. In Roll privately enter draw 15 for a custom size, or voice 2 to draw from accepted seats in your current Forever voice channel. Join the channel first.');
    const actions=Array.from({length:Math.min(10,n)},(_,i)=>({
      label:'Preview '+(i+1)+(i?' picks':' pick'),value:'pick:'+(i+1)}));
    if(round!==1){
      lines.pop();
      lines.push('Additional independent draw · '+n+' eligible accepted seats. Prior winners can appear again. Each slot can be used only once.');
      for(let i=1;i<=Math.min(10,n);i++)actions.push({label:'Preview in voice · '+i,value:'voice:'+i});
      if(n>10)actions.push({label:'Shuffle all '+n+' seats',value:'pick:'+n});
    }
    return {title,lines,form:true,actions};
  }
  const m=/^(?:pick|voice):([1-9]\d?|100)(?::(\d{10}):([A-Za-z0-9_-]{43}))?$/.exec(value);
  if(!m||Number(m[1])>n)throw held();
  const size=Number(m[1]),until=m[2]?Number(m[2]):Math.min(now()+180,a.deadline);
  if(until<=now()||until>now()+180)throw held();
  const voice=value.startsWith('voice:')?await voicePool355(env,a.id,seats):null;
  const indices=voice?.indices??seats.map((_,i)=>i);
  if(size>indices.length)throw new OpsInput343('Only '+indices.length+' accepted Yes seats are in your voice channel. Choose a smaller draw after everyone joins.');
  const consent=JSON.stringify([a.id,a.birth,a.version,a.generation,...args,key,size,until,identities,voice]);
  if(!m[2])return {title,lines:[
    'Pick '+size+' from '+indices.length+' eligible accepted Yes seats'+(voice?' in your voice channel':'')+' for '+discordDate397(e.starts_at)+' in random order without replacement.',
    'This permanently fills draw '+round+' of 9. Only organizers see the result. A change to the eligible roster hides the names.',
    'No signup, loot, points or permissions change. Nobody will be contacted.'],
    actions:[{label:'Confirm seat draw',value:value+':'+until+':'+await sign(env.COOKIE_SECRET,'raid-draw-consent345',consent)},back]};
  if(!await verify(env.COOKIE_SECRET,'raid-draw-consent345',consent,m[3]))throw held();

  const voiceCount=voice?.indices.length,picks:number[]=[];
  while(picks.length<size)picks.push(indices.splice(indices.length===1?0:(await roll(1,indices.length))[0]-1,1)[0]);
  const data={at:now(),retain:e.retain_until,receipt:randomToken(),picks,voiceCount};
  const saved=JSON.stringify({...data,seal:await sign(env.COOKIE_SECRET,'raid-draw345',evidence(data))});
  // Compare the exact current roster again inside the one-shot insert. A
  // racing confirmation or a lost reply can only reopen the saved result.
  // Discord authority may change during a multi-batch voice read.
  const current=voice?await retainedRaidOrganizer331(env,a,e,7):manager;
  if(!current)throw held();
  const values=[...args,a.id,key,...current.values],k=values.length;
  const stillEligible=`${scope} AND ${qualifiesSql('?5')} AND (${current.sql})`;
  const [write]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?6,?${k+1},unixepoch() FROM community_events e WHERE ${stillEligible} AND e.ends_at>unixepoch()
      AND unixepoch()<?${k+2} AND ${pool(env)}=?${k+3}
      AND (?${k+4} IS NULL OR EXISTS(SELECT 1 FROM site_settings WHERE key=substr(?6,1,length(?6)-3) AND updated_by IS NULL AND value=?${k+4})) ON CONFLICT(key) DO NOTHING`)
    .bind(...values,saved,until,row.seats,round===1?null:row.anchor)]);
  if(write?.meta.changes!==1)throw held();
  return drawRound403(env,a,e,'view',{},round);
}
