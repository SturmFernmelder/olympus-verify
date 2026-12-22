import '../src/index.ts';
import {raidSnapshot382} from '../src/raid-snapshot382';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {announceEvent384,eventNoticeDue384,eventNoticeExpiry384,eventNoticeFree384} from '../src/event-announce384';
import {autoAuthority384} from '../src/event-scope384';
import {privacySubjectKey} from '../src/privacy-serving-authority';
import {sign} from '../src/site-core';
import {memberSiteGate} from '../src/site-access';
import {siteMemberLink} from '../src/site-return';
import {forumPayload342} from '../src/raid-forum342';
import {calendarSignals384} from '../src/raid-series336';
import {distribute384} from '../src/event-dispatch384';
import {activityLines388,describe387} from '../src/event-description387';
import {countingD1} from './d1_statement_budget.mjs';
import {checkFill394} from './raid_fill394_runtime.mjs';
import {VERIFY_APP_ID,OLYMPUS_FOREVER_ID as guild,ASMONGOLD_ID as source,FOREVER_RAID_CHANNEL as raid} from '../src/forever-discord';

const officer='800000000000000302',news='1578862259348832431',native='900000000000000384';
const provider=async(mode='ok',data={})=>(await fetch('https://discord.com/__fixture/notice384',{method:'POST',body:JSON.stringify({mode,...data})})).json();
const byline='👤 **Created by** Sun Captain (`sun_captain`)';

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
 const link=e=>siteMemberLink(env.SITE_HOST,'community/calendar/'+e.id);
 const guest=(url,headers={},method='GET')=>memberSiteGate(new Request(url,{headers,method}),env,'/');
 const generic=async e=>(await (await guest(typeof e==='string'?e:link(e))).text()).includes('property="og:title" content="Olympus — World of Warcraft: Forever"');
 const at=Math.floor(Date.now()/1000);
 await db.prepare('INSERT INTO site_users(discord_id,first_login,last_login) VALUES(?,0,0)').bind(officer).run();
 const create=async(name,community=false,created=Math.max(at,1797529800),title='Hyjal Summit')=>{
  const id=name.padEnd(22,'q'),op=(community?'community370:':'')+id;
  const details=community?'- Transmog competition\n- PvP event\n- Simon says event\n- Then at the end we try to kill Anacronos.\n@everyone <@&123456789123456789> https://example.org':'Meet at the summoning stone.';
  const starts=at+7300,ends=starts+5400;
  await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
   VALUES(?1,?2,?3,?4,?5,90,?6,?7,?8,?8,?6+86400)`).bind(id,op,title,details,starts,ends,officer,created).run();
  return {id,community,details,title,starts,ends,revision:1,generation:null,actor:officer,status:'scheduled'};
 };
 const key=e=>'event-announce384:'+e.id;
 const receipt=async e=>JSON.parse((await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(e)).first())?.value??'null');
 const due=async e=>!!await db.prepare('SELECT 1 FROM community_events e WHERE e.id=?1 AND '+eventNoticeDue384).bind(e.id).first();
 const send=(e,n=native)=>announceEvent384(env,e,n,()=>autoAuthority384(env,e));
 // Reconstruct a provider message and signed receipt with a .384 or .386 embed,
 // but keep the real fixture's message ID, privacy custody and native link.
 const legacy=async(e,{body,id,channel},v386=false)=>{
  const {format,byline,...q}=await receipt(e);
  const listing=q.native?'Follow in Discord for updates. ':'';
  const details=e.community?'• Transmog competition\n• PvP event\n• Simon says event\n• Then at the end we try to kill Anacronos.':
   listing+'Sign up on Olympus to request a seat.';
  const description=v386?
    `📅 <t:${e.starts}:F> – <t:${e.ends}:t>  ·  ⏰ <t:${e.starts}:R>\n👤 **Created by** Sun Captain (\`sun_captain\`)\n\n📝 Sign up on Olympus to request a seat.`:
    `<t:${e.starts}:F> – <t:${e.ends}:t>  ·  <t:${e.starts}:R>\n\n`+details;
  if(v386)Object.assign(q,{format:386,byline:true});
  await provider('legacy',{id,channel,description});
  const {title,color}=body.embeds[0];
  q.digest=await sign(env.COOKIE_SECRET,'event-announce384',JSON.stringify([guild,channel,e.id,body.content,title,color,description,body.components]));
  await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify(q),key(e)).run();
 };
 const hide=()=>db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('discordDirectoryHidden',json_object(?1,'discord-only-optout-v1'),unixepoch())").bind(officer).run();
 const show=()=>db.prepare("DELETE FROM site_settings WHERE key='discordDirectoryHidden'").run();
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
   backfilled[1].body.description.includes('Meet at the summoning stone.')&&!backfilled[1].body.description.includes('@')&&
   !await receipt(existing),'An older raid at the same time gets a native listing without a mention or duplicated post.');
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.after',0) WHERE key=?").bind('event-check384:'+tanaris.id).run();
  const restored=await measured('Native permission restored',()=>distribute384(env));
  check(restored.listing==='live','Native listing is created after the provider preflight recovers.');
  if(await due(tanaris))await measured('Notice link update',()=>distribute384(env));
  const done=await provider('native');
  check(done.length===4&&done[2].native&&done[2].body.name===tanaris.title&&
   done[2].body.description.includes('🎭 Transmog competition')&&!/@|example.org|123456789/.test(done[2].body.description)&&done[3].method==='PATCH'&&done[3].id===sent[0].id&&
   !done[3].body.allowed_mentions.parse.length&&done[3].body.components[0].components[1].url.endsWith('/'+done[2].id),
   'The matching listing is linked on the original Tanaris announcement without another ping.');
  check((await calendarSignals384(env,true)).calendar===0,'Settled announcements and listings leave no duplicate work due.');
  await legacy(tanaris,done[3]);
  check(await due(tanaris)&&(await calendarSignals384(env,true)).calendar===1,'A signed unversioned .384 receipt is due without changing the calendar date.');
  await provider('changed-creator');
  check(await send(tanaris,done[2].id)==='held'&&(await provider()).length===4,'A forged byline on a legacy embed blocks the upgrade.');
  check(await send(tanaris,null)==='held'&&(await provider()).length===4,'An unproven native link cannot drop the original button during an upgrade.');
  await db.prepare('UPDATE privacy_provider_messages SET cleanup_requested=1 WHERE operation_id=?').bind(key(tanaris)).run();
  check(!await due(tanaris)&&await send(tanaris,done[2].id)==='held'&&(await provider()).length===4,
   'A message awaiting privacy cleanup cannot be selected or edited.');
  await db.prepare('UPDATE privacy_provider_messages SET cleanup_requested=0 WHERE operation_id=?').bind(key(tanaris)).run();
  const upgraded=await measured('Existing guild event upgrade',()=>distribute384(env));
  const upgradedWrites=await provider('reset'),upgrade=upgradedWrites[4];
  check(upgraded.notice==='posted'&&upgradedWrites.length===5&&upgrade.method==='PATCH'&&upgrade.id===sent[0].id&&
    upgrade.body.embeds[0].description.includes(byline)&&upgrade.body.embeds[0].description.includes('🐉 Then at the end we try to kill Anacronos.')&&
    JSON.stringify(upgrade.body.components)===JSON.stringify(done[3].body.components)&&upgrade.reactions[0].count===3&&
    !upgrade.body.allowed_mentions.parse.length&&!JSON.stringify(upgrade.body).includes('@')&&!('reactions' in upgrade.body)&&
    !await due(tanaris)&&(await calendarSignals384(env,true)).calendar===0,
    'Tanaris gets one silent same-ID edit with its two existing buttons, untouched reactions, activities and creator.');
  const fresh=await create('fresh',false,undefined,'Barrow Deeps');
  await provider('native');
  const both=await measured('New raid and announcement together',()=>distribute384(env));
  const writes=await provider();
  check(both.listing==='live'&&both.notice==='pinged'&&writes.length===2&&writes[0].native&&writes[1].channel===raid&&
   writes[1].body.components[0].components[1].url.endsWith('/'+writes[0].id)&&writes[1].body.components[0].components[0].url.includes(fresh.id),
   'New raid publishes one native date and one linked raid-announcement mention on the same pass.');
  check(writes.every(w=>w.native?w.body.description.includes('⚔️ Meet at the summoning stone.'):
    w.body.embeds[0].description.includes('⚔️ Meet at the summoning stone.')),
    'New raid announcements and Discord Events include the same public instructions.');
  await legacy(fresh,writes[1]);
  const raidUpgrade=await measured('Existing raid upgrade',()=>distribute384(env));
  const raidWrites=await provider('reset');
  check(raidUpgrade.notice==='posted'&&raidWrites.length===3&&raidWrites[2].method==='PATCH'&&raidWrites[2].id===writes[1].id&&
    raidWrites[2].body.embeds[0].description.includes(byline)&&!raidWrites[2].body.allowed_mentions.parse.length&&
    !JSON.stringify(raidWrites[2].body).includes('@')&&!await due(fresh),'A .384 raid upgrades in place with no second mention or listing.');
  const duplicate=await create('duplicate',true,undefined,'Guild gathering');
  await send(duplicate,null);
  const single=(await provider())[0];
  await legacy(duplicate,single);
  await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,json_object('revision',1,'after',?),unixepoch())")
    .bind('event-check384:'+duplicate.id,duplicate.ends).run();
  const onlyNotice=await measured('Duplicate native listing remains suppressed',()=>distribute384(env));
  const duplicateWrites=await provider('reset');
  check(onlyNotice.notice==='posted'&&onlyNotice.listing==='skipped'&&duplicateWrites.length===2&&
    duplicateWrites[1].method==='PATCH'&&duplicateWrites[1].id===single.id&&duplicateWrites[1].body.components[0].components.length===1,
    'A duplicate native listing hold permits only the silent upgrade of the original single-button announcement.');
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
 for(const mode of ['denied','quarantine','demoted','missing-name']){
  await provider(mode);
  check(await send(tanaris)==='held'&&!await receipt(tanaris),mode+' prevents the announcement before the irrevocable claim.');
 }
 await provider('impostor');
 check(await announceEvent384(env,tanaris,native,async()=>true)==='held'&&!await receipt(tanaris),
  'A different Discord account returned for a valid organizer cannot supply their name.');
 check((await provider()).length===0,'Permission holds do not spend an announcement or call POST.');
 check(await announceEvent384(env,tanaris,native,async()=>true,'{"state":"pinged"}')==='held'&&!await receipt(tanaris),
  'A stale upgrade cannot create a replacement after the original receipt disappears.');
 const results=await Promise.all([send(tanaris),send(tanaris)]);
 const sent=await provider();
 check(results.includes('pinged')&&sent.length===1&&sent[0].channel===news&&sent[0].method==='POST','Two competing schedulers send once to guild announcements, even for an authorized Officer without a character.');
 const {body}=sent[0];
 const rendered=JSON.stringify(body.embeds);
 check(body.content.startsWith('@everyone')&&body.allowed_mentions.parse.join()==='everyone'&&body.enforce_nonce===true&&body.nonce.length<=25&&
  rendered.includes('🎭 Transmog competition')&&rendered.includes('⚔️ PvP event')&&rendered.includes('🎮 Simon says event')&&
  rendered.includes('🐉 Then at the end we try to kill Anacronos.')&&rendered.includes('📅 <t:'+tanaris.starts+':F>')&&
  rendered.includes('⏰ <t:'+tanaris.starts+':R>')&&rendered.includes(byline)&&!rendered.includes(officer)&&
  !/@|example.org|123456789/.test(rendered),'Only the fixed everyone line can ping. The event names its creator and keeps each sanitized activity with a distinct icon.');
 check(body.components[0].components[0].url.includes(tanaris.id)&&body.components[0].components[1].url==='https://discord.com/events/'+guild+'/'+native,'Both direct links point at this exact date.');
 check(!await due(tanaris)&&await send(tanaris)==='posted'&&(await provider()).length===1,'An unchanged event stays untouched, even when explicitly replayed.');
 const q=await receipt(tanaris);
 meter.start();
 const landing=await guest(link(tanaris),{'User-Agent':'Discordbot/2.0'}),html=await landing.text(),budget=meter.stop();
 check(landing.status===200&&budget.length<=6&&html.includes('property="og:title" content="'+tanaris.title+'"')&&
   html.includes('property="og:url" content="'+link(tanaris)+'"')&&html.includes('name="twitter:title" content="'+tanaris.title+'"')&&
   html.includes('1 hr 30 min')&&html.includes('/auth/login?return=community%2Fcalendar%2F'+tanaris.id)&&
   landing.headers.get('Cache-Control')==='no-store, no-transform'&&landing.headers.get('Content-Security-Policy').includes("script-src 'none'")&&
   !/Sun Captain|sun_captain|Transmog|<script|@everyone|example\.org/.test(html)&&![officer,q.message,native].some(x=>html.includes(x)),
   'Known announcement previews title and time only, in at most six physical statements including admission, without a roster, author, instructions or private boot.');
 check((await (await guest(link(tanaris),{'Save-Data':'on'})).text())===html&&
   !(await (await guest(link(tanaris),{},'HEAD')).text()),'Browser and bot get the same metadata, including with Save-Data. HEAD is empty.');
 check(await generic(link(tanaris)+'%2Froster')&&await generic(link(tanaris)+'&to=apply')&&await generic(link(tanaris)+'&private=1')&&
   await generic(link(tanaris).replace('https://olympus.roachcouncil.com','https://unrelated.example'))&&
   await generic(existing)&&await generic(staff)&&await generic(test),'Unpublished, test, staff, extra query, roster and foreign host requests stay generic.');
 await db.prepare('UPDATE privacy_provider_messages SET cleanup_requested=1 WHERE operation_id=?').bind(key(tanaris)).run();
 check(await generic(tanaris),'A known announcement under cleanup is immediately withdrawn from previews.');
 await db.prepare('UPDATE privacy_provider_messages SET cleanup_requested=0,channel_id=? WHERE operation_id=?').bind(raid,key(tanaris)).run();
 check(await generic(tanaris),'The wrong channel cannot stand in for an event announcement.');
 await db.prepare('UPDATE privacy_provider_messages SET channel_id=? WHERE operation_id=?').bind(news,key(tanaris)).run();
 for(const unsafeTitle of ['Raids | @everyone','Raids | example.org','Raid||spoiler||','Verification | code']){
   await db.prepare('UPDATE community_events SET title=? WHERE id=?').bind(unsafeTitle,tanaris.id).run();
   check(await generic(tanaris),'The series divider cannot hide a mention, link, markup or sensitive text.');
 }
 await db.prepare('UPDATE community_events SET title=? WHERE id=?').bind(tanaris.title,tanaris.id).run();
 check(q.state==='pinged'&&q.message===sent[0].id&&!JSON.stringify(q).includes(officer)&&!/Tanaris|Captain|sun_captain/i.test(JSON.stringify(q)),'Public receipt stores no creator, title or details.');
 check(!await db.prepare('SELECT 1 FROM community_events WHERE id=? AND '+eventNoticeFree384('community_events.id')).bind(tanaris.id).first(),'Manual publication cannot race a claimed notice.');

 const rescheduled=await update(tanaris,'Beach party · Updated');
 check(await generic(rescheduled),'The last announcement cannot expose unposted calendar edits.');
 await provider('tampered');
 check(await due(rescheduled)&&await send(rescheduled)==='held'&&(await provider()).length===1,'Foreign edits hold the original pointer. Nothing is overwritten or reposted.');
 await provider('lost');
 check(await send(rescheduled)==='held'&&(await provider()).length===2,'A lost PATCH response keeps the original and attempted digests.');
 await db.prepare("UPDATE site_settings SET value=json_set(value,'$.retry',0) WHERE key=?").bind(key(tanaris)).run();
 check(await due(rescheduled)&&await send(rescheduled)==='posted'&&(await provider()).length===2&&!await due(rescheduled),'Reconciliation reads the edited message without touching it again.');
 const cancelled=await update(rescheduled,'Beach party','cancelled');
 check(await due(cancelled)&&await send(cancelled)==='posted'&&!await due(cancelled),'A cancellation edits the original announcement and retires its links.');
 check(await generic(cancelled),'Cancelled events lose their public preview even with a current notice receipt.');
 const changes=(await provider()).slice(1);
 check(changes.length===2&&changes[1].body.components.length===0&&!JSON.stringify(changes[1].body).includes('Created by')&&changes.every(c=>c.method==='PATCH'&&c.id===q.message&&
  c.body.allowed_mentions.parse.length===0&&!JSON.stringify(c.body).includes('@everyone')),'All edits suppress mentions and target exactly the original ID.');
 const targeted=await create('targeted414');
 await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',NULL,unixepoch(),?2)")
   .bind(targeted.id,JSON.stringify(['raidTargeted414'])).run();
 const beforeQuiet=(await provider()).length;
 check(await due(targeted)&&await send(targeted)==='posted','A targeted date announces silently with the native event link.');
 const quietEdit=await update(targeted,'Revised raid');
 check(await send(quietEdit)==='posted'&&await send(await update(quietEdit,'Revised raid','cancelled'))==='posted',
   'A targeted edit and cancellation can update their original receipt.');
 const quiet=(await provider()).slice(beforeQuiet);
 check(quiet.length===3&&quiet[0].body.components[0].components.length===2&&quiet.every((m,i)=>m.id===quiet[0].id&&
   m.method===(i?'PATCH':'POST')&&m.body.flags===(i?undefined:4096)&&!m.body.allowed_mentions.parse.length&&!JSON.stringify(m.body).includes('@')),
   'Targeted creation suppresses push notifications, and creation, updates and cancellation never mention anyone.');
 const anomaly=await create('targetedMismatch414');
 await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?1,'updated',NULL,unixepoch(),?2)")
   .bind(anomaly.id,JSON.stringify(['raidTargeted414'])).run();
 const beforeAnomaly=(await provider('unexpected-ping')).length;
 check(await send(anomaly)==='unknown'&&!await due(anomaly)&&await send(anomaly)==='held',
   'A contradictory Discord mention receipt is held without retry.');
 const afterAnomaly=await provider();
 const custody=await db.prepare("SELECT state,message_id FROM privacy_provider_messages WHERE operation_id=?").bind(key(anomaly)).first();
 check(afterAnomaly.length===beforeAnomaly+1&&custody.state==='known'&&custody.message_id===afterAnomaly.at(-1).id,
   'An unexpected mention result retains the exact owned message for cleanup.');
 const hyjal=await create('newraid');
 check(await due(hyjal)&&await send(hyjal,null)==='pinged','A newly scheduled real date can announce while a native listing is pending.');
 const card=await (await guest(link(hyjal))).text();
 check(card.includes('icon-spell_nature_forceofnature.jpg')&&card.includes(hyjal.title)&&!card.includes('summoning stone'),
   'An announced raid gets its own approved Hyjal art without exposing the itinerary.');
 const msg=(await provider()).at(-1);
 check(msg.method==='POST'&&msg.body.flags===undefined&&msg.channel===raid&&msg.body.embeds[0].description.includes(byline)&&msg.body.embeds[0].description.includes('Meet at the summoning stone.')&&
  msg.body.components[0].components.length===1,'Raid announcement includes the public details and omits unverified native links.');
 await legacy(hyjal,msg,true);
 const beforeUpgrade=(await provider()).length;
 check(await due(hyjal)&&await send(hyjal,null)==='posted'&&!await due(hyjal)&&
   (await receipt(hyjal)).format===388&&await send(hyjal,null)==='posted','A .386 announcement is upgraded once and leaves no follow-up work.');
 const upgrades=(await provider()).slice(beforeUpgrade);
 check(upgrades.length===1&&upgrades[0].method==='PATCH'&&upgrades[0].id===msg.id&&
   upgrades[0].body.embeds[0].description.includes('⚔️ Meet at the summoning stone.')&&
   !upgrades[0].body.allowed_mentions.parse.length&&!JSON.stringify(upgrades[0].body).includes('@')&&upgrades[0].reactions[0].count===3,
   'Upgrade adds the public raid instructions on the same post while keeping reactions and suppressing all mentions.');
 await db.prepare(`INSERT INTO site_settings(key,value,updated_at) VALUES(?,json_object('mode','live','revision',1,'id',?),unixepoch())`)
  .bind('raid-native349:'+hyjal.id,native).run();
 check(await due(hyjal)&&await send(hyjal)==='posted'&&!await due(hyjal),'A later proven listing adds the event button quietly.');
 const linked=(await provider()).at(-1);
 check(linked.method==='PATCH'&&linked.id===msg.id&&!linked.body.allowed_mentions.parse.length&&linked.body.components[0].components.length===2,'Native-link refresh preserves the original post and never mentions anyone.');
 await hide();
 check(await due(hyjal)&&await send(hyjal,null)==='posted'&&!await due(hyjal),'A later opt-out removes the byline even after native session authority expires.');
 const hidden=(await provider()).at(-1);
 check(hidden.id===msg.id&&hidden.method==='PATCH'&&!hidden.body.allowed_mentions.parse.length&&
   JSON.stringify(hidden.body.components)===JSON.stringify(linked.body.components)&&
   !/Created by|Captain|sun_captain|summoning stone/.test(JSON.stringify(hidden.body)),'Opt-out removes the author and free text together, as on Discord Events.');
 const privateEvent=await create('hidden',true);
 await provider('missing-name');
 check(await send(privateEvent)==='pinged'&&!JSON.stringify((await provider()).at(-1).body).includes('Created by'),
   'Opt-out does not block an initial event announcement or require a public display name.');
 await show();
 const weekly=await create('weekly',false,undefined,'Workman’s 10/20 · 2–6 pm');
 const attendees='800000000000000388';
 await db.batch([
   db.prepare("UPDATE community_events SET op_id='series336:example:2027-01-03T14:00' WHERE id=?").bind(weekly.id),
   db.prepare("INSERT INTO site_users(discord_id,first_login,last_login) VALUES(?,0,0)").bind(attendees),
   db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,write_nonce) VALUES(?,?,'yes',?,unixepoch(),'abcdefghijklmnopqrstuv')").bind(weekly.id,attendees,weekly.starts)
 ]);
 const responses=async()=>JSON.stringify((await db.prepare('SELECT * FROM community_event_signups WHERE event_id=?').bind(weekly.id).all()).results);
 const original=await responses();
 await provider('ok');
 const sentBefore=(await provider()).length;
 check(await send({...weekly,details:'Stale agenda'})==='held'&&!await receipt(weekly)&&(await provider()).length===sentBefore,
   'A scheduler cannot post a raid with an itinerary different from the current row.');
 check(await due(weekly)&&await send(weekly)==='pinged','A new recurring calendar date is admitted once.');
 const revised={...weekly,revision:2,details:'• Hyjal 10/20, 2–6 pm EST, 50% ready.\n🎯 Target = first boss\nhttps://example.org @everyone <@'+attendees+'>\n!verify dummy'};
 await db.prepare('UPDATE community_events SET details=?,revision=revision+1 WHERE id=?').bind(revised.details,weekly.id).run();
 check(await due(revised)&&await send({...revised,details:weekly.details})==='held'&&(await provider()).length===sentBefore+1,
   'The edit claim also rejects stale raid details even with the correct revision.');
 check(await send(revised)==='posted'&&!await due(revised)&&await responses()===original,'Changing only the public details updates a weekly raid without changing the signup.');
 const [firstDate,secondDate]=(await provider()).slice(sentBefore),embed=secondDate.body.embeds[0];
 const expected='🏔️ Hyjal 10/20, 2–6 pm EST, 50% ready.\n🎯 Target = first boss';
 check(firstDate.id===secondDate.id&&secondDate.method==='PATCH'&&!secondDate.body.allowed_mentions.parse.length&&
   embed.title==='⚔️ '+weekly.title&&embed.description.includes(expected)&&!/@|example.org|dummy|800000000000/.test(JSON.stringify(embed)),
   'A silent details edit preserves title punctuation, player-supplied emoji and times while filtering unsafe content.');
 const checklist='a\n'.repeat(249)+'z';
 check(activityLines388(checklist,true)===checklist&&describe387({id:weekly.id,community:true,details:checklist,
   mark:'123456789012',capacity:null,duration:90,creator:'Captain'}).includes(checklist),'Long checklists lose decoration before any instructions.');
 const privateRace=await create('privateRace',true);
 check(await announceEvent384(env,privateRace,null,async()=>{await hide();return true;})==='held'&&!await receipt(privateRace),
   'Directory privacy is checked again inside the send claim.');
 await show();
 await provider('unsafe');
 check(await send(privateRace)==='pinged','A valid account can use its safe handle in place of a hostile display name.');
 const safe=(await provider()).at(-1).body.embeds[0].description;
 check(safe.includes('Created by** `sun_captain`')&&!/@|example.org/.test(safe)&&!safe.includes(officer),'No mention, link or account ID from the supplied name is emitted.');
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
 const forum=await create('forum',false,undefined,'Onyxia & "Friends"');
 const info=await db.prepare('SELECT account_incarnation birth,session_version version FROM site_users WHERE discord_id=?').bind(officer).first();
 const forumEntry={...forum,starts_at:forum.starts,duration_min:90,retain:forum.ends+86400};
 const token=await forumPayload342(env,forumEntry),nonce='x'.repeat(22),threadId='900000000000000099';
 const proof=await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([forum.id,officer,info.birth,null,info.version,1,forum.starts,at,nonce,token]));
 const posted={state:'posted',revision:1,starts:forum.starts,retain:forumEntry.retain,due:at,nonce,token,proof,threadId,messageId:threadId};
 const fkey='raid-forum342:'+forum.id;
 await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())').bind(fkey,JSON.stringify(posted)).run();
 const forumPage=await (await guest(link(forum))).text();
 check(forumPage.includes('Onyxia &amp; &quot;Friends&quot;')&&forumPage.includes('icon-inv_misc_head_dragon_black.jpg'),
   'A current signed forum post with no separate notice has an escaped title and matching Onyxia art.');
 for(const change of [{proof:'forged'},{refreshPending:{}},{state:'queued'},{messageId:'900000000000000880'}]){
   await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(JSON.stringify({...posted,...change}),fkey).run();
   check(await generic(forum),'Uncertain forum evidence is withheld · '+Object.keys(change)[0]);
 }
 check(await generic(failed)&&await generic(refused),'Lost and refused notices cannot authorize a preview.');
 const denied=await create('denial');
 await announceEvent384(env,denied,null,async()=>{
  await db.prepare("INSERT INTO privacy_denial_markers VALUES(?,unixepoch(),unixepoch()+31536000,'rejected_guild_application_or_membership')")
   .bind(await privacySubjectKey(env,officer)).run();
  return true;
 });
 check(!await receipt(denied)&&(await provider()).length===before,'An intervening erasure denial marker prevents the notice before claim.');
 check(await generic(hyjal),'A privacy denial hides previously published metadata.');
 await db.prepare('UPDATE community_events SET retain_until=unixepoch()-1 WHERE id=?').bind(hyjal.id).run();
 await eventNoticeExpiry384(env);
 const entry=await db.prepare('SELECT * FROM privacy_provider_messages WHERE operation_id=?').bind(key(hyjal)).first();
 check(entry.state==='known'&&entry.message_id===msg.id&&entry.cleanup_requested===1,'Expired data passes the known pointer to privacy cleanup.');
 return checks;
}
export default {async fetch(request,env){
 try{return Response.json([...await run(env.CALENDAR,true),...await run(env.DB),...await checkFill394(env.FILL,setup,provider,officer)]);}
 catch(e){return new Response(String(e.stack||e),{status:500});}
}};
