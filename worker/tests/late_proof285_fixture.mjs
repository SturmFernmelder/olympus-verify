// Synthetic originals and actual local Workerd/D1. No production data or credentials.
import {handleSiteLateProof285,retainedForwardProofKey285} from '../src/site-late-proof285.ts';
import worker from '../src/index.ts';
import {kickRoleWork242} from '../src/role-reconcile242.ts';
import {LATE_FORWARD_SINCE285,INTAKE_CAPABILITY285,canonicalIntakeBodySHA285} from '../src/watcher-late-origin285.ts';
import {titheMessage280,financialShape280} from '../src/tithe-receipt280.ts';
import {postVerify} from '../src/ingest.ts';
import {currentUser,b64u,PAGE_VERSION} from '../src/site-core.ts';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission.ts';
import {countStatements} from '../src/roster-effects.ts';
import {ticketFor,codeFor,isValidCode,isValidTicket,dayBucket} from '../src/codes.ts';
import {NATIVE_SCOPE232,NATIVE_RANK_NAMES232} from '../src/native-rank-reconciliation232.ts';
import {CANONICAL_RANKS233,CANONICAL_PROFILE233} from '../src/canonical-ranks233.ts';
import {qualifiedNativeSnapshotSource,nativeRankSchemeByProfile,STEWARD_NATIVE_PROFILE} from '../src/native-rank-schemes.ts';
import {neutralIdentityShape280} from '../src/consumed-identity280.ts';
import {captureRoutineMembership232,routineMembership232Facts,closeRoutineMembership232} from '../src/routine-membership-authority232.ts';
const KINDS=["main","member-false","member-false-equal","member-false-later","named","named-next-day","duplicate32","nonce-reuse","bad-mac","altered-time","before-created","at-expiry","old-age","before-cutoff","consumed","conflict","renamed","duplicate-guid","existing-link","foreign-guid","banned","mail","actor-race","generation-race","source-race","credential-race","inherited-blocking","inventory-change","lost-reply","full-route","named-future-day","named-created-code-next-day","future-auto","future-capacity","future-conflict-fresh","future-mail-group","future-guid-group","future-bad-mac","future-old-boundary","future-generation-race","future-source-race","future-auth-race","future-lost-reply","future-queue-lost-reply","future-consumed","future-before-created","future-at-expiry","future-invalid-signed-day","future-roster-stale","future-roster-incomplete","future-guid-absent","future-already-linked","future-screening","future-blocking-role","future-privacy-held","future-banned","future-foreign-guid","future-old-client","future-age-positive","future-wait-expired","future-mixed-mail-live","future-mixed-bridge-live","future-intent-restore","future-intent-lost-reply","future-refusal-lost-reply","future-refusal-restore","future-conflict-legacy-restore","future-legacy-refusal-race","future-linked-fresh-duplicate","future-linked-fresh-alt","future-linked-fresh-relink","future-linked-fresh-proof","future-origin-fallback","future-fractional-fallback","future-first-wait-old","future-first-wait-429","future-wait-batch25","future-duplicate-id-fresh","foreign-name","same-account-target-history","future-foreign-name","future-same-account-target-history","future-target-race","future-existing-refusal-restore","own-member-reproof","own-member-clock-race","own-member-preview-race","own-member-duplicate-guid","own-member-different-guid","own-member-alias","own-member-left","own-member-retired","own-member-consumed","own-member-lost-reply","future-own-member-reproof","future-own-holder-race","future-current-steward-ticket","future-current-steward-verified-name","future-current-steward-negative","future-current-steward-negative-edge","future-current-steward-banned-edge","future-current-steward-foreign-edge","future-current-steward-expired","future-current-steward-lost","future-current-steward-duplicate","future-current-steward-early","future-current-steward-edge","future-current-steward-named-edge","future-age-edge599","future-age-edge600","future-age-edge601","future-age-edge600-legacy","future-age-edge599-crossing","future-age-edge594-d1","future-age-edge594","future-age-edge595","future-age-edge599-legacy","future-age-edge599-negative","future-age-edge599-mixed","future-age-edge599-mail","future-current-steward-roster-ahead","future-current-steward-proof-ahead","future-current-steward-ledger-retry","future-current-steward-ledger-group","future-current-steward-ledger-bad-mac","future-current-steward-ledger-conflict","future-current-steward-ledger-legacy","future-current-steward-ledger-wrong-scope","future-current-steward-ledger-bad-shape","future-current-steward-ledger-retained","future-ledger-delayed","future-current-steward-joined","future-current-steward-pair-lost","future-current-steward-pair-conflict","future-current-steward-pair-invalid","future-current-steward-pair-tied","future-current-steward-pair-retained","future-current-steward-pair-roster","future-current-steward-pair-batch25","future-current-steward-pair-retention-race","future-current-steward-ledger-malformed","future-current-steward-pair-duplicate-id","future-current-steward-crossing-joined","future-current-steward-crossing-reversed","future-current-steward-crossing-duplicate","future-current-steward-crossing-lost","future-current-steward-crossing-conflict","future-current-steward-crossing-retained","future-current-steward-crossing-invalid","future-current-steward-crossing-single","future-current-steward-crossing-bare","future-current-steward-crossing-roster","future-current-steward-crossing-missing","future-current-steward-crossing-malformed"];
const BIRTH='b'.repeat(32),COOKIE='synthetic-late-proof-cookie',hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join(''),H=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const method=(o,k)=>{for(let p=o;p;p=Object.getPrototypeOf(p)){const d=Object.getOwnPropertyDescriptor(p,k);if(d)return d.value;}throw Error('fixture method absent');};
export function fixture285(seed,workerClockOffsetSeconds=0){const active=new Map(),spent=new Set();return {async fetch(request,bindings){
 const path=new URL(request.url).pathname.slice(1);
 if(path==='deliver-signed-requests'){
  const receiver=active.get('future-current-steward-verified-name')?.receiveSignedContinuation;
  return receiver?receiver(request):new Response(null,{status:404});
 }
 if(path.startsWith('mutate/')){const kind=path.slice(7),s=active.get(kind);if(!s)return new Response(null,{status:404});const db=s.env.DB;
  if(kind==='own-member-clock-race')await db.prepare("UPDATE characters SET member_since=member_since+1 WHERE name_key='fern melder'").run();
  else if(kind==='actor-race')await db.prepare('UPDATE site_users SET denied=1 WHERE discord_id=?1').bind(s.admin).run();
  else if(kind==='generation-race'||kind==='future-generation-race')await db.prepare("UPDATE privacy_subjects SET generation=?2,revision=revision+1 WHERE subject_id=?1").bind(s.subject,'2'.repeat(32)).run();
  else if(kind==='source-race'||kind==='future-source-race')await db.prepare('UPDATE roster_snapshots SET exported_at=exported_at-601 WHERE id=1').run();
  else if(kind==='credential-race'){s.mutationAttempted=true;const d=Object.getOwnPropertyDescriptor(s.requestEnv,'DISCORD_BOT_TOKEN');s.credentialDescriptor={writable:d.writable,configurable:d.configurable};try{Object.defineProperty(s.requestEnv,'DISCORD_BOT_TOKEN',{...d,value:'changed-synthetic-credential'});}catch{ s.mutationRejected=true;throw Error('synthetic credential slot is immutable');}}
  else if(kind==='inherited-blocking')s.proto.BLOCKING_ROLE_IDS='800000000000000555';
  if(kind==='future-auth-race')s.originalRequest.headers.set('Authorization','Bearer changed-synthetic-request');
  s.mutated=true;return Response.json({mutated:true});
 }
 const kind=path;if(spent.has(kind))return new Response(null,{status:404});spent.add(kind);const db=bindings['DB_'+kind.replaceAll('-','_')];if(!db)return new Response(null,{status:404});
 try{
  const ADMIN=(800000000000000001n+BigInt(KINDS.indexOf(kind))).toString(),subject=seed.tables.find(t=>t.name==='pending').rows[0].discord_id,at=(await db.prepare("SELECT CAST(strftime('%s','now') AS INTEGER) AS at").first()).at,scope={version:1,...NATIVE_SCOPE232},proto={},closure={...JSON.parse(seed.config.SHARED_MEMBERSHIP230_CLOSURE_JSON),debtPredicateSHA256:'2bc8a653168cd702a7804fc1631abc6a68ee8200c500fb1345b3087387b89f86',createdAt:at-3600,expiresAt:at-3300},closureJSON=JSON.stringify(closure);
  const config={...seed.config,COOKIE_SECRET:COOKIE,WATCHER_TOKEN:'synthetic-late-whisper-watcher-'+ 'w'.repeat(32),SITE_ADMINS:ADMIN,SITE_HOST:'guild.example',LINKS_NOT_BEFORE:String(at-40*86400),VERIFY_NATIVE_SCOPE:JSON.stringify(scope),NATIVE_RANK_SYNC232:'off',QR_NATIVE_ROLE_MAP:'off',FULL_RELEASE_ROLES:'off',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:seed.config.GUILD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))}),SHARED_MEMBERSHIP230_CLOSURE_JSON:closureJSON,SHARED_MEMBERSHIP230_CLOSURE_SHA256:await H(closureJSON),DISCORD_BOT_TOKEN:seed.config.DISCORD_BOT_TOKEN+'-'+kind};
  if(kind==='inherited-blocking')delete config.BLOCKING_ROLE_IDS;
  if(kind==='future-blocking-role')config.BLOCKING_ROLE_IDS='800000000000000555';
  const create=seed.objects.filter(x=>x.type!=='trigger'&&!x.name.startsWith('sqlite_')).map(x=>db.prepare(x.sql));while(create.length)await db.batch(create.splice(0,40));const order=['privacy_write_admission','privacy_rejection_expiry_control','site_settings','pending','roster_snapshots','roster_members','roster_first_seen','roster_effect_runs','audit'];
  for(const table of [...seed.tables].sort((a,b)=>order.indexOf(a.name)-order.indexOf(b.name)))for(const original of table.rows){const row={...original};if(table.name==='site_settings'&&row.key==='membership230:closure:'+closure.operationId)row.value=closureJSON;if(table.name==='roster_snapshots'){row.source='addon-native-v1:'+JSON.stringify(scope);row.member_count=10;row.exported_at=kind==='future-age-edge594-d1'?at-60:at;row.received_at=row.exported_at;}if(table.name==='roster_members'){row.rank='Member';row.rank_index=8;}const keys=Object.keys(row);await db.prepare('INSERT INTO "'+table.name+'"('+keys.map(k=>'"'+k+'"').join(',')+')VALUES('+keys.map(()=>'?').join(',')+')').bind(...keys.map(k=>row[k])).run();}
  await db.prepare('DELETE FROM pending').run();const fill=[];for(let i=0;i<9;i++)fill.push(db.prepare('INSERT INTO roster_members(snapshot_id,name,name_key,guid,rank,rank_index,level)VALUES(1,?1,?2,?3,?4,?5,60)').bind('Synthetic '+i,'synthetic '+i,'Player-4613-'+(0x10000000+i).toString(16),NATIVE_RANK_NAMES232[i],i));await db.batch(fill);
  await db.prepare('INSERT OR IGNORE INTO members(discord_id)VALUES(?1)').bind(subject).run();await db.prepare('INSERT OR IGNORE INTO members(discord_id)VALUES(?1)').bind(ADMIN).run();await db.prepare('INSERT INTO site_users(discord_id,username,first_login,last_login,checked_at,in_server,denied,session_version,account_incarnation)VALUES(?1,?2,?3,?3,?3,1,0,1,?4)').bind(ADMIN,'Synthetic admin',at,BIRTH).run();
  let opened=at-7200,expires=at-1800,observed=at-3600;const named=['named','named-next-day','named-future-day','named-created-code-next-day','future-invalid-signed-day','future-current-steward-named-edge'].includes(kind);if(['named-next-day','named-future-day','named-created-code-next-day'].includes(kind)){const boundary=Math.floor((at-3600)/86400)*86400;opened=boundary-7200;observed=boundary+(kind==='named-future-day'?-600:600);expires=opened+86400;}if(kind.startsWith('future-')){opened=at-1800;expires=at-300;observed=at-601;if(['future-conflict-fresh','future-conflict-legacy-restore','future-legacy-refusal-race','future-mixed-mail-live','future-mixed-bridge-live'].includes(kind)||kind.startsWith('future-linked-fresh-')||kind==='future-duplicate-id-fresh')expires=at+3600;if(['future-origin-fallback','future-fractional-fallback'].includes(kind)){observed=at-10;expires=at+3600;}if(['future-age-positive','future-first-wait-old','future-first-wait-429','future-wait-expired','future-refusal-lost-reply','future-refusal-restore'].includes(kind)){observed=at-(['future-wait-expired','future-refusal-lost-reply','future-refusal-restore'].includes(kind)?7201:3601);opened=observed-600;expires=observed+300;}if(kind==='future-old-boundary'){observed=LATE_FORWARD_SINCE285-1;opened=observed-300;expires=observed+300;}if(kind!=='future-old-boundary'&&observed<LATE_FORWARD_SINCE285)throw Error('real forward-boundary wait not yetelapsed');}if(kind==='old-age'){observed=at-31*86400;opened=observed-3600;expires=observed+1800;}if(kind==='member-false-equal'||kind==='member-false-later'){observed=at+(kind==='member-false-later'?1:0);expires=at+3600;}if(kind==='future-before-created')opened=observed+1;if(kind==='future-at-expiry')expires=observed;if(kind==='before-created')observed=opened-1;if(kind==='at-expiry')observed=expires;if(kind==='before-cutoff')config.LINKS_NOT_BEFORE=String(at-1800);
  if(kind.startsWith('future-age-edge'))expires=opened+86400;
  if(kind.startsWith('future-current-steward-')){
   // The 25-entry batch starts 24 seconds before the positive whisper.
   // Issue its ticket before those negatives too, including across UTC midnight.
   observed=at-140;opened=observed-7-(kind==='future-current-steward-pair-batch25'?24:0);expires=opened+86400;
   if(kind.startsWith('future-current-steward-crossing-')){observed=at-270;opened=at-700;expires=opened+86400;}
   if(kind==='future-current-steward-expired')expires=at-1;
   if(kind==='future-current-steward-early'){observed=at+4;opened=observed;expires=opened+86400;}
   const scheme=nativeRankSchemeByProfile(STEWARD_NATIVE_PROFILE);
   await db.prepare('UPDATE roster_snapshots SET source=?1,member_count=819,exported_at=?2 WHERE id=1')
    .bind(qualifiedNativeSnapshotSource(scope.guild,scope.realm,scheme),at-5).run();
   await db.prepare("UPDATE roster_members SET rank='Initiate',rank_index=9 WHERE snapshot_id=1 AND name_key='fern melder'").run();
   for(let i=0;i<9;i++)await db.prepare("UPDATE roster_members SET rank=?2 WHERE snapshot_id=1 AND name_key=?1").bind('synthetic '+i,scheme.names[i]).run();
   await db.prepare(`WITH RECURSIVE n(i) AS (VALUES(10) UNION ALL SELECT i+1 FROM n WHERE i<818)
    INSERT INTO roster_members(snapshot_id,name,name_key,guid,rank,rank_index,level)
    SELECT 1,'Fixture '||i,'fixture '||i,'Player-4613-'||printf('%08X',i),'Initiate',9,60 FROM n`).run();
   await db.prepare("INSERT INTO audit(ts,actor,action,subject,details) VALUES(?1,'system','fixture.prior','unrelated','{}')").bind(opened-86400).run();
  }
  await db.prepare('INSERT INTO pending(id,discord_id,name_key,name,created_at,expires_at,nonce)VALUES(100,?1,?2,?3,?4,?5,?6)').bind(subject,named?'fern melder':'',named?'Fern Melder':'',opened,expires,named?null:'ABC').run();
  if(kind==='consumed'||kind==='future-consumed')await db.prepare("UPDATE pending SET consumed_at=?1,consumed_source='original_consumed' WHERE id=100").bind(observed).run();
  if(kind==='nonce-reuse')await db.prepare("INSERT INTO pending(id,discord_id,name_key,name,created_at,expires_at,nonce)VALUES(101,?1,'','',?2,?3,'ABC')").bind('800000000000000777',at-100,at+86300).run();
  await db.prepare("INSERT INTO role_settlements(id,subject,purpose,guild_id,role_id,desired,state,reason,attempts,claim_nonce,request_digest,native_profile,created_at,expires_at,checked_at)VALUES(?1,?2,'synthetic_original_unknown',?3,?4,0,'unknown','synthetic_immutable_original',1,?5,?6,'synthetic-original',?7,?8,?9)").bind('f'.repeat(32),subject,config.GUILD_ID,CANONICAL_RANKS233[1].roleId,'e'.repeat(32),'d'.repeat(64),at-900,at-600,at-590).run();
  if(kind==='generation-race'||kind==='future-generation-race')await db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)VALUES(?1,?2,'active',1,?3,?3)").bind(subject,'1'.repeat(32),at-10000).run();
  if(['banned','future-banned','future-current-steward-banned-edge'].includes(kind))await db.prepare('UPDATE members SET banned=1 WHERE discord_id=?1').bind(subject).run();
  if(['existing-link','future-already-linked','future-target-race','future-existing-refusal-restore'].includes(kind))await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)VALUES('other tester','Other Tester',?1,'member',?2,?2,'whisper','Player-4613-ABCDEF12')").bind(subject,kind==='existing-link'||kind==='future-already-linked'||kind==='future-target-race'||kind==='future-existing-refusal-restore'?at-41*86400:at-100).run();
  if(kind==='foreign-guid'||kind==='future-foreign-guid')await db.prepare("INSERT INTO members(discord_id)VALUES('800000000000000777')").run();
  if(kind==='foreign-guid'||kind==='future-foreign-guid')await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)VALUES('foreign tester','Foreign Tester','800000000000000777','member',?1,?1,'whisper','Player-4613-12345678')").bind(at-100).run();
  if(['foreign-name','future-foreign-name','future-current-steward-foreign-edge','future-target-race'].includes(kind))await db.prepare("INSERT INTO members(discord_id)VALUES('800000000000000777')").run();
  if(['foreign-name','future-foreign-name','future-current-steward-foreign-edge','same-account-target-history','future-same-account-target-history'].includes(kind))await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)VALUES('fern melder','Fern Melder',?1,'member',?2,?2,'whisper',?3)").bind(kind.includes('same-account')?subject:'800000000000000777',at-100,kind.includes('same-account')?'Player-4613-12345678':'Player-4613-ABCDEF34').run();
  if(kind.startsWith('own-member-')||kind==='future-own-member-reproof'||kind==='future-own-holder-race'){
   await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,member_since,left_at,source,guid)VALUES(?1,?2,?3,?4,?5,?5,?6,?7,'whisper',?8)").bind(kind==='own-member-alias'?'other tester':'fern melder',kind==='own-member-alias'?'Other Tester':'Fern Melder',subject,kind==='own-member-left'?'left':'member',at-41*86400,at-41*86400+1,at-42*86400,kind==='own-member-different-guid'?'Player-4613-ABCDEF12':'Player-4613-12345678').run();
   if(kind==='own-member-duplicate-guid')await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)VALUES('alias tester','Alias Tester',?1,'member',?2,?2,'whisper','Player-4613-12345678')").bind(subject,at-100).run();
   if(kind==='own-member-retired')await db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at,erased_at,retain_until)VALUES(?1,?2,'retired',2,?3,?3,?3,?4)").bind(subject,'1'.repeat(32),at-10000,at-10000+31622400).run();
   if(kind==='own-member-consumed')await db.prepare("UPDATE pending SET consumed_at=?1,consumed_source='original_consumed' WHERE id=100").bind(observed).run();
  }
  if(kind==='renamed')await db.prepare("UPDATE roster_members SET name='New Fern',name_key='new fern' WHERE guid='Player-4613-12345678'").run();
  if(kind==='duplicate-guid'){await db.prepare("INSERT INTO roster_members(snapshot_id,name,name_key,guid,rank,rank_index)VALUES(1,'Second Fern','second fern','Player-4613-12345678','Member',8)").run();await db.prepare('UPDATE roster_snapshots SET member_count=11').run();}
  if(kind==='future-privacy-held')await db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at)VALUES(?1,?2,'retiring',1,?3,?3)").bind(subject,'1'.repeat(32),at-10000).run();
  if(kind==='future-roster-stale')await db.prepare('UPDATE roster_snapshots SET exported_at=?1 WHERE id=1').bind(at-601).run();
  if(kind==='future-roster-incomplete')await db.prepare('UPDATE roster_snapshots SET complete=0 WHERE id=1').run();
  if(['future-guid-absent','future-first-wait-old','future-wait-batch25','future-wait-expired','future-refusal-lost-reply','future-refusal-restore'].includes(kind))await db.prepare("UPDATE roster_members SET guid='Player-4613-AABBCCDD',name='Unrelated Tester',name_key='unrelated tester' WHERE guid='Player-4613-12345678'").run();
  if(kind==='future-legacy-refusal-race')await db.prepare("UPDATE roster_members SET name='Other Tester',name_key='other tester',guid='Player-4613-87654321' WHERE snapshot_id=1 AND name_key='synthetic 8'").run();
  if(kind.startsWith('future-linked-fresh-')){const alt=kind==='future-linked-fresh-alt',proof=kind==='future-linked-fresh-proof';await db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,member_since,source,guid)VALUES(?1,?2,?3,?4,?5,?6,?5,'whisper',?7)").bind(alt?'other tester':'fern melder',alt?'Other Tester':'Fern Melder',subject,kind==='future-linked-fresh-relink'?'left':'member',at-10000,proof?null:at-9999,proof?null:alt?'Player-4613-AABBCCDD':'Player-4613-12345678').run();}
  const triggers=seed.objects.filter(x=>x.type==='trigger').map(x=>db.prepare(x.sql));while(triggers.length)await db.batch(triggers.splice(0,40));
  let loseNext=false,lost=false,routeCounter=null;const routePackets=[];
  if(kind==='full-route'||kind.startsWith('future-')){const fetcher=Object.getOwnPropertyDescriptor(db,'fetcher').value,send=method(fetcher,'fetch');Object.defineProperty(fetcher,'fetch',{configurable:true,writable:false,value:async function(input,init){if(routeCounter){const text=typeof init?.body==='string'?init.body:input instanceof Request?await input.clone().text():null;if(text===null)throw Error('unobserved actual D1 transport body');const parsed=JSON.parse(text),packet=Array.isArray(parsed)?parsed:[parsed];if(!packet.length||!packet.every(x=>x&&typeof x.sql==='string'))throw Error('unexpected actual D1 statement packet');routeCounter.used+=packet.length;routePackets.push({invocation:routeCounter.invocation??null,statements:packet.length,bytes:new TextEncoder().encode(text).length,neutralInserts:packet.filter(q=>q.sql.includes('INSERT INTO role_settlements')&&q.sql.includes('original_identity_intent280')).length});if(kind==='future-own-holder-race'&&!state.holderRace&&packet.some(q=>q.sql.includes('INSERT INTO role_settlements')&&q.sql.includes('original_identity_intent280'))){state.holderRace={injected:true,beforeOriginalClaimPacket:true,packetStatements:packet.length};await state.env.DB.prepare("UPDATE characters SET member_since=member_since+1 WHERE name_key='fern melder'").run();state.mutated=true;}if(kind==='future-target-race'&&!state.targetRace&&packet.some(q=>q.sql.includes('INSERT INTO role_settlements')&&q.sql.includes('original_identity_intent280'))){state.targetRace={injected:true,beforeOriginalClaimPacket:true,packetStatements:packet.length};await state.env.DB.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,source,guid)VALUES('fern melder','Fern Melder','800000000000000777','member',?1,?1,'whisper','Player-4613-12345678')").bind(at).run();state.mutated=true;}}return Reflect.apply(send,this,[input,init]);}});}
  let refusalRace=null;
  if(kind==='future-legacy-refusal-race'){const fetcher=Object.getOwnPropertyDescriptor(db,'fetcher').value,send=method(fetcher,'fetch');Object.defineProperty(fetcher,'fetch',{configurable:true,writable:false,value:async function(input,init){const r=await Reflect.apply(send,this,[input,init]);if(!refusalRace&&typeof init?.body==='string'&&init.body.includes('AS forward_retained')){refusalRace={started:true};const actual=await r.clone().text(),values=[];const walk=v=>{if(v&&typeof v==='object'){if(Object.hasOwn(v,'forward_retained'))values.push(v.forward_retained);if(Array.isArray(v.columns)&&Array.isArray(v.rows)){const column=v.columns.indexOf('forward_retained');if(column>=0)for(const row of v.rows)values.push(row[column]);}for(const value of Object.values(v))walk(value);}};walk(JSON.parse(actual));refusalRace.accountReadValues=values;refusalRace.originalResponseSHA256=await H(actual);refusalRace.nested=await state.commitActualRefusal();}return r;}});}
  if(['lost-reply','own-member-lost-reply','future-current-steward-crossing-lost','future-current-steward-pair-lost','future-current-steward-lost','future-lost-reply','future-queue-lost-reply','future-intent-lost-reply','future-refusal-lost-reply'].includes(kind)){const fetcher=Object.getOwnPropertyDescriptor(db,'fetcher').value,send=method(fetcher,'fetch');Object.defineProperty(fetcher,'fetch',{configurable:true,writable:false,value:async function(input,init){const text=String(init?.body??''),selected=loseNext&&!lost&&(kind==='future-queue-lost-reply'?text.includes('INSERT INTO audit')&&text.includes('role.request242'):['future-intent-lost-reply','future-refusal-lost-reply'].includes(kind)?text.includes('INSERT INTO audit')&&text.includes(kind==='future-intent-lost-reply'?'verify.forward285_intent':'verify.forward285_refused'):text.includes('INSERT INTO role_settlements')&&text.includes('original_identity_intent280'));const r=await Reflect.apply(send,this,[input,init]);if(selected&&r.status===200){lost=true;await r.clone().text();throw Error('synthetic committed late claim reply lost');}return r;}});}
  const env=Object.assign(Object.create(proto),config,{DB:createPrivacyWriteAdmissionDatabase(db,'writer',config.PRIVACY_WRITE_ADMISSION_LAYOUT,config.PRIVACY_WRITE_ADMISSION_EPOCH)}),state={env,db,proto,subject,admin:ADMIN,requestEnv:null,mutated:false};active.set(kind,state);
  const boundaryAges={'future-age-edge599':599,'future-age-edge600':600,'future-age-edge601':601,'future-age-edge600-legacy':600,'future-age-edge599-crossing':599,'future-age-edge594-d1':594,'future-age-edge594':594,'future-age-edge595':595,'future-age-edge599-legacy':599,'future-age-edge599-negative':599,'future-age-edge599-mixed':599,'future-age-edge599-mail':599};
  const boundaryAge=boundaryAges[kind];
  const sourceAhead=['future-current-steward-roster-ahead','future-current-steward-proof-ahead'].includes(kind);
  const simulatedWorkerAt=sourceAhead?(await db.prepare("SELECT CAST(strftime('%s','now') AS INTEGER) AS at").first()).at+5:null;
  if(kind==='future-current-steward-proof-ahead')observed=simulatedWorkerAt+3;
  // Leave time for the real D1 commit. Only the synthetic application clock is frozen during dispatch.
  const boundaryAt=boundaryAge===undefined?null:(await db.prepare("SELECT CAST(strftime('%s','now') AS INTEGER) AS at").first()).at+(kind==='future-age-edge594-d1'?-7:boundaryAge===599?3:0);
  if(boundaryAt!==null)observed=boundaryAt-boundaryAge;
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(config.VERIFY_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']),scopeHash=(await H('native-scope|1|'+scope.guild+'|'+scope.realm)).slice(0,16),code=named?await codeFor(config.VERIFY_SECRET,'Fern Melder',dayBucket(new Date((kind==='future-invalid-signed-day'?observed+86400:['named-next-day','named-future-day'].includes(kind)?opened+86400:opened)*1000))):await ticketFor(config.VERIFY_SECRET,'ABC',dayBucket(new Date(opened*1000)));
  const observation=async(character='Fern Melder',guid='Player-4613-12345678')=>{const member=!kind.startsWith('member-false')&&!kind.startsWith('future-current-steward-negative')&&kind!=='future-age-edge599-negative',mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',character.toLowerCase(),guid,code,member?'1':'0',observed,scopeHash].join('|')))).slice(0,32);return {input:'intake242',source:'whisper',character,guid,code,nativeMembership:{version:1,member,observedAt:observed,scopeHash,mac}};};
  const original=await observation(),envelope={version:285,kind:'late-verification-claim',inventory:{currentStateSHA256:'1'.repeat(64),quarantineSHA256:'2'.repeat(64)},observations:[original]};if(kind==='duplicate32')envelope.observations=Array.from({length:32},(_,i)=>({...original,input:i%2?'quarantine':'intake242'}));if(kind==='conflict')envelope.observations.push(await observation('Other Tester','Player-4613-87654321'));if(kind==='bad-mac'||kind==='future-bad-mac')original.nativeMembership.mac='0'.repeat(32);if(kind==='altered-time')original.nativeMembership.observedAt++;if(kind==='mail'){original.source='mail';original.nativeMembership=null;original.guid=null;}
  const snapshot=async()=>({pending:(await db.prepare('SELECT * FROM pending ORDER BY id').all()).results,characters:(await db.prepare('SELECT * FROM characters ORDER BY name_key').all()).results,receipts:(await db.prepare('SELECT * FROM role_settlements ORDER BY id').all()).results,audits:(await db.prepare("SELECT * FROM audit WHERE action IN('verify.late_claim285','verify.late_intake285') ORDER BY id").all()).results,
   ...(['main','future-auto'].includes(kind)?{nameCache:await db.prepare('SELECT username,global_name FROM members WHERE discord_id=?1').bind(subject).first()}:{}),
  });
  const body=b64u(new TextEncoder().encode(JSON.stringify({u:ADMIN,v:1,e:at+3600,g:null,n:BIRTH}))),cookieKey=await crypto.subtle.importKey('raw',new TextEncoder().encode('olympus-site/session-incarnation-v1|'+COOKIE),{name:'HMAC',hash:'SHA-256'},false,['sign']),cookie='__Host-olg='+body+'.'+b64u(new Uint8Array(await crypto.subtle.sign('HMAC',cookieKey,new TextEncoder().encode(body))));
  const background=[],rootEnv=Object.assign(Object.create(null),config,{DB:db}),counts=[],routeFailures=[],invocations=[];
  async function measuredFetch(request,label){
   if(routeCounter!==null)throw Error('overlapping measured requests');
   const jobs=[],counter={used:0,invocation:invocations.length},execution={waitUntil(promise){jobs.push(promise);background.push(promise);},passThroughOnException(){throw Error('unexpected pass-through');}};
   routeCounter=counter;
   try{
    const response=await worker.fetch(request,rootEnv,execution),returned=counter.used;
    let settled=0,rejected=0;
    // A waitUntil callback may register another callback while it is running.
    while(settled<jobs.length){
     const batch=jobs.slice(settled);settled+=batch.length;
     for(const result of await Promise.allSettled(batch))if(result.status==='rejected')rejected++;
    }
    const measurement={index:counter.invocation,label,atResponse:returned,afterResponse:counter.used-returned,total:counter.used,jobs:settled,rejected};
    invocations.push(measurement);counts.push(measurement.total);
    return {response,measurement};
   }finally{routeCounter=null;}
  }
  const routeInvoke=async(action,extra={},override={})=>{const payload={action,envelope,...extra},headers={Cookie:cookie,Origin:'https://guild.example','X-Olympus':PAGE_VERSION,'Content-Type':'application/json',...override},req=new Request('https://guild.example/api/admin/late-proof',{method:'POST',headers,body:JSON.stringify(payload)}), {response,measurement}=await measuredFetch(req,action);return {status:response.status,body:await response.json(),statements:measurement.total};};
  const invoke=async(action,extra={})=>{if(kind==='full-route')return routeInvoke(action,extra);const req=new Request('https://guild.example/api/admin/late-proof',{method:'POST',headers:{Cookie:cookie,Origin:'https://guild.example','X-Olympus':PAGE_VERSION}}),user=await currentUser(env,req),count={used:0};if(!user)return {status:401,body:{result:'held',reason:'signed_out',roleChangesSent:0,noticesSent:0,linksChanged:0},statements:0};state.requestEnv=countStatements(env,count);if(kind==='inherited-blocking')Object.setPrototypeOf(state.requestEnv,proto);const response=await handleSiteLateProof285(req,state.requestEnv,user,{action,envelope,...extra});const result={status:response.status,body:await response.json(),statements:count.used};counts.push(count.used);return result;};
  if(kind.startsWith('future-')){
   const entry={id:'new-'+kind,type:'verify',source:'whisper',character:original.character,guid:original.guid,code:original.code,observedAt:observed,nativeMembership:original.nativeMembership,guild:scope.guild,realm:scope.realm},entries=[entry];
   if(['future-conflict-fresh','future-conflict-legacy-restore','future-legacy-refusal-race'].includes(kind)){const t=at-10,character='Other Tester',guid='Player-4613-87654321',mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',character.toLowerCase(),guid,code,'1',t,scopeHash].join('|')))).slice(0,32);entries.push({...entry,id:'competing-'+kind,character,guid,observedAt:t,nativeMembership:{version:1,member:true,observedAt:t,scopeHash,mac}});}
   if(kind.startsWith('future-current-steward-')||kind==='future-ledger-delayed')Object.assign(entry,{requestedAt:observed,requestedBy:'Synthetic Officer',clientVersion:'0.6.49',
    locallyValid:true,guidSource:'native-whisper-event',observationId:'a'.repeat(32)});
   if(kind.startsWith('future-linked-fresh-')||kind==='future-duplicate-id-fresh'){const t=at-10,mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',original.character.toLowerCase(),original.guid,code,'1',t,scopeHash].join('|')))).slice(0,32);entries.push({...entry,id:kind==='future-duplicate-id-fresh'?entry.id:'legacy-live-peer',observedAt:t,nativeMembership:{version:1,member:true,observedAt:t,scopeHash,mac}});}
   const ledgerReadCase=kind.startsWith('future-current-steward-ledger-')||kind==='future-ledger-delayed';
   if(kind==='future-current-steward-ledger-bad-mac')entry.nativeMembership.mac='0'.repeat(32);
   if(kind==='future-current-steward-ledger-wrong-scope')entry.realm='Other Realm';
   if(kind==='future-current-steward-ledger-bad-shape')entry.unsupported=true;
   if(kind==='future-current-steward-ledger-group')entries.push({...entry,id:'second-observation',observationId:'b'.repeat(32)});
   if(kind==='future-current-steward-joined'||kind.startsWith('future-current-steward-pair-')&&kind!=='future-current-steward-pair-conflict'){
    const count=kind.endsWith('batch25')?24:1;
    for(let i=1;i<=count;i++){
     const t=kind.endsWith('tied')?observed:observed-i;
     const mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',original.character.toLowerCase(),original.guid,code,'0',t,scopeHash].join('|')))).slice(0,32);
     entries.unshift({...entry,id:'earlier-'+i,observationId:i.toString(16).padStart(32,'0'),observedAt:t,requestedAt:t,
      nativeMembership:{version:1,observedAt:t,scopeHash,mac:kind.endsWith('invalid')?'0'.repeat(32):mac,member:false}});
    }
   }
   if(kind==='future-current-steward-pair-duplicate-id')entries[0].id=entry.id;
   if(kind.startsWith('future-current-steward-crossing-')){
    // A retry after 60 seconds can turn a group aged 585/245/210 into 645/305/270.
    for(const age of kind.endsWith('single')||kind.endsWith('bare')?[645]:kind.endsWith('missing')||kind.endsWith('malformed')?[305]:[305,645]){
     const t=at-age,member=kind.endsWith('bare')||age===305&&kind.endsWith('duplicate');
     const guid=age===645&&kind.endsWith('conflict')?'Player-4613-87654321':original.guid;
     const mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',original.character.toLowerCase(),guid,code,member?'1':'0',t,scopeHash].join('|')))).slice(0,32);
     const sibling={...entry,id:'earlier-'+age,guid,observationId:age.toString(16).padStart(32,'0'),observedAt:t,requestedAt:t,
      nativeMembership:{version:1,observedAt:t,scopeHash,mac:age===645&&kind.endsWith('invalid')?'0'.repeat(32):mac,member}};
     if(kind.endsWith('missing'))delete sibling.nativeMembership;
     if(kind.endsWith('malformed'))sibling.nativeMembership=null;
     entries.unshift(sibling);
    }
    if(kind.endsWith('bare'))delete entry.nativeMembership;
    if(kind.endsWith('reversed'))entries.reverse();
   }
   if(kind==='future-current-steward-ledger-conflict'||kind==='future-current-steward-pair-conflict'){
    const other=await observation('Other Tester','Player-4613-87654321');
    entries.push({...entry,id:'different-sender',character:other.character,guid:other.guid,nativeMembership:other.nativeMembership,observationId:'b'.repeat(32)});
   }
   if(kind==='future-age-edge599-mixed')entries.push({id:'separate-role-entry',type:'role',source:'native-discord-event242',character:'Other Fixture',guid:'Player-4613-32345678',observedAt:observed,guild:scope.guild,realm:scope.realm});
   if(kind==='future-age-edge599-mail'){
    const p={version:242,sender:original.character,code,guild:scope.guild,realm:scope.realm,collectorGuid:original.guid,fingerprint:'7'.repeat(64),observedAt:observed};
    p.mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['mail-origin','242',original.character.toLowerCase(),code,observed,scope.guild,scope.realm,p.collectorGuid,p.fingerprint].join('|')))).slice(0,32);
    Object.assign(entry,{source:'mail',mailProof242:p});
   }
   if(kind==='future-fractional-fallback')entries.push({id:'fractional-peer',type:'role',source:'native-discord-event242',character:'Fractional Peer',guid:'Player-4613-FFFF1234',observedAt:at+0.5,guild:scope.guild,realm:scope.realm});
   if(kind==='future-wait-batch25'){for(let i=1;i<25;i++){const t=observed-i,mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',original.character.toLowerCase(),original.guid,code,'1',t,scopeHash].join('|')))).slice(0,32);entries.push({...entry,id:'waiting-'+i,observedAt:t,nativeMembership:{version:1,member:true,observedAt:t,scopeHash,mac}});}}
   if(kind==='future-mail-group')entries.push({...entry,id:'unsupported-mail',source:'mail',guid:'',nativeMembership:null});
   if(kind==='future-guid-group')entries.push({...entry,id:'unsupported-guid',guid:''});
   if(kind==='future-mixed-mail-live'||kind==='future-mixed-bridge-live'){
    const t=at-10,proof={version:1,member:true,observedAt:t,scopeHash,mac:hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',original.character.toLowerCase(),original.guid,code,'1',t,scopeHash].join('|')))).slice(0,32)},peer={...entry,id:'legacy-live-peer',source:kind==='future-mixed-mail-live'?'mail':'guild-bridge',observedAt:t,nativeMembership:proof};
    if(kind==='future-mixed-mail-live'){const p={version:242,sender:original.character,code,guild:scope.guild,realm:scope.realm,collectorGuid:original.guid,fingerprint:'7'.repeat(64),observedAt:t};p.mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['mail-origin','242',original.character.toLowerCase(),code,t,scope.guild,scope.realm,p.collectorGuid,p.fingerprint].join('|')))).slice(0,32);peer.mailProof242=p;}entries.push(peer);
   }
   if(kind==='future-capacity'||kind==='future-old-client'){
    for(let i=0;i<(kind==='future-old-client'?1:23);i++)entries.push({id:'unprocessed-role-'+i,type:'role',source:'native-discord-event242',character:'Synthetic '+i,guid:'Player-4613-'+(0x12340000+i).toString(16),observedAt:at,guild:scope.guild,realm:scope.realm});
    const financial={id:'a'.repeat(24),type:'donation',source:'tithe-gold-v2',character:'Synthetic Donor',guid:'Player-4613-1234ABCD',requestedAt:at,requestedBy:'Fern Melder',guild:scope.guild,realm:scope.realm,clientVersion:'0.6.41',donation:{version:2,kind:'trade',copper:10000,recipient:'Fern Melder',collectorGuid:'Player-4613-12345678',reference:'TITHE-ABCD-EFGH'},evidence:{kind:'trade_complete_and_money_delta',confirmedLocal:true,automaticCredit:false,mac:'0'.repeat(32)}};financial.evidence.mac=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(titheMessage280(financial)))).slice(0,32);if(!financialShape280(financial))throw Error('synthetic financial shape invalid');entries.push(financial);
   }
   if(['future-current-steward-edge','future-current-steward-named-edge','future-current-steward-negative-edge','future-current-steward-banned-edge','future-current-steward-foreign-edge'].includes(kind)){
    await env.DB.prepare("UPDATE pending SET expires_at=CAST(strftime('%s','now') AS INTEGER)+4 WHERE id=100").run();
   }
   if(kind==='future-current-steward-pair-roster'||kind==='future-current-steward-crossing-roster')await env.DB.prepare("UPDATE roster_snapshots SET exported_at=?1 WHERE id=1").bind(at-700).run();
   if(kind==='future-current-steward-roster-ahead')
    await env.DB.prepare('UPDATE roster_snapshots SET exported_at=?1 WHERE id=1').bind(simulatedWorkerAt-1).run();
   const before=await snapshot(),originalEntries=JSON.stringify(entries),expectedBodyHashes=await Promise.all(entries.map(async e=>{try{return {id:e.id,sha256:await canonicalIntakeBodySHA285(e)};}catch{return {id:e.id,sha256:null};}}));
   const originalRequest=before.pending.find(p=>p.id===100),sourceFacts=await db.prepare("SELECT complete,trusted,exported_at,member_count,(SELECT COUNT(*) FROM roster_members WHERE snapshot_id=1) AS actual_count,(SELECT COUNT(*) FROM roster_members WHERE snapshot_id=1 AND guid='Player-4613-12345678') AS guid_count FROM roster_snapshots WHERE id=1").first(),signature=hex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(['membership','1',original.character.toLowerCase(),original.guid,original.code,original.nativeMembership.member?'1':'0',original.nativeMembership.observedAt,scopeHash].join('|')))).slice(0,32),gateFacts={requestConsumed:originalRequest.consumed_at!==null,requestCreatedAt:originalRequest.created_at,requestExpiresAt:originalRequest.expires_at,signedWithinOriginalWindow:originalRequest.created_at<=observed&&observed<originalRequest.expires_at,signatureValid:signature===original.nativeMembership.mac,codeValidAtSignedTime:await(named?isValidCode(config.VERIFY_SECRET,original.character,original.code,new Date(observed*1000)):isValidTicket(config.VERIFY_SECRET,original.code,new Date(observed*1000))),source:sourceFacts,existingTargetLinks:before.characters.filter(c=>c.discord_id===subject).length,foreignIdentityLinks:before.characters.filter(c=>c.discord_id!==subject&&c.guid===original.guid).length,privacyState:(await db.prepare('SELECT state FROM privacy_subjects WHERE subject_id=?1').bind(subject).first())?.state??null,banned:(await db.prepare('SELECT banned FROM members WHERE discord_id=?1').bind(subject).first()).banned};
   const seedHistoricalForward=async(observation,row,kindValue,createdAt,reason)=>{const request=await db.prepare('SELECT * FROM pending WHERE id=100').first(),privacy=await db.prepare('SELECT generation,revision,state FROM privacy_subjects WHERE subject_id=?1').bind(subject).first(),keys=['id','discord_id','name_key','name','created_at','expires_at','consumed_at','consumed_source','nonce'],pendingDigest=await H(JSON.stringify([...keys.map(k=>request[k]),privacy?.generation??null,privacy?.revision??null,privacy?.state??null])),proofKey=await retainedForwardProofKey285(observation.character,observation.guid,observation.code,observation.nativeMembership),payload={version:1,kind:kindValue,subject,generation:privacy?.generation??null,proofKeys:[proofKey],pendingDigest,requestId:request.id,rowDigests:[await canonicalIntakeBodySHA285(row)],observedAt:observation.nativeMembership.observedAt,createdAt,expiresAt:observation.nativeMembership.observedAt+30*86400,nonce:'9'.repeat(32),reason},signer=await crypto.subtle.importKey('raw',new TextEncoder().encode('olympus-forward-whisper-original285-v1|signature|'+COOKIE),{name:'HMAC',hash:'SHA-256'},false,['sign']),signature=hex(await crypto.subtle.sign('HMAC',signer,new TextEncoder().encode(JSON.stringify(payload)))),details=JSON.stringify({version:1,kind:'olympus-forward-whisper-original285-v1',payload,signature,_privacySubjectIds:[subject]});await env.DB.prepare("INSERT INTO audit(ts,actor,action,subject,details)VALUES(?1,'watcher',?2,?3,?4)").bind(createdAt,'verify.forward285_'+kindValue,subject,details).run();return {label:'admitted synthetic historical observation only; no capability',action:'verify.forward285_'+kindValue,details};};
   let historicalLedger=null;if(['future-wait-expired','future-refusal-lost-reply','future-refusal-restore'].includes(kind))historicalLedger=await seedHistoricalForward(original,entry,'wait',at-3601,'native_guid_not_current');
   if(kind==='future-current-steward-pair-retained'||kind==='future-current-steward-crossing-retained')historicalLedger=await seedHistoricalForward(entries[0],entries[0],'refused',at-1,'account_already_linked');
   if(kind==='future-existing-refusal-restore')historicalLedger=await seedHistoricalForward(original,entry,'refused',at-1,'account_already_linked');
   if(kind==='future-conflict-legacy-restore')historicalLedger=await seedHistoricalForward(entries[1],entries[1],'refused',at-1,'conflicting_signed_senders');
   if(kind==='future-legacy-refusal-race')state.commitActualRefusal=async()=>{const saved=routeCounter;routeCounter={used:0};const nc=routeCounter;try{historicalLedger=await seedHistoricalForward(entries[1],entries[1],'refused',at-1,'conflicting_signed_senders');return {status:200,body:{admittedSyntheticHistoricalDecision:true},statements:nc.used};}finally{routeCounter=saved;}};
   const mainUrl=kind==='future-origin-fallback'?'https://verify.example:8443/ingest/intake242?keyVersion=launch-membership-v1':kind==='future-legacy-refusal-race'?config.PUBLIC_BASE_URL+'/ingest/verify':config.PUBLIC_BASE_URL+'/ingest/intake242?keyVersion=launch-membership-v1',mainPayload=kind==='future-legacy-refusal-race'?{character:entries[1].character,guid:entries[1].guid,code:entries[1].code,source:'whisper',ts:entries[1].observedAt,nativeMembership:entries[1].nativeMembership}:(kind==='future-current-steward-ledger-legacy'||kind==='future-old-client'||kind==='future-age-edge600-legacy'||kind==='future-age-edge599-legacy')?{entries}:{entries,transportCapability:INTAKE_CAPABILITY285};
   let ledgerReadLosses=0,ledgerRetry=null;
   if(ledgerReadCase||kind==='future-current-steward-pair-retention-race'){
    const fetcher=Object.getOwnPropertyDescriptor(db,'fetcher').value,send=method(fetcher,'fetch');
    Object.defineProperty(fetcher,'fetch',{configurable:true,value:async function(input,init){
     if(kind==='future-current-steward-ledger-malformed'&&routeCounter?.invocation===0&&typeof init?.body==='string'&&init.body.includes('SELECT wanted.value AS proofKey FROM json_each(')){
      ledgerReadLosses++;
      const body=init.body.replace('SELECT wanted.value AS proofKey FROM json_each(', "SELECT 'malformed-key' AS proofKey FROM json_each(").replace('wanted WHERE EXISTS(SELECT 1 FROM audit a','wanted WHERE 1 OR EXISTS(SELECT 1 FROM audit a');
      return Reflect.apply(send,this,[input,{...init,body}]);
     }
     const reply=await Reflect.apply(send,this,[input,init]);
     // Only the first request loses the result of a real read. No writes are intercepted.
     if(routeCounter?.invocation===0&&typeof init?.body==='string'&&init.body.includes('SELECT wanted.value AS proofKey FROM json_each(')&&reply.status===200){
      if(kind==='future-current-steward-pair-retention-race'){
       const saved=routeCounter;routeCounter={used:0};
       try{historicalLedger=await seedHistoricalForward(original,entry,'refused',at-1,'account_already_linked');}finally{routeCounter=saved;}
       return reply;
      }
      ledgerReadLosses++;
      await reply.clone().text();throw Error('synthetic lost ledger SELECT response');
     }
     return reply;
    }});
   }
   if(kind==='future-age-edge599-crossing'){
    const fetcher=Object.getOwnPropertyDescriptor(db,'fetcher').value,send=method(fetcher,'fetch');
    Object.defineProperty(fetcher,'fetch',{configurable:true,value:async function(input,init){
     const reply=await Reflect.apply(send,this,[input,init]);
     if(typeof init?.body==='string'&&init.body.includes(' AS proofKey FROM json_each(')){
      // The retained-proof SELECT precedes age classification. Return one current-clock
      // read at 599 seconds and move to 600 before the ordinary verifier reads its clock.
      let sampled=false;
      Object.defineProperty(globalThis,'__fixtureWhisperClock305',{configurable:true,get(){
       const current=boundaryAt+(sampled?1:0);sampled=true;return current*1000;
      }});
     }
     return reply;
    }});
   }
   const req=new Request(mainUrl,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(mainPayload)});state.originalRequest=req;if(['future-current-steward-crossing-lost','future-current-steward-pair-lost','future-current-steward-lost','future-lost-reply','future-queue-lost-reply','future-intent-lost-reply','future-refusal-lost-reply'].includes(kind))loseNext=true;let response;try{if(boundaryAt!==null||simulatedWorkerAt!==null)globalThis.__fixtureWhisperClock305=(boundaryAt??simulatedWorkerAt)*1000;response=(await measuredFetch(req,'original')).response;}finally{delete globalThis.__fixtureWhisperClock305;}
   const result={status:response.status,body:await response.json()},after=await snapshot(),forwardRows=(await db.prepare("SELECT * FROM audit WHERE action IN('verify.forward285_intent','verify.forward285_refused') ORDER BY id").all()).results,waitRows=(await db.prepare("SELECT * FROM audit WHERE action='verify.forward285_wait' ORDER BY id").all()).results;let restored=null,restoredSnapshot=null,restoredForward=null,legacyRestores=[],waitRetry=null,duplicate=null;
   if(['future-first-wait-old','future-wait-batch25'].includes(kind)){const again=entries.map((e,i)=>({...e,id:'same-wait-'+i})),waitRequest=new Request(config.PUBLIC_BASE_URL+'/ingest/intake242?keyVersion=launch-membership-v1',{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({entries:again,transportCapability:INTAKE_CAPABILITY285})});const {response:rr,measurement}=await measuredFetch(waitRequest,'wait retry');waitRetry={status:rr.status,body:await rr.json(),statements:measurement.total,waitRows:(await db.prepare("SELECT * FROM audit WHERE action='verify.forward285_wait' ORDER BY id").all()).results};}
   if(ledgerReadCase&&result.body.deferred?.length===entries.length&&entries.every((e,i)=>result.body.deferred.some(r=>
     r.id===e.id&&r.character===e.character&&r.guid===e.guid&&r.bodySHA256===expectedBodyHashes[i].sha256&&r.originalNoEffect===true&&r.outcome==='intake_capacity_pending285'))){
    if(kind==='future-current-steward-ledger-retained')await seedHistoricalForward(original,entry,'refused',at-1,'account_already_linked');
    await scheduler.wait(5100);
    const retry=new Request(mainUrl,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(mainPayload)});
    const {response:retryResponse}=await measuredFetch(retry,'original after failed ledger read');
    ledgerRetry={status:retryResponse.status,body:await retryResponse.json(),snapshot:await snapshot()};
    if(kind==='future-current-steward-ledger-group'&&ledgerRetry.body.deferred?.some(d=>d.id===entries[1].id&&d.bodySHA256===expectedBodyHashes[1].sha256&&d.originalNoEffect===true&&d.outcome==='intake_capacity_pending285')){
     await scheduler.wait(5100);
     const companion=new Request(mainUrl,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({...mainPayload,entries:entries.slice(1)})});
     const {response:companionResponse}=await measuredFetch(companion,'untouched peer only');
     ledgerRetry.companion={status:companionResponse.status,body:await companionResponse.json(),snapshot:await snapshot()};
    }
   }
   let aheadRetry=null;
   if(sourceAhead&&result.body.deferred?.some(r=>r.id===entry.id&&r.outcome==='membership_source_pending'&&r.originalNoEffect===true)){
    const validAt=kind==='future-current-steward-roster-ahead'?sourceFacts.exported_at:observed-5;
    const databaseNow=async()=>(await db.prepare("SELECT CAST(strftime('%s','now') AS INTEGER) AS at").first()).at;
    const remaining=validAt-await databaseNow();
    if(remaining>0)await scheduler.wait((remaining+1)*1000);
    if(await databaseNow()<validAt)throw Error('real database did not reach source window');
    const retry=new Request(mainUrl,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(mainPayload)});
    const {response:retryResponse}=await measuredFetch(retry,'source wait retry');
    aheadRetry={status:retryResponse.status,body:await retryResponse.json(),snapshot:await snapshot()};
   }
   let clockRecovery=null;
   const marginWait=kind==='future-age-edge595'||kind==='future-age-edge599';
   if(kind==='future-age-edge594-d1'||marginWait){
    // Only an authenticated no-effect receipt permits resubmitting this exact original.
    if(result.body.deferred?.some(r=>r.id===entry.id&&r.originalNoEffect===true&&
       (marginWait?r.outcome==='intake_capacity_pending285'&&r.bodySHA256===expectedBodyHashes[0].sha256:r.outcome==='membership_source_pending'))){
     // Match the actual Watcher's earliest permitted five-second transport retry.
     if(marginWait)await scheduler.wait(5100);
     const sendOriginal=async(label)=>{
      const request=new Request(mainUrl,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(mainPayload)});
      const {response}=await measuredFetch(request,label);
      return {status:response.status,body:await response.json(),snapshot:await snapshot()};
     };
     const next=await sendOriginal('delayed retry');
     // Simulate a duplicate arriving after the retained signed decision. There can be no second claim.
     const duplicate=await sendOriginal('retained duplicate');
     clockRecovery={next,duplicate};
    }
   }
   if(kind==='future-current-steward-duplicate'){
    const retry=new Request(mainUrl,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(mainPayload)});
    const {response:duplicateResponse}=await measuredFetch(retry,'duplicate');
    duplicate={status:duplicateResponse.status,body:await duplicateResponse.json(),snapshot:await snapshot()};
   }
   if(['future-intent-restore','future-intent-lost-reply','future-refusal-lost-reply','future-refusal-restore','future-wait-expired','future-lost-reply','future-queue-lost-reply'].includes(kind)){
    if(['future-refusal-lost-reply','future-refusal-restore','future-wait-expired'].includes(kind)){const oldSource=await db.prepare('SELECT * FROM roster_snapshots WHERE id=1').first(),oldMembers=(await db.prepare('SELECT * FROM roster_members WHERE snapshot_id=1').all()).results,newSource={...oldSource,id:2,exported_at:Math.floor(Date.now()/1000),received_at:Math.floor(Date.now()/1000)},cols=Object.keys(newSource);await env.DB.prepare('INSERT INTO roster_snapshots('+cols.join(',')+')VALUES('+cols.map(()=>'?').join(',')+')').bind(...cols.map(k=>newSource[k])).run();for(const row of oldMembers){const next={...row,snapshot_id:2,...(row.name_key==='unrelated tester'?{guid:'Player-4613-12345678',name:'Fern Melder',name_key:'fern melder'}:{})},keys=Object.keys(next);await env.DB.prepare('INSERT INTO roster_members('+keys.join(',')+')VALUES('+keys.map(()=>'?').join(',')+')').bind(...keys.map(k=>next[k])).run();}}
    const again=entries.map((e,i)=>({...e,id:'restored-'+i})),restoredRequest=new Request(config.PUBLIC_BASE_URL+'/ingest/intake242?keyVersion=launch-membership-v1',{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({entries:again,transportCapability:INTAKE_CAPABILITY285})});const {response:rr,measurement}=await measuredFetch(restoredRequest,'restored original');restored={status:rr.status,body:await rr.json(),statements:measurement.total};restoredSnapshot=await snapshot();restoredForward=(await db.prepare("SELECT * FROM audit WHERE action IN('verify.forward285_intent','verify.forward285_refused') ORDER BY id").all()).results;
   }
   if(kind==='future-conflict-legacy-restore'){const peer=entries[1];for(const target of ['versioned','unversioned','direct','direct-mail','direct-mail-space-guid']){const direct=target.startsWith('direct'),payload=direct?{character:peer.character,guid:target==='direct-mail-space-guid'?' '+peer.guid+' ':peer.guid,code:peer.code,source:target==='direct'?'whisper':'mail',ts:peer.observedAt,nativeMembership:peer.nativeMembership}:{entries:[{...peer,id:'restored-fresh-'+target}]},url=config.PUBLIC_BASE_URL+(direct?'/ingest/verify':'/ingest/intake242'+(target==='versioned'?'?keyVersion=launch-membership-v1':'')),req2=new Request(url,{method:'POST',headers:{Authorization:'Bearer '+config.WATCHER_TOKEN,'Content-Type':'application/json'},body:JSON.stringify(payload)});const {response:rr,measurement}=await measuredFetch(req2,target);legacyRestores.push({target,status:rr.status,body:await rr.json(),statements:measurement.total});}restoredSnapshot=await snapshot();restoredForward=(await db.prepare("SELECT * FROM audit WHERE action IN('verify.forward285_intent','verify.forward285_refused') ORDER BY id").all()).results;}
   const neutralCount=(await db.prepare('SELECT COUNT(*) AS n FROM role_settlements a WHERE '+neutralIdentityShape280('a')).first()).n;
   let verifiedNames=null;
   if(kind==='future-current-steward-verified-name'){
    const readNames=()=>db.prepare('SELECT username,global_name,names_at FROM members WHERE discord_id=?1').bind(subject).first();
    const original=await readNames();
    let continuationStatus=null;
    state.receiveSignedContinuation=async forwarded=>{
     const received=new Request(config.PUBLIC_BASE_URL+'/internal/roles242/continue',{
      method:'POST',headers:forwarded.headers,body:await forwarded.arrayBuffer()
     });
     const {response}=await measuredFetch(received,'signed requests continuation');
     continuationStatus=response.status;
     return new Response(null,{status:response.status});
    };
    // Use the production requests-wake issuer used by cron. The local outbound
    // adapter forwards its exact signed body and headers as a separate request.
    try{await kickRoleWork242(env,'requests');}finally{delete state.receiveSignedContinuation;}
    verifiedNames={original,after:await readNames(),continuationStatus};
   }
   return Response.json({kind,verifiedNames,ledgerReadLosses,ledgerRetry,actualLocalWorkerdD1:true,clockOverride:workerClockOffsetSeconds!==0||boundaryAt!==null||sourceAhead,d1ClockOverride:false,workerClockOffsetSeconds,boundaryAt,future:true,fullWorkerEntrypoint:true,before,after,result,counts,invocations,neutralCount,forwardRows,waitRows,waitRetry,duplicate,clockRecovery,aheadRetry,restored,restoredSnapshot,restoredForward,legacyRestores,refusalRace,historicalLedger,expectedBodyHashes,submittedIDs:entries.map(e=>e.id),inputUnchanged:JSON.stringify(entries)===originalEntries,originalObservedAt:observed,fixedBoundary:LATE_FORWARD_SINCE285,gateFacts,physicalD1Packets:routePackets,backgroundJobs:background.length,targetRace:state.targetRace??null,holderRace:state.holderRace??null,roleRequestCount:(await db.prepare("SELECT COUNT(*) AS n FROM audit WHERE action='role.request242' AND subject=?1").bind(subject).first()).n,mutated:state.mutated,lost});
  }
  const originalEnvelope=JSON.stringify(envelope),before=await snapshot();let live=null;if(kind==='main'){const response=await postVerify(env,{character:original.character,guid:original.guid,code:original.code,source:'whisper',nativeMembership:original.nativeMembership,ts:observed});live={status:response.status,body:await response.json()};}
  if(kind==='full-route'){routeFailures.push(await routeInvoke('count',{}, {Origin:'https://foreign.example'}));routeFailures.push(await routeInvoke('count',{}, {'X-Olympus':String(Number(PAGE_VERSION)-1)}));routeFailures.push(await routeInvoke('count',{}, {Cookie:'__Host-olg=invalid'}));}
  const counted=await invoke('count'),afterCount=await snapshot();let preview=null,applied=null,repeated=null,after=null,afterRepeat=null,neutralCount=0,authority=null;
  if(counted.body.counts?.eligible===1){preview=await invoke('preview');if(preview.body.previewToken){
   if(kind==='inventory-change')envelope.inventory.currentStateSHA256='3'.repeat(64);
   if(kind==='own-member-preview-race'){await env.DB.prepare("UPDATE characters SET source='mail' WHERE name_key='fern melder'").run();state.mutated=true;}
   if(kind==='lost-reply'||kind==='own-member-lost-reply')loseNext=true;
   applied=await invoke('apply',{previewToken:preview.body.previewToken,confirm:true});after=await snapshot();repeated=await invoke('apply',{previewToken:preview.body.previewToken,confirm:true});afterRepeat=await snapshot();neutralCount=(await db.prepare('SELECT COUNT(*) AS n FROM role_settlements a WHERE '+neutralIdentityShape280('a')).first()).n;
   if(applied.body.result==='linked'){const cap=await captureRoutineMembership232(env,subject);if(cap){try{const f=routineMembership232Facts(cap);authority={cause:f.cause,guid:f.primary?.guid};}finally{closeRoutineMembership232(cap);}}}
  }}
  return Response.json({kind,actualLocalWorkerdD1:true,clockOverride:workerClockOffsetSeconds!==0,d1ClockOverride:false,workerClockOffsetSeconds,before,counted,afterCount,preview,applied,repeated,after,afterRepeat,live,neutralCount,authority,counts,routeFailures,fullWorkerEntrypoint:kind==='full-route',physicalD1Packets:routePackets,backgroundJobs:background.length,inputUnchanged:JSON.stringify(envelope)===originalEnvelope,mutated:state.mutated,mutationAttempted:state.mutationAttempted??false,mutationRejected:state.mutationRejected??false,credentialDescriptor:state.credentialDescriptor??null});
 }catch(error){return Response.json({fixtureError:String(error.stack),kind},{status:500});}
}};}
