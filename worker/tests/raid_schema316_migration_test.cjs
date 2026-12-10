// Exercise the same SQL statements exported for D1 against SQLite, including atomic failure exits.
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const {migration,migration333,migration338,migration339,render,baseline,delta}=require('../scripts/raid-schema-migration316.cjs');
const {RAID_SCHEMA_DATA333:signup}=require('../src/raid-signup-schema-data333.ts');
const epoch='1'.repeat(32);
function fixture(){
  const db=new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys=ON');
  const p=baseline.profile;
  for(const t of p.tables)db.exec(t.sql);
  db.exec(p.slotSQL);
  for(const t of p.indexes)db.exec(t.sql);
  db.prepare('INSERT INTO privacy_write_admission VALUES(1,?,0,?,?,0,0,?,?)').run('olympus-write-admission-epoch-2','','',epoch,'serving');
  db.exec("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',1)");
  for(const t of p.triggers)db.exec(t.sql);
  return db;
}
function atomic(db,script){
  db.exec('BEGIN IMMEDIATE');
  try{db.exec(script);db.exec('COMMIT');}
  catch(e){db.exec('ROLLBACK');throw e;}
}
const exists=(db,name)=>!!db.prepare('SELECT 1 FROM sqlite_schema WHERE name=?').get(name);
const script=render(epoch);
{
  const db=fixture();atomic(db,script);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM sqlite_schema WHERE type='trigger' AND name LIKE 'privacy_admit_raid_%316_%'").get().n,15);
  assert.throws(()=>db.exec("INSERT INTO raid_teams316(id) VALUES('test')"),/privacy_write_admission_required/);
  assert.throws(()=>atomic(db,script));assert(exists(db,'raid_teams316'));
  assert.equal(db.prepare('SELECT count(*) n FROM pragma_foreign_key_check').get().n,0);db.close();
}
for(const changed of ['CREATE TABLE unexpected(x)','DROP TRIGGER privacy_admit_audit_insert',
  "UPDATE privacy_write_admission SET mode='closed'", "UPDATE privacy_write_admission SET epoch='"+'a'.repeat(32)+"'"]){
  const db=fixture();db.exec(changed);assert.throws(()=>atomic(db,script));assert(!exists(db,'raid_teams316'));db.close();
}
{
  const db=fixture(),statements=migration(epoch);
  const index=statements.findIndex(s=>s.startsWith('CREATE TRIGGER "privacy_admit_raid_'));
  assert(index>0);
  statements.splice(index,1);assert.throws(()=>atomic(db,statements.join(';\n')+';'));assert(!exists(db,'raid_teams316'));db.close();
}
{
  const db=fixture();db.exec('CREATE INDEX audit_reconcile266 ON audit(action, actor, subject, ts DESC, id DESC)');
  atomic(db,script);assert(exists(db,'audit_reconcile266'));db.close();
}
{
  const db=fixture();db.exec('CREATE INDEX audit_reconcile266 ON audit(action)');assert.throws(()=>atomic(db,script));assert(!exists(db,'raid_teams316'));db.close();
}
console.log('Raid schema migration passed positive and negative transactions ('+delta.objects.length+' exact physical additions).');

const next=render(epoch,true);
{
  const db=fixture();
  assert.throws(()=>atomic(db,next),/malformed JSON/);
  assert(!exists(db,'raid_signup_details333'));
  atomic(db,script);
  db.exec('CREATE TABLE unknown_raid_extension(id INTEGER)');
  assert.throws(()=>atomic(db,next),/malformed JSON/);
  assert(!exists(db,'raid_signup_details333'));db.exec('DROP TABLE unknown_raid_extension');
  const partial=migration333(epoch).filter(sql=>!sql.startsWith('CREATE TRIGGER raid_signup_details333_withdraw'));
  assert(partial.length===migration333(epoch).length-1);
  assert.throws(()=>atomic(db,partial.join(';\n')+';'),/malformed JSON/);
  for(const object of signup.objects)assert(!exists(db,object[1]));
  assert(exists(db,'raid_teams316'));
  const prior=db.prepare('SELECT count(*) AS n FROM sqlite_schema').get().n;
  atomic(db,next);
  assert.equal(db.prepare('SELECT count(*) AS n FROM sqlite_schema').get().n,prior+5);
  assert.throws(()=>atomic(db,next),/malformed JSON/);
  assert.equal(db.prepare('SELECT count(*) AS n FROM pragma_foreign_key_check').get().n,0);
  db.close();
}
console.log('Signup details migration upgrades only the exact .316 schema and rolls back all five additions after a missing cleanup trigger.');
{
  const db=fixture(),answers=render(epoch,'answers');atomic(db,script);atomic(db,next);
  const n=db.prepare('SELECT COUNT(*) n FROM sqlite_schema').get().n;
  const incomplete=migration338(epoch).filter(sql=>!sql.startsWith('CREATE TRIGGER raid_signup_answers338_withdraw'));
  assert.throws(()=>atomic(db,incomplete.join(';\n')+';'),/malformed JSON/);assert(!exists(db,'raid_signup_answers338'));
  atomic(db,answers);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sqlite_schema').get().n,n+6);
  const points=render(epoch,'points'),incompletePoints=migration339(epoch).filter(sql=>!sql.startsWith('CREATE UNIQUE INDEX raid_points339_lot'));
  assert.throws(()=>atomic(db,incompletePoints.join(';\n')+';'),/malformed JSON/);
  assert(!exists(db,'raid_points339'));
  atomic(db,points);assert.equal(db.prepare('SELECT COUNT(*) n FROM sqlite_schema').get().n,n+16);
  assert.throws(()=>atomic(db,points),/malformed JSON/);
  assert.throws(()=>atomic(db,answers),/malformed JSON/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM pragma_foreign_key_check').get().n,0);
  db.close();
}
console.log('Signup answer migration installs six exact objects only from the frozen .333 predecessor.');
