import type {Env} from './env';
import {now} from './db';
import {sign} from './site-core';
import {communityFeatures,randomToken} from './community-context';
import {destination,discord} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,guildOrganizerMemberNow219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantSql226} from './guild-event-owner226';
import type {CalendarEvent219} from './guild-calendar219';
import {OpsInput343,type OpsView343} from './raid-ops-types343';
import {ownSeatAccess347,InventoryHold346,inventory343,emptyRoom343,foreverMember343,sourceAccess343,SeatRead344,effect343,snow343,Uncertain343,type Owned343} from './raid-resources343-provider';

import {reactionPost348} from './raid-forum342';
import {ReactionUnavailable348,readReactions348} from './raid-reactions348';

const prefix='raid-resources343:',idPattern=/^[A-Za-z0-9_-]{22}$/;
const maxSeats=40,batch=4;
type State='claimed'|'active'|'closed'|'unknown'|'held';
// These codes contain no member identities, credentials or provider payloads.
const stages344={
  inventory:'Check that the temporary role, room, access rules and holder count still match.',
  authority:'Check the original organizer’s current server membership and raid permissions.',
  event:'Refresh the raid and compare its time and organizer with the original approval.',
  reaction:'Check the original #raid-signups post and its ✅ reactions. Restore read access or review the mode. Never repost a held signup.',
  roster:'Check the current signup list and any retired accounts.',
  member:'Check the accepted raider’s Forever membership and role status.',
  source:'Check the accepted raider’s current Asmongold membership and guild access.',
  seat:'Compare the accepted seat with the current start time and signup.',
  room:'Check whether the temporary room changed or its text chat contains messages.',
  receipt:'Review the saved resource receipt and Discord audit log.'
};
type Stage344=keyof typeof stages344;
const inventoryNotes346={
  role:'Compare the temporary role’s settings and position with the original role in Discord.',
  voice:'Check the original voice room, chat and permissions. Only Wick’s exact Quarantine restriction is allowed alongside the original rules.',
  reuse:'Check for a duplicate resource name or another channel using this temporary role.',
  holders:'Compare the Discord role holder count with the recorded assignments.'
};
type Entry=Owned343&{state:State;choice?:string;recovery?:string;reaction?:string;optIns?:number;waiting?:number;inventoryCheck?:keyof typeof inventoryNotes346;stage?:Stage344;readCode?:number;readAttempts?:number;closingHold?:boolean;nonce:string;owner:string;issuer:string;revision:number;starts:number;expires:number;next:number;
  retain:number;cursor:number;unmatched?:number;seal?:string};
type Source={id:string;actor:string;birth:string;generation:string|null;version:number;revision:number;starts:number;
  ends:number;retain:number;status:string;closed:number;accepted:number};
type Seat={id:string;eligible:number;birth:string|null;generation:string|null};
const unavailable=()=>new OpsInput343('Reopen this guild raid as its original organizer in Olympus Forever.');
const changed=()=>new OpsInput343('The raid or resource status changed. Review the latest details before confirming.');
const enabled=(env:Env)=>validForeverInstall(env)&&destination(env)?.guild===guild&&!!env.DISCORD_BOT_TOKEN&&
  env.EVENT_DISCORD_DELIVERY==='on'&&communityFeatures(env).has('events');
const accepted=(env:Env)=>`s.decision='accepted' AND s.status='yes' AND s.rsvp_starts_at=e.starts_at
  AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs pending348 WHERE pending348.subject_id=s.discord_id AND pending348.state<>'complete')
  AND ${eventParticipantSql226(env,'s.discord_id')}`;
const source=(env:Env,id:string)=>env.DB.prepare(`SELECT e.id,e.created_by actor,e.revision,e.starts_at starts,
  e.ends_at ends,e.retain_until retain,e.status,e.publication_closed closed,u.account_incarnation birth,
  u.session_version version,p.generation,(SELECT count(*) FROM community_event_signups s
    WHERE s.event_id=e.id AND ${accepted(env)}) accepted
  FROM community_events e JOIN site_users u ON e.created_by=u.discord_id LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
  WHERE e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
    AND NOT EXISTS(SELECT 1 FROM privacy_serving_jobs pending348 WHERE pending348.subject_id=e.created_by AND pending348.state<>'complete')
    AND NOT EXISTS(SELECT 1 FROM raid_team_events316 teams348 WHERE teams348.event_id=e.id)
    AND ${eventParticipantSql226(env,'e.created_by')}`).bind(id);
const current=(s:Source)=>s.status==='scheduled'&&!s.closed&&s.ends>now()&&s.starts<=now()+86400&&s.accepted<=maxSeats;
const record=(env:Env,id:string)=>env.DB.prepare('SELECT value FROM site_settings WHERE key=?1').bind(prefix+id);
const signEntry=(env:Env,id:string,q:Entry)=>sign(env.COOKIE_SECRET,'raid-resources343',
  JSON.stringify([guild,bot,id,{...q,seal:undefined}]));
const ownerProof=(env:Env,s:Source)=>sign(env.COOKIE_SECRET,'raid-resources-owner343',
  JSON.stringify([guild,bot,s.id,s.actor,s.birth,s.generation,s.version,s.starts,s.ends]));
const issuerProof=(env:Env,s:Source)=>sign(env.COOKIE_SECRET,'raid-resources-issuer343',
  JSON.stringify([guild,bot,s.id,s.actor,s.birth,s.generation]));
const tag=(env:Env,q:Entry,id:string)=>sign(env.COOKIE_SECRET,'raid-seat343',q.nonce+'|'+id);
const nameFor=(s:Source,signature:string)=>'Olympus raid '+new Date(1000*s.starts).toISOString().slice(0,16).replace('T',' ')+' UTC '+signature.slice(0,8);
async function parse(env:Env,id:string,raw:string):Promise<Entry>{
  const q:Entry=JSON.parse(raw);
  if(!q||q.recovery!==undefined&&(!q.reaction||!idPattern.test(q.recovery))||q.choice!==undefined&&(!idPattern.test(q.choice)||!!q.reaction)||q.reaction!==undefined&&!snow343(q.reaction)||!idPattern.test(id)||!idPattern.test(q.nonce)||q.seal!==await signEntry(env,id,q)||
      q.role!==undefined&&!snow343(q.role)||q.room!==undefined&&(!q.role||!q.voice||!snow343(q.room))||
      !Array.isArray(q.grants)||q.grants.length>maxSeats||new Set(q.grants).size!==q.grants.length)throw changed();
  return q;
}

// Compare-and-set before the first POST. A lost response, crash or lost
// settlement cannot reissue a create, grant or deletion from the timer.
async function save(env:Env,id:string,q:Entry,old:string|null,a?:GuildActor219){
  q.seal=await signEntry(env,id,q);
  const raw=JSON.stringify(q);
  const statement=env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at)
    SELECT ?1,?2,unixepoch() WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?3
    ON CONFLICT(key) DO UPDATE SET value=?2,updated_at=unixepoch(),updated_by=NULL WHERE site_settings.value=?3`)
    .bind(prefix+id,raw,old);
  const result=a?(await guildActorBatch219(env,a,[statement]))[0]:await statement.run();
  if(result?.meta.changes!==1)throw changed();
  return raw;
}
const seatRows=(env:Env,id:string,one:string|null)=>env.DB.prepare(`SELECT s.discord_id id,u.account_incarnation birth,p.generation,
    CASE WHEN ${accepted(env)} THEN 1 ELSE 0 END eligible
  FROM community_event_signups s JOIN community_events e ON s.event_id=e.id
    LEFT JOIN site_users u ON u.discord_id=s.discord_id LEFT JOIN privacy_subjects p ON p.subject_id=s.discord_id
  WHERE s.event_id=?1 AND (?2 IS NULL OR s.discord_id=?2) ORDER BY s.discord_id LIMIT 501`).bind(id,one);
async function roster(env:Env,id:string,q:Entry){
  const rows=(await seatRows(env,id,null).all<Seat>()).results;
  if(rows.length>500||rows.some(r=>!snow343(r.id)))throw changed();
  const indexed=new Map<string,Seat>();
  // Only event-randomized MACs survive the request. Never persist a participant
  // list, seat labels, attendance history, Discord names or raw user IDs.
  for(const row of rows)indexed.set(await tag(env,q,row.id),row);
  return indexed;
}

async function process(env:Env,id:string,q:Entry,old:string|null,action:'start'|'sync'|'end',a?:GuildActor219){
  let stage:Stage344='inventory';
  q.state='claimed';q.next=0;
  if(action==='end'&&!q.closingHold)delete q.readAttempts;
  delete q.stage;delete q.waiting;delete q.inventoryCheck;delete q.readCode;delete q.closingHold;
  let wire=await save(env,id,q,old,a);
  const checkpoint=async()=>{stage='receipt';wire=await save(env,id,q,wire);};
  // The creation consent also authorizes automatic end-of-raid cleanup.
  // Losing account authority stops further grants, never transfers authority.
  const guard=async(closing=false)=>{
    stage='event';
    if(!enabled(env))throw unavailable();
    if(!closing){
      const event=await source(env,id).first<Source>();
      if(!event||!current(event)||a&&(event.actor!==a.id||event.revision!==q.revision)||q.owner!==await ownerProof(env,event))throw changed();
      // The attended account is the organizer. guildStaffNow219 already reads
      // both servers. Do not immediately repeat those two membership reads.
      stage='authority';
      if(!(a?await guildStaffNow219(env,a,true):await guildOrganizerMemberNow219(env,event.actor,guild,true)))throw unavailable();
      stage='event';
      const fresh=await source(env,id).first<Source>();
      if(!fresh||!current(fresh)||a&&fresh.revision!==q.revision||q.owner!==await ownerProof(env,fresh))throw changed();
    }else if(a){
      stage='authority';
      if(!await guildStaffNow219(env,a,true))throw unavailable();
      stage='event';
      const owner=await source(env,id).first<Source>();
      if(!owner||owner.actor!==a.id||owner.revision!==q.revision||q.issuer!==await issuerProof(env,owner))throw changed();
    }
    stage='receipt';
    if(!enabled(env)||(await record(env,id).first('value'))!==wire)throw changed();
  };
  try{
    if(action==='start'){
      await inventory343(env,q);
      await guard();
      await effect343(env,q,'role');
      await checkpoint();
      if(q.voice){
        stage='inventory';
        await inventory343(env,q);
        await guard();
        await effect343(env,q,'room');
        await checkpoint();
      }
    }
    if(!q.role)throw changed();
    stage='roster';
    const seats=await roster(env,id,q);
    if(action==='end'){
      // IDs must be both signed receipts and exact unchanged Discord objects.
      // Compare all current role holders against receipts before deleting either.
      const role=q.role;
      const cleanupGuard=async()=>{
        stage='member';
        let confirmed=0;
        for(let offset=0;offset<q.grants.length;offset+=batch){
          const matches=await Promise.all(q.grants.slice(offset,offset+batch).map(async hash=>{
            const seat=seats.get(hash);
            return seat&&(await foreverMember343(env,seat.id))?.roles.includes(role);
          }));
          confirmed+=matches.filter(Boolean).length;
        }
        stage='room';
        if(q.room)await emptyRoom343(env,q);
        stage='inventory';
        if(await inventory343(env,q)!==confirmed)throw changed();
        await guard(true);
      };
      if(q.room){
        await cleanupGuard();
        await effect343(env,q,'retireRoom');
        await checkpoint();
      }
      await cleanupGuard();
      await effect343(env,q,'retireRole');
      q.state='closed';q.next=0;
    }else{
      if(q.voice&&!q.room)throw changed();
      // Account erasure can remove a signup before its Discord assignment.
      // A grant receipt never identifies a missing member. Continue known
      // revocations but withhold new assignments until the count reconciles.
      stage='inventory';
      const missing=q.grants.filter(hash=>!seats.has(hash));
      if(missing.length){
        const known=q.grants.filter(hash=>seats.has(hash));
        const count=await inventory343(env,q);
        if(count===known.length){
          let matches=0;
          for(let offset=0;offset<known.length;offset+=batch){
            const found=await Promise.all(known.slice(offset,offset+batch).map(async h=>
              (await foreverMember343(env,seats.get(h)!.id))?.roles.includes(q.role!)));
            matches+=found.filter(Boolean).length;
          }
          if(matches===count&&await inventory343(env,q)===count){
            q.grants=known;
            missing.length=0;
          }
        }
      }
      q.unmatched=missing.length;
      // Resolve consent only for otherwise eligible seats. Process a lost seat
      // even when Discord cannot supply a complete reaction list.
      const mustRevoke=[...seats].some(([hash,s])=>!s.eligible&&q.grants.includes(hash));
      let optIns:Set<string>|undefined;
      let reactionHold:ReactionUnavailable348|SeatRead344|undefined;
      if(q.reaction&&!mustRevoke){
        stage='reaction';
        await guard();
        stage='reaction';
        try{
          optIns=await selectedSeats354(env,id,q,seats,await readReactions348(env,id,q.revision,q.reaction));
          q.optIns=[...seats.values()].filter(s=>s.eligible&&optIns!.has(s.id)).length;
        }catch(err){
          // Missing reaction evidence can neither grant a seat nor prove
          // withdrawal. Existing holders still need both guild access checks.
          if(!(err instanceof ReactionUnavailable348||err instanceof SeatRead344))throw err;
          reactionHold=err;
          // Preserve uncertain holders and forbid new grants during an
          // outage. A saved private withdrawal remains independently valid.
          optIns=await selectedSeats354(env,id,q,seats,new Set([...seats.values()].map(s=>s.id)));
        }
      }
      const candidates=[...seats].filter(([hash,s])=>s.eligible||q.grants.includes(hash));
      const choices=q.choice?await selectedSeats354(env,id,q,seats):null;
      const wanted=(s:Seat)=>s.eligible&&(!choices||choices.has(s.id))&&(!q.reaction||optIns?.has(s.id));
      const revoke=candidates.filter(([hash,s])=>q.grants.includes(hash)&&(!s.eligible||!mustRevoke&&!wanted(s)));
      const rest=mustRevoke&&q.reaction?[]:candidates.filter(([hash,s])=>wanted(s)&&
        ((!missing.length&&!reactionHold)||q.grants.includes(hash)));
      const cursor=q.cursor%Math.max(1,rest.length);
      const page=[...revoke,...rest.slice(cursor),...rest.slice(0,cursor)].slice(0,batch);
      // Cron has no recent interactive staff check. Always establish one
      // before inspecting members and again at each actual mutation.
      if(!a||!page.length)await guard();
      if(!page.length){
        stage='inventory';
        await inventory343(env,q);
      }
      let waiting=0;
      for(const [hash,s] of page){
        stage='inventory';
        const count=await inventory343(env,q);
        stage='member';
        const member=await foreverMember343(env,s.id),had=q.grants.includes(hash);
        const has=!!member?.roles.includes(q.role);
        if(has&&!had)throw changed();
        stage='source';
        const grant=!!wanted(s)&&(!reactionHold||has)&&!!member?.ok&&await sourceAccess343(env,s.id);
        if(wanted(s)&&!grant)waiting++;
        if(grant&&!has&&missing.length)continue;
        if(grant!==has){
          if(grant&&(count!==q.grants.length||q.grants.length>=maxSeats))throw changed();
          await guard();
          stage='seat';
          const current=await seatRows(env,id,s.id).first<Seat>();
          if(!current||current.eligible!==s.eligible||current.birth!==s.birth||current.generation!==s.generation)throw changed();
          if(q.reaction&&s.eligible&&(grant||!wanted(s))){
            stage='reaction';
            const reacted=reactionHold?new Set([s.id]):await readReactions348(env,id,q.revision,q.reaction);
            const latest=await selectedSeats354(env,id,q,new Map([[hash,current]]),reacted);
            if(latest.has(s.id)!==grant)throw changed();
            await guard();
            const last=await seatRows(env,id,s.id).first<Seat>();
            if(!last?.eligible||last.birth!==s.birth||last.generation!==s.generation)throw changed();
          }
          if(q.choice&&current.eligible&&(grant||!wanted(s))){
            const active=await selectedSeats354(env,id,q,new Map([[hash,current]]));
            if(active.has(current.id)!==grant)throw changed();
          }
          await effect343(env,q,grant?'assign':'revoke',s.id);
        }
        if(had!==grant){
          q.grants=grant?[...q.grants,hash]:q.grants.filter(x=>x!==hash);
          await checkpoint();
        }
      }
      if(waiting)q.waiting=waiting;
      q.cursor=rest.length?(cursor+Math.max(0,page.length-revoke.length))%rest.length:0;
      if(reactionHold){stage='reaction';throw reactionHold;}
      q.state=missing.length?'held':'active';q.next=Math.min(q.expires,now()+60);
    }
    delete q.readAttempts;
  }catch(err){
    // Even a successful remote write followed by a failed settlement may
    // have taken effect. No blind replay, even for a moderator.
    q.state=err instanceof Uncertain343?'unknown':'held';
    q.next=q.state==='held'&&q.role&&q.expires>now()?q.expires:0;
    if(q.state==='held'){
      q.stage=stage;
      if(err instanceof InventoryHold346)q.inventoryCheck=err.check;
      if(action==='end')q.closingHold=true;
      if(err instanceof SeatRead344){
        q.readCode=err.code;
        // Only resume a fully provisioned job. Never repeat an ambiguous
        // POST, PUT or DELETE, or convert an early manual end into a grant.
        const automaticEnd=action==='end'&&!a;
        if(q.role&&(automaticEnd||action!=='end'&&(!q.voice||q.room))&&(q.readAttempts??0)<2){
          q.readAttempts=(q.readAttempts??0)+1;
          q.next=automaticEnd?now()+90:Math.min(q.expires,now()+90);
        }
      }
      // Keep checking up to four known holders per tick during an extended
      // reaction outage. Stop at expiry or when no assignment remains.
      if(stage==='reaction'&&q.reaction&&q.grants.length&&q.next===q.expires){
        q.next=Math.min(q.expires,now()+180);
      }
    }
  }
  await checkpoint();
}

export const resourcesDue343=`key GLOB 'raid-resources343:*' AND CASE WHEN json_valid(value) THEN
  (json_extract(value,'$.state') IN('active','held') AND json_extract(value,'$.next')>0 AND (
    json_extract(value,'$.next')<=unixepoch() OR
    (json_extract(value,'$.closingHold') IS NULL AND NOT EXISTS(SELECT 1 FROM community_events e344
      WHERE e344.id=substr(site_settings.key,length('raid-resources343:')+1) AND e344.status='scheduled'
      AND e344.starts_at=json_extract(site_settings.value,'$.starts') AND e344.ends_at+900=json_extract(site_settings.value,'$.expires')))))
  OR (json_extract(value,'$.state') IN('closed','held','unknown','claimed') AND json_extract(value,'$.retain')<=unixepoch()
    AND NOT EXISTS(SELECT 1 FROM community_events event343 WHERE event343.id=substr(site_settings.key,length('raid-resources343:')+1)
      AND event343.retain_until>unixepoch())) END`;

export async function advanceResources343(env:Env){
  if(!enabled(env))return 'disabled';
  const row=await env.DB.prepare('SELECT key,value FROM site_settings WHERE '+resourcesDue343+
    ' ORDER BY updated_at,key LIMIT 1').first<{key:string;value:string}>();
  if(!row)return 'idle';
  const id=row.key.slice(prefix.length);
  let q:Entry;
  try{q=await parse(env,id,row.value);}
  catch{
    await env.DB.prepare(`UPDATE site_settings SET value=json_set(value,'$.state','damaged','$.next',0)
      WHERE key=?1 AND value=?2`).bind(row.key,row.value).run();
    return 'held';
  }
  if(q.state==='closed'||q.retain<=now()&&q.state!=='active'){
    // A move can extend retention beyond the original signed dates. Never
    // release the creation lock on a retained event. After expiry discard
    // personal proofs, keeping only the IDs and label for moderator cleanup.
    const unresolved=q.state!=='closed'&&(q.role||q.state==='unknown'||q.state==='claimed');
    const retired=JSON.stringify({state:'review',name:q.name,room:q.room,role:q.role});
    const result=await env.DB.prepare((unresolved?'UPDATE site_settings SET value=?4,updated_at=unixepoch()':'DELETE FROM site_settings')+
      ' WHERE key=?1 AND value=?2 AND NOT EXISTS(SELECT 1 FROM community_events WHERE id=?3 AND retain_until>unixepoch())')
      .bind(row.key,row.value,id,...(unresolved?[retired]:[])).run();
    return result.meta.changes!==1?'held':unresolved?'review':'retired';
  }
  const e=await env.DB.prepare('SELECT status,starts_at,ends_at FROM community_events WHERE id=?1')
    .bind(id).first<{status:string;starts_at:number;ends_at:number}>();
  const closing=q.closingHold===true||q.expires<=now()||!e||e.status==='cancelled'||e.starts_at!==q.starts||e.ends_at+900!==q.expires;
  try{await process(env,id,q,row.value,closing?'end':'sync');}
  catch{return 'held';} // Another confirmed operation may hold this lease.
  return q.state;
}

const status:Record<State,string>={
  claimed:'An operation is in progress or unconfirmed. If this persists, ask moderators to check the Discord audit log.',
  active:'Automatic seat checks are active. Check again to see progress.',
  closed:'Cleanup confirmed. The temporary resources are gone.',
  held:'Held. Check the raid, bot permissions, role holders and room settings with a moderator before retrying.',
  unknown:'Discord did not confirm a change. Check the audit log and resources with a moderator. Automatic actions stopped.'
};

export async function resources343(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,_fields:Record<string,string>):Promise<OpsView343>{
  if(!enabled(env)||a.guild!==guild||!idPattern.test(e.id)||!await guildStaffNow219(env,a))throw unavailable();
  const [events,records]=await guildActorBatch219(env,a,[source(env,e.id),record(env,e.id)]);
  const s=events!.results[0] as Source|undefined;
  if(!s||s.actor!==a.id||s.revision!==e.revision||s.birth!==a.birth||s.generation!==a.generation||s.version!==a.version)throw unavailable();
  const raw=(records!.results[0] as {value:string}|undefined)?.value??null;
  const q=raw===null?null:await parse(env,e.id,raw);
  const owner=await ownerProof(env,s),issuer=await issuerProof(env,s),name=nameFor(s,owner);
  if(q&&q.issuer!==issuer)throw unavailable();
  const title='Temporary raid resources';
  const fresh=!q||q.state==='held'&&!q.role;
  const lines=[s.accepted+' eligible accepted signups. Only confirmed Yes seats for this start can receive the role.'];
  const actions:{label:string;value:string}[]=[];
  const expiry=s.ends+900;
  const post=current(s)&&(!q||q.state!=='closed')?await reactionPost348(env,e.id,e.revision).catch(()=>null):null;
  if(q?.choice)lines.push('Private opt-in · each accepted Yes raider must choose My temporary role in Raid operations. A withdrawal takes effect on the next successful seat check.');
  if(q?.reaction)lines.push('Reaction mode · accepted raiders can use ✅ on the original #raid-signups post. My temporary role can restore a missing choice or replace a reaction. A saved private choice takes priority.'+
    (q.optIns===undefined?'':' Last complete check found '+q.optIns+' opted in.'));
  if(fresh&&!post)lines.push('For reaction opt-in, publish this raid in #raid-signups first. Then return here before creating the temporary role or room.');
  if(q){
    lines.push(q.name+' · '+q.grants.length+(q.grants.length===1?' recorded assignment.':' recorded assignments.'),status[q.state]);
    if(q.state==='held'&&q.stage){
      lines.push(q.inventoryCheck?inventoryNotes346[q.inventoryCheck]:stages344[q.stage]);
      if(q.readCode!==undefined)lines.push((q.readCode?'Discord read returned '+q.readCode:'Discord did not return the requested information')+
        (q.closingHold&&q.next>0&&q.next!==q.expires?'. Cleanup checks will resume automatically.':
          q.next>0&&q.next<q.expires?'. A later scheduled check will verify the seats again.':'. Review the current status before continuing.'));
    }
    if(q.waiting)lines.push(q.waiting+' accepted seat'+(q.waiting===1?'':'s')+' awaiting access in the last batch. Check current server membership and guild access. Olympus checks again automatically.');
    if(q.unmatched&&q.state!=='closed')lines.push(q.unmatched+' unmatched assignments. Have a moderator compare this role’s holders with accepted seats in Discord and remove only confirmed stale assignments. Then review seat sync or cleanup. Known revocations continue.');
    if(q.role&&(q.state==='active'||q.state==='held'&&q.next>0))lines.push('Cleanup scheduled after <t:'+q.expires+':F> or if the raid is cancelled or moved.');
  }
  if(fresh){
    if(!current(s))lines.push('Choose a scheduled guild raid within 24 hours of the start, with at most 40 accepted seats.');
    else actions.push({label:'Preview temporary role',value:'role'},{label:'Preview role and private voice room',value:'voice'});
    if(current(s))actions.push({label:'Preview role with private opt-in',value:'pickrole'},{label:'Preview role and room with private opt-in',value:'pickvoice'});
    if(post&&current(s))actions.push({label:'Preview role with ✅ opt-in',value:'optrole'},{label:'Preview role and room with ✅ opt-in',value:'optvoice'});
  }else if(q.state==='active'||q.state==='held'){
    if(!q.closingHold&&q.role&&(!q.voice||q.room)&&q.owner===owner&&current(s))actions.push({label:'Review seat sync',value:'sync'});
    if(!q.closingHold&&q.role&&(!q.voice||q.room)&&q.owner===owner&&current(s)){
      if(!q.choice)actions.push({label:'Review private button or menu opt-in',value:'pick'});
      else actions.push({label:'Review clearing private opt-ins',value:'pickagain'});
      if(q.reaction||q.choice)actions.push({label:'Review reset to all accepted seats',value:'reset'});
      if(!q.reaction&&post)actions.push({label:'Review requiring ✅ for access',value:'optin'});
    }
    if(q.role)actions.push({label:'Review early cleanup',value:'end'});
  }
  const selfCheck=q&&(q.state==='active'||q.state==='held'||q.state==='closed');
  if(value==='mine'&&selfCheck){
    const checks=await ownSeatAccess347(env,a.id);
    if(!await guildStaffNow219(env,a))throw unavailable();
    return {title:'My temporary access',lines:[...checks,'This checks your own Discord access only. You also need an accepted Yes seat for this start. No assignment was made.'],
      actions:[{label:'Back to resources',value:'view'}]};
  }
  if(value==='view'){
    if(selfCheck)actions.push({label:'Check my access',value:'mine'});
    return {title,lines,actions};
  }
  const [op,time,token,...extra]=value.split(':');
  if(extra.length||!actions.some(item=>item.value===op))throw changed();
  const opt=op?.startsWith('opt');
  const confirm=(until:number)=>sign(env.COOKIE_SECRET,'raid-resources-confirm343',
    JSON.stringify([guild,bot,owner,s.revision,raw,op,until,s.accepted,opt?post?.thread:null]));
  if(time===undefined){
    const until=Math.min(a.deadline,now()+180);
    const choice=op==='pickagain'?'Require fresh private choices':op==='pickrole'?'Create private opt-in role':op==='pickvoice'?'Create opt-in role and room':op==='pick'?'Require private opt-in':op==='reset'?'Give all eligible seats access':op==='optin'?'Require ✅ on this post':op==='optvoice'?'Create opt-in role and room':op==='optrole'?'Create opt-in role':op==='end'?'Retire role and any room':op==='sync'?'Sync accepted seats':op==='voice'?'Create role and voice room':'Create role only';
    if(opt&&post)lines.push('Use ✅ on the original #raid-signups message '+post.thread+'. Only accepted Yes seats qualify. Saved private choices still override reactions. Other holders without ✅ lose temporary access. My temporary role can clear your own ✅.');
    if(op==='optin'&&q?.choice)lines.push('Existing private opt-ins and withdrawals carry over. Raiders who have no saved choice will follow the ✅ on the original post.');
    if(op==='pick'&&q?.reaction)lines.push('Switching to private access resets previous choices. Everyone must opt in again. Existing ✅ reactions stay on the post but no longer control access.');
    if(op==='pickagain')lines.push('This resets every previous private choice. All holders lose temporary access until they opt in again. This does not change their signups or seats.');
    if(op.startsWith('pick'))lines.push('Existing holders without an explicit private choice will lose this temporary role. Each accepted Yes seat must opt in under My temporary role. Earlier reactions do not carry over.');
    if(op==='reset')lines.push('Remove the opt-in requirement. Every eligible accepted seat can now receive this role even without reacting.');
    if(fresh){
      lines.push('Create '+name+' in Olympus Forever. The role has zero server permissions and is not mentionable.');
      if(op==='voice'||op==='optvoice'||op==='pickvoice')lines.push('A new 40-person voice room with this name will be visible to role holders and administrators. No existing room changes.');
      lines.push('Automatic cleanup after <t:'+expiry+':F> or if the raid is cancelled or moved removes the temporary role and any temporary room. This can disconnect callers.');
    }else if(op==='end')lines.push('Delete the temporary role and any room now, including current assignments. This can disconnect callers.');
    if(op!=='end')lines.push('Current members are checked in batches of four. Benched or declined seats lose this role. No direct messages.');
    return {title,lines,actions:[{label:'Confirm · '+choice,value:[op,until,await confirm(until)].join(':')},{label:'Cancel',value:'view'}]};
  }
  const until=Number(time);
  if(!/^\d{10}$/.test(time)||until<=now()||until>now()+180||!token||token!==await confirm(until))throw changed();
  const job:Entry=fresh?{name,owner,issuer,voice:op==='voice'||op==='optvoice'||op==='pickvoice',revision:s.revision,nonce:randomToken(),grants:[],cursor:0,
    state:'claimed',starts:s.starts,expires:expiry,retain:s.retain,next:0}:{...q,revision:s.revision};
  if(opt){
    if(!post)throw changed();
    await readReactions348(env,e.id,e.revision,post.thread).catch(()=>{throw new OpsInput343('Could not verify the original Discord post and its reactions. No mode change was saved.');});
    // Keep an explicit private withdrawal across the switch to reactions.
    job.reaction=post.thread;job.recovery=job.choice??randomToken();delete job.choice;
  }
  if(op==='reset'||op.startsWith('pick')){
    delete job.choice;delete job.reaction;delete job.recovery;delete job.optIns;
    if(op.startsWith('pick'))job.choice=randomToken();
  }
  await process(env,e.id,job,raw,fresh?'start':op==='end'?'end':'sync',a);
  return resources343(env,a,e,'view',{});
}


// A private choice is tied to the exact raid, resource generation and seat
// owner. Consent never creates a signup or bypasses the two guild checks.
const choicePrefix354=(id:string)=>'raid-tools343:choice354:'+id+':';
const choiceKey354=async(env:Env,id:string,q:Entry,s:Pick<Seat,'id'|'birth'|'generation'>)=>
  choicePrefix354(id)+await sign(env.COOKIE_SECRET,'role-choice354',JSON.stringify([id,q.nonce,q.choice??q.recovery??q.reaction,q.starts,s.id,s.birth,s.generation]));
async function selectedSeats354(env:Env,id:string,q:Entry,seats:Map<string,Seat>,selected=new Set<string>()){
  const keys=new Map<string,string>();
  for(const seat of seats.values())if(seat.eligible)keys.set(await choiceKey354(env,id,q,seat),seat.id);
  if(!keys.size)return selected;
  const rows=await env.DB.prepare(`SELECT key,value,updated_by FROM site_settings
    WHERE key IN(SELECT value FROM json_each(?1))`).bind(JSON.stringify([...keys.keys()])).all<{key:string;value:string;updated_by:string}>();
  for(const row of rows.results){
    const c=JSON.parse(row.value);
    if(keys.get(row.key)===row.updated_by&&c.starts===q.starts&&c.eventId===id&&c.retain>now()){
      if(c.choice==='yes')selected.add(row.updated_by);
      else if(c.choice==='no')selected.delete(row.updated_by);
      else if(!q.reaction||c.choice!=='follow')throw changed();
    }
  }
  return selected;
}
export async function myRole354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string):Promise<OpsView343>{
  if(!enabled(env)||a.guild!==guild||!idPattern.test(e.id))throw changed();
  const title='My temporary role';
  const [resources,events,rows]=await guildActorBatch219(env,a,[record(env,e.id),source(env,e.id),seatRows(env,e.id,a.id)]);
  const raw=(resources!.results[0] as {value:string}|undefined)?.value;
  const q=raw?await parse(env,e.id,raw):null,s=events!.results[0] as Source|undefined,seat=rows!.results[0] as Seat|undefined;
  const withdrawalOnly=!!q?.reaction&&q.state==='held'&&q.stage==='reaction';
  if(!q||!s||!current(s)||s.revision!==e.revision||q.owner!==await ownerProof(env,s)||
     (!q.choice&&!q.reaction)||!q.role||q.state!=='active'&&!withdrawalOnly||q.closingHold||q.expires<=now()){
    if(value!=='view')throw changed();
    return {title,lines:[q?.reaction?'The organizer needs to check the original signup post and temporary access.':'This raid has no active private opt-in. Ask the organizer which temporary access rule applies.']};
  }
  if(!seat?.eligible||seat.birth!==a.birth||seat.generation!==a.generation){
    if(value!=='view')throw changed();
    return {title,lines:['An accepted Yes seat for this time is required. This menu cannot create a signup or grant a permanent role.']};
  }
  const key=await choiceKey354(env,e.id,q,seat);
  const [saved]=await guildActorBatch219(env,a,[env.DB.prepare('SELECT value FROM site_settings WHERE key=?1 AND updated_by=?2').bind(key,a.id)]);
  const old=(saved!.results[0] as {value:string}|undefined)?.value;
  if(q.reaction&&q.revision!==e.revision)throw changed();
  // Preserve ordinary withdrawal by unreacting until the raider explicitly
  // saves a private override. Never infer an opt-in from a deleted reaction.
  const reactions=q.reaction&&!withdrawalOnly?await readReactions348(env,e.id,e.revision,q.reaction).catch(()=>null):null;
  const reacted=!!reactions?.has(a.id);
  const offline=!!q.reaction&&!reactions;
  // Missing evidence can never authorize access. A holder who follows the
  // original reaction may still withdraw while Discord reads are on hold.
  if(offline&&old&&JSON.parse(old).choice==='no'){
    if(value!=='view')throw changed();
    return {title,lines:['Your withdrawal is saved.','Ask the organizer to check the original post and run seat sync. New requests are paused.']};
  }
  // A follow marker preserves replay protection while restoring the live
  // reaction as the source of consent. Never delete the signed generation.
  const override=!!old&&JSON.parse(old).choice!=='follow';
  const yes=override?JSON.parse(old!).choice==='yes':reacted,verb=yes||offline?'no':'yes';
  const expAt=Math.min(a.deadline,now()+180);
  const recovery=async(op:string,at:number)=>op+':'+at+':'+(await sign(env.COOKIE_SECRET,'reaction-recovery355',
    JSON.stringify([key,old,a.version,e.revision,at,op,reacted,q.reaction]))).slice(0,op==='yes'||op==='no'?22:43);
  const revoke=value.startsWith('revoke:'),follow=value.startsWith('follow:');
  const clear=revoke||value.startsWith('clear:'),remember=value.startsWith('remember:');
  const signed=async(exp:number)=>verb+':'+exp+':'+(await sign(env.COOKIE_SECRET,'role-confirm354',JSON.stringify([key,old,a.version,e.revision,exp,verb]))).slice(0,22);
  if(q.reaction&&value==='view'){
    const actions=[{label:verb==='no'?'Withdraw temporary access':'Restore my temporary opt-in',value:await recovery(verb,expAt)}];
    if(reacted){
      if(!override)actions.push({label:'Keep my access privately and leave ✅',value:await recovery('remember',expAt)});
      if(yes)actions.push({label:'Withdraw and clear my ✅',value:await recovery('revoke',expAt)});
      actions.push({label:'Save my current choice and clear my ✅',value:await recovery('clear',expAt)});
    }
    if(!reactions)return {title,lines:['The reaction list is unavailable. You can still withdraw temporary access. New requests are paused.'],actions};
    if(override)actions.push({label:reacted?'Use ✅ again · opt in':'Use ✅ again · withdraw until I react',value:await recovery('follow',expAt)});
    return {title,lines:[yes?'Opted in.':'No active request.',override?'Your private choice overrides ✅. Use ✅ again lets the original post control your access.':
      reacted?'Removing ✅ withdraws access unless you save a private choice.':'You can restore a lost reaction here, even if the original ✅ disappeared.',
      'Saving a choice makes it private for this temporary role. Clear removes only your own ✅ from the original post. The next seat check applies access. Your signup stays unchanged.'],actions};
  }
  if(value==='view')return {title,lines:[yes?'Opted in.':'No private opt-in recorded.','Seat checks apply changes automatically. Only this date’s temporary role and associated room are affected. Your RSVP stays unchanged.'],
    actions:[{label:yes?'Withdraw temporary access':'Request temporary access',value:await signed(Math.min(a.deadline,now()+180))}]};
  const exp=Number(value.split(':')[1]);
  if(!Number.isSafeInteger(exp)||exp<=now()||exp>now()+180)throw changed();
  if(q.reaction){
    if((clear||remember)&&!reacted||remember&&override||revoke&&!yes||follow&&(!override||!reactions)||
       value!==await recovery(revoke?'revoke':follow?'follow':clear?'clear':remember?'remember':verb,exp))throw changed();
  }else if(value!==await signed(exp))throw changed();
  const choice=follow?'follow':revoke?'no':clear||remember?(yes?'yes':'no'):verb;
  const row=JSON.stringify({eventId:e.id,starts:s.starts,retain:q.expires,revision:s.revision,choice,nonce:randomToken()});
  const [out]=await guildActorBatch219(env,a,[env.DB.prepare(`INSERT INTO site_settings(key,value,updated_at,updated_by)
    SELECT ?1,?2,unixepoch(),?3 WHERE (SELECT value FROM site_settings WHERE key=?1) IS ?4
    AND (SELECT value FROM site_settings WHERE key=?5)=?6
    AND EXISTS(SELECT 1 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id
      WHERE e.id=?7 AND e.revision=?8 AND e.status='scheduled' AND e.ends_at>unixepoch() AND e.publication_closed=0
        AND s.discord_id=?3 AND ${accepted(env)})
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=unixepoch() WHERE site_settings.updated_by=?3`)
    .bind(key,row,a.id,old??null,prefix+e.id,raw!,e.id,e.revision)]);
  if(!out?.meta.changes)throw changed();
  const feedback=follow?'Private override cleared. Your ✅ on the original post now controls access.':choice==='no'?'Withdrawal recorded.':'Opt-in recorded.';
  // Save before removing. Recheck post ownership, seat and the exact intent.
  // An uncertain DELETE is never retried by cron or a replay of this click.
  if(clear&&q.reaction){
    const thread=q.reaction;
    let message='Discord cleanup is unconfirmed. Check your ✅ on the original post. You can remove it manually.';
    try{
      if((await readReactions348(env,e.id,e.revision,thread)).has(a.id)){
        const [ready]=await guildActorBatch219(env,a,[env.DB.prepare(
          'SELECT 1 FROM site_settings WHERE key=?1 AND value=?2 AND updated_by=?3 AND (SELECT value FROM site_settings WHERE key=?4)=?5 '+
          'AND EXISTS(SELECT 1 FROM community_events e JOIN community_event_signups s ON s.event_id=e.id WHERE e.id=?6 AND e.revision=?7 '+
          "AND e.status='scheduled' AND e.ends_at>unixepoch() AND e.publication_closed=0 AND s.discord_id=?3 AND "+accepted(env)+')')
          .bind(key,row,a.id,prefix+e.id,raw!,e.id,e.revision)]);
        if(ready?.results.length&&now()<exp){
          const result=await discord(env,'DELETE','/channels/'+thread+'/messages/'+thread+'/reactions/%E2%9C%85/'+a.id);
          if(result.status===204&&!(await readReactions348(env,e.id,e.revision,thread)).has(a.id))message='Your ✅ was cleared.';
        }
      }
    }catch{/* Private choice already committed. */}
    return {title,lines:[feedback,message,'Manage this temporary access in My temporary role.'],actions:[{label:'Check my choice',value:'view'}]};
  }
  return {title,lines:[feedback,'The next successful seat check applies your choice. No RSVP was changed.'],actions:[{label:'Check my choice',value:'view'}]};
}
