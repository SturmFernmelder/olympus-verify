import {labelFence354,type LabelProof354} from './raid-category-authority354';
import type {Env} from './env';
import {DB_NOW,qualifiesSql,randomToken} from './community-context';
import {APPLICATION_SPECS_219} from './application-specs219';
import {guildActorBatch219,guildActorFence219,type GuildActor219} from './guild-command-authority219';
import {raidOrganizerFence307} from './guild-roster-decisions307';
import {eventParticipantSql226,eventParticipantNameSql226} from './guild-event-owner226';
import {cutoffSql332} from './raid-signup-deadline332';
import {historyStatement} from './community-events';
import {eventDeliveryChanged} from './community-event-delivery';
import {eventReminderChanged} from './community-event-reminders';
import type {CalendarEvent219} from './guild-calendar219';
import {now} from './db';
import {offerSql374} from './raid-offers374';
import {automaticSeatSql335,guildSeatStatements335} from './raid-seat-policy335';

export type Target333={cls:string;spec:string;seats:number};
export const classes333=Object.keys(APPLICATION_SPECS_219);
export const specs333=(cls:string)=>Object.hasOwn(APPLICATION_SPECS_219,cls)?APPLICATION_SPECS_219[cls]!:null;
const future="e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at>"+DB_NOW+' AND e.retain_until>'+DB_NOW;
const targetMarker="json_extract(fields,'$[0]')='compositionTargets333'";

export function parseTargets333(input:string,capacity:number|null):Target333[]{
 if(input.trim().toLowerCase()==='clear')return [];
 const result:Target333[]=[];
 for(const line of input.trim().toLowerCase().split(/[\n,]+/)){
  const m=/^\s*([a-z]+)(?:\s*\/\s*([a-z-]+))?\s*=\s*([1-9]\d?|100)\s*$/.exec(line);
  const specs=m&&specs333(m[1]!);
  if(!m||!specs||m[2]&&!specs.some(s=>s.key===m[2]))throw Error('Use one class or class/spec per line, e.g. priest/holy=2 or warrior=3.');
  const cls=m[1]!,spec=m[2]??'';
  if(result.some(r=>r.cls===cls&&(!spec||!r.spec||r.spec===spec)))throw Error('Use either a whole class or individual specs for that class, with each target listed once.');
  result.push({cls,spec,seats:Number(m[3])});
 }
 if(result.length>15||result.reduce((n,r)=>n+r.seats,0)>(capacity??100))throw Error('Use at most 15 targets within the event capacity (100 maximum).');
 return result;
}
export async function targets333(env:Env,a:GuildActor219,e:CalendarEvent219):Promise<Target333[]>{
 const [rows]=await guildActorBatch219(env,a,[env.DB.prepare("SELECT json_extract(h.fields,'$[1]') targets FROM community_event_changes h JOIN community_events e ON e.id=h.event_id WHERE e.id=? AND e.revision=? AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>"+DB_NOW+' AND '+targetMarker+' LIMIT 2').bind(e.id,e.revision)]);
 if(!rows!.results.length)return [];
 const text=(rows!.results[0] as {targets?:unknown}).targets;
 if(rows!.results.length!==1||typeof text!=='string'||text.length>600)throw Error('Composition targets could not be read.');
 return parseTargets333(text,null);
}
export async function saveTargets333(env:Env,a:GuildActor219,e:CalendarEvent219,until:number,input:string){
 const targets=parseTargets333(input,e.capacity);
 const manager=await raidOrganizerFence307(env,a,e,6);
 if(!manager)return false;
 const text=targets.map(t=>t.cls+(t.spec?'/'+t.spec:'')+'='+t.seats).join('\n'),nonce=randomToken();
 const update=env.DB.prepare('UPDATE community_events AS e SET nonce=?4,revision=revision+1,updated_at='+DB_NOW+
  ' WHERE e.id=?1 AND e.revision=?2 AND ?3>'+DB_NOW+' AND '+future+' AND ('+manager.sql+') AND '+qualifiesSql('?5')+' AND '+guildActorFence219(env,a,5))
  .bind(e.id,e.revision,until,nonce,a.id,...manager.values);
 const changed='EXISTS(SELECT 1 FROM community_events WHERE id=?1 AND nonce=?2)';
 const writes=[update,env.DB.prepare('DELETE FROM community_event_changes WHERE event_id=?1 AND '+targetMarker+' AND '+changed).bind(e.id,nonce)];
 if(text)writes.push(env.DB.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) SELECT ?1,'updated',NULL,"+DB_NOW+",json_array('compositionTargets333',?3,CAST(?4 AS INTEGER)) WHERE "+changed).bind(e.id,nonce,text,targets.reduce((total,t)=>total+t.seats,0)));
 writes.push(eventDeliveryChanged(env,e.id,nonce),eventReminderChanged(env,e.id,nonce),historyStatement(env,e.id,'updated',a.id,now(),['compositionTargets'],nonce));
 return (await guildActorBatch219(env,a,writes))[0]?.meta.changes===1;
}

export type Own333={signup_revision:number;details_revision:number;status:string;class_name:string|null;spec:string|null;note:string|null};
export async function own333(env:Env,a:GuildActor219,e:CalendarEvent219):Promise<Own333|null>{
 const [data]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT s.revision signup_revision,COALESCE(d.revision,0) details_revision,s.status,d.class_name,d.spec,d.note FROM community_event_signups s JOIN community_events e ON e.id=s.event_id LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id WHERE e.id=?1 AND e.revision=?2 AND s.discord_id=?3 AND e.op_id NOT LIKE \'team316:%\' AND e.retain_until>'+DB_NOW).bind(e.id,e.revision,a.id)]);
 return (data!.results[0] as Own333|undefined)??null;
}
export type Change333={cls:string;spec:string}|{note:string};
export async function change333(env:Env,a:GuildActor219,e:CalendarEvent219,until:number,sr:number,dr:number,c:Change333,labels?:LabelProof354){
 const choice='cls' in c;
 if(choice&&e.guild_raid&&(!c.cls||!c.spec))return false;
 const prior=choice&&e.seat_policy?await own333(env,a,e):null;
 const recalculate=choice&&e.seat_policy&&(prior?.status!=='yes'||(prior.class_name??'')!==c.cls||(prior.spec??'')!==c.spec);
 if(choice&&((c.cls!==''&&!specs333(c.cls))||(c.spec&&!specs333(c.cls)?.some(s=>s.key===c.spec))))throw Error('Choose a class and specialization from this event.');
 if(!choice&&(c.note.length>180||/[\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069\uFEFF]/u.test(c.note)))throw Error('Use one line of up to 180 characters for the organizer note.');
 // Class and note edits have their own revision. Editing a note cannot reconfirm a moved raid or change an assigned place.
 const unlock=(choice?c.cls:c.note)?' AND '+cutoffSql332()+'>'+DB_NOW:'';
 const col=choice?'class_name=excluded.class_name,spec=excluded.spec':'note=excluded.note';
 const write=env.DB.prepare(`INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,note,revision)
 SELECT e.id,s.discord_id,?6,?7,?8,1 FROM community_event_signups s JOIN community_events e ON e.id=s.event_id
 LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
 WHERE e.id=?1 AND e.revision=?2 AND s.discord_id=?3 AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND s.revision=?4 AND COALESCE(d.revision,0)=?5 AND ?9>${DB_NOW} AND ${future}${unlock}
 ${choice?`AND NOT (${automaticSeatSql335('s')} AND ${offerSql374('s','e.starts_at')})`:''}
 ${labels?'AND '+labelFence354(env,'?10','?3'):''}
 ON CONFLICT(event_id,discord_id) DO UPDATE SET ${col},revision=raid_signup_details333.revision+1 WHERE raid_signup_details333.revision=?5`).
 bind(e.id,e.revision,a.id,sr,dr,choice&&c.cls?c.cls:null,choice&&c.spec?c.spec:null,!choice&&c.note?c.note:null,until,...(labels?[JSON.stringify(labels)]:[]));
 // Retire a reserve on a successful class switch, never on a spec or note edit.
 // Run after seat policy consumes changes() from the admitted class write.
 const invalidate=choice?[env.DB.prepare(`DELETE FROM community_event_changes WHERE event_id=?1 AND actor=?2
    AND CASE WHEN json_valid(fields) THEN json_extract(fields,'$[0]')='reserve343' AND json_extract(fields,'$[3]') IS NOT ?3 END
    AND EXISTS(SELECT 1 FROM raid_signup_details333 d WHERE d.event_id=?1 AND d.discord_id=?2
      AND d.class_name IS ?3 AND d.revision=?4)
    ${labels?`AND EXISTS(SELECT 1 FROM community_events e WHERE e.id=?1 AND e.revision=?5 AND ${labelFence354(env,'?6','?2')})`:''}`)
    .bind(e.id,a.id,c.cls||null,dr+1,...(labels?[e.revision,JSON.stringify(labels)]:[]))]:[];
 return (await guildActorBatch219(env,a,[write,...(recalculate?guildSeatStatements335(env,e.id,a.id,'','maintain',dr+1):[]),...invalidate]))[0]?.meta.changes===1;
}
export type OfficerRow333={name:string;class_name:string|null;spec:string|null;note:string|null;decision:string|null};
export async function assignedClasses333(env:Env,a:GuildActor219,e:CalendarEvent219){
 const [data]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT d.class_name cls,d.spec,COUNT(*) AS n FROM community_event_signups s
 JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id JOIN community_events e ON e.id=s.event_id
 WHERE e.id=?1 AND e.revision=?2 AND ${future} AND s.status IN('yes','tentative') AND s.decision='accepted'
 AND s.rsvp_starts_at=e.starts_at AND d.class_name IS NOT NULL AND ${eventParticipantSql226(env,'s.discord_id')} GROUP BY d.class_name,d.spec`).bind(e.id,e.revision)]);
 return data!.results as {cls:string;spec:string|null;n:number}[];
}
export async function officer333(env:Env,a:GuildActor219,e:CalendarEvent219,until:number,page:number):Promise<OfficerRow333[]|null>{
 const manager=await raidOrganizerFence307(env,a,e,6);
 if(!manager)return null;
 const sql=`SELECT COALESCE(s.character_name,${eventParticipantNameSql226(env,'u')}) name,d.class_name,d.spec,d.note,s.decision
 FROM community_event_signups s JOIN community_events e ON e.id=s.event_id JOIN site_users u ON u.discord_id=s.discord_id
 LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
 WHERE e.id=?1 AND e.revision=?2 AND ?3>${DB_NOW} AND ${future} AND (${manager.sql}) AND ${qualifiesSql('?5')} AND ${guildActorFence219(env,a,5)}
 AND s.status IN('yes','tentative') AND ${eventParticipantSql226(env,'s.discord_id')} ORDER BY name,s.discord_id LIMIT 6 OFFSET ?4`;
 const [rows]=await guildActorBatch219(env,a,[env.DB.prepare(sql).bind(e.id,e.revision,until,(page-1)*5,a.id,...manager.values)]);
 return rows!.results as OfficerRow333[];
}

