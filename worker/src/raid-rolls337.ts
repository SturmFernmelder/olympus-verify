import type {Env} from './env';
import type {GuildActor219} from './guild-command-authority219';
import {guildActorBatch219,guildActorFence219} from './guild-command-authority219';
import {communityFeatures,DB_NOW,randomToken} from './community-context';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantSql226} from './guild-event-owner226';
import {readCalendar219} from './guild-calendar219';
import {ownRaidRoll337,sampleLimit337} from './raid-roll-record337';

const marker=(alias:string,kind:string)=>`json_extract(${alias}.fields,'$[0]')='${kind}'`;
const no= (kind:string)=>`COALESCE((SELECT MAX(json_extract(h.fields,'$[1]')) FROM community_event_changes h
  WHERE h.event_id=e.id AND ${marker('h',kind)} AND json_extract(h.fields,'$[2]')=e.starts_at),0)`;
const opened=no('rollOpen337'),closed=no('rollClose337');
const currentParticipant=`h.event_id=e.id AND ${marker('h','participantRoll337')} AND json_extract(h.fields,'$[4]')=e.starts_at`;
const matching=`${currentParticipant} AND json_extract(h.fields,'$[1]')=?3`;
const live=`e.status='scheduled' AND e.starts_at+60*e.duration_min>${DB_NOW}`;
function sample(){
 const words=new Uint32Array(4);
 for(let tries=0;tries<3;tries++){crypto.getRandomValues(words);for(const n of words)if(n<sampleLimit337)return n;}
 throw Error('The random sample could not be generated. Open this round again.');
}
export type RollAction337='view'|'open'|'close'|'draw'|'results';
export async function eventRolls337(env:Env,a:GuildActor219,eventId:string,revision:number,
 until:number,round:number,action:RollAction337,page:number){
 if(a.guild!==OLYMPUS_FOREVER_ID||!communityFeatures(env).has('events')||until>a.deadline||
   !Number.isInteger(round)||round<0||round>20||!Number.isInteger(page)||page<1||page>100)throw Error('Open a current Forever raid round.');
 const e=(await readCalendar219(env,a,eventId))[0];
 if(!e||e.id!==eventId||e.revision!==revision)throw Error('Open the current guild raid to view rolls.');
 const base=[eventId,revision,round,until,a.id];
 const scope=`e.id=?1 AND e.revision=?2 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>${DB_NOW} AND ${DB_NOW}<?4
   AND ?3 BETWEEN 0 AND 20 AND ${guildActorFence219(env,a,5)}`;
 const seat=(who:string)=>`EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=${who}
   AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND s.decision='accepted')`;
 const manage=await retainedRaidOrganizer331(env,a,e,6);
 if(action==='open'||action==='close'){
   if(!manage||!round)throw Error('A current organizer must open or close this raid round.');
   const opening=action==='open';
   const compare=opening?`${opened}=?3-1 AND ${closed}=?3-1`:`${opened}=?3 AND ${closed}=?3-1`;
   // SQLite serializes the compare and insert. A double click, stale form or
   // competing organizer can only read back the original round.
   await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
     SELECT e.id,NULL,'updated',${DB_NOW},json_array('${opening?'rollOpen337':'rollClose337'}',?3,e.starts_at) FROM community_events e
     WHERE ${scope} AND ${live} AND (${manage.sql}) AND ${compare}`).bind(...base,...manage.values)]);
 }else if(action==='draw'){
   if(!round)throw Error('Choose an open roll round.');
   await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO community_event_changes(event_id,actor,action,at,fields)
      SELECT e.id,?5,'updated',${DB_NOW},json_array('participantRoll337',?3,?6,?7,e.starts_at) FROM community_events e WHERE ${scope}
      AND ${live} AND ${opened}=?3 AND ${closed}=?3-1 AND ${seat('?5')} AND ${eventParticipantSql226(env,'?5')}
      AND NOT EXISTS(SELECT 1 FROM community_event_changes h WHERE ${matching} AND h.actor=?5)`)
     .bind(...base,sample(),randomToken())]);
 }
 const state=(await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${opened} opened,${closed} closed,(${live}) live,
   ${seat('?5')} seated,(SELECT h.fields FROM community_event_changes h WHERE ${currentParticipant}
   AND json_extract(h.fields,'$[1]')=CASE WHEN ?3=0 THEN ${opened} ELSE ?3 END AND h.actor=?5) own
   FROM community_events e WHERE ${scope}`).bind(...base)]))[0]!.results[0] as
   {opened:number;closed:number;live:number;seated:number;own:string|null}|undefined;
 if(!state||!Number.isInteger(state.opened)||state.opened<round||state.opened>20||![state.closed,state.closed+1].includes(state.opened))throw Error('The current roll round could not be confirmed.');
 const own=ownRaidRoll337(state.own);
 if(state.own!==null&&!own)throw Error('The existing roll receipt could not be confirmed.');
 if(action==='draw'&&!own)throw Error('Rolling requires an accepted seat in this occurrence and an open round. Open the current round again.');
 let results:{label:string;result:number;sample:number;receipt:string}[]=[];
 if(action==='results'){
   if(!manage||!round||round>state.opened)throw Error('These round results require current organizer access.');
   const rows=(await guildActorBatch219(env,a,[env.DB.prepare(`SELECT h.fields,
     COALESCE(NULLIF(TRIM(s.character_name),''),'Participant') label FROM community_events e
     JOIN community_event_changes h ON ${matching}
     LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=h.actor AND s.rsvp_starts_at=e.starts_at
     WHERE ${scope} AND (${manage.sql}) AND h.actor IS NOT NULL AND ${eventParticipantSql226(env,'h.actor')}
     ORDER BY json_extract(h.fields,'$[2]')%100 DESC,h.id LIMIT 11 OFFSET ${(page-1)*10}`).bind(...base,...manage.values)]))[0]!.results as {fields:unknown;label:unknown}[];
   results=rows.map(r=>{
     const v=ownRaidRoll337(r.fields);if(!v||v.round!==round||typeof r.label!=='string')throw Error('A retained roll receipt could not be confirmed.');
     return {label:r.label,result:v.result,sample:v.sample,receipt:v.receipt};
   });
 }
 return {opened:state.opened,closed:state.closed,live:!!state.live,seated:!!state.seated,organizer:!!manage,own,results};
}
