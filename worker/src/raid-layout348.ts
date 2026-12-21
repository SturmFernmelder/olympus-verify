import {rsvpPreferenceSql219} from './guild-calendar-metadata219';
import {seatMeter403} from './raid-templates403';
import {discordDate397} from './raid-server-time394';
/** A private, per-raid card. A share code is presentation data only. It
 * cannot name a raid, authorize a write or modify a public Discord post. */
import {design354,matches354,type dictionary354} from './raid-categories354';
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {communityFeatures,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantSql226,eventParticipantNameSql226} from './guild-event-owner226';
import {APPLICATION_SPECS_219} from './application-specs219';
import {plainDiscordLabel280} from './guild-utilities219';
import {sign,verify} from './site-core';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

export const layoutForm348:OpsForm343={title:'Customize or import a raid card',fields:[
  ['code','Layout code (blank uses saved card)',32,false],
  ['order','Line order, e.g. DCSRK (blank keeps it)',11,false],
  ['color','Accent, e.g. #D9A84C (blank keeps it)',7,false],
  ['style','Text style, full or short (blank keeps it)',5,false]
]};
const title='Raid card designer',purpose='raid-card348';
const stale=()=>new OpsInput343('Reopen this guild raid as the original organizer and review the current card.');
const invalid=()=>new OpsInput343('Use an Olympus OLY1 layout code, a six-digit hex color and a unique sequence of D, T, L, C, S, R, K, G, B, O or P.');
const lines={D:'Date',T:'Countdown',L:'Organizer',C:'RSVP counters',S:'Seats',R:'Roles',K:'Classes',G:'My categories',B:'Waitlist',O:'Still to confirm',P:'Seat progress'};
type Key=keyof typeof lines;
type Layout={order:string;color:string;short:boolean;named:boolean};
const encode=(p:Layout)=>['OLY1',p.order,p.color,(p.short?'S':'F')+(p.named?'Y':'N')].join('-');
const standard='OLY1-DTLCSRK-D9A84C-FY';
function decode(code:string):Layout{
  const m=/^OLY1-([DTLCSRKGBOP]{1,11})-([0-9A-F]{6})-([SF])([YN])$/.exec(code);
  if(!m||new Set(m[1]).size!==m[1]!.length)throw invalid();
  return {order:m[1]!,color:m[2]!,short:m[3]==='S',named:m[4]==='Y'};
}
function edit(f:Record<string,string>,saved:string){
  const p=decode(f.code?.toUpperCase()||saved);
  if(f.order)p.order=f.order.toUpperCase();
  if(f.color)p.color=f.color.replace(/^#/,'').toUpperCase();
  if(f.style){
    if(!/^(full|short)$/i.test(f.style))throw new OpsInput343('Use full or short for the text style.');
    p.short=f.style.toLowerCase()==='short';
  }
  return decode(encode(p));
}

type Seat=[string,string|null,string|null,string|null,string|null,string|null];
type Source={name:string;leader:string;starts:number;minutes:number;capacity:number|null;seats:string;raw:string|null};
const scope=`e.id=?1 AND e.revision=?2 AND e.created_by=?3 AND e.retain_until=?4
  AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled'
  AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
function label(input:string,fallback:string){
  return plainDiscordLabel280(input,80).replace(/[^\p{L}\p{N}\p{M} /'’():+\-–—]/gu,' ').replace(/\s+/g,' ').trim()||fallback;
}
function composition(confirmed:Seat[],index:2|3,values:string[]){
  const parts=[];
  let rest=confirmed.length;
  for(const v of values){
    const n=confirmed.filter(s=>s[index]===v).length;
    if(n){parts.push(v[0]!.toUpperCase()+v.slice(1)+' '+n);rest-=n;}
  }
  if(rest)parts.push('Unspecified '+rest);
  return parts.join(' · ')||'None confirmed';
}
function render(s:Source,p:Layout,v:ReturnType<typeof dictionary354>){
  const all:Seat[]=JSON.parse(s.seats);
  if(all.length>500)throw new OpsInput343('This card supports up to 500 current replies.');
  const confirmed=all.filter(x=>x[0]==='yes'&&x[1]==='accepted');
  const yes=all.filter(x=>x[0]==='yes').length,bench=all.filter(x=>x[1]==='bench').length;
  const n=confirmed.length,cap=s.capacity,at=s.starts;
  const stats:Record<Key,string>={
    D:discordDate397(at)+' · '+s.minutes+' min',
    T:(at>now()?'Starts ':'Started ')+'<t:'+at+':R>',
    L:'Organizer · '+label(s.leader,'You'),
    C:'Yes '+yes+' · Tentative '+(all.length-yes)+' · Bench '+bench,
    S:n+(cap===null?' confirmed · Uncapped':'/'+cap+' confirmed · '+(n>cap?(n-cap)+' over capacity':(cap-n)+' still to confirm (includes holds)')),
    B:'Officer waitlist · '+bench,
    O:cap?'Still to confirm · '+Math.max(cap-n,0)+' (includes holds)':'No fixed capacity',
    P:seatMeter403(cap,n),
    R:'Roles · '+composition(confirmed,2,['tank','healer','damage']),
    K:'Classes · '+composition(confirmed,3,Object.keys(APPLICATION_SPECS_219)),
    G:v.groups.length?'Categories · '+v.groups.map(g=>g.label+' '+confirmed.filter(x=>
      matches354(g,{cls:x[3],spec:x[4],role:x[2],preference:x[5]})).length).join(' · '):'Set up groups in Roster categories.'
  };
  if(p.short){
    stats.C=yes+' yes · '+(all.length-yes)+' maybe · '+bench+' bench';
    stats.S=n+(cap===null?' seated':'/'+cap+' seated');
    stats.D=discordDate397(at);
    stats.L='Host · '+label(s.leader,'You');
  }
  const order=[...p.order] as Key[];
  const card={title:p.named?(p.order.includes('G')&&v.title||label(s.name,'Olympus raid')):'Olympus raid',color:parseInt(p.color,16),lines:order.map(k=>stats[k])};
  // Even a title can contain someone's name. Text exports omit all free text.
  const text=['Olympus raid',...order.filter(k=>k!=='L'&&k!=='G').map(k=>stats[k])].join('\n');
  return {card,text};
}

export async function layout348(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
  if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||destination(env)?.guild!==a.guild||
     !communityFeatures(env).has('events')||!await retainedRaidOrganizer331(env,a,e,6))throw stale();
  const key='raid-tools343:layout:'+e.id,args=[e.id,e.revision,a.id,e.retain_until,key] as const;
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT e.title name,e.starts_at starts,
    e.duration_min minutes,e.capacity,${eventParticipantNameSql226(env,'u')} leader,
    (SELECT value FROM site_settings WHERE key=?5) raw,
    (SELECT json_group_array(json_array(status,decision,raid_role,class_name,spec,preference)) FROM (
      SELECT s.status,s.decision,s.raid_role,d.class_name,d.spec,CASE WHEN s.raid_role='damage' THEN ${rsvpPreferenceSql219()} END preference FROM community_event_signups s
      LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
      WHERE s.event_id=e.id AND s.rsvp_starts_at=e.starts_at AND s.status IN ('yes','tentative')
      AND ${eventParticipantSql226(env,'s.discord_id')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
      LIMIT 501)) seats
    FROM community_events e JOIN site_users u ON u.discord_id=e.created_by WHERE ${scope}`).bind(...args)]);
  const s=result?.results[0] as Source|undefined;
  if(!s)throw stale();
  let saved=standard;
  if(s.raw!==null){
    try{saved=encode(decode(JSON.parse(s.raw).code));}catch{throw stale();}
  }
  const designer=await design354(env,a,e),{dictionary,data}=designer;
  const [op,code,time,proof,...extra]=value.split(':');
  if(value==='gallery'){
    const actions=[];
    for(const [n,entry] of data.gallery.entries()){
      const c=encode(decode(entry));
      actions.push({label:'Use '+(n+1)+' · '+c,value:'draft:'+c},
        {label:'Remove '+(n+1)+' · '+c,value:await designer.token('forget'+n)});
    }
    actions.push({label:'Back to raid card',value:'view'});
    return {title:'My reusable cards',lines:['Up to eight layouts. Select a card to preview it with this raid’s current roster. Saving applies only to this raid.',
      ...(!data.gallery.length?['Choose Add to my cards on a preview to save a reusable layout.']:[])],actions};
  }
  if(op?.startsWith('remember')||op?.startsWith('forget')){
    const gallery=[...data.gallery];
    if(op.startsWith('remember')){
      const entry=encode(decode(op.slice(8)));
      if(gallery.includes(entry)||gallery.length>=8)throw stale();
      gallery.push(entry);
    }else{
      const n=Number(op.slice(6));
      if(!gallery[n])throw stale();
      gallery.splice(n,1);
    }
    await designer.save({...data,gallery},value);
    return {title:'My reusable cards',lines:['Your collection has '+gallery.length+' of 8 layouts. No event or post has changed.'],
      actions:[{label:'My cards',value:'gallery'},{label:'Back to raid card',value:'view'}]};
  }
  const intent=(verb:string,c:string,until:number)=>JSON.stringify([...args,a.birth,a.generation,a.version,s.raw,verb,c,until]);
  let p:Layout,notice='';
  if(value==='view')p=decode(saved);
  else if(value==='form')p=edit(fields,saved);
  else if(value==='reset')p=decode(standard);
  else if((op==='draft'||op==='share'||op==='text')&&code&&time===undefined)p=decode(code);
  else if((op==='save'||op==='restore')&&code&&time&&proof&&!extra.length){
    p=decode(code);
    const until=Number(time);
    if(!/^\d{10}$/.test(time)||until<=now()||!await verify(env.COOKIE_SECRET,purpose,intent(op,code,until),proof))throw stale();
    const record=JSON.stringify({code,retain:e.retain_until,nonce:randomToken()});
    const [written]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
      SELECT ?5,?6,unixepoch() FROM community_events e WHERE ${scope} AND unixepoch()<?7
        AND (SELECT value FROM site_settings WHERE key=?5) IS ?8
      ON CONFLICT(key) DO UPDATE SET value=?6,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?8`)
      .bind(...args,record,until,s.raw)]);
    if(written?.meta.changes!==1)throw stale();
    return {title,lines:[op==='restore'?'Default layout restored.':'Layout saved for this raid.', 'Public messages are unchanged.'],
      card:render(s,p,dictionary).card,actions:[{label:'Open saved card',value:'view'}]};
  }else throw invalid();
  const current=encode(p),draft=current!==saved,reset=value==='reset';
  const actions:NonNullable<OpsView343['actions']>=[];
  if(draft){
    const until=now()+180,verb=reset?'restore':'save';
    actions.push({label:reset?'Confirm reset':'Save this layout',value:[verb,current,until,
      await sign(env.COOKIE_SECRET,purpose,intent(verb,current,until))].join(':')});
    actions.push({label:'Discard preview',value:'view'});
  }
  const option=(label:string,patch:Partial<Layout>)=>{
    const code=encode({...p,...patch}),value='draft:'+code;
    if(code!==current&&!actions.some(a=>a.value===value))actions.push({label,value});
  };
  option(p.named?'Hide raid title':'Show raid title',{named:!p.named});
  for(const [k,l] of Object.entries(lines)){
    const on=p.order.includes(k);
    if(!on||p.order.length>1)option((on?'Hide ':'Show ')+l,{order:on?p.order.replace(k,''):p.order+k});
  }
  option(p.short?'Use full text':'Use short text',{short:!p.short});
  option('Preset · Capacity',{order:'DPOBR',short:true,color:'D9A84C',named:true});
  option('Preset · Roster',{order:'SKRC',short:false,color:'24A38A',named:true});
  option('Preset · Schedule',{order:'DTLS',short:true,color:'7389E6',named:true});
  actions.push({label:'Copy layout code',value:'share:'+current},{label:'Copy anonymous text',value:'text:'+current});
  if(saved!==standard&&!reset)actions.push({label:'Review reset',value:'reset'});
  if(op==='share')notice='Paste the code into Customize or import on another raid. It contains only display settings.';
  if(op==='text')notice='The export uses Discord times and excludes the organizer and event title.';
  const view=render(s,p,dictionary);
  if(data.gallery.length<8&&!data.gallery.includes(current))actions.push({label:'Add to my cards',value:await designer.token('remember'+current)});
  actions.push({label:'My cards',value:'gallery'});
  return {title,card:view.card,form:true,actions,copy:op==='text'?view.text:op==='share'?current:undefined,
    lines:[(draft?'Unsaved preview':'Current layout')+' · '+current+' · #'+p.color,
      'Private preview. Only confirmed Yes seats count toward roles and classes. Bench is a separate decision.',
      'D date · T countdown · L organizer · C counters · S seats · R roles · K classes · G my categories and heading · B waitlist · O still to confirm · P progress',
      'Set line order and color in Customize or import. Paste the preview code to continue an unsaved edit.',...(notice?[notice]:[])]};
}
