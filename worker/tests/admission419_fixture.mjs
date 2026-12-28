// The original transport and native batches run in an isolated local D1 for
// each source profile. Never use real applications or audit history here.
import {progressRead280} from '../src/restore.ts';
import {verificationResults242} from '../src/role-reconcile242.ts';
import {BETA_RESET_GUILD_ID} from '../src/beta-reset-policy.ts';
import {SHARED_MEMBER232} from '../src/native-rank-reconciliation232.ts';
import {provision} from './qualification_runtime_test.mjs';
import {raidAdmissionCatalogue316} from '../src/raid-schema316.ts';
import {D1_PERFORMANCE_INDEX_DDL} from '../src/d1-performance-index.ts';
import {
  PRIVACY_ADMISSION_SCHEMA_PROOF_SQL,assertAdmissionCurrentSchema,admissionCatalogueCurrent,
  createPrivacyWriteAdmissionDatabase,
} from '../src/privacy-write-admission.ts';

const source={canonical:'canonical',physical:'recorded-live-20261010',legacy:'recorded-live-pre-seal-20261017'};
const epoch='a'.repeat(32);
async function rejected(f){
  try{await f();return false;}catch{return true;}
}
function check(ok,name){if(!ok)throw Error('admission419: '+name);}

async function backgroundReads(db,admitted){
  const insert=admitted.prepare("INSERT INTO audit(ts,actor,action,details) VALUES(1,'system','role.sweep',?1) RETURNING id");
  const add=details=>insert.bind(details).first('id');
  const heads=()=>admitted.prepare(progressRead280).first();
  const legacy=await add('{"a":0,"c":""}');
  check((await heads()).b_id===legacy,'legacy head covers both lanes');
  // Leave the ordinary head outside the fast tail and interleave other audits.
  await admitted.prepare(`WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<2200)
    INSERT INTO audit(ts,actor,action,details)
    SELECT 1,'system','role.sweep','{"lane":"ban","b":""}' FROM n`).run();
  const ban=await add('{"lane":"ban","b":""}');
  const mixed=await heads();
  check(mixed.ac_id===legacy&&mixed.b_id===ban,'old and recent lane heads');
  const broken=await add('not-json');
  const invalid=await heads();
  check(invalid.ac_id===broken&&invalid.b_id===broken&&!invalid.ac_valid&&!invalid.b_valid,'invalid head still blocks both lanes');
  const last=await add('{"lane":"ordinary","a":0,"c":""}');
  const latest=await db.prepare(progressRead280).all();
  check(latest.results[0].ac_id===last&&latest.results[0].b_id===broken&&latest.meta.rows_read<100,'tail read budget');

  const guild=BETA_RESET_GUILD_ID,subject='800000000000000101';
  const list=()=>verificationResults242({DB:admitted,GUILD_ID:guild});
  await admitted.prepare(`INSERT INTO characters(name_key,name,discord_id,status,guid,bound_at,verified_at)
    VALUES ('fixture','Test Fixture',?1,'member','Player-Test',1,2)`).bind(subject).run();
  const receipt=admitted.prepare(`INSERT INTO role_settlements
    (id,subject,purpose,guild_id,role_id,desired,state,reason,request_digest,roster_id,native_guid,native_profile,created_at,expires_at,checked_at)
    VALUES(?1,?2,'launch_membership230',?3,?4,?5,'settled','launch230_current_role_observed',?6,1,'Player-Test','prime-native-230',unixepoch()+?7-10,unixepoch()+?7+200,unixepoch()+?7)`);
  const record=(id,desired,offset)=>receipt.bind(id.repeat(32),subject,guild,SHARED_MEMBER232,desired,'c'.repeat(64),offset).run();
  await record('a',1,-500);
  await record('b',1,300);
  check((await list())[0]?.status==='pending-role','expired and future excluded');
  await record('c',1,-5);
  check((await list())[0]?.status==='verified','current observation');
  await record('d',0,0);
  check((await list())[0]?.status==='pending-role','newer removal wins');
}

export default {async fetch(request,bindings){
  const key=new URL(request.url).pathname.slice(1),layout=source[key],db=bindings[key];
  const {DB:admitted}=await provision(db,layout);
  const data=raidAdmissionCatalogue316(layout),catalogue=JSON.parse(data);
  const probe=()=>db.prepare(PRIVACY_ADMISSION_SCHEMA_PROOF_SQL).bind('','',data,epoch);
  const control=()=>db.prepare('SELECT * FROM privacy_write_admission').first();
  const count=()=>db.prepare('SELECT count(*) AS n FROM audit').first('n');
  // Bind once. A positive result must not follow this prepared group across
  // another transaction that changes even one byte of the accepted layout.
  const read=admitted.prepare('SELECT 419 AS value');
  const write=admitted.prepare("INSERT INTO audit(ts,actor,action) VALUES(1,'fixture','admission419')");
  const valid=async name=>{
    await assertAdmissionCurrentSchema(admitted);
    check(await admissionCatalogueCurrent(admitted),name+' catalogue');
    check(await read.first('value')===419,name+' read');
  };
  const held=async name=>{
    const previous=await control(),n=await count();
    check(!await admissionCatalogueCurrent(admitted),name+' catalogue');
    check(await rejected(()=>assertAdmissionCurrentSchema(admitted)),name+' schema');
    check(await rejected(()=>read.first()),name+' reader');
    check(await rejected(()=>write.run()),name+' writer');
    check((await count())===n&&JSON.stringify(previous)===JSON.stringify(await control()),name+' atomic rollback');
  };
  await valid('unindexed');
  const before=await count();
  await write.run();
  check((await count())===before+1,'verified write');
  await db.prepare(D1_PERFORMANCE_INDEX_DDL).run();
  await valid('exact optional index');
  const samples=await db.batch(Array.from({length:6},probe));
  check(samples.every(r=>r.results[0]?.current===1&&r.meta.rows_written===0),'live proof without writes');
  const other=layout==='canonical'?'recorded-live-20261010':'canonical';
  check(!await admissionCatalogueCurrent(createPrivacyWriteAdmissionDatabase(db,'writer',other,epoch)),'cross layout');
  check(!await admissionCatalogueCurrent(createPrivacyWriteAdmissionDatabase(db,'writer',layout,'b'.repeat(32))),'wrong epoch');

  // Alter real rows and metadata between calls. Same names and object counts
  // must not mask a modified definition. A failed writer must undo its header.
  const trigger=catalogue.triggers.find(t=>t.name==='privacy_admit_audit_delete').sql;
  const idx=catalogue.indexes.find(i=>i.name==='audit_ts').sql;
  const cases=[
    ['table',['CREATE TABLE rogue419(x TEXT)'],['DROP TABLE rogue419']],
    ['column',['ALTER TABLE seen_interactions ADD COLUMN rogue419 TEXT'],['ALTER TABLE seen_interactions DROP COLUMN rogue419']],
    ['index',['DROP INDEX audit_ts','CREATE INDEX audit_ts ON audit(id)'],['DROP INDEX audit_ts',idx]],
    ['index companion',['DROP INDEX audit_reconcile266','CREATE INDEX audit_reconcile266 ON audit(id)'],['DROP INDEX audit_reconcile266',D1_PERFORMANCE_INDEX_DDL]],
    ['trigger',['DROP TRIGGER privacy_admit_audit_delete','CREATE TRIGGER privacy_admit_audit_delete BEFORE DELETE ON audit BEGIN SELECT 1; END'],
                ['DROP TRIGGER privacy_admit_audit_delete',trigger]],
    ['missing trigger',['DROP TRIGGER privacy_admit_audit_delete'],[trigger]],
    ['control',["UPDATE privacy_write_admission SET mode='closed'"],["UPDATE privacy_write_admission SET mode='serving'"]],
  ];
  for(const [name,change,restore] of cases){
    await db.batch(change.map(sql=>db.prepare(sql)));
    await held(name);
    await db.batch(restore.map(sql=>db.prepare(sql)));
    await valid(name+' restored');
  }

  if(key==='canonical')await backgroundReads(db,admitted);
  // The marker and audit-data guards are additional read requirements.
  const mark=admitted.prepare("UPDATE site_settings SET value=?1 WHERE key='auditTypedNames'");
  await mark.bind('114').run();
  check(await rejected(()=>read.first()),'marker');
  await mark.bind('115').run();
  await valid('marker restored');
  await admitted.prepare("INSERT INTO audit(ts,actor,action,details) VALUES(1,'fixture','site.settings','invalid')").run();
  check(await rejected(()=>read.first()),'unreadable historical settings');
  return Response.json({layout,driftCases:cases.length,
    rows:samples.map(r=>r.meta.rows_read),sqlMs:samples.map(r=>r.meta.duration)});
}};
