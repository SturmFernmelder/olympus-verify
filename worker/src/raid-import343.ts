import {transitionMode356} from './raid-transition356';
import type {Env} from './env';
import {now} from './db';
import {OLYMPUS_FOREVER_ID,FOREVER_RAID_SIGNUPS} from './forever-discord';
import {discord} from './community-event-delivery';
import {raidViewerAllows341} from './raid-poll-audience340';
import {safeDiscordText219} from './guild-utilities219';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {qualifiesSql} from './community-context';
import {eventParticipantSql226} from './guild-event-owner226';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {cutoffSql332} from './raid-signup-deadline332';
import {type CalendarEvent219,rsvpCalendar219} from './guild-calendar219';
import {reference343,stale343} from './raid-reference343';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';

const idPattern=/^[1-9]\d{16,19}$/;
const choices=new Map([['Melee','melee'],['Ranged','ranged'],['Healer','healer'],['Tank','tank'],['Absence','absent'],['Bench','bench'],['Tentative','tentative']]);
export const signupImportForm343:OpsForm343={title:'Preview Raid-Helper connection',fields:[['id','Event ID in the Forever signup forum',20,true]]};
const title='Raid-Helper · Private RSVP transfer';
function held():never{throw new OpsInput343('Cannot confirm the original Forever forum event and matching start time. Check the event ID, access and time. Nothing was imported.');}

// Public, unauthenticated event endpoint. Never send a session, bot token,
// Discord ID of the requester or Olympus roster information to Raid-Helper.
async function source(env:Env,a:GuildActor219,e:CalendarEvent219,id:string){
 if(!idPattern.test(id))held();
 const path='/guilds/'+OLYMPUS_FOREVER_ID;
 const [thread,g,m,c]=await Promise.all([discord(env,'GET','/channels/'+id),discord(env,'GET',path),
   discord(env,'GET',path+'/members/'+a.id),discord(env,'GET','/channels/'+FOREVER_RAID_SIGNUPS)]);
 const parent=c.value as Record<string,unknown>|null;
 if([g,m,c].some(x=>x.status!==200)||parent?.id!==FOREVER_RAID_SIGNUPS||parent.type!==15||
    !raidViewerAllows341(a.id,g.value,m.value,parent,(1n<<10n)|(1n<<16n)))held();
 const v=thread.value as Record<string,unknown>|null;
 if(thread.status!==200||v?.id!==id||v.type!==11||v.guild_id!==OLYMPUS_FOREVER_ID||v.parent_id!==FOREVER_RAID_SIGNUPS||
    (v.thread_metadata as {archived?:boolean})?.archived!==false||(v.thread_metadata as {locked?:boolean})?.locked!==false)held();
 try{
   const r=await fetch('https://raid-helper.xyz/api/v4/events/'+id,{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
   if(r.status!==200||!r.body)held();
   const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:false});
   let text='',size=0;
   for(;;){
     const part=await reader.read();if(part.done)break;
     if((size+=part.value.byteLength)>524288){await reader.cancel();held();}
     text+=decoder.decode(part.value,{stream:true});
   }
   const d=JSON.parse(text+decoder.decode());
   if(d?.id!==id||d.serverId!==OLYMPUS_FOREVER_ID||d.channelId!==id||d.channelType!=='post'||d.startTime!==e.starts_at||
      typeof d.title!=='string'||!Array.isArray(d.signUps)||d.signUps.length>500)held();
   const byId=new Map<string,string|null>(),duplicates=new Set<string>();
   let duplicateRows=0;
   for(const s of d.signUps){
     if(typeof s?.userId!=='string'||!idPattern.test(s.userId))continue;
     if(byId.has(s.userId)){
       duplicateRows+=duplicates.has(s.userId)?1:2;
       duplicates.add(s.userId);
     }
     byId.set(s.userId,byId.has(s.userId)||s.status!=='primary'?null:choices.get(s.className)??null);
   }
   const usable=Array.from(byId.values()).filter(Boolean).length;
   return {id,name:safeDiscordText219(d.title,80),byId,usable,duplicateRows,skipped:d.signUps.length-usable};
 }catch{held();}
}

// Only the organizer sees this read-only comparison. The source is capped at
// 500 rows. One bound array and a keyed join avoid one D1 call per raider.
// Count locally eligible accounts only. Discord access and capacity are checked
// again on the individual's own confirmation, never inferred from these totals.
async function reconciliation344(env:Env,a:GuildActor219,e:CalendarEvent219,nonce:string,external:Awaited<ReturnType<typeof source>>){
 // The creator branch of the organizer fence reserves ?5 for the signed actor.
 const manager=await retainedRaidOrganizer331(env,a,e,8);
 if(!manager)stale343();
 const choices=Array.from(external.byId).filter(([,choice])=>choice!==null);
 const [result]=await guildActorBatch219(env,a,[env.DB.prepare(`WITH source344 AS MATERIALIZED (
    SELECT json_extract(value,'$[0]') AS account,json_extract(value,'$[1]') AS choice FROM json_each(?4)
   ), eligible344 AS (
    SELECT p.account,p.choice,s.status,s.raid_role,s.rsvp_starts_at
    FROM source344 p LEFT JOIN community_event_signups s ON s.event_id=?1 AND s.discord_id=p.account
    WHERE ${eventParticipantSql226(env,'p.account')}
      AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs j WHERE j.subject_id=p.account AND j.state<>'complete')
   )
   SELECT count(x.account) AS eligible,count(x.status) AS answered,
     count(*) FILTER(WHERE x.status='no') AS withdrawals,
     count(*) FILTER(WHERE x.rsvp_starts_at<>e.starts_at) AS moved,
     count(*) FILTER(WHERE x.rsvp_starts_at=e.starts_at AND (
       (x.status='no' AND x.choice IN ('tank','healer','melee','ranged')) OR
       (x.status='yes' AND (x.choice='absent' OR x.raid_role<>CASE
         WHEN x.choice IN ('melee','ranged') THEN 'damage' WHEN x.choice IN ('tank','healer') THEN x.choice END))
     )) AS different
   FROM community_events e LEFT JOIN eligible344 x ON 1
   WHERE e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.status='scheduled'
    AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch() AND ${cutoffSql332()}>unixepoch()
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 t WHERE t.event_id=e.id)
    AND ${qualifiesSql('?5')} AND (${manager.sql}) AND EXISTS(SELECT 1 FROM site_settings v
      WHERE v.key='raid-tools343:transfer:'||e.id AND json_extract(v.value,'$.nonce')=?7
        AND json_extract(v.value,'$.data')=?6 AND json_extract(v.value,'$.starts')=e.starts_at
        AND json_extract(v.value,'$.retain')>unixepoch())
   GROUP BY e.id`).bind(e.id,e.revision,e.starts_at,JSON.stringify(choices),a.id,external.id,nonce,...manager.values)]);
 const row=result?.results[0] as {eligible:number;answered:number;withdrawals:number;moved:number;different:number}|undefined;
 if(!row)stale343();
 return [
   'Organizer comparison · '+(row.eligible-row.answered)+' awaiting personal confirmation · '+row.answered+' already answered in Olympus (including '+row.withdrawals+' No) · '+(external.usable-row.eligible)+' without confirmed local eligibility.',
   'Held source rows · '+external.duplicateRows+' with duplicate IDs · '+(external.skipped-external.duplicateRows)+' unsupported or incomplete.',
   'Existing answers · '+row.moved+' before a time change · '+row.different+' clear Yes/No or role differences. Tentative replies and damage specializations are not compared.',
   'Each member must still pass the live access and capacity checks. Keep the original signup available until you finish the review.'
 ];
}
export async function signupImport343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,fields:Record<string,string>):Promise<OpsView343>{
 const mode=await transitionMode356(env);
 if(mode==='local')throw new OpsInput343('Olympus only. Use the original Olympus date to respond.');
 const ref=await reference343(env,a,e,'transfer',value);
 const active=e.status==='scheduled'&&e.starts_at>now()&&e.signup_cutoff>now();
 const connected=ref.valid?.data;
 const actions:NonNullable<OpsView343['actions']>=[];
 const lines=['Only a matching Discord account can confirm its own preference. Existing Olympus responses and seat decisions are preserved.'];
 if(value.startsWith('c')&&value.slice(11,12)===':'){
   await ref.commit('');return {title,lines:['Disconnected. Existing Olympus responses are unchanged.']};
 }
 const setup=value==='form'||value.startsWith('c');
 if(mode==='finish'){
   if(setup)throw new OpsInput343('New connections are closed. Existing personal confirmations are still available.');
   lines.push('Existing connections only. Do not disconnect until all replies have been reviewed.');
 }
 if(setup&&(!ref.manager||!active))stale343();
 if(ref.manager&&ref.hasStoredPair){
    if(!connected)lines.push('The previous connection no longer matches this date. Check the original signup, then disconnect it if appropriate.');
    actions.push({label:'Disconnect this source',value:await ref.token('c','')});
 }
 const id=setup?value==='form'?fields.id!:value.slice(11).split(':')[0]!:connected;
 if(!id||!active){
    if(value!=='view')stale343();
    lines.push(!active?'Transfers close with signups.':mode==='finish'?'No matching source. Use your Olympus signup.':ref.manager?'Enter the numeric Raid-Helper event ID to review the pairing.':'The organizer has not connected a matching Raid-Helper event.');
    return {title,lines,actions,form:mode==='open'&&active&&ref.manager};
 }
 if(value.startsWith('c'))await ref.assert('c',id);
 let external:Awaited<ReturnType<typeof source>>;
 try{external=await source(env,a,e,id);}
 catch(err){
   if(value!=='view')throw err;
   return {title,lines:[...lines,'The source is unavailable. Check the original thread, access and start time. Transfers are held.'],
     ...(ref.manager?{form:mode==='open',actions}:{})};
 }
 if(setup){
   if(value==='form')return {title,lines:[...lines,external.name+' → '+safeDiscordText219(e.title,80),new Date(e.starts_at*1000).toISOString(),
     external.usable+' unique supported responses · '+external.skipped+' held. Connecting enables private confirmation only.'],
     actions:[{label:'Connect this event for private confirmation',value:await ref.token('c',id)}]};
   await ref.commit(id);
   return {title,lines:['Connected for private confirmation. No signups were written.']};
 }
 const [existing]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(e.id,a.id)]);
 const mine=external.byId.get(a.id);
 if(value!=='view'){
   if(!mine||!ref.valid||existing?.results.length)stale343();
   await ref.assert('r',mine);
   if(!await rsvpCalendar219(env,a,e.id,e.revision,mine,ref.valid.nonce))throw new OpsInput343('Your current response could not be added. Check signup capacity, deadline and your existing RSVP before trying again.');
   return {title,lines:['Saved your '+mine+' response. The organizer still controls seat assignments. The original signup is unchanged.']};
 }
 if(ref.manager&&ref.valid)lines.push(external.name+' · '+external.usable+' unique supported responses · '+external.skipped+' held.',
    ...await reconciliation344(env,a,e,ref.valid.nonce,external));
 if(existing?.results.length)lines.push('You already responded in Olympus. Your current response takes priority.');
 else if(!mine)lines.push('No unique supported response for this Discord account. Use the normal Olympus signup.');
 else{
   lines.push('Your response is '+mine+'. Confirm to add it here. No seat, reminder or character is assigned.');
   actions.unshift({label:'Confirm my '+mine+' RSVP',value:await ref.token('r',mine)});
 }
 return {title,lines,actions,form:mode==='open'&&ref.manager};
}
