import type {Env} from './env';
import {now} from './db';
import {sign} from './site-core';
import {communityFeatures,randomToken} from './community-context';
import {destination} from './community-event-delivery';
import {OLYMPUS_FOREVER_ID as guild,VERIFY_APP_ID as bot,validForeverInstall} from './forever-discord';
import {guildActorBatch219,guildStaffNow219,guildOrganizerMemberNow219,type GuildActor219} from './guild-command-authority219';
import {eventParticipantSql226} from './guild-event-owner226';
import type {CalendarEvent219} from './guild-calendar219';
import {OpsInput343,type OpsView343} from './raid-ops-types343';
import {inventory343,emptyRoom343,foreverMember343,sourceAccess343,effect343,snow343,Uncertain343,type Owned343} from './raid-resources343-provider';

const prefix='raid-resources343:',idPattern=/^[A-Za-z0-9_-]{22}$/;
const maxSeats=40,batch=4;
type State='claimed'|'active'|'closed'|'unknown'|'held';
type Entry=Owned343&{state:State;nonce:string;owner:string;issuer:string;revision:number;starts:number;expires:number;next:number;
  retain:number;cursor:number;unmatched?:number;seal?:string};
type Source={id:string;actor:string;birth:string;generation:string|null;version:number;revision:number;starts:number;
  ends:number;retain:number;status:string;closed:number;accepted:number};
type Seat={id:string;eligible:number;birth:string|null;generation:string|null};
const unavailable=()=>new OpsInput343('Reopen this guild raid as its original organizer in Olympus Forever.');
const changed=()=>new OpsInput343('The raid or resource status changed. Review the latest details before confirming.');
const enabled=(env:Env)=>validForeverInstall(env)&&destination(env)?.guild===guild&&!!env.DISCORD_BOT_TOKEN&&
  env.EVENT_DISCORD_DELIVERY==='on'&&communityFeatures(env).has('events');
const accepted=(env:Env)=>`s.decision='accepted' AND s.status='yes' AND s.rsvp_starts_at=e.starts_at
  AND ${eventParticipantSql226(env,'s.discord_id')}`;
const source=(env:Env,id:string)=>env.DB.prepare(`SELECT e.id,e.created_by actor,e.revision,e.starts_at starts,
  e.ends_at ends,e.retain_until retain,e.status,e.publication_closed closed,u.account_incarnation birth,
  u.session_version version,p.generation,(SELECT count(*) FROM community_event_signups s
    WHERE s.event_id=e.id AND ${accepted(env)}) accepted
  FROM community_events e JOIN site_users u ON e.created_by=u.discord_id LEFT JOIN privacy_subjects p ON p.subject_id=u.discord_id
  WHERE e.id=?1 AND e.op_id NOT LIKE 'team316:%' AND e.retain_until>unixepoch()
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
  if(!q||!idPattern.test(id)||!idPattern.test(q.nonce)||q.seal!==await signEntry(env,id,q)||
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
  q.state='claimed';q.next=0;
  let wire=await save(env,id,q,old,a);
  const checkpoint=async()=>{wire=await save(env,id,q,wire);};
  // The creation consent also authorizes automatic end-of-raid cleanup.
  // Losing account authority stops further grants, never transfers authority.
  const guard=async(closing=false)=>{
    if(!enabled(env)||a&&!await guildStaffNow219(env,a))throw unavailable();
    if(!closing){
      const event=await source(env,id).first<Source>();
      if(!event||!current(event)||a&&event.revision!==q.revision||q.owner!==await ownerProof(env,event)||
          !await guildOrganizerMemberNow219(env,event.actor,guild))throw changed();
      const fresh=await source(env,id).first<Source>();
      if(!fresh||!current(fresh)||a&&fresh.revision!==q.revision||q.owner!==await ownerProof(env,fresh))throw changed();
    }else if(a){
      const owner=await source(env,id).first<Source>();
      if(!owner||owner.actor!==a.id||owner.revision!==q.revision||q.issuer!==await issuerProof(env,owner))throw changed();
    }
    if(!enabled(env)||(await record(env,id).first('value'))!==wire)throw changed();
  };
  try{
    if(action==='start'){
      await inventory343(env,q);
      await guard();
      await effect343(env,q,'role');
      await checkpoint();
      if(q.voice){
        await inventory343(env,q);
        await guard();
        await effect343(env,q,'room');
        await checkpoint();
      }
    }
    if(!q.role)throw changed();
    const seats=await roster(env,id,q);
    if(action==='end'){
      // IDs must be both signed receipts and exact unchanged Discord objects.
      // Compare all current role holders against receipts before deleting either.
      const role=q.role;
      const cleanupGuard=async()=>{
        let confirmed=0;
        for(let offset=0;offset<q.grants.length;offset+=batch){
          const matches=await Promise.all(q.grants.slice(offset,offset+batch).map(async hash=>{
            const seat=seats.get(hash);
            return seat&&(await foreverMember343(env,seat.id))?.roles.includes(role);
          }));
          confirmed+=matches.filter(Boolean).length;
        }
        if(q.room)await emptyRoom343(env,q);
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
      const candidates=[...seats].filter(([hash,s])=>s.eligible||q.grants.includes(hash));
      const revoke=candidates.filter(([_,s])=>!s.eligible);
      const rest=candidates.filter(([hash,s])=>s.eligible&&(!missing.length||q.grants.includes(hash)));
      const cursor=q.cursor%Math.max(1,rest.length);
      const page=[...revoke,...rest.slice(cursor),...rest.slice(0,cursor)].slice(0,batch);
      await guard();
      if(!page.length)await inventory343(env,q);
      for(const [hash,s] of page){
        const count=await inventory343(env,q);
        const member=await foreverMember343(env,s.id),had=q.grants.includes(hash);
        const has=!!member?.roles.includes(q.role);
        if(has&&!had)throw changed();
        const grant=!!s.eligible&&!!member?.ok&&await sourceAccess343(env,s.id);
        if(grant&&!has&&missing.length)continue;
        if(grant!==has){
          if(grant&&(count!==q.grants.length||q.grants.length>=maxSeats))throw changed();
          await guard();
          const current=await seatRows(env,id,s.id).first<Seat>();
          if(!current||current.eligible!==s.eligible||current.birth!==s.birth||current.generation!==s.generation)throw changed();
          await effect343(env,q,grant?'assign':'revoke',s.id);
        }
        if(had!==grant){
          q.grants=grant?[...q.grants,hash]:q.grants.filter(x=>x!==hash);
          await checkpoint();
        }
      }
      q.cursor=rest.length?(cursor+Math.max(0,page.length-revoke.length))%rest.length:0;
      q.state=missing.length?'held':'active';q.next=Math.min(q.expires,now()+60);
    }
  }catch(err){
    // Even a successful remote write followed by a failed settlement may
    // have taken effect. No blind replay, even for a moderator.
    q.state=err instanceof Uncertain343?'unknown':'held';
    q.next=q.state==='held'&&q.role&&q.expires>now()?q.expires:0;
  }
  await checkpoint();
}

export const resourcesDue343=`key GLOB 'raid-resources343:*' AND CASE WHEN json_valid(value) THEN
  (json_extract(value,'$.state') IN('active','held') AND json_extract(value,'$.next') BETWEEN 1 AND unixepoch())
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
  const closing=q.expires<=now()||!e||e.status==='cancelled'||e.starts_at!==q.starts||e.ends_at+900!==q.expires;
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
  if(q){
    lines.push(q.name+' · '+q.grants.length+' recorded assignments.',status[q.state]);
    if(q.unmatched&&q.state!=='closed')lines.push(q.unmatched+' unmatched assignments. Have a moderator compare this role’s holders with accepted seats in Discord and remove only confirmed stale assignments. Then review seat sync or cleanup. Known revocations continue.');
    if(q.role&&(q.state==='active'||q.state==='held'&&q.next>0))lines.push('Cleanup scheduled after <t:'+q.expires+':F> or if the raid is cancelled or moved.');
  }
  if(fresh){
    if(!current(s))lines.push('Choose a scheduled guild raid within 24 hours of the start, with at most 40 accepted seats.');
    else actions.push({label:'Preview temporary role',value:'role'},{label:'Preview role and private voice room',value:'voice'});
  }else if(q.state==='active'||q.state==='held'){
    if(q.role&&(!q.voice||q.room)&&q.owner===owner&&current(s))actions.push({label:'Review seat sync',value:'sync'});
    if(q.role)actions.push({label:'Review early cleanup',value:'end'});
  }
  if(value==='view')return {title,lines,actions};
  const [op,time,token,...extra]=value.split(':');
  if(extra.length||!actions.some(item=>item.value===op))throw changed();
  const confirm=(until:number)=>sign(env.COOKIE_SECRET,'raid-resources-confirm343',
    JSON.stringify([guild,bot,owner,s.revision,raw,op,until,s.accepted]));
  if(time===undefined){
    const until=Math.min(a.deadline,now()+180);
    const choice=op==='end'?'Retire role and any room':op==='sync'?'Sync accepted seats':op==='voice'?'Create role and voice room':'Create role only';
    if(op==='role'||op==='voice'){
      lines.push('Create '+name+' in Olympus Forever. The role has zero server permissions and is not mentionable.');
      if(op==='voice')lines.push('A new 40-person voice room with this name will be visible to role holders and administrators. No existing room changes.');
      lines.push('Automatic cleanup after <t:'+expiry+':F> or if the raid is cancelled or moved removes the temporary role and any temporary room. This can disconnect callers.');
    }else if(op==='end')lines.push('Delete the temporary role and any room now, including current assignments. This can disconnect callers.');
    if(op!=='end')lines.push('Current members are checked in batches of four. Benched or declined seats lose this role. No direct messages.');
    return {title,lines,actions:[{label:'Confirm · '+choice,value:[op,until,await confirm(until)].join(':')},{label:'Cancel',value:'view'}]};
  }
  const until=Number(time);
  if(!/^\d{10}$/.test(time)||until<=now()||until>now()+180||!token||token!==await confirm(until))throw changed();
  const job:Entry=fresh?{name,owner,issuer,voice:op==='voice',revision:s.revision,nonce:randomToken(),grants:[],cursor:0,
    state:'claimed',starts:s.starts,expires:expiry,retain:s.retain,next:0}:{...q,revision:s.revision};
  await process(env,e.id,job,raw,fresh?'start':op==='end'?'end':'sync',a);
  return resources343(env,a,e,'view',{});
}
