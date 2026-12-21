/** Scoped, separately revocable read capabilities. Never log a request, URL,
 * response or thrown error here. Only the holder gets the original key once. */
import type {Env} from './env';
import {now} from './db';
import {b64u,securityHeaders,sign,siteHost,verify} from './site-core';
import {communityFeatures} from './community-context';
import {deliveryOrganizer350,guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import type {CalendarEvent219} from './guild-calendar219';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,validForeverInstall} from './forever-discord';
import {foreverMember343,sourceAccess343} from './raid-resources343-provider';
import {OpsInput343,type OpsView343} from './raid-ops-types343';
import {privacySubjectKey} from './privacy-serving-authority';
import {discordCommandOwner225} from './discord-command-owner225';
import {eventParticipantSql226} from './guild-event-owner226';
import {cutoffSql332} from './raid-signup-deadline332';
import {dateOptions355,alertMinutes355} from './raid-options355';
import {policy354} from './raid-notify354';
import {RSVP_CHOICES_219} from './guild-calendar-metadata219';
import {feedPrefix348} from './raid-feeds-data348';

type Scope='ics'|'api'|'server';
type Identity=Pick<GuildActor219,'id'|'birth'|'generation'|'version'>;
type Stored={key:string;value:string};
type Mode354='client'|'personal'|'alarm'|'schedule'|'dynamic';
type Grant={alarms?:number[];mode?:Mode354;scope:Scope;state:'active'|'revoked';retain:number;proof:string};
type DateRow={event:string|null;starts:number;ends:number;updated:number;rsvp:'yes'|'tentative'|'scheduled';revision?:number;capacity?:number|null;accepted?:number;bench?:number;cutoff?:number;responded?:number;response?:string|null;reconfirm?:number;interested?:number;tanks?:number;healers?:number;damage?:number;decision?:string|null;role?:string|null;overrides?:string|null};
const title='Calendar & API keys',lifetime=30*86400,limit=128;
const labels={ics:'Calendar',api:'RSVP API',server:'Forever organizer API'};
const paths={ics:'/api/raid-calendar.ics',api:'/api/raid-rsvps',server:'/api/raid-rsvps'};
const consent='raid-feed-consent348',authority='raid-feed-authority348',identity='raid-feed-event348';
const back={label:'Show key status',value:'view'};
const changed=()=>new OpsInput343('Open Calendar & API keys again. The raid, key or your access changed.');
const enabled=(env:Env)=>validForeverInstall(env)&&env.FOREVER_RAID_CHANNEL_ID===FOREVER_RAID_CHANNEL&&
  communityFeatures(env).has('events')&&!!env.COOKIE_SECRET&&/^[a-z0-9.-]+$/.test(siteHost(env));
const liveAccess=async(env:Env,id:string)=>{
  const [m,source]=await Promise.all([foreverMember343(env,id),sourceAccess343(env,id)]);
  return m?.ok&&source?m:null;
};
async function digest(scope:Scope,secret:string) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));
  return feedPrefix348+scope+':'+b64u(new Uint8Array(hash));
}
const binding=(env:Env,a:Identity,key:string,retain:number)=>
  JSON.stringify([siteHost(env),a.id,a.birth,a.version,a.generation,key,retain]);
async function active(env:Env,a:Identity,scope:Scope,row:Stored) {
  const g=JSON.parse(row.value) as Grant;
  const mode=g.mode??'personal';
  if(scope==='server'&&mode!=='schedule'&&mode!=='client'||!['personal','schedule','alarm','dynamic','client'].includes(mode)||(mode==='alarm'||mode==='dynamic')&&scope!=='ics')return null;
  return g.scope===scope&&g.state==='active'&&Number.isSafeInteger(g.retain)&&g.retain>now()&&
    typeof g.proof==='string'&&await verify(env.COOKIE_SECRET,authority,binding(env,a,row.key,g.retain)+(mode==='personal'?'':'|'+mode)+(mode==='alarm'?'|'+JSON.stringify(g.alarms):''),g.proof)?g.retain:null;
}
const guildDate=`e.op_id NOT LIKE 'team316:%' AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)`;
const entry=`e.id=?2 AND e.revision=?3 AND e.retain_until>unixepoch() AND ${guildDate}`;
const eligible=(marker:number)=>`NOT EXISTS(SELECT 1 FROM privacy_denial_markers WHERE subject_key=?${marker} AND retain_until>unixepoch())
  AND (?${marker+1}=1 OR EXISTS(SELECT 1 FROM characters WHERE discord_id=?1 AND verified_at IS NOT NULL AND status='member'))`;
const action=/^(issue|revoke|schedule|alarm|dynamic|client):(ics|api)(?::([0-9]{10}):([a-zA-Z0-9_-]{43}))?$/;
export function feeds348(env:Env,a:GuildActor219,e:CalendarEvent219,value:string){
  return feedControl355(env,a,e,value,false);
}
// A Forever-wide projection uses an individual, revocable grant. It can never
// displace the holder's own feeds or be used as a shared administrative key.
export function serverApi355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string){
  return feedControl355(env,a,e,value,true);
}
async function feedControl355(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,server:boolean):Promise<OpsView343>{
  if(!enabled(env)||a.guild!==OLYMPUS_FOREVER_ID)throw changed();
  if(server&&!await deliveryOrganizer350(env,a.id,a.guild))throw changed();
  const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT f.key,f.value FROM community_events e
    LEFT JOIN site_settings f ON f.updated_by=?1 AND f.key GLOB '${feedPrefix348}*'
      AND (f.key GLOB '${feedPrefix348}server:*')=?4
    WHERE ${entry} LIMIT 3`).bind(a.id,e.id,e.revision,server?1:0)]);
  const rows=result!.results as (Stored|{key:null})[];
  if(!rows.length||rows.length>2)throw changed();
  const prior:Partial<Record<Scope,Stored>>={};
  for(const row of rows){
    if(row.key===null)continue;
    const scope=server?'server':row.key.startsWith(feedPrefix348+'api:')?'api':'ics';
    if(prior[scope]||!row.key.startsWith(feedPrefix348+scope+':'))throw changed();
    prior[scope]=row;
  }
  const alarms=server?[]:(await policy354(env)).policy.alarms;
  if(server&&value==='view'){
    const old=prior.server,expiry=old&&await active(env,a,'server',old);
    const issued=old&&JSON.parse(old.value).state==='active';
    return {title:'Forever calendar API',lines:[
      issued?'Key fingerprint '+old!.key.slice(-8)+' · '+(expiry?'expires '+new Date(expiry*1000).toISOString():'expired or invalidated'):'No active organizer key.',
      'GET https://'+siteHost(env)+paths.server+' · Authorization header with Bearer and your private key.',
      'Next 30 days of guild dates, signup deadlines, capacities, accepted and bench counts. No names, titles, notes or team-only events.',
      issued&&JSON.parse(old!.value).mode==='client'?'Client mode · Includes current Yes and accepted role totals.':'Standard mode · Use the planning API option for role totals.',
      'Each organizer has their own key. We show only its fingerprint here. Rotation replaces it immediately. Signing out or losing access disables reads.'
    ],actions:[{label:issued?'Refresh my server key':'Create my server key',value:'refresh'},{label:'Planning API · include role totals',value:'client'},
      ...(issued?[{label:'Revoke my server key',value:'revoke'}]:[])]};
  }
  if(value==='view'){
    const lines=['Read-only · choose your Yes and Tentative replies or all upcoming guild times for the next 30 days. No titles, team-only dates or other players’ replies. Each format has one active key.',
      'Keys expire after 30 days. Anyone with a copy can read that feed. Rotate a lost key or sign out of the Olympus website to invalidate both.'];
    const actions=[];
    for(const scope of ['ics','api'] as const){
      const old=prior[scope],expiry=old&&await active(env,a,scope,old);
      const issued=old&&JSON.parse(old.value).state==='active';
      const mode:Mode354=old&&JSON.parse(old.value).mode||'personal';
      lines.push(labels[scope]+' · '+(issued?(mode==='client'?(scope==='ics'?'my itinerary':'RSVP client requests'):mode==='schedule'?'all guild times':mode==='alarm'?'my replies with alerts':mode==='dynamic'?'per-raid alerts':'my replies')+' · '+old!.key.slice(-8)+' · ':'')+(expiry?'issued until '+new Date(expiry*1000).toISOString():issued?'expired or invalidated':'off'));
      actions.push({label:(issued?'Rotate ':'Create ')+labels[scope]+' key',value:'issue:'+scope});
      actions.push({label:'All guild times · '+(scope==='api'?'JSON':'calendar'),value:'schedule:'+scope});
      if(scope==='ics')actions.push({label:'My calendar with alerts · '+alarms.join(', ')+' min',value:'alarm:ics'});
      if(scope==='ics')actions.push({label:'My calendar with adaptive raid alerts',value:'dynamic:ics'});
      actions.push({label:scope==='ics'?'My itinerary · Include seat status':'RSVP client · Prepare a first reply',value:'client:'+scope});
      if(issued)actions.push({label:'Revoke '+labels[scope]+' key',value:'revoke:'+scope});
    }
    return {title,lines,actions};
  }
  const m=server?/^(refresh|revoke|client)(?::([0-9]{10}):([a-zA-Z0-9_-]{43}))?$/.exec(value):action.exec(value);
  if(!m)throw changed();
  const [ts,mac]=m.slice(server?2:3);
  const revoke=m[1]==='revoke',scope=server?'server':m[2] as Scope,old=prior[scope];
  const mode:Mode354=m[1]==='client'?'client':server||m[1]==='schedule'?'schedule':m[1]==='alarm'?'alarm':m[1]==='dynamic'?'dynamic':'personal';
  if((mode==='alarm'||mode==='dynamic')&&scope!=='ics')throw changed();
  const replace=old&&JSON.parse(old.value).state==='active';
  if(revoke&&!replace)throw changed();
  const until=ts?Number(ts):now()+120;
  const context=JSON.stringify([binding(env,a,old?.key??'',until),old?.value,e.id,e.revision,m[1],scope,mode==='alarm'?alarms:null]);
  if(!ts){
    const verb=revoke?'Revoke':replace?'Rotate':'Create';
    return {title,lines:[verb+' your '+labels[scope]+' key?'+(replace?' The previous key stops working immediately.':''),
      ...(revoke?[]:[mode==='client'?(server?'Share upcoming guild times, capacities, Yes totals and accepted role counts with a trusted planning client.':scope==='ics'?'Include your own role and organizer decision for current Yes and Tentative replies in your private calendar.':'Include guild times, your current replies and first-reply templates. Return a completed template in Import or export my RSVP. Only your signed-in confirmation can create your reply.'):server?'Read Forever guild dates and aggregate seat counts for 30 days. Your organizer access is checked on every read.':mode==='schedule'?'Include every scheduled guild raid time, even without a reply. No roster or participant information.':mode==='dynamic'?'Your Yes and Tentative replies. Alerts follow each raid’s current settings and can change with your role or seat. Your calendar app controls delivery.':mode==='alarm'?'Include private display alarms '+alarms.join(', ')+' minutes before your Yes and Tentative raids. Your calendar app controls delivery.':'Only your Yes and Tentative raid times.']),
      revoke?'Saved copies in external clients are unaffected.':'Only save the new key in a trusted client. It will display once.'],
      actions:[{label:'Confirm '+verb.toLowerCase(),value:value+':'+until+':'+await sign(env.COOKIE_SECRET,consent,context)},back]};
  }
  if(until<=now()||!await verify(env.COOKIE_SECRET,consent,context,mac!))throw changed();
  if(!revoke&&!(server?await deliveryOrganizer350(env,a.id,a.guild):await liveAccess(env,a.id)))throw new OpsInput343('Confirm your current membership and guild access in both Discord servers.');
  // Keep a short-lived, unusable tombstone on revocation. An earlier preview
  // for an empty slot cannot be replayed after the user has revoked a key.
  const secret=(server?'sf_':'')+b64u(crypto.getRandomValues(new Uint8Array(32))),key=await digest(scope,secret);
  const retain=now()+(revoke?600:lifetime);
  const raw=JSON.stringify({scope,mode,...(mode==='alarm'?{alarms}:{}),state:revoke?'revoked':'active',retain,
    proof:revoke?'':await sign(env.COOKIE_SECRET,authority,binding(env,a,key,retain)+(mode==='personal'?'':'|'+mode)+(mode==='alarm'?'|'+JSON.stringify(alarms):''))});
  const args=[a.id,e.id,e.revision,key,raw,until];
  const access=[await privacySubjectKey(env,a.id),discordCommandOwner225(env,a.id,env.GUILD_ID)?1:0];
  const write=old?env.DB.prepare(`UPDATE site_settings SET key=?4,value=?5,updated_at=unixepoch()
    WHERE updated_by=?1 AND key=?7 AND value=?8 AND (?11=1 OR (${eligible(9)})) AND unixepoch()<?6 AND EXISTS(SELECT 1 FROM community_events e WHERE ${entry})`)
    .bind(...args,old.key,old.value,...access,revoke?1:0):
    env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
      SELECT ?4,?5,unixepoch(),?1 FROM community_events e WHERE ${entry} AND unixepoch()<?6
      AND NOT EXISTS(SELECT 1 FROM site_settings WHERE updated_by=?1 AND key GLOB ?7) AND ${eligible(8)}`)
    .bind(...args,feedPrefix348+scope+':*',...access);
  const [written]=await guildActorBatch219(env,a,[write]);
  if(written!.meta.changes!==1)throw changed();
  if(revoke)return {title,lines:[labels[scope]+' key revoked. Remove any saved copy in your client.'],actions:[back]};
  const url='https://'+siteHost(env)+paths[scope];
  return {title,lines:[scope==='ics'?'Subscribe by URL in your calendar app. Keep the entire URL private.':
    'GET '+url+' with the Authorization header set to Bearer followed by a space and this private key.',
    'Signing out of the Olympus website invalidates your keys. Copy once · expires '+new Date(retain*1000).toISOString()+'. Keep this out of screenshots and shared messages.'],
    copy:scope==='ics'?url+'?key='+secret:secret,actions:[back]};
}

const iso=(t:number)=>new Date(t*1000).toISOString().replace('.000Z','Z');
const compact=(isoDate:string)=>isoDate.replace(/[-:]/g,'');
function response(status:number,body?:string,scope?:Scope){
  const h=securityHeaders(new Headers());
  h.set('Cache-Control','private, no-store, no-transform');
  h.set('Referrer-Policy','no-referrer');
  h.set('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'");
  if(scope)h.set('Content-Type',(scope==='ics'?'text/calendar':'application/json')+'; charset=utf-8');
  if(scope==='ics')h.set('Content-Disposition','attachment; filename="olympus.ics"');
  if(status===503)h.set('Retry-After','300');
  return new Response(body??null,{status,headers:h});
}

/** No session fallback and no redirects. A secret alone is insufficient when
 * either server's membership, privacy state or the original account changed. */
export async function raidFeed348(request:Request,env:Env):Promise<Response>{
  try{
    const u=new URL(request.url),auth=request.headers.get('Authorization');
    const server=u.pathname===paths.api&&/^Bearer sf_[\w-]{43}$/.test(auth??'');
    const scope=server?'server':u.pathname===paths.ics?'ics':u.pathname===paths.api?'api':null;
    if(!scope||!enabled(env)||request.method!=='GET'||u.protocol!=='https:'||u.host!==siteHost(env)||
      u.hash||u.username||u.password)return response(404);
    const token=scope==='ics'?auth===null&&/^\?key=([\w-]{43})$/.exec(u.search)?.[1]:
      !u.search&&/^Bearer ((?:sf_)?[\w-]{43})$/.exec(auth??'')?.[1];
    if(!token)return response(404);
    const key=await digest(scope,token);
    const a=await env.DB.prepare(`SELECT f.updated_by AS id,f.key,f.value,u.account_incarnation AS birth,
      u.session_version AS version,p.generation FROM site_settings f JOIN site_users u ON u.discord_id=f.updated_by
      LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
      WHERE f.key=?1 AND u.in_server=1 AND u.denied=0 AND (p.subject_id IS NULL OR p.state='active')
      AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=u.discord_id AND m.banned=1)
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=u.discord_id AND j.state<>'complete')`)
      .bind(key).first<Stored&Identity>();
    if(!a||!await active(env,a,scope,a))return response(404);
    const marker=await privacySubjectKey(env,a.id),owner=discordCommandOwner225(env,a.id,env.GUILD_ID)?1:0;
    const member=server?null:await liveAccess(env,a.id);
    if(!(server?await deliveryOrganizer350(env,a.id,OLYMPUS_FOREVER_ID):member))return response(404);
    // Revalidate the grant and account after the Discord reads, in the same
    // snapshot as the limited projection. A missing grant never yields a valid
    // empty calendar. A withdrawn or superseded RSVP is never carried forward.
    const mode:Mode354=JSON.parse(a.value).mode??'personal';
    const client=mode==='client';
    const defaults=mode==='dynamic'?(await policy354(env)).policy:null;
    const personal=`
      SELECT e.id event,e.starts_at starts,e.ends_at ends,max(e.updated_at,s.updated_at) updated,s.status rsvp
        ${client?',s.raid_role role,s.decision decision':''}
        ${defaults?",e.revision revision,s.raid_role role,s.decision decision,(SELECT value FROM site_settings WHERE key='raid-tools343:advanced355:'||e.id AND updated_by IS NULL) overrides":''}
      FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
      WHERE s.discord_id=?1 AND s.status IN ('yes','tentative') AND s.rsvp_starts_at=e.starts_at
        AND e.status='scheduled' AND e.starts_at>unixepoch() AND e.starts_at<=unixepoch()+?7
        AND e.retain_until>unixepoch() AND ${guildDate}
      ORDER BY e.starts_at,e.id LIMIT ?8`;
    // A separate, explicitly issued client grant can prepare the same
    // first-reply file as the signed-in form. A file has no write authority.
    const proposal=`SELECT e.id event,e.starts_at starts,e.ends_at ends,MAX(e.updated_at,COALESCE(s.updated_at,e.updated_at)) updated,e.revision,
        ${cutoffSql332()} cutoff,s.discord_id IS NOT NULL responded,s.status response,
        s.discord_id IS NOT NULL AND s.rsvp_starts_at IS NOT e.starts_at reconfirm,
        CASE WHEN s.rsvp_starts_at=e.starts_at AND s.status IN ('yes','tentative') THEN s.status ELSE 'scheduled' END rsvp
      FROM community_events e LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=?1
      WHERE e.status='scheduled' AND e.starts_at>unixepoch() AND e.starts_at<=unixepoch()+?7
        AND e.retain_until>unixepoch() AND ${guildDate} ORDER BY e.starts_at,e.id LIMIT ?8`;
    const schedule=`SELECT e.id event,e.starts_at starts,e.ends_at ends,e.updated_at updated,'scheduled' rsvp
      FROM community_events e WHERE e.status='scheduled' AND e.starts_at>unixepoch()
      AND e.starts_at<=unixepoch()+?7 AND e.retain_until>unixepoch() AND ${guildDate}
      ORDER BY e.starts_at,e.id LIMIT ?8`;
    // Count only accepted/bench Yes replies for this start. Use the same
    // privacy and membership checks as the existing webhook snapshot.
    const serverDates=`SELECT e.id event,e.starts_at starts,e.ends_at ends,e.updated_at updated,'scheduled' rsvp,
        e.revision,e.capacity,${cutoffSql332()} cutoff,
        ${client?`COUNT(s.discord_id) interested,
        COUNT(CASE WHEN s.decision='accepted' AND s.raid_role='tank' THEN 1 END) tanks,
        COUNT(CASE WHEN s.decision='accepted' AND s.raid_role='healer' THEN 1 END) healers,
        COUNT(CASE WHEN s.decision='accepted' AND s.raid_role='damage' THEN 1 END) damage,`:''}
        COUNT(CASE WHEN s.decision='accepted' THEN 1 END) accepted,COUNT(CASE WHEN s.decision='bench' THEN 1 END) bench
      FROM community_events e LEFT JOIN community_event_signups s ON e.id=s.event_id AND s.status='yes'
        AND s.rsvp_starts_at=e.starts_at AND ${eventParticipantSql226(env,'s.discord_id')}
        AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=s.discord_id AND j.state<>'complete')
      WHERE e.status='scheduled' AND e.starts_at>unixepoch() AND e.starts_at<=unixepoch()+?7
        AND e.retain_until>unixepoch() AND ${guildDate}
      GROUP BY e.id ORDER BY e.starts_at,e.id LIMIT ?8`;
    const dates=await env.DB.prepare(`WITH mine AS (${server?serverDates:client&&scope==='api'?proposal:mode==='schedule'?schedule:personal})
      SELECT d.* FROM site_settings f JOIN site_users u ON u.discord_id=f.updated_by
      LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id LEFT JOIN mine d ON 1
      WHERE f.updated_by=?1 AND f.key=?2 AND f.value=?3 AND json_extract(f.value,'$.retain')>unixepoch()
        AND u.account_incarnation=?4 AND u.session_version=?5 AND u.in_server=1 AND u.denied=0
        AND p.generation IS ?6 AND (p.subject_id IS NULL OR p.state='active')
        AND NOT EXISTS(SELECT 1 FROM members m WHERE m.discord_id=?1 AND m.banned=1)
        AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=?1 AND j.state<>'complete')
        AND ${eligible(9)} ORDER BY d.starts,d.event`)
      .bind(a.id,a.key,a.value,a.birth,a.version,a.generation,lifetime,limit+1,marker,owner).all<DateRow>();
    if(!dates.results.length)return response(404);
    if(dates.results.length>limit)return response(503);
    const alarmList=(d:DateRow):number[]=>{
      if(!defaults||!member)return mode==='alarm'?JSON.parse(a.value).alarms:[];
      const p=dateOptions355(d.overrides??null,{starts_at:d.starts,revision:d.revision!});
      const matched=(p.roles??defaults.roles).some(r=>defaults.roles.includes(r)&&member.roles.includes(r));
      const alarms=alertMinutes355({...p,trigger:p.trigger??defaults.trigger},defaults.alarms,{status:d.rsvp,decision:d.decision??null,role:d.role??null},matched);
      if(!Array.isArray(alarms)||alarms.length>10||!alarms.every(n=>Number.isSafeInteger(n)&&n>0&&n<=10080))throw changed();
      return alarms;
    };
    const raids=await Promise.all(dates.results.filter(d=>d.event!==null).map(async d=>({
      uid:await sign(env.COOKIE_SECRET,identity,JSON.stringify([a.birth,d.event])),
      ...(scope==='ics'?{alerts:alarmList(d)}:{}),
      ...(client&&server?{yes:d.interested,acceptedByRole:{tank:d.tanks,healer:d.healers,damage:d.damage}}:{}),
      ...(client&&scope==='ics'?{seat:[d.role,d.decision].filter(v=>v&&['tank','healer','damage','bench','accepted','declined'].includes(v)).join(' ')}:{}),
      ...(client&&scope==='api'?{response:d.response??null,needsReconfirmation:!!d.reconfirm}:{}),
      ...(client&&scope==='api'&&!d.responded&&(d.cutoff??0)>now()?{proposal:{
        format:'olympus-rsvp-v1',startUtc:iso(d.starts),revision:d.revision,
        reference:await sign(env.COOKIE_SECRET,'portable-rsvp349',JSON.stringify([
          OLYMPUS_FOREVER_ID,a.id,a.birth,a.version,a.generation,d.event,d.starts,d.revision,d.cutoff
        ])),choice:null}}:{}),
      ...(server?{revision:d.revision,capacity:d.capacity,accepted:d.accepted,bench:d.bench,signupClosesUtc:iso(d.cutoff!)}:{}),
      startUtc:iso(d.starts),endUtc:iso(d.ends),updatedUtc:iso(d.updated),rsvp:d.rsvp
    })));
    if(scope!=='ics')return response(200,JSON.stringify({raids,...(client?{format:'olympus-planning-v1',scope,
      ...(server?{}:{choices:RSVP_CHOICES_219})}:{})}),scope);
    // Every exported property is ASCII, under 75 octets, with no free text.
    const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Olympus//Private raid calendar//EN'];
    for(const d of raids)lines.push('BEGIN:VEVENT','UID:'+d.uid+'@olympus','DTSTAMP:'+compact(d.updatedUtc),
      'DTSTART:'+compact(d.startUtc),'DTEND:'+compact(d.endUtc),'CLASS:PRIVATE',
      'SUMMARY:Olympus raid ('+(d.rsvp==='yes'?'Yes':d.rsvp==='tentative'?'Tentative':'Scheduled')+')'+(d.seat?' '+d.seat:''),
      ...(d.alerts??[]).flatMap(m=>['BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Upcoming Olympus raid','TRIGGER:-PT'+m+'M','END:VALARM']),
      'END:VEVENT');
    return response(200,[...lines,'END:VCALENDAR',''].join('\r\n'),scope);
  }catch{return response(503);}
}
