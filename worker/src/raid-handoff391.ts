/** 18 December 2026. The original two signup threads belong to Raid-Helper.
 * Project public source totals onto our own two existing announcements.
 * .392 protects original order privately. No vendor writes, source names
 * or implicit RSVPs. */
import type {Env} from './env';
import {now} from './db';
import type {boardAccess391} from './raid-board343';
import {links389} from './raid-linked-config389';
import {DISCORD_BOT_OWNER_225 as owner} from './discord-command-owner225';
import {discord} from './community-event-delivery';
import {FOREVER_RAID_SIGNUPS as forum,OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot} from './forever-discord';
import {memberAllows,raidViewerAllows341} from './raid-poll-audience340';
import {modeOf} from './raid-transition356';
import {fetchTransfer391} from './raid-transfer-source391';
import {captureLegacy392} from './raid-legacy392';

type Access=NonNullable<Awaited<ReturnType<typeof boardAccess391>>>;
type Date391={id:string;message_id:string;starts_at:number;duration_min:number;actor:string;created_by:string;revision:number};
type Handoff={raw:string;copy:string;retain:number;counts:Record<string,number>|null};
const read=(1n<<10n)|(1n<<16n);
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);

// Keep the current pairing (including its original random nonce) and mode
// across reads, the conditional lease and confirmation. Never rewrite them.
export const handoffRaw391=`json_array(
 (SELECT value FROM site_settings WHERE key='raid-tools343:transfer:'||?1 AND updated_by IS NULL),
 (SELECT CASE WHEN updated_by IS NULL THEN value ELSE 'held' END FROM site_settings WHERE key='raid-transition356:forever'))`;

function connection(raw:string,signup:string){
 try{
   const [pair,mode]=JSON.parse(raw);
   if(!pair||modeOf(mode)==='local')return null;
   const source=JSON.parse(pair);
   if(!obj(source)||source.data!==signup||typeof source.nonce!=='string'||!/^[\w-]{22}$/.test(source.nonce)||
      typeof source.retain!=='number'||!Number.isSafeInteger(source.retain)||source.retain<=now())return null;
   return {retain:source.retain,starts:source.starts};
 }catch{return null;}
}
export function paired391(raw:string,signup:string,starts:number){
 return connection(raw,signup)?.starts===starts;
}
export async function pairedDate391(env:Env,id:string,starts:number,reviewHolds=false){
 const pair=links389[id];
 if(!pair?.signup||starts<=now()||starts!==pair.starts&&!reviewHolds)return false;
 const raw=await env.DB.prepare('SELECT '+handoffRaw391+' proof').bind(id).first<string>('proof');
 return !!raw&&paired391(raw,pair.signup,pair.starts);
}

async function readable(env:Env,id:string,access:Access,actor:string){
 const [post,parent]=await Promise.all([id,forum].map(path=>discord(env,'GET','/channels/'+path)));
 const t=post?.value,c=parent?.value;
 return post?.status===200&&parent?.status===200&&obj(t)&&t.id===id&&t.guild_id===guild&&t.parent_id===forum&&t.type===11&&
   obj(t.thread_metadata)&&t.thread_metadata.archived===false&&t.thread_metadata.locked===false&&
   obj(c)&&c.id===forum&&c.type===15&&c.guild_id===guild&&
   memberAllows(bot,access.guild,access.bot,c,read)&&raidViewerAllows341(actor,access.guild,access.publisher,c,read);
}

export async function handoff391(env:Env,e:Date391,access:Access):Promise<Handoff|null>{
 const link=links389[e.id];
 if(!link?.signup||link.notice!==e.message_id||e.created_by!==owner||e.actor!==owner)return null;
 const raw=await env.DB.prepare('SELECT '+handoffRaw391+' proof').bind(e.id).first<string>('proof');
 if(!raw)return null;
 const source=connection(raw,link.signup);
 if(!source)return null;
 const retain=source.retain;
 const held={raw,retain,counts:null,copy:'**Raid-Helper · check original**\nThe original list is separate. Review both lists before assigning seats.'};
 if(source.starts!==e.starts_at||e.starts_at!==link.starts||e.starts_at+e.duration_min*60!==link.ends)return held;
 try{
   if(!await readable(env,link.signup,access,e.actor))return held;
   const observed=now(),data=await fetchTransfer391(link.signup,e.starts_at);
   if(data.ends!==link.ends)return held;
   await captureLegacy392(env,e,data,raw,handoffRaw391,observed);
   const count=(choice:string)=>Array.from(data.byId.values()).filter(v=>v===choice).length;
   const counts={replies:data.usable+data.skipped,tank:count('tank'),healer:count('healer'),melee:count('melee'),
     ranged:count('ranged'),bench:count('bench'),tentative:count('tentative'),absent:count('absent'),held:data.skipped};
   const c=counts;
   const url='https://discord.com/channels/'+guild+'/'+link.signup+'/'+link.signup;
   const copy=[
     '📋 **Raid-Helper · '+c.replies+(c.replies===1?' reply':' replies')+'** · [Original post]('+url+')',
     '🛡️ Tank '+c.tank+' · 💚 Healer '+c.healer+' · 🗡️ Melee '+c.melee+' · 🏹 Ranged '+c.ranged,
     'Bench '+c.bench+' · Tentative '+c.tentative+' · Absent '+c.absent+(c.held?' · Held '+c.held:''),
     'Lists overlap. Use /raid hub → this raid → Raid-Helper RSVP to confirm your reply.',
     '**Olympus roster**'
   ].join('\n');
   return {raw,retain,counts,copy};
 }catch{return held;}
}

// Evidence is descriptive only. It never authorizes a post or a signup.
// The ordinary raid-tools expiry removes it with the connection.
export async function recordHandoff391(env:Env,e:Date391,h:Handoff,result:string){
 await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
   SELECT 'raid-tools343:sync391:'||?1,?2,unixepoch()
   WHERE ${handoffRaw391}=?3 AND EXISTS(
    SELECT 1 FROM community_event_deliveries d JOIN community_events e ON d.event_id=e.id
    WHERE d.event_id=?1 AND d.message_id=?4 AND d.result_code=?5 AND d.event_revision=?6
      AND d.state='posted' AND d.purpose='publication' AND e.status='scheduled' AND e.revision=?6
      AND e.starts_at>unixepoch())
   ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at
   WHERE site_settings.updated_by IS NULL`)
   .bind(e.id,JSON.stringify({retain:h.retain,revision:e.revision,message:e.message_id,proof:result,
     state:h.counts?'synced':'held',counts:h.counts}),h.raw,e.message_id,result,e.revision).run();
}
