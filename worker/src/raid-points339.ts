import type {Env} from './env';
import type {GuildActor219} from './guild-command-authority219';
import {guildActorBatch219,guildActorFence219} from './guild-command-authority219';
import {readCalendar219} from './guild-calendar219';
import {retainedRaidOrganizer331} from './guild-roster-decisions307';
import {eventParticipantSql226} from './guild-event-owner226';
import {communityFeatures} from './community-context';
import {validForeverInstall,OLYMPUS_FOREVER_ID} from './forever-discord';
import {sign} from './site-core';
import {now} from './db';
import {adjustmentLabel348} from './raid-points-label348';

type Operation='award'|'spend'|'reverse';
const snow=/^[1-9]\d{16,19}$/,token=/^[A-Za-z0-9_-]{22}$/;
function venue(env:Env,a:GuildActor219,until:number){
 if(a.guild!==OLYMPUS_FOREVER_ID||!validForeverInstall(env)||!communityFeatures(env).has('events')||
    !Number.isSafeInteger(until)||until>a.deadline||until<=now())throw Error('Open the current Olympus Forever raid controls.');
}
export interface PointEntry339 {receipt:string;event_id:string;starts_at:number;kind:Operation;lot:number;amount:number;reversed_receipt:string|null;at:number}
export const pointCopyColumns339='receipt,event_id,starts_at,kind,lot,amount,reversed_receipt,at';

export async function currentPointReceipt339(env:Env,a:GuildActor219,event:string,revision:number,until:number,receipt:string){
 const {e,manager}=await raidPointContext339(env,a,event,revision,until);
 if(!manager||!token.test(receipt))throw Error('Open a current ledger entry for a raid you organize.');
 const args=[event,revision,e.starts_at,until,a.id,...manager.values,receipt];
 const rows=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT p.subject,p.amount,p.lot,p.kind,p.receipt
   FROM community_events e JOIN raid_points339 p ON p.event_id=e.id AND p.starts_at=e.starts_at
   WHERE ${eventScope} AND (${manager.sql}) AND ${guildActorFence219(env,a,5)} AND ${eventParticipantSql226(env,'p.subject')}
   AND p.receipt=?${args.length} AND p.kind IN('award','spend') AND NOT EXISTS(SELECT 1 FROM raid_points339 r WHERE r.reversed_receipt=p.receipt)`).bind(...args)]);
 const record=rows[0]?.results[0] as {subject:string;amount:number;lot:number;kind:'award'|'spend';receipt:string}|undefined;
 if(!record)throw Error('This entry was already reversed or its participant is unavailable.');
 return record;
}

export async function pointWallet339(env:Env,a:GuildActor219,until:number,before:number|null=null){
 venue(env,a,until);
 if(before!==null&&(!Number.isSafeInteger(before)||before<1))throw Error('Open your points history again.');
 const out=await guildActorBatch219(env,a,[
   env.DB.prepare('SELECT COALESCE(SUM(amount),0) balance FROM raid_points339 WHERE subject=?').bind(a.id),
   env.DB.prepare('SELECT id,'+pointCopyColumns339+' FROM raid_points339 WHERE subject=?1 AND (?2 IS NULL OR id<?2) ORDER BY id DESC LIMIT 11').bind(a.id,before)
 ]);
 const rows=out[1]!.results as unknown as (PointEntry339&{id:number})[];
 return {balance:(out[0]!.results[0] as {balance:number}).balance,rows:rows.map(row=>{
   const label=adjustmentLabel348(row.event_id);
   return label&&row.receipt.startsWith('DKP')?{...row,kind:(row.kind==='reverse'?'Undo DKP ':'DKP ')+label,lot:0}:row;
 })};
}

const eventScope="e.id=?1 AND e.revision=?2 AND e.starts_at=?3 AND e.op_id NOT LIKE 'team316:%' AND e.status='scheduled' AND e.starts_at<=unixepoch() AND e.retain_until>unixepoch() AND unixepoch()<?4";
const seat=(subject:string)=>`EXISTS(SELECT 1 FROM community_event_signups s WHERE s.event_id=e.id AND s.discord_id=${subject}
 AND s.rsvp_starts_at=e.starts_at AND s.status IN('yes','tentative') AND s.decision='accepted')`;
const activeAward339=`EXISTS(SELECT 1 FROM raid_points339 award WHERE award.event_id=e.id AND award.starts_at=e.starts_at AND award.kind='award'
 AND NOT EXISTS(SELECT 1 FROM raid_points339 undo WHERE undo.reversed_receipt=award.receipt))`;
export async function pointsOpen339(env:Env,a:GuildActor219,event:string,revision:number,starts:number,until:number){
 venue(env,a,until);
 const [r]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT ${activeAward339} AS active,${seat('?5')} AS accepted FROM community_events e WHERE ${eventScope} AND ${guildActorFence219(env,a,5)}`).bind(event,revision,starts,until,a.id)]);
 const row=r?.results[0] as {active:number;accepted:number}|undefined;
 return {active:row?.active===1,accepted:row?.accepted===1};
}
export async function raidPointContext339(env:Env,a:GuildActor219,event:string,revision:number,until:number){
 venue(env,a,until);
 if(!token.test(event)||!Number.isSafeInteger(revision)||revision<1)throw Error('Open a signed raid event.');
 const e=(await readCalendar219(env,a,event))[0];
 if(!e||e.id!==event||e.revision!==revision)throw Error('The raid was changed. Open its current controls.');
 const manager=await retainedRaidOrganizer331(env,a,e,6);
 return {e,manager};
}

/** The same D1 transaction checks the original event, confirmed participant,
 * approving organizer, unspent balance and immutable operation receipt. A
 * conflict never overwrites an earlier amount or outstanding correction. */
export async function writeRaidPoints339(env:Env,a:GuildActor219,event:string,revision:number,until:number,
 op:Operation,subject:string,lot:number,points:number,reverseReceipt?:string){
 if(!['award','spend','reverse'].includes(op)||!snow.test(subject)||!Number.isSafeInteger(lot)||lot<0||lot>99||!Number.isSafeInteger(points)||points<1||points>10000||
   op!=='reverse'&&reverseReceipt!==undefined||op==='award'&&lot!==0||op==='spend'&&(lot===0||subject!==a.id)||op==='reverse'&&!token.test(reverseReceipt??''))throw Error('Check the participant, points and loot lot.');
 const {e,manager}=await raidPointContext339(env,a,event,revision,until);
 if(op==='award'&&!communityFeatures(env).has('attendance'))throw Error('Attendance awards are paused while attendance is disabled.');
 if(op!=='spend'&&!manager)throw Error('A current organizer of this raid must approve that entry.');
 // A named organizer's guard refers to parameter 5. Append operation-specific
 // parameters after all optional War Office witnesses for that same guard.
 const fence=op==='spend'?{sql:'1',values:[] as readonly string[]}:manager!;
 const params=[event,revision,e.starts_at,until,a.id,...fence.values];
 const bind=(v:string|number)=>{params.push(v);return '?'+params.length;};
 const target=bind(subject),amount=bind(points),number=bind(lot);
 const receipt=(await sign(env.COOKIE_SECRET,'raid-points339',JSON.stringify([event,e.starts_at,subject,op,op==='reverse'?reverseReceipt:lot]))).slice(0,22);
 const ref=bind(receipt),balance=`(SELECT COALESCE(SUM(amount),0) FROM raid_points339 wallet WHERE wallet.subject=${target})`;
 const admitted=`${eventScope} AND ${guildActorFence219(env,a,5)} AND (${fence.sql}) AND ${eventParticipantSql226(env,target)}`;
 let stmt:D1PreparedStatement;
 if(op==='reverse'){
   const old=bind(reverseReceipt!);
   stmt=env.DB.prepare(`INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,reversed_receipt,at)
    SELECT ${ref},p.subject,?5,p.event_id,p.starts_at,'reverse',p.lot,-p.amount,p.receipt,unixepoch()
    FROM community_events e JOIN raid_points339 p ON p.event_id=e.id AND p.starts_at=e.starts_at
    WHERE ${admitted} AND p.subject=${target} AND p.receipt=${old} AND p.kind IN('award','spend') AND ABS(p.amount)=${amount} AND p.lot=${number}
    AND ${balance}-p.amount>=0 ON CONFLICT DO NOTHING`).bind(...params);
 }else{
   const award=op==='award';
   const reason=award?"EXISTS(SELECT 1 FROM community_event_attendance t WHERE t.event_id=e.id AND t.discord_id="+target+" AND t.source='officer' AND t.state='present' AND t.recorded_at>=e.starts_at)":activeAward339+' AND '+balance+'>='+amount;
   stmt=env.DB.prepare(`INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,at)
    SELECT ${ref},${target},?5,e.id,e.starts_at,'${op}',${number},${award?'':'-'}${amount},unixepoch() FROM community_events e
    WHERE ${admitted} AND ${seat(target)} AND ${reason} ON CONFLICT DO NOTHING`).bind(...params);
 }
 const result=await guildActorBatch219(env,a,[stmt]);
 return {applied:result[0]?.meta.changes===1,receipt};
}
export interface PointRecipient339 {id:string;name:string}
type OrganizerPointEntry339=PointEntry339&PointRecipient339&{entry_id:number;can_reverse:number};
export async function pointOperations339(env:Env,a:GuildActor219,event:string,revision:number,until:number,page:number,history:boolean){
 if(!history&&!communityFeatures(env).has('attendance'))throw Error('Attendance awards are paused while attendance is disabled.');
 if(!Number.isSafeInteger(page)||page<1||!history&&page>100)throw Error('Open the raid points page again.');
 const {e,manager}=await raidPointContext339(env,a,event,revision,until);
 if(!manager)return {organizer:false,recipients:[] as PointRecipient339[],entries:[] as OrganizerPointEntry339[]};
 const base=[e.id,e.revision,e.starts_at,until,a.id,...manager.values];
 const offset='?'+(base.length+1),scope=`${eventScope} AND ${guildActorFence219(env,a,5)} AND (${manager.sql})`;
 const query=history?env.DB.prepare(`SELECT p.id entry_id,p.subject id,COALESCE(NULLIF(TRIM(s.character_name),''),'Member') name,p.receipt,p.event_id,p.starts_at,
    p.kind,p.lot,p.amount,p.reversed_receipt,p.at,(p.kind IN('award','spend') AND NOT EXISTS(SELECT 1 FROM raid_points339 undo WHERE undo.reversed_receipt=p.receipt)) AS can_reverse
    FROM community_events e JOIN raid_points339 p ON p.event_id=e.id AND p.starts_at=e.starts_at
    LEFT JOIN community_event_signups s ON s.event_id=e.id AND s.discord_id=p.subject AND s.rsvp_starts_at=e.starts_at
    WHERE ${scope} AND ${eventParticipantSql226(env,'p.subject')} AND (${offset} IS NULL OR p.id<${offset})
    ORDER BY p.id DESC LIMIT 11`).bind(...base,page===1?null:page):
  env.DB.prepare(`SELECT s.discord_id id,COALESCE(NULLIF(TRIM(s.character_name),''),'Member') name
    FROM community_events e JOIN community_event_signups s ON s.event_id=e.id AND s.rsvp_starts_at=e.starts_at
    JOIN community_event_attendance t ON t.event_id=e.id AND t.discord_id=s.discord_id
    WHERE ${scope} AND s.status IN('yes','tentative') AND s.decision='accepted' AND t.source='officer' AND t.state='present' AND t.recorded_at>=e.starts_at
    AND ${eventParticipantSql226(env,'s.discord_id')} ORDER BY name,s.discord_id LIMIT 11 OFFSET ${offset}`).bind(...base,(page-1)*10);
 const [result]=await guildActorBatch219(env,a,[query]);
 return {organizer:true,recipients:history?[]:result!.results as unknown as PointRecipient339[],entries:history?result!.results as unknown as OrganizerPointEntry339[]:[]};
}
