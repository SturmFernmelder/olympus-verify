/** Private, read-only organizer report. Filters never assign a seat, notify
 * anyone or expose private answers, contact fields or account identifiers. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {cleanLabel,encodeCsv} from './raid-exports331';
import {communityFeatures} from './community-context';
import {RAID_ROLES,scanLimit,type RaidRole} from './community-directory';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantNameSql226,eventParticipantSql226} from './guild-event-owner226';
import {markerPrefix219,rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {plainDiscordLabel280,safeDiscordText219} from './guild-utilities219';
import {design354,matches354} from './raid-categories354';
import {classes333,specs333,targets333} from './raid-signup-details333';
import {sign,verify} from './site-core';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

const size=10,title='Roster explorer',purpose='raid-explorer348';
const held=()=>new OpsInput343('Open an upcoming guild raid you created. Refresh the explorer if replies, settings or your organizer access changed.');
type Reply={name:string;alias:string|null;status:'yes'|'no'|'tentative';decision:'accepted'|'bench'|'declined'|null;
  role:RaidRole|null;preference?:string|null;cls:string|null;spec:string|null;earlier:number;reserve:number;updated:number};
type Head={capacity:number|null;role_targets:string|null;signup_generation:number};
const signed=(x:Reply)=>!x.earlier&&x.status!=='no';
const accepted=(x:Reply)=>signed(x)&&x.decision==='accepted';
const filters:[string,(x:Reply)=>boolean][]=[
  ['All replies',()=>true],['Current signups',signed],['Accepted seats',accepted],
  ['Waitlisted',x=>signed(x)&&x.decision==='bench'],
  ['Reserve requests',x=>signed(x)&&!!x.reserve],
  ['Needs decision',x=>signed(x)&&x.decision===null],
  ['Declined by organizer',x=>signed(x)&&x.decision==='declined'],
  ['Withdrawn / absent',x=>!x.earlier&&x.status==='no'],
  ['Earlier date',x=>!!x.earlier],
  ['Yes',x=>signed(x)&&x.status==='yes'],['Tentative',x=>signed(x)&&x.status==='tentative'],
  ['Missing role or class',x=>signed(x)&&(!x.role||!x.cls)],
  ...RAID_ROLES.map((role):[string,(x:Reply)=>boolean]=>['Role · '+role,x=>signed(x)&&x.role===role])
];
const sorts:[string,(x:Reply,y:Reply)=>number][]=[
  ['Name',(x,y)=>x.name.localeCompare(y.name)],
  ['Class',(x,y)=>(x.cls??'~').localeCompare(y.cls??'~')],
  ['Role',(x,y)=>(x.role??'~').localeCompare(y.role??'~')],
  ['Oldest reply',(x,y)=>x.updated-y.updated],
  ['Newest reply',(x,y)=>y.updated-x.updated]
];
const label=(s:string)=>safeDiscordText219(plainDiscordLabel280(s,40)
  .replace(/[\[\]\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\d{15,}/g,'…').replace(/https?:\S+/gi,'…').trim(),80)||'Raider';
function describe(x:Reply){
  const name='• '+label(x.name)+' · ';
  if(x.earlier)return name+'Earlier date · reconfirm';
  if(x.status==='no')return name+'Withdrawn / absent';
  const spec=x.cls&&specs333(x.cls)?.some(s=>s.key===x.spec)?'/'+x.spec:'';
  return name+(x.cls??'no class')+spec+' · '+(x.preference==='melee'||x.preference==='ranged'?x.preference:x.role??'no role')+' · '+x.status+
    (x.reserve?' · requested reserve':'')+' · '+(x.decision??'undecided');
}

export async function explorer348(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  const mode=value.split(':')[0]!;
  const page=/^(?:more|csv|json|show):(\d{1,2}):(\d{1,2}):([1-9]\d{0,3}):(\d{10}):([\w-]{43})$/.exec(value);
  const index=page?Number(page[1]):0,sort=page?Number(page[2]):0,n=page?Number(page[3]):1;
  const {dictionary}=await design354(env,a,e);
  const {groups}=dictionary;
  const groupIndex=(x:Reply)=>{
    const i=signed(x)?groups.findIndex(g=>matches354(g,x)):-1;
    return i===-1?groups.length:i;
  };
  const byGroup:[string,(x:Reply,y:Reply)=>number]=['My category order',(x,y)=>groupIndex(x)-groupIndex(y)];
  const baseOrders=groups.length?[...sorts,byGroup]:sorts;
  const orders:typeof sorts=[...baseOrders,
    ['Specialization',(x,y)=>(x.spec??'~').localeCompare(y.spec??'~')],
    ['RSVP',(x,y)=>Number(x.earlier)-Number(y.earlier)||x.status.localeCompare(y.status)],
    ['Seat decision',(x,y)=>(x.decision??'~').localeCompare(y.decision??'~')],
    ['Reserve requests first',(x,y)=>y.reserve-x.reserve],
    ['Role then class',(x,y)=>sorts[2]![1](x,y)||sorts[1]![1](x,y)],
    ['Melee / ranged',(x,y)=>(x.preference??x.role??'~').localeCompare(y.preference??y.role??'~')],
    ['Name descending',(x,y)=>y.name.localeCompare(x.name)]
  ];
  const category=groups[index-filters.length];
  const filter=filters[index]??(category?[category.label,(x:Reply)=>signed(x)&&matches354(category,x)] as const:undefined);
  const order=orders[sort],until=page?Number(page[4]):now()+180;
  if(!filter||!order||!page&&value!=='view'&&value!=='categories'||until<=now()||until>now()+180||
    !validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
    !communityFeatures(env).has('events')||!await guildStaffNow219(env,a))throw held();
  const args=[a.id,e.id,e.revision,e.starts_at] as const;
  const gate=`e.created_by=?1 AND e.id=?2 AND e.revision=?3 AND e.starts_at=?4 AND e.status='scheduled'
    AND e.starts_at>unixepoch() AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%'
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=?1 AND c.verified_at IS NOT NULL AND c.status='member')`;
  const targets=await targets333(env,a,e),limit=scanLimit(env);
  // Match the existing calendar roster's bounded scan and participant fence.
  // A specific character selection must still match that member's verified
  // character. Never infer which character the member intended from their alts.
  const [head,result]=await guildActorBatch219(env,a,[
    env.DB.prepare(`SELECT e.capacity,e.role_targets,e.signup_generation FROM community_events e WHERE ${gate}`).bind(...args),
    env.DB.prepare(`WITH requests AS MATERIALIZED (
      SELECT m.actor,json_extract(m.fields,'$[2]') nonce FROM community_event_changes m
      WHERE m.event_id=?2 AND ${markerPrefix219('rsvp219','m.')}
      GROUP BY m.actor HAVING COUNT(*)=1 AND (json_array_length(m.fields)=3 OR json_array_length(m.fields)=4 AND json_extract(m.fields,'$[3]') IN('tank','healer','melee','ranged')) AND json_extract(m.fields,'$[1]')='bench'
    )
    SELECT CASE WHEN s.character_key IS NULL THEN ${eventParticipantNameSql226(env,'u')}
      ELSE (SELECT c.name FROM characters c WHERE c.name_key=s.character_key AND c.discord_id=s.discord_id) END name,
      CASE WHEN s.character_key IS NOT NULL THEN (SELECT c.name FROM characters c WHERE c.name_key=s.character_key AND c.discord_id=s.discord_id)
        WHEN u.nick IS NOT NULL AND lower(trim(u.nick))<>lower(trim(COALESCE(u.username,''))) THEN u.nick END alias,
      CASE WHEN s.raid_role='damage' THEN ${rsvpPreferenceSql219()} END preference,
      s.status,s.decision,s.raid_role role,d.class_name cls,d.spec,s.rsvp_starts_at<>e.starts_at earlier,
      r.actor IS NOT NULL AND s.status='tentative' reserve,s.updated_at updated
    FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
    JOIN site_users u ON u.discord_id=s.discord_id
    LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
    LEFT JOIN requests r ON r.actor=s.discord_id AND r.nonce=s.write_nonce
    WHERE ${gate} AND ${eventParticipantSql226(env,'s.discord_id')}
      AND EXISTS(SELECT 1 FROM characters c WHERE c.discord_id=s.discord_id AND c.verified_at IS NOT NULL
        AND c.status='member' AND (s.character_key IS NULL OR c.name_key=s.character_key))
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
    ORDER BY s.discord_id LIMIT ?5`).bind(...args,limit+1)
  ]);
  const raid=head?.results[0] as Head|undefined,rows=result?.results as Reply[]|undefined;
  if(!raid||!rows||rows.length>limit)throw held();
  const snapshot=await sign(env.COOKIE_SECRET,purpose,JSON.stringify([...args,a.birth,a.generation,a.version,dictionary,raid,targets,rows]));
  const mac=(f:number,s:number,p:number,m='show')=>[snapshot,f,s,p,until,m].join(':');
  if(page&&!await verify(env.COOKIE_SECRET,purpose,mac(index,sort,n,mode),page[5]!))throw held();
  const counts=filters.map(([,test])=>rows.filter(test).length),seats=rows.filter(accepted);
  if(value==='categories'){
    const actions=await Promise.all(groups.map(async(g,i)=>{
      const f=filters.length+i;
      return {label:g.label+' · '+rows.filter(x=>signed(x)&&matches354(g,x)).length,
        value:['show',f,0,1,until,await sign(env.COOKIE_SECRET,purpose,mac(f,0,1))].join(':')};
    }));
    return {title:dictionary.title||'My categories',lines:['Current signups matching each category. A raider can appear in more than one.'],
      actions:[...actions,{label:'All replies',value:'view'}]};
  }
  const matches=rows.filter(filter[1]).sort((a,b)=>order[1](a,b)||a.name.localeCompare(b.name));
  const pages=Math.max(1,Math.ceil(matches.length/size));
  if(n>pages)throw held();
  const nav=async(label:string,m:string,s=sort,p=n)=>({label,
    value:[m,index,s,p,until,await sign(env.COOKIE_SECRET,purpose,mac(index,s,p,m))].join(':')});
  const summary=filter[0]+' · '+matches.length+' · '+order[0]+' · page '+n+'/'+pages;
  if(mode==='more'){
    const actions=[await nav('Return to roster','show'),await nav('Export CSV','csv'),await nav('Export JSON','json')];
    for(const [i,[name]] of orders.entries())if(i!==sort)actions.push(await nav('Sort · '+name,'show',i,1));
    return {title:'Sort & export',lines:[summary,'Export the current filtered list, one page at a time. Only selected characters or distinct nicknames are included.'],actions};
  }
  if(mode==='csv'||mode==='json'){
    // Never export login handles, notes, IDs, unselected alts or free text.
    const records=matches.slice((n-1)*size,n*size).map(x=>({
      name:cleanLabel(x.alias)||'Name withheld',role:x.preference==='melee'||x.preference==='ranged'?x.preference:x.role&&RAID_ROLES.includes(x.role)?x.role:'',
      class:x.cls&&classes333.some(c=>c===x.cls)?x.cls:'',
      spec:x.cls&&specs333(x.cls)?.some(s=>s.key===x.spec)?x.spec!:'',
      reply:x.status,seat:x.decision??'undecided',reserve:!!x.reserve,earlier:!!x.earlier
    }));
    const copy=mode==='json'?JSON.stringify(records):
      [encodeCsv(['name','role','class','spec','reply','seat','reserve','earlier']),
        ...records.map(r=>encodeCsv(Object.values(r).map(String)))].join('\r\n');
    const actions=[await nav('Return to roster','show'),await nav('Sort & export','more')];
    if(n>1)actions.push(await nav('Previous export page',mode,sort,n-1));
    if(n<pages)actions.push(await nav('Next export page',mode,sort,n+1));
    return {title:'Private roster · '+mode.toUpperCase(),lines:[summary],copy,actions};
  }
  const roles=raid.role_targets?JSON.parse(raid.role_targets):{};
  const composition=RAID_ROLES.map(role=>{
    const count=seats.filter(x=>x.role===role).length,target=roles[role];
    return role+' '+count+(Number.isSafeInteger(target)?'/'+target+' ('+Math.max(0,target-count)+' needed)':'');
  });
  const mix=classes333.map(cls=>[cls,seats.filter(x=>x.cls===cls).length] as const).filter(([,n])=>n).map(([c,n])=>c+' '+n);
  const gaps=targets.map(t=>{
    const count=seats.filter(x=>x.cls===t.cls&&(!t.spec||t.spec===x.spec)).length;
    return count<t.seats?t.cls+(t.spec?'/'+t.spec:'')+' +'+(t.seats-count):null;
  }).filter(Boolean);
  const lines=[
    seats.length+' accepted · '+(raid.capacity===null?'no capacity set':Math.max(0,raid.capacity-seats.length)+' open of '+raid.capacity)+
      ' · '+counts[3]+' waitlisted · '+counts[4]+' reserve requests',
    'Accepted roles · '+composition.join(' · ')+' · unspecified '+seats.filter(x=>!x.role).length,
    'Accepted classes · '+[...mix,'unspecified '+seats.filter(x=>!x.cls).length].join(' · '),
    ...(targets.length?['Class targets still needed · '+(gaps.join(' · ')||'none')]:[]),
    'Verified replies only. Targets guide composition. Reserve requests can overlap the waitlist. Use Missing replies to compare another raid.',
    filter[0]+' · '+matches.length+' · '+order[0]+' · page '+n+'/'+pages,
    ...matches.slice((n-1)*size,n*size).map(x=>{
      const group=groups[groupIndex(x)];
      return describe(x)+(group?' · '+group.label:'');
    })
  ];
  if(!matches.length)lines.push('No matching replies.');
  const choices:[string,number,number,number][]=[];
  if(n>1)choices.push(['Previous page',index,sort,n-1]);
  if(n<pages)choices.push(['Next page',index,sort,n+1]);
  filters.forEach(([name],i)=>{if(i!==index)choices.push([name+' ('+counts[i]+')',i,sort,1]);});
  baseOrders.forEach(([name],i)=>{if(i!==sort)choices.push(['Sort · '+name,index,i,1]);});
  const actions=await Promise.all(choices.map(async([label,f,s,p])=>({label,
    value:['show',f,s,p,until,await sign(env.COOKIE_SECRET,purpose,mac(f,s,p))].join(':')})));
  actions.push(await nav('Sort & export','more'));
  if(groups.length)actions.push({label:'My categories',value:'categories'});
  return {title:dictionary.title||title,lines,actions};
}
