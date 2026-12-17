import '../src/index.ts';
import {raidSnapshot382} from '../src/raid-snapshot382';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {announceEvent384,eventNoticeDue384,eventNoticeExpiry384,eventNoticeFree384} from '../src/event-announce384';
import {autoAuthority384} from '../src/event-scope384';
import {privacySubjectKey} from '../src/privacy-serving-authority';
import {calendarSignals384} from '../src/raid-series336';
import {distribute384} from '../src/event-dispatch384';
import {countingD1} from './d1_statement_budget.mjs';
import {VERIFY_APP_ID,OLYMPUS_FOREVER_ID as guild,ASMONGOLD_ID as source,FOREVER_RAID_CHANNEL as raid} from '../src/forever-discord';

const officer='800000000000000302',news='1578862259348832431',native='900000000000000384';
const provider=async(mode='ok')=>(await fetch('https://discord.com/__fixture/notice384',{method:'POST',body:JSON.stringify({mode})})).json();

async function setup(db){
 const layout='recorded-live-pre-seal-20261017',epoch='b'.repeat(32),catalogue=JSON.parse(raidAdmissionCatalogue316(layout));
 async function batch(rows){while(rows.length)await db.batch(rows.splice(0,40).map(r=>db.prepare(r.sql)));}
 await batch([...catalogue.tables,...catalogue.indexes,{sql:catalogue.slotSQL}]);
 await db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch).run();
 await db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)").run();
 await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())").run();
 await batch(catalogue.triggers);
 return {DB:createPrivacyWriteAdmissionDatabase(db,'writer',layout,epoch),GUILD_ID:source,SITE_GUILD_ID:source,
  PRIVACY_WRITE_ADMISSION_ENABLED:'true',PRIVACY_WRITE_ADMISSION_LAYOUT:layout,PRIVACY_WRITE_ADMISSION_EPOCH:epoch,
  DISCORD_BOT_TOKEN:'synthetic',COOKIE_SECRET:'synthetic-384',DISCORD_APP_ID:VERIFY_APP_ID,EVENT_DISCORD_DELIVERY:'on',
  COMMUNITY_FEATURES:'events',FOREVER_RAID_CHANNEL_ID:raid,INTROS_GUILD_ID:source,INTROS_CHANNELS:'raid-signups='+raid,
  SITE_HOST:'olympus.roachcouncil.com'};
}
async function run(raw,integrated=false){
 const meter=countingD1(raw);
 const env=await setup(meter.native),db=env.DB,checks=[];
 const check=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
 const at=Math.floor(Date.now()/1000);
 await db.prepare('INSERT INTO site_users(discord_id,first_login,last_login) VALUES(?,0,0)').bind(officer).run();
 const create=async(name,community=false,created=Math.max(at,1797529800),title='Hyjal Summit')=>{
  const id=name.padEnd(22,'q'),op=(community?'community370:':'')+id;
  const details=community?'- Transmog competition\n- PvP event\n- Simon says event\n@everyone <@&123456789123456789> https://example.org':'private raid preparation';
  const starts=at+7300,ends=starts+5400;
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
   VALUES(?1,?2,?3,?4,?5,90,?6,?7,?8,?8,?6+86400)`).bind(id,op,title,details,starts,ends,officer,created).run();
  return {id,community,details,title,starts,ends,revision:1,generation:null,actor:officer,status:'scheduled'};
 };
 const key=e=>'event-announce384:'+e.id;
 const receipt=async e=>JSON.parse((await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(e)).first())?.value??'null');
 const due=async e=>!!await db.prepare('SELECT 1 FROM community_events e WHERE e.id=?1 AND '+eventNoticeDue384).bind(e.id).first();
 const send=(e,n=native)=>announceEvent384(env,e,n,()=>autoAuthority384(env,e));
 const update=async(e,title,status='scheduled')=>{
  await db.prepare('UPDATE community_events SET revision=revision+1,title=?,status=? WHERE id=?').bind(title,status,e.id).run();
  return {...e,revision:e.revision+1,title,status};
 };
 const tanaris=await create('jCZAmmvY5xqx3IBbYL81iw',true,1797528693,'Tanaris Beach Party Event');
 const existing=await create('historical',false,1797528693);
 if(integrated){
  const measured=async(label,fn)=>{
   meter.start();const result=await fn(),log=meter.stop();
   const max=Math.max(...log.map(x=>new TextEncoder().encode(x.sql).length));
   check(log.length<100&&max<100000,label+' · '+log.length+' physical statements · longest SQL '+max+' bytes');
   return result;
  };
  const signal=await measured('Combined calendar and series signal',()=>calendarSignals384(env,true));
  check(signal.calendar===1,'Combined preflight finds the calendar lane with a real due event.');
  const held=await measured('No Create Events permission',()=>distribute384(env));
  const sent=await provider('native');
  check(held.listing==='held'&&held.notice==='pinged'&&sent.length===1&&sent[0].channel===news&&
   sent[0].body.components[0].components.length===1,'Permission hold still announces Tanaris once with an Olympus link.');
  const phase=async id=>(await db.prepare("SELECT json_extract(value,'$.stage') stage FROM site_settings WHERE key=?").bind('event-check384:'+id).first())?.stage;
  check(held.stage==='bot'&&await phase(tanaris.id)==='bot','Missing permission records a fixed bot stage without a new listing.');
  await provider('list-held');
  const throttled=await measured('Throttled event inventory',()=>distribute384(env));
  check(throttled.stage==='inventory'&&await phase(existing.id)==='inventory'&&
    !await db.prepare("SELECT 1 FROM site_settings WHERE key=?").bind('raid-native349:'+existing.id).first()&&
    (await provider('single-list')).length===1,'An unavailable list releases only a never-sent claim and never repeats the ping.');
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.after',0) WHERE key=?").bind('event-check384:'+existing.id).run();
  const historical=await measured('One inventory read under the start lock',()=>distribute384(env));
  const backfilled=await provider('native');
  check(historical.listing==='live'&&backfilled.length===2&&backfilled[1].native&&backfilled[1].body.name===existing.title&&
   !await receipt(existing),'An older raid at the same time gets a native listing without a mention or duplicated post.');
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.after',0) WHERE key=?").bind('event-check384:'+tanaris.id).run();
  const restored=await measured('Native permission restored',()=>distribute384(env));
  check(restored.listing==='live','Native listing is created after the provider preflight recovers.');
  if(await due(tanaris))await measured('Notice link update',()=>distribute384(env));
  const done=await provider('reset');
  check(done.length===4&&done[2].native&&done[2].body.name===tanaris.title&&done[3].method==='PATCH'&&done[3].id===sent[0].id&&
   !done[3].body.allowed_mentions.parse.length&&done[3].body.components[0].components[1].url.endsWith('/'+done[2].id),
   'The matching listing is linked on the original Tanaris announcement without another ping.');
  check((await calendarSignals384(env,true)).calendar===0,'Settled announcements and listings leave no duplicate work due.');
  const fresh=await create('fresh',false,undefined,'Barrow Deeps');
  await provider('native');
  const both=await measured('New raid and announcement together',()=>distribute384(env));
  const writes=await provider('reset');
  check(both.listing==='live'&&both.notice==='pinged'&&writes.length===2&&writes[0].native&&writes[1].channel===raid&&
   writes[1].body.components[0].components[1].url.endsWith('/'+writes[0].id)&&writes[1].body.components[0].components[0].url.includes(fresh.id),
   'New raid publishes one native date and one linked raid-announcement mention on the same pass.');
  check(await distribute384(env)==='idle'&&!(await provider()).length,'An extra continuation cannot resend either post.');
  // A verified signup may use the selected character's class. No other character
  // or cached class can substitute for that proof.
  const scope=JSON.stringify({version:1,guild:'OLYMPUS PRIME',realm:'CAMWOW US2 Realm 3 PvE'});
  const iconEnv={...env,VERIFY_MEMBERSHIP_ONLY:'true',VERIFY_NATIVE_SCOPE:scope};
  const player='800000000000003847';
  await db.batch([
    db.prepare("INSERT INTO members(discord_id) VALUES(?)").bind(player),
    db.prepare("INSERT INTO site_users(discord_id,nick,first_login,last_login) VALUES(?,'Dawn',0,0)").bind(player),
    db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid) VALUES('dawn','Dawn',?,'member',1,2,'Player-1234-ABCDEF12')").bind(player),
    db.prepare("INSERT INTO roster_snapshots(id,exported_at,received_at,source,member_count,complete,trusted) VALUES(384,unixepoch(),unixepoch(),?,1,1,1)").bind('addon-native-v1:'+scope),
    db.prepare("INSERT INTO roster_members(snapshot_id,name_key,name,guid,class) VALUES(384,'dawn','Dawn','Player-1234-ABCDEF12','MAGE')"),
    db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,character_key,character_name,raid_role,rsvp_starts_at,updated_at,write_nonce) VALUES(?,?,'yes','dawn','Dawn','damage',?,unixepoch(),'abcdefghijklmnopqrstuv')").bind(fresh.id,player,fresh.starts)
  ]);
  const shown=async (target=iconEnv)=>JSON.stringify((await raidSnapshot382(target,fresh.id,1))?.fields);
  check((await shown()).includes('olv_class_mage:900000000000003901> Dawn · Mage'),'An exact verified character supplies its trusted roster class.');
  check(!(await shown({...iconEnv,VERIFY_NATIVE_SCOPE:scope.replace('Realm 3','Realm 5')})).includes('Mage'),'A different realm cannot supply a class.');
  await db.prepare("UPDATE roster_members SET guid='Player-1234-ABCDEF11' WHERE snapshot_id=384").run();
  check(!(await shown()).includes('Mage'),'A namesake GUID cannot supply a class.');
  await db.prepare("UPDATE roster_members SET guid='Player-1234-ABCDEF12' WHERE snapshot_id=384").run();
  await db.prepare("UPDATE roster_snapshots SET trusted=0 WHERE id=384").run();
  check(!(await shown()).includes('Mage'),'An untrusted roster cannot supply a class.');
  await db.prepare("UPDATE roster_snapshots SET trusted=1 WHERE id=384").run();
  await db.prepare("UPDATE community_event_signups SET character_key=NULL,character_name=NULL WHERE event_id=?").bind(fresh.id).run();
  check(!(await shown()).includes('Mage'),'No selected character means no inferred class.');
  await db.prepare("UPDATE community_event_signups SET character_key='dawn',character_name='Dawn' WHERE event_id=?").bind(fresh.id).run();
  await db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,revision) VALUES(?,?,'rogue',1)").bind(fresh.id,player).run();
  check((await shown()).includes('Dawn · Rogue'),'A supplied class takes precedence.');
  await db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?,?,'updated',unixepoch(),json_array('raidVisibility382',0))").bind(fresh.id,player).run();
  check(!/Dawn|Rogue|Mage/.test(await shown()),'Hide conceals the display name and all class sources.');
  return checks;
 }
 const test=await create('test',false,at,'TEST ONLY · December 22');
 const staff=await create('staff');
 await db.prepare("INSERT INTO community_event_changes(event_id,action,at,fields) VALUES(?1,'updated',unixepoch(),json_array('raidCard381',0,0,0,'1581033163721805924'))").bind(staff.id).run();
 check(await due(tanaris)&&!await due(existing)&&!await due(test)&&!await due(staff),'Only Tanaris is backfilled. Existing raids, tests and staff previews stay silent.');
 const transferred=await create('transferred');
 await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('raid-tools343:transfer:'||?1,json_object('data','123456789123456789'),unixepoch())").bind(transferred.id).run();
 check(!await due(transferred),'An externally managed date stays silent.');
 await db.prepare("UPDATE site_settings SET value=json_object('data','') WHERE key='raid-tools343:transfer:'||?1").bind(transferred.id).run();
 check(await due(transferred),'A cleared transfer does not block a new date.');
 for(const e of [existing,test,staff])await send(e);
 check((await provider()).length===0,'Stale queue replay cannot override the SQL send guard.');
 for(const mode of ['denied','quarantine','demoted']){
  await provider(mode);
  check(await send(tanaris)==='held'&&!await receipt(tanaris),mode+' prevents the announcement before the irrevocable claim.');
 }
 check((await provider()).length===0,'Permission holds do not spend an announcement or call POST.');
 const results=await Promise.all([send(tanaris),send(tanaris)]);
 const sent=await provider();
 check(results.includes('pinged')&&sent.length===1&&sent[0].channel===news&&sent[0].method==='POST','Two competing schedulers send once to guild announcements, even for an authorized Officer without a character.');
 const {body}=sent[0];
 const rendered=JSON.stringify(body.embeds);
 check(body.content.startsWith('@everyone')&&body.allowed_mentions.parse.join()==='everyone'&&body.enforce_nonce===true&&body.nonce.length<=25&&
  rendered.includes('Transmog competition')&&rendered.includes('PvP event')&&rendered.includes('<t:'+tanaris.starts+':F>')&&
  !/@|example.org|123456789/.test(rendered),'The only parsed mention is the fixed everyone line. The event includes a localized start and sanitized activities.');
 check(body.components[0].components[0].url.includes(tanaris.id)&&body.components[0].components[1].url==='https://discord.com/events/'+guild+'/'+native,'Both direct links point at this exact date.');
 check(!await due(tanaris)&&await send(tanaris)==='posted'&&(await provider()).length===1,'An unchanged event stays untouched, even when explicitly replayed.');
 const q=await receipt(tanaris);
 check(q.state==='pinged'&&q.message===sent[0].id&&!JSON.stringify(q).includes(officer)&&!JSON.stringify(q).includes('Tanaris'),'Public receipt stores no creator, title or details.');
 check(!await db.prepare('SELECT 1 FROM community_events WHERE id=? AND '+eventNoticeFree384('community_events.id')).bind(tanaris.id).first(),'Manual publication cannot race a claimed notice.');

 const rescheduled=await update(tanaris,'Beach party · Updated');
 await provider('tampered');
 check(await due(rescheduled)&&await send(rescheduled)==='held'&&(await provider()).length===1,'Foreign edits hold the original pointer. Nothing is overwritten or reposted.');
 await provider('lost');
 check(await send(rescheduled)==='held'&&(await provider()).length===2,'A lost PATCH response keeps the original and attempted digests.');
 await db.prepare("UPDATE site_settings SET value=json_set(value,'$.retry',0) WHERE key=?").bind(key(tanaris)).run();
 check(await due(rescheduled)&&await send(rescheduled)==='posted'&&(await provider()).length===2&&!await due(rescheduled),'Reconciliation reads the edited message without touching it again.');
 const cancelled=await update(rescheduled,'Beach party','cancelled');
 check(await due(cancelled)&&await send(cancelled)==='posted'&&!await due(cancelled),'A cancellation edits the original announcement and retires its links.');
 const changes=(await provider()).slice(1);
 check(changes.length===2&&changes[1].body.components.length===0&&changes.every(c=>c.method==='PATCH'&&c.id===q.message&&
  c.body.allowed_mentions.parse.length===0&&!JSON.stringify(c.body).includes('@everyone')),'All edits suppress mentions and target exactly the original ID.');
 const hyjal=await create('newraid');
 check(await due(hyjal)&&await send(hyjal,null)==='pinged','A newly scheduled real date can announce while a native listing is pending.');
 const msg=(await provider()).at(-1);
 check(msg.method==='POST'&&msg.channel===raid&&!JSON.stringify(msg.body).includes('private raid preparation')&&
  msg.body.components[0].components.length===1,'Raid announcement omits private preparation and unverified native links.');
 await db.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?,json_object('mode','live','revision',1,'id',?),unixepoch())`)
  .bind('raid-native349:'+hyjal.id,native).run();
 check(await due(hyjal)&&await send(hyjal)==='posted'&&!await due(hyjal),'A later proven listing adds the event button quietly.');
 const linked=(await provider()).at(-1);
 check(linked.method==='PATCH'&&linked.id===msg.id&&!linked.body.allowed_mentions.parse.length&&linked.body.components[0].components.length===2,'Native-link refresh preserves the original post and never mentions anyone.');
 const failed=await create('uncertain');
 await provider('lost');
 check(await send(failed)==='unknown'&&!await due(failed),'Uncertain POST is held for review, never automatically re-sent.');
 const n=(await provider()).length;
 await send(failed);
 check((await provider()).length===n,'Direct replay after lost POST cannot send twice.');
 const refused=await create('refused');
 await provider('refused');
 check(await send(refused)==='refused'&&!await due(refused),'Discord refusal stays closed until review.');
 const before=(await provider()).length,mirror=await create('mirror'),prior=await create('prior');
 await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?1,'{}',unixepoch())").bind('raid-mirror355:'+mirror.id).run();
 await db.prepare(`INSERT INTO community_event_deliveries(event_id,purpose,event_revision,starts_at,guild_id,channel_id,op_id,claim_nonce,state,created_at,updated_at,retain_until)
  VALUES(?1,'publication',1,?2,?3,?4,?1,?1,'claimed',unixepoch(),unixepoch(),unixepoch()+86400)`)
  .bind(prior.id,prior.starts,guild,raid).run();
 check(!await due(mirror)&&!await due(prior),'Prior claimed publication and mirror are excluded from automatic scheduling.');
 await send(mirror);await send(prior);
 const race=await create('race');
 await announceEvent384(env,race,null,async()=>{await update(race,'New title');return true;});
 check((await provider()).length===before,'Races with another publisher or calendar edit before claim produce no send.');
 const denied=await create('denial');
 await announceEvent384(env,denied,null,async()=>{
  await db.prepare("INSERT INTO privacy_denial_markers VALUES(?,unixepoch(),unixepoch()+31536000,'rejected_guild_application_or_membership')")
   .bind(await privacySubjectKey(env,officer)).run();
  return true;
 });
 check(!await receipt(denied)&&(await provider()).length===before,'An intervening erasure denial marker prevents the notice before claim.');
 await db.prepare('UPDATE community_events SET retain_until=unixepoch()-1 WHERE id=?').bind(hyjal.id).run();
 await eventNoticeExpiry384(env);
 const entry=await db.prepare('SELECT * FROM privacy_provider_messages WHERE operation_id=?').bind(key(hyjal)).first();
 check(entry.state==='known'&&entry.message_id===msg.id&&entry.cleanup_requested===1,'Expired data passes the known pointer to privacy cleanup.');
 return checks;
}
export default {async fetch(request,env){
 try{return Response.json([...await run(env.CALENDAR,true),...await run(env.DB)]);}
 catch(e){return new Response(String(e.stack||e),{status:500});}
}};
