import type {Env} from './env';
import {now} from './db';
import {randomToken,qualifiesSql} from './community-context';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {discordCommandOwner225} from './discord-command-owner225';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import type {CalendarEvent219} from './guild-calendar219';
import {sign} from './site-core';
import {OpsInput343,type OpsView343} from './raid-ops-types343';

// Only a configured owner may change the installation. No new authority
// derives from the mode, from a catalog of features or from a paid license.
const key='raid-transition356:forever';
const modes={open:'Parallel calendars',finish:'Existing transfers only',local:'Olympus only'};
type Mode=keyof typeof modes;
export const modeOf=(raw:string|null):Mode=>{
 if(raw===null)return 'open';
 const value=JSON.parse(raw);
 if(!value||typeof value.nonce!=='string'||typeof value.mode!=='string'||!Object.hasOwn(modes,value.mode)||!/^[\w-]{22}$/.test(value.nonce))throw held();
 return value.mode as Mode;
};
const held=()=>new OpsInput343('Reopen the transition report. Review outstanding transfers and your current access.');
export const mayConnectSql356=`NOT EXISTS(SELECT 1 FROM site_settings WHERE key='raid-transition356:forever'
 AND (updated_by IS NOT NULL OR CASE WHEN json_valid(value) THEN json_extract(value,'$.mode') IS NOT 'open'
 OR json_type(value,'$.nonce') IS NOT 'text' OR length(json_extract(value,'$.nonce')) IS NOT 22
 OR json_extract(value,'$.nonce') GLOB '*[^a-zA-Z0-9_-]*' ELSE 1 END))`;
export async function transitionMode356(env:Env):Promise<Mode>{
 const r=await env.DB.prepare('SELECT value,updated_by FROM site_settings WHERE key=?').bind(key).first<{value:string;updated_by:string|null}>();
 if(r?.updated_by!=null)throw held();
 return modeOf(r?.value??null);
}
// Moved dates and unreadable receipts require review too. A previous-time
// mismatch cannot be interpreted as proof of disconnection.
const pairPrefix='raid-tools343:transfer:';
const pending=`SELECT 1 FROM site_settings s JOIN community_events p ON p.id=substr(s.key,${pairPrefix.length+1})
 WHERE s.key GLOB '${pairPrefix}*' AND p.status='scheduled' AND p.ends_at>unixepoch()
 AND CASE WHEN json_valid(s.value) THEN json_extract(s.value,'$.data') IS NOT '' ELSE 1 END`;
// Held series still have a posting grant and can retry. Compare all three
// counters in the same snapshot and the commit so a held/active switch
// invalidates a confirmation even when the overall number is unchanged.
const postingSeries=`SELECT json_array(count(*) FILTER(WHERE lane='active'),
 count(*) FILTER(WHERE lane='held'),count(*) FILTER(WHERE lane='unknown')) FROM (
 SELECT CASE WHEN NOT json_valid(value) THEN 'unknown'
   WHEN json_type(value,'$.publication') IS NULL THEN 'off'
   WHEN json_type(value,'$.publication')='object' AND json_extract(value,'$.status') IN('active','held')
    THEN json_extract(value,'$.status') ELSE 'unknown' END lane
 FROM site_settings WHERE key GLOB 'raid-series336:*')`;
export async function transition356(env:Env,a:GuildActor219,e:CalendarEvent219,v:string):Promise<OpsView343>{
 if(a.guild!==OLYMPUS_FOREVER_ID||!discordCommandOwner225(env,a.id,env.GUILD_ID)||!await guildStaffNow219(env,a))throw held();
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT
 (SELECT value FROM site_settings WHERE key=?1 AND updated_by IS NULL) raw,
 (SELECT count(*) FROM (${pending})) outstanding,
 (${postingSeries}) enabled
 FROM community_events e WHERE e.id=?2 AND e.revision=?3 AND e.retain_until>unixepoch() AND e.op_id NOT LIKE 'team316:%' AND ${qualifiesSql('?4')}`).bind(key,e.id,e.revision,a.id)]);
 const s=result?.results[0] as {raw:string|null;outstanding:number;enabled:string}|undefined;
 if(!s)throw held();
 const [active,waiting,unknown]=JSON.parse(s.enabled) as [number,number,number];
 const current=modeOf(s.raw),title='Raid-Helper transition',back={label:'Refresh report',value:'view'};
 const labels:Record<Mode,string>={open:'Allow new connections',finish:'Stop new connections',local:'Use Olympus only'};
 const options:Mode[]=current==='open'?['finish']:current==='finish'?s.outstanding||unknown?['open']:['open','local']:['finish'];
 const until=Math.min(a.deadline,now()+120);
 const proof=(next:Mode,t:number)=>sign(env.COOKIE_SECRET,'raid-transition356',
  JSON.stringify([a.id,a.version,a.generation,a.birth,e.id,e.revision,s.raw,s.outstanding,s.enabled,next,t]));
 const facts=['Current mode · '+modes[current],'Upcoming or ongoing paired dates · '+s.outstanding,
   'Olympus series with automatic posting configured · '+(active+waiting)+' · Active '+active+' · Held for retry '+waiting,
   ...(unknown?['Unreadable series · '+unknown+'. Review the originals before switching to Olympus only.']:[]),
   'These counts describe Olympus only. Verify the original schedules with their organizers. No change here stops a vendor schedule, transfers a license or changes an RSVP.'];
 if(v==='view')return {title,lines:[...facts,
   '1. Stop new connections. Each matched raider can still confirm their original response.',
   '2. Finish both calendars’ booked dates. Confirm organizer, participant, client import and recurring publication checks.',
   '3. Stop the original publisher separately before enabling its replacement. Choose Olympus only after all paired dates finish.'],
   actions:[...options.map(m=>({label:'Review · '+labels[m],value:'review:'+m})),back],jump:['readiness','rollover','transfer']};
 const [verb,mode,stamp]=v.split(':'),next=options.find(m=>m===mode);
 if(!next)throw held();
 if(v==='review:'+next)return {title,lines:[...facts,'Proposed · '+modes[next],next==='open'?'Organizers can connect future dates again.':
   next==='finish'?'Keep the calendar and existing personal confirmations. Block new pairings.':
   'Hide the vendor calendar and disable all transfer controls. Confirm only after checking the original schedules and participant acceptance.'],
   actions:[{label:'Confirm · '+labels[next],value:'apply:'+next+':'+until+':'+await proof(next,until)},back]};
 const expiry=Number(stamp);
 if(verb!=='apply'||!Number.isSafeInteger(expiry)||expiry<=now()||expiry>until||
    v!=='apply:'+next+':'+expiry+':'+await proof(next,expiry))throw held();
 const [write]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
  SELECT ?1,?2,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3 AND unixepoch()<?4
  AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?5 AND e.revision=?6 AND e.retain_until>unixepoch()
    AND e.op_id NOT LIKE 'team316:%' AND ${qualifiesSql('?7')})
  AND (SELECT count(*) FROM (${pending}))=?8
  AND (${postingSeries})=?9
  ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by IS NULL`)
  .bind(key,JSON.stringify({mode:next,nonce:randomToken()}),s.raw,expiry,e.id,e.revision,a.id,s.outstanding,s.enabled)]);
 if(write?.meta.changes!==1)throw held();
 return {title,lines:['Saved · '+modes[next]+'. Reopen the calendar and raid hub to load this choice.','All existing replies and publisher settings are unchanged.'],actions:[back]};
}
