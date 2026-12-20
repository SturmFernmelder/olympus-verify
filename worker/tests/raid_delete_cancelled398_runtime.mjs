// Exercise the deployed routing, signed sessions, admission and SQL on synthetic local D1.
import worker from '../src/index.ts';
import {provision} from './qualification_runtime_test.mjs';
import {canonicalSiteSessionBody,INCARNATION_SESSION_PURPOSE} from '../src/privacy-site-session-incarnation.ts';
import {sign,PAGE_VERSION,SESSION_COOKIE} from '../src/site-core.ts';

const admin='800000000000000781',creator='800000000000000782',other='800000000000000783',
 member='800000000000000784',noRoster='800000000000000785',hidden='800000000000000786';
const birth=u=>u.padStart(32,'c'),site='https://guild.example';
const protectedIds=['rW5OoYQFUuI77e8u_TOOFQ','wgDtefn8l4WV1-sFnCa7fA','rjSAl4fmrP4BzfrBgCzvwi'];
const uid=()=>crypto.randomUUID().replaceAll('-','').slice(0,22);

// Keep real D1 statements. Inject a competing committed write just before the
// actual destructive batch, or fail a final statement inside the transaction.
function interrupt(raw,before){
 const native=new WeakMap();
 function observe(stmt,sql){
  const proxy={
   bind(...args){return observe(stmt.bind(...args),sql);},
   first(...args){return stmt.first(...args);},
   all(){return stmt.all();},run(){return stmt.run();},raw(...args){return stmt.raw(...args);}
  };
  native.set(proxy,{stmt,sql});
  return proxy;
 }
 let hits=0;
 return {
  get hits(){return hits;},
  prepare(sql){return observe(raw.prepare(sql),sql);},
  async batch(list){
   const rows=list.map(p=>native.get(p)),batch=rows.map(p=>p.stmt);
   if(rows.some(p=>/DELETE\s+FROM\s+community_events\b/i.test(p.sql))){
    ++hits;
    await before(batch);
   }
   return raw.batch(batch);
  }
 };
}

async function run(raw,ctx){
 const checks=[];
 function check(label,ok){if(!ok)throw Error(label);checks.push(label);}
 const env=await provision(raw),db=env.DB;
 const server={...env,DB:raw,SITE_GUILD_ID:env.GUILD_ID,INTROS_GUILD_ID:env.GUILD_ID,
  SITE_ADMINS:[admin,other,noRoster].join(','),COMMUNITY_ORGANIZERS:creator,COMMUNITY_FEATURES:'events,attendance',
  ROLE_OFFICER:'800000000000000789',DISCORD_CLIENT_SECRET:'directory-client-test-only',
  CF_VERSION_METADATA:{id:'11111111-2222-3333-4444-555555555555',tag:'delete-398',timestamp:new Date().toISOString()}};
 const t=await raw.prepare('SELECT unixepoch() AS t').first('t'),start=t-86400;
 const read=(sql,...args)=>raw.prepare(sql).bind(...args).first();
 const sql=(s,...args)=>db.prepare(s).bind(...args);
 const users=[admin,creator,member,other,noRoster];
 await db.batch(users.flatMap((u,i)=>[
  sql('INSERT INTO members(discord_id) VALUES(?1)',u),
  sql('INSERT INTO site_users(discord_id,username,first_login,last_login,checked_at,account_incarnation) VALUES(?1,?2,?3,?3,?3,?4)',u,'Fixture '+i,t,birth(u)),
  sql('INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at) VALUES(?1,?1,?2,?3,?4,?5)','actor '+i,'Player-87-0000000'+i,u,u===noRoster?'left':'member',t)
 ]));
 async function cookie(u,overrides={}){
  const body=canonicalSiteSessionBody({u,v:1,e:t+3600,g:null,n:birth(u),...overrides});
  return SESSION_COOKIE+'='+body+'.'+await sign(env.COOKIE_SECRET,INCARNATION_SESSION_PURPOSE,body);
 }
 async function call(path,body,{actor=admin,session={},headers={},DB=raw,config={}}={}){
  const r=await worker.fetch(new Request(site+'/api/community'+path,{
   method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
   headers:{Cookie:actor?await cookie(actor,session):'',Origin:site,'X-Olympus':PAGE_VERSION,'Content-Type':'application/json',...headers}
  }),{...server,...config,DB},ctx);
  return {status:r.status,data:await r.json().catch(()=>({error:'non-json'}))};
 }
 const detail=(id,opts)=>call('/event?id='+id,null,opts),remove=(body,opts)=>call('/events/cancel',body,opts);
 const event=id=>read('SELECT * FROM community_events WHERE id=?1',id);
 const marker=id=>read('SELECT * FROM site_settings WHERE key=?1','event-deleted398:'+id);
 const history=async id=>(await raw.prepare('SELECT * FROM community_event_changes WHERE event_id=?1 ORDER BY id').bind(id).all()).results;
 const audit=async id=>(await raw.prepare("SELECT * FROM audit WHERE subject=?1 AND action='community.event_deleted'").bind(id).all()).results;
 const change=(id,fields)=>sql("INSERT INTO community_event_changes(event_id,action,at,fields)VALUES(?1,'updated',?2,?3)",id,t,JSON.stringify(fields));
 const setting=(key,value)=>sql('INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,?3)',key,JSON.stringify(value),t);
 const signup=(id,status='yes',decision=null,user=hidden)=>sql('INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at) VALUES(?1,?2,?3,?4,?5,?6)',id,user,status,decision,start,t);
 const attendance=(id,state='unknown')=>sql('INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at) VALUES(?1,?2,?3,?4)',id,hidden,state,t);
 async function seed({id=uid(),status='cancelled',when=start,minutes=180,op=id,parent,changes=[],children=[]}={}){
  await db.batch([
   sql("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,capacity,status,created_by,revision,created_at,updated_at,retain_until) VALUES(?1,?2,'Private fixture',?3,?4,?3+?4*60,20,?5,?6,2,?7,?7,?7+86400)",id,parent?'series336:'+parent+':2026-12-19T20:00':op,when,minutes,status,creator,t),
   sql("INSERT INTO community_event_changes(event_id,action,at,actor) VALUES(?1,'created',?2,?3)",id,t-1,creator),
   ...(parent?[change(id,['seriesMember336',parent])]:[]),
   ...changes.map(fields=>change(id,fields)),
   ...(status==='cancelled'?[sql("INSERT INTO community_event_changes(event_id,action,at,actor) VALUES(?1,'cancelled',?2,?3)",id,t,creator)]:[]),
   ...children.map(f=>f(id))
  ]);
  return id;
 }
 async function proof(id){
  const r=await detail(id),e=r.data.event;
  if(r.status!==200||e?.canDeleteCancelled!==true||!e.deleteProof)
   throw Error('missing eligible confirmation, HTTP '+r.status+', '+(r.data.error||e?.status));
  return {action:'deleteCancelled',eventId:id,revision:e.revision,confirm:'DELETE',proof:e.deleteProof};
 }
 const id=await seed(),eligible=await proof(id);
 check('Roster-confirmed administrator can review a past, empty cancellation',eligible.revision===2);

 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 async function intact(id){
  return JSON.stringify([await event(id),await history(id),await marker(id),await audit(id)]);
 }
 async function denied(label,request,opts={},expected=[400,401,403,404,409]){
  const before=await intact(request.eventId),r=await remove(request,opts);
  if(!expected.includes(r.status)||r.data.deleted||before!==await intact(request.eventId))
   throw Error(label+': HTTP '+r.status+', '+r.data.error);
  checks.push(label);
 }
 async function controlsOff(label,id,opts={}){
  const r=await detail(id,opts);
  if(r.status!==200||!r.data.event||r.data.event.canDeleteCancelled||r.data.event.deleteProof)
   throw Error(label+' exposed a control or unreadable fixture: HTTP '+r.status);
 }
 for(const [label,actor] of [['listed organizer who created the event',creator],['ordinary member',member],['site admin without roster confirmation',noRoster]]){
  await controlsOff(label,id,{actor});
  await denied('No deletion by '+label,eligible,{actor},[403]);
 }
 await denied('Anonymous requests cannot delete',eligible,{actor:null},[401,403]);
 await denied('A second administrator cannot use the first confirmation',eligible,{actor:other},[403]);
 await denied('Expired admin session',eligible,{session:{e:t-10}},[401,403]);
 await denied('Revoked admin session',eligible,{session:{v:2}},[401,403]);
 await denied('Incorrect account incarnation',eligible,{session:{n:'f'.repeat(32)}},[401,403]);
 await denied('Incorrect privacy generation',eligible,{session:{g:'a'.repeat(32)}},[401,403]);
 await denied('Cross-origin write',eligible,{headers:{Origin:'https://other.example'}},[403]);
 await denied('Missing page binding',eligible,{headers:{'X-Olympus':''}},[400,403,409,428]);
 await denied('Revoked administrator privilege',eligible,{config:{SITE_ADMINS:other}},[403]);
 await denied('Stale revision',{...eligible,revision:1},{},[409]);
 await denied('Invalid confirmation text',{...eligible,confirm:'delete'},{},[400]);
 await denied('Missing proof',{...eligible,proof:undefined},{},[400,403]);
 await denied('Invalid proof',{...eligible,proof:'x'.repeat(43)},{},[403]);
 await denied('Additional untrusted field',{...eligible,force:true},{},[400]);
 await denied('Proof bound to immutable event ID',{...eligible,eventId:await seed()},{},[403]);
 await denied('Unknown event',{...eligible,eventId:uid()},{},[404]);

 // Ordinary creation and cancellation remain different from deletion.
 const future={opId:uid(),title:'Fixture raid',startsAt:new Date((t+86400)*1000).toISOString(),durationMin:180,capacity:20};
 const created=await call('/events',future);
 check('Calendar creation remains available',created.status===200&&created.data.event?.id===future.opId);
 const active={eventId:future.opId,revision:created.data.event.revision};
 await denied('A delete request cannot fall through to cancellation',{...eligible,...active},{},[409]);
 await denied('Unknown action cannot fall through to cancellation',{...active,action:'delete'},{},[400]);
 const cancelled=await remove(active);
 check('Normal cancellation retains event, advances revision and writes history',cancelled.status===200&&
  (await event(future.opId)).status==='cancelled'&&(await history(future.opId)).some(x=>x.action==='cancelled')&&!await marker(future.opId));

 // An interruption inside D1 must roll back the audit, history, marker and target.
 const failed=await seed(),first=await proof(failed),prior=await intact(failed);
 const broken=interrupt(raw,async batch=>batch.push(raw.prepare("SELECT json_extract('deliberate_rollback','$')")));
 const interrupted=await remove(first,{DB:broken});
 check('Interrupted batch rolled back every write',broken.hits===1&&interrupted.status>=400&&await intact(failed)===prior);
 await proof(failed);

 const patch=set=>e=>sql('UPDATE community_events SET '+set+' WHERE id=?1',e);
 async function race(label,mutate,verify,restore){
  const e=await seed(),request=await proof(e),oldHistory=await history(e);
  const DB=interrupt(raw,async()=>{await mutate(e).run();});
  const result=await remove(request,{DB});
  if(DB.hits!==1||result.status<400||result.data.deleted||!await event(e)||!same(await history(e),oldHistory)||
    await marker(e)||(await audit(e)).length||!await verify(e))throw Error(label+': hits '+DB.hits+', HTTP '+result.status);
  if(restore)await restore().run();
  checks.push(label);
 }
 await race('Concurrent signup survives',e=>signup(e),e=>read('SELECT 1 FROM community_event_signups WHERE event_id=?1',e));
 await race('Concurrent attendance survives',e=>attendance(e),e=>read('SELECT 1 FROM community_event_attendance WHERE event_id=?1',e));
 await race('Concurrent edit invalidates review',patch('revision=3'),async e=>(await event(e)).revision===3);
 await race('Concurrent restoration invalidates review',patch("status='scheduled'"),async e=>(await event(e)).status==='scheduled');
 await race('Concurrent departure removes deletion authority',
  ()=>sql("UPDATE characters SET status='left' WHERE discord_id=?1",admin),
  ()=>read("SELECT 1 FROM characters WHERE discord_id=?1 AND status='left'",admin),
  ()=>sql("UPDATE characters SET status='member' WHERE discord_id=?1",admin));
 await race('Concurrent ban removes deletion authority',
  ()=>sql('UPDATE members SET banned=1 WHERE discord_id=?1',admin),
  ()=>read('SELECT 1 FROM members WHERE discord_id=?1 AND banned=1',admin),
  ()=>sql('UPDATE members SET banned=0 WHERE discord_id=?1',admin));
 await race('Concurrent session revocation removes deletion authority',
  ()=>sql('UPDATE site_users SET session_version=2 WHERE discord_id=?1',admin),
  ()=>read('SELECT 1 FROM site_users WHERE discord_id=?1 AND session_version=2',admin),
  ()=>sql('UPDATE site_users SET session_version=1 WHERE discord_id=?1',admin));
 // Account incarnation is immutable on UPDATE. Simulate account recreation
 // with the same Discord ID and session version but a different birth.
 const replaceAdmin=n=>sql("INSERT OR REPLACE INTO site_users(discord_id,username,first_login,last_login,checked_at,account_incarnation) VALUES(?1,'Fixture 0',?2,?2,?2,?3)",admin,t,n);
 await race('Concurrent account replacement invalidates review',
  ()=>replaceAdmin('d'.repeat(32)),
  ()=>read('SELECT 1 FROM site_users WHERE discord_id=?1 AND account_incarnation=?2',admin,'d'.repeat(32)),
  ()=>replaceAdmin(birth(admin)));
 const twice=await proof(await seed());
 let winner;
 const concurrent=interrupt(raw,async()=>{winner=await remove(twice);});
 const stale=await remove(twice,{DB:concurrent});
 check('Two concurrent confirmations commit exactly one deletion',concurrent.hits===1&&winner?.data.deleted===true&&
  stale.status===404&&!await event(twice.eventId)&&(await audit(twice.eventId)).length===1&&await marker(twice.eventId));

 // Same instant, different immutable ID. Keep both raw and member-visible data.
 const replacement=await seed({status:'scheduled',minutes:240,children:[e=>signup(e,'yes','accepted',member),e=>attendance(e,'present')]});
 async function snapshot(){
  return [await intact(replacement),await read('SELECT * FROM community_event_signups WHERE event_id=?1',replacement),
   await read('SELECT * FROM community_event_attendance WHERE event_id=?1',replacement)];
 }
 const before=await snapshot(),community=uid();
 for(const [label,target] of [
  ['Direct listing',await seed()],
  ['Community event',await seed({id:community,op:'community370:'+community,changes:[['title','details']]})],
  ['Detached historical weekly occurrence',await seed({parent:uid()})]
 ]){
  const request=await proof(target),r=await remove(request);
  check(label+' deletes only the reviewed ID',r.status===200&&r.data.deleted===true&&r.data.eventId===target&&
   Object.keys(r.data).length===2&&!await event(target)&&!(await history(target)).length);
  const deleted=await detail(target),stamp=await marker(target),log=await audit(target);
  check(label+' no longer retrievable',deleted.status===404&&!deleted.data.event);
  check(label+' has one minimal audit plus a non-personal marker',stamp&&stamp.updated_by===null&&
   !stamp.value.includes(admin)&&!stamp.value.includes(creator)&&!stamp.value.includes('fixture')&&
   log.length===1&&log[0].actor===admin&&log[0].details===null&&stamp.updated_at>=t&&log[0].ts>=stamp.updated_at);
  await denied(label+' duplicate confirmation has no effect',request,{},[404]);
  const replay=await call('/events',{...future,opId:target},{actor:creator});
  check(label+' cannot be recreated under the deleted ID',replay.status===409&&replay.data.error==='op_conflict'&&
   !await event(target)&&same(stamp,await marker(target))&&same(log,await audit(target)));
 }
 check('Same-time replacement and its signups, assignments and attendance remain byte-for-byte equivalent',same(before,await snapshot()));
 // Start with valid proof whenever possible. A dependent row alone must
 // block a previously eligible deletion, even for an unchanged revision.
 async function hold(label,rows){
  const e=await seed(),request=await proof(e);
  await db.batch(rows.map(add=>add(e)));
  await controlsOff(label,e);
  await denied(label,request,{},[409]);
 }
 for(const [status,decision] of [['yes',null],['tentative',null],['no',null],['yes','bench'],['yes','declined'],['yes','accepted']]){
  await hold('Filtered signup with '+status+' / '+(decision??'no decision'),[e=>signup(e,status,decision)]);
 }
 await hold('Current roster member, still on original signup',[e=>signup(e,'yes',null,member)]);
 for(const state of ['unknown','present','absent','excused'])await hold('Attendance '+state,[e=>attendance(e,state)]);
 for(const [label,set] of [
  ['Scheduled occurrence',"status='scheduled'"],
  ['Ongoing cancelled occurrence','starts_at=unixepoch()-7200,ends_at=unixepoch()+3600'],
  ['Future cancellation','starts_at=unixepoch()+7200,ends_at=unixepoch()+18000'],
  ['Signup history','signup_generation=1'],
  ['Attendance history','attendance_generation=1'],
  ['Reminder disposition','reminder_closed=1'],
  ['Publication disposition','publication_closed=1']
 ])await hold(label,[patch(set)]);
 await hold('Changed start in edit history',[e=>change(e,['startsAt'])]);
 for(const fields of [
  ['attendance219','locked',uid()],['raidGroup376',start,1,2],['raidOffer374',1,start],['raidNoShow398',1,start,uid()]
 ])await hold('Protected history '+fields[0],[e=>sql("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',?2,?3,?4)",e,member,t,JSON.stringify(fields))]);
 await hold('Unrecognized operational marker',[e=>change(e,['unknownMarker',true])]);
 for(const prefix of ['raid-forum342:','raid-resources343:','raid-native349:','raid-tools343:invite-revision354:'])
  await hold('Operational key '+prefix,[e=>setting(prefix+e,{status:'unknown'})]);
 await hold('Nested setting reference',[e=>setting('unrelated:'+uid(),{linked:[{target:e}]})]);
 await hold('JSON escaped reference',[e=>sql('INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,?3)','fixture:'+uid(),'{"event":"\\u00'+e.charCodeAt(0).toString(16)+e.slice(1)+'"}',t)]);
 await hold('Reference from another event',[e=>change(id,['previousEvent',e])]);
 await hold('Provider ledger',[e=>sql("INSERT INTO privacy_provider_messages(operation_id,purpose,subjects,channel_id,state,created_at,updated_at,retain_until) VALUES(?1,'event_publication','[]',?2,'unknown',?3,?3,?3+31622400)",'publication:'+e,creator,t)]);
 await hold('Unresolved publication',[e=>sql("INSERT INTO community_event_deliveries(event_id,purpose,event_revision,starts_at,guild_id,channel_id,op_id,claim_nonce,state,created_at,updated_at,retain_until)VALUES(?1,'publication',2,?2,?3,?4,?5,?6,'unknown',?7,?7,?7+86400)",e,start,env.GUILD_ID,creator,uid(),uid(),t)]);
 await hold('Armed reminder',[e=>sql("INSERT INTO community_event_reminders(event_id,event_revision,starts_at,guild_id,channel_id,host,op_id,state,created_at,updated_at,retain_until)VALUES(?1,2,?2,?3,?4,?5,?6,'armed',?7,?7,?7+86400)",e,start,env.GUILD_ID,creator,site,uid(),t)]);
 await hold('Recorded raid points',[e=>sql("INSERT INTO raid_points339(receipt,subject,event_id,starts_at,kind,lot,amount,at)VALUES(?1,?2,?3,?4,'award',0,1,?5)",uid(),member,e,start,t)]);
 const team=uid();
 await db.batch([sql("INSERT INTO raid_teams316(id,leader_id,leader_birth,leader_guid,name,philosophy,schedule,timezone,loot,expectations,needs,status,capacity) VALUES(?1,?2,?3,?4,'fixture','relaxed','weekly','America/Chicago','rules','attend','roles','forming',20)",team,creator,birth(creator),'Player-87-00000001')]);
 await hold('Cascading team calendar foreign key',[e=>sql("INSERT INTO raid_team_events316(event_id,team_id,series_id,occurrence,request_hash,title,timezone,group_mask,assembly_minutes,preparation,charter_revision,loot,expectations) VALUES(?1,?2,?3,0,'test','fixture','America/Chicago',0,0,'',1,'','')",e,team,uid())]);

 for(const linked of protectedIds){
  await seed({id:linked});
  await controlsOff('Linked date',linked);
  await denied('Linked date protected by ID '+linked,{...eligible,eventId:linked},{},[409]);
 }
 const malformed=await seed({parent:uid()});
 const malformedProof=await proof(malformed);
 await sql("UPDATE community_events SET op_id=substr(op_id,1,33)||'2026-02-30T20:00' WHERE id=?1",malformed).run();
 await controlsOff('Malformed historical occurrence',malformed);
 await denied('Bad repeat clock is protected',malformedProof,{},[409]);
 for(const status of ['active','held']){
  const parent=uid(),anchor=await seed(),child=await seed({parent});
  const anchorProof=await proof(anchor),childProof=await proof(child);
  await setting('raid-series336:'+parent,{anchor,zone:'America/Chicago',wall:'2026-12-19T20:00',weeks:1,revision:1,due:t+10,check:t,status}).run();
  await controlsOff(status+' anchor',anchor);
  await controlsOff(status+' child',child);
  await denied(status+' series anchor',anchorProof,{},[409]);
  await denied(status+' series occurrence',childProof,{},[409]);
 }
 const orphan=uid(),otherChild=await seed({parent:orphan}),otherProof=await proof(otherChild);
 await seed({changes:[['seriesMember336',orphan],['seriesTemplate336','independent-signature','{}']]});
 await controlsOff('Orphaned template on the same series',otherChild);
 await denied('A separate signature does not detach a surviving template',otherProof,{},[409]);
 const template=uid(),templatedChild=await seed({parent:template});
 const templateProof=await proof(templatedChild);
 await seed({changes:[['seriesTemplate336',template,{}]]});
 await controlsOff('Detached occurrence with a surviving template',templatedChild);
 await denied('Detached occurrence with a surviving template',templateProof,{},[409]);


 await race('Concurrent privacy-generation change invalidates review',
  ()=>sql("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)VALUES(?1,?2,'active',0,?3,?3)",admin,'c'.repeat(32),t),
  ()=>read('SELECT 1 FROM privacy_subjects WHERE subject_id=?1',admin));
 check('Foreign keys remain intact',!(await raw.prepare('PRAGMA foreign_key_check').all()).results.length);
 return checks;
}
export default {async fetch(request,{DB},ctx){
 try{return Response.json(await run(DB,ctx));}
 catch(e){return new Response(String(e)+'\n'+e.stack,{status:500});}
}};
