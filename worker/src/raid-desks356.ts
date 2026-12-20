import {discordDate397} from './raid-server-time394';
/** A room selects a private starting point. It never authorizes a report or
 * becomes a new publisher. Keep signup and notice custody in the original lanes. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {qualifiesSql,randomToken} from './community-context';
import {guildActorBatch219,guildStaffNow219,type GuildActor219} from './guild-command-authority219';
import {discordCommandOwner225} from './discord-command-owner225';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {currentRaidParticipant338} from './forever-raid-account';
import {discord} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild,holdsForeverQuarantine338} from './forever-discord';
import {raidViewerAllows341} from './raid-poll-audience340';
import {sign} from './site-core';
import {transitionMode356} from './raid-transition356';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const routes={
 archive:{label:'Archive',tools:['history','archive','review']},
 dkp:{label:'Points',tools:['dkp','history','review']},
 leader:{label:'Leadership',tools:['explorer','groups','notes','readiness']},
 logging:{label:'Activity log',tools:['history','rollover','review','readiness']},
 notification:{label:'Notifications',tools:['reminders','mirror','posts','notes']}
};
type Route=keyof typeof routes;
const names=Object.keys(routes) as Route[];
const key='raid-desks356:forever',title='Forever workspace rooms',back={label:'Review all rooms',value:'view'};
const route=(name:string|undefined):name is Route=>!!name&&Object.hasOwn(routes,name);
const snow=(value:unknown):value is string=>typeof value==='string'&&/^[1-9]\d{16,19}$/.test(value);
const held=()=>new OpsInput343('Reopen the workspace. Check the current raid, organizer access and Forever room selection.');
const setting=(raw:string|null)=>{
 const data=raw===null?{}:JSON.parse(raw).rooms;
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).some(k=>!route(k)||!snow(data[k])))throw held();
 return data as Partial<Record<Route,string>>;
};
const source=async(env:Env)=>await env.DB.prepare('SELECT value FROM site_settings WHERE key=? AND updated_by IS NULL').bind(key).first<string>('value');
const roomUrl=(id:string)=>'https://discord.com/channels/'+guild+'/'+id;
async function readable(env:Env,a:GuildActor219,id:string){
 if(!snow(id)||a.guild!==guild||!env.DISCORD_BOT_TOKEN)return false;
 const signal=AbortSignal.timeout(4000);
 const [server,member,channel]=await Promise.all(['/guilds/'+guild,'/guilds/'+guild+'/members/'+a.id,'/channels/'+id]
   .map(async p=>{const r=await discord(env,'GET',p,undefined,signal).catch(()=>null);
    return r?.status===200?r.value as Record<string,unknown>|null:null;}));
 return !!channel&&channel.id===id&&channel.guild_id===guild&&(channel.type===0||channel.type===5)&&channel.nsfw!==true&&
   !!member&&Array.isArray(member.roles)&&!holdsForeverQuarantine338(member.roles)&&
   raidViewerAllows341(a.id,server,member,channel,(1n<<10n)|(1n<<16n));
}
// A signed interaction already identifies this channel. Ranking a button is
// harmless even with a stale room hint; tool authorization is checked afresh.
export async function roomPriority356(env:Env,channel:string){
 if(!snow(channel))return [];
 const raw=await source(env);
 let rooms:Partial<Record<Route,string>>;
 try{rooms=setting(raw);}catch{return [];}
 return names.filter(k=>rooms[k]===channel).flatMap(k=>routes[k].tools);
}
export const roomsForm356:OpsForm343={title:'Review a workspace room',fields:[
 ['slot','archive, dkp, leader, logging or notification',12,true],['room','Forever text or announcement channel ID',20,true]
]};
export async function rooms356(env:Env,a:GuildActor219,e:CalendarEvent219,v:string,f:Record<string,string>):Promise<OpsView343>{
 if(a.guild!==guild||!discordCommandOwner225(env,a.id,env.GUILD_ID))throw held();
 const raw=await source(env),rooms=setting(raw);
 const lines=['Run /raid hub in a chosen room and open Raid operations to see its tools first. Each reply stays private.',
   'Signup posts and notices stay in #raid-signups and #raid-announcements. No access or channel permissions change.'];
 if(v==='view')return {title,form:true,lines:[...lines,...names.map(k=>k+' · '+routes[k].label+' · '+(rooms[k]??'Planner only'))],
   actions:names.filter(k=>rooms[k]).map(k=>({label:'Review reset · '+routes[k].label,value:'reset:'+k}))};
 const parts=v.split(':'),name=v==='form'?f.slot?.toLowerCase():parts[1],id=v==='form'?f.room:parts[0]==='reset'?'-':parts[2];
 if(!route(name)||!id||v==='form'&&id==='-'||id==='-'&&!rooms[name]||id!=='-'&&!snow(id))throw held();
 const issue=async(t:number)=>'save:'+name+':'+id+':'+t+':'+await sign(env.COOKIE_SECRET,'raid-desks356',
   JSON.stringify([a.id,a.birth,a.generation,a.version,e.id,e.revision,raw,name,id,t]));
 if(id!=='-'&&!await readable(env,a,id))throw new OpsInput343('Choose an accessible text or announcement room in Olympus Forever. Check View Channel and Read Message History.');
 if(v==='form'||v==='reset:'+name){
   return {title,lines:[routes[name].label+' · '+(rooms[name]??'Planner only')+' → '+(id==='-'?'Planner only':'<#'+id+'>'),...lines],
    actions:[{label:id==='-'?'Confirm reset':'Confirm room',value:await issue(Math.min(a.deadline,now()+120))},back]};
 }
 const until=Number(parts[3]);
 if(!Number.isInteger(until)||until<=now()||until>Math.min(a.deadline,now()+120)||v!==await issue(until)||!await guildStaffNow219(env,a))throw held();
 if(id==='-')delete rooms[name];else rooms[name]=id;
 const [changed]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
 SELECT ?1,?2,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3 AND unixepoch()<?4
 AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?5 AND e.revision=?6 AND e.retain_until>unixepoch()
   AND e.op_id NOT LIKE 'team316:%' AND ${qualifiesSql('?7')})
 ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at WHERE site_settings.updated_by IS NULL`)
 .bind(key,JSON.stringify({rooms,nonce:randomToken()}),raw,until,e.id,e.revision,a.id)]);
 if(!changed?.meta.changes)throw held();
 return {title,lines:[routes[name].label+' · '+(id==='-'?'Planner only':'Room saved. No messages sent.')],actions:[back],jump:['desks']};
}

export async function desks356(env:Env,a:GuildActor219,e:CalendarEvent219,v:string):Promise<OpsView343>{
 const title='Raid workspaces',actions=names.map(k=>({label:routes[k].label,value:k}));
 if(v==='view')return {title,lines:['Pick a task to open its private reports and controls.',
  'The owner can pin these tools to an existing Forever room. The room receives no copy of your report.'],actions,jump:['desksadmin']};
 if(!route(v))throw held();
 const room=setting(await source(env))[v],ok=!!room&&await readable(env,a,room);
 if(!await retainedRaidOrganizer331(env,a,e,6))throw held();
 const summaries={
  archive:'Review the date and its attendance before archiving the original signup thread.',
  dkp:'Check attendance before issuing a points adjustment. Personal balances stay private.',
  leader:'Review open seats, coordinate preparation and publish optional notes for this date.',
  logging:'Inspect replies, attendance changes and series publication receipts.',
  notification:'Review scheduled reminders, the live announcement card and signup post. Consent rules still apply.'
 };
 return {title:routes[v].label+' · '+title,lines:[summaries[v],
   'Date · '+discordDate397(e.starts_at)+' · '+e.status+' · revision '+e.revision,
   'Yes · '+e.yes+'   Accepted · '+e.accepted+'   Waitlist · '+e.bench,
   ok?'In this room open /raid hub → this date → Raid operations for your shortcuts.':'Private tools are available here. No accessible room is pinned.'],
   actions:actions.filter(item=>item.value!==v),jump:routes[v].tools,
   ...(ok&&room?{links:[{label:'Open Forever room',url:roomUrl(room)}]}:{})};
}

export async function access356(env:Env,a:GuildActor219,e:CalendarEvent219,v:string):Promise<OpsView343>{
 if(v!=='view')throw held();
 const [mode,account,staff]=await Promise.all([transitionMode356(env),currentRaidParticipant338(env,a.id).catch(()=>false),
   retainedRaidOrganizer331(env,a,e,6)]);
 const owner=discordCommandOwner225(env,a.id,env.GUILD_ID);
 const lines=['Olympus Forever · No subscription or license key required.',
  account?'Current Discord account and server access confirmed.':'Could not confirm both memberships. Check your roles in both servers and try again.',
  'This date · '+(staff?'organizer controls':'participant controls')+(owner?' · bot owner':''),
  'Signups · '+(e.status==='scheduled'&&e.signup_cutoff>now()&&e.starts_at>now()?'within the response window':'closed')+'. Seat limits and verification still apply.',
  'Calendar · '+(mode==='open'?'Olympus and optional transfers':mode==='finish'?'existing transfers only':'Olympus only'),
  'Use My raid permissions & prep for assigned tasks. Use /verify-status for character verification.'];
 return {title:'My raid access',lines,actions:[{label:'Check again',value:'view'}],
   jump:['inbox','groups','reference','readiness','transition']};
}
