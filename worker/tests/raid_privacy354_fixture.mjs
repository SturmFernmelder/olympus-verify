// Synthetic histories only. Use both real account projections in the current admission schema.
import '../src/index.ts';
import '../src/community-discord-directory.ts';
import '../src/site-news-webhook.ts';
import '../src/member-nickname-data233.ts';
import '../src/raid-teams-data316.ts';
import {raidAdmissionCatalogue316} from '../src/raid-schema316.ts';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue.ts';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission.ts';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348.ts';
import {communityPackedExportPlan, communityScopedExportPlan} from '../src/community-data-registry.ts';

const me='800000000000000301', other='800000000000000302';
const families=['discord_directory_visibility','news_webhook','member_nickname','raid_teams'];
async function setup(db) {
  const layout='recorded-live-pre-seal-20261017', epoch='b'.repeat(32);
  const catalogue=JSON.parse(raidAdmissionCatalogue316(layout));
  async function batch(sql) {while (sql.length) await db.batch(sql.splice(0,40));}
  await batch([...catalogue.tables,...catalogue.indexes,{sql:catalogue.slotSQL}].map(r=>db.prepare(r.sql)));
  await db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch).run();
  await db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)").run();
  await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())").run();
  await batch(catalogue.triggers.map(r=>db.prepare(r.sql)));
  return {DB:createPrivacyWriteAdmissionDatabase(db,'writer',layout,epoch), DISCORD_APP_ID:'800000000000000002',
    GUILD_ID:'800000000000000001', SITE_GUILD_ID:'800000000000000001', PRIVACY_WRITE_ADMISSION_ENABLED:'true',
    PRIVACY_WRITE_ADMISSION_LAYOUT:layout, PRIVACY_WRITE_ADMISSION_EPOCH:epoch};
}
async function seed(env,who,kind,field,answer,count=300) {
  await env.DB.prepare(`WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<?5)
    INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT ?1||printf('%022d',i)||':synthetic-private-'||?2,
      json_object('eventId',printf('%022d',i),'starts',1795700000+i,?3,?4,'nonce','never-export','retain',unixepoch()+86400),
      ?2,unixepoch() FROM n`).bind('raid-tools343:'+kind+':',who,field,answer,count).run();
}
async function run(db) {
  const env=await setup(db), checks=[];
  function check(ok,name) { if(!ok) throw Error(name); checks.push(name); }
  const packed=()=>communityPackedExportPlan(env,me,families);
  const scoped=()=>communityScopedExportPlan(env,me,['raid_teams']);
  const execute=async plan=>plan.shape(await env.DB.batch(plan.statements)).raid_teams.records;
  const reason='Prefer to keep private';
  for (const [kind,field,answer] of [['absence354','category',reason],['choice354','choice','yes']]) {
    await seed(env,me,kind,field,answer);
    await seed(env,other,kind,field,'not-mine',1);
  }
  await seed(env,me,'invite354','choice','yes',24);
  await seed(env,me,'designer354','document','Tanks',1);
  const plan=packed();
  check(plan.statements.length===1,'packed privacy projection retains its single-statement account snapshot');
  const data=await env.DB.batch(plan.statements), selected=data[0].results.filter(r=>r.family===3);
  check(selected.length===8 && selected.every(r=>r.value.length<=20000),'three pages per history plus invitations and design stay inside the 20,000-character guard');
  const records=plan.shape(data).raid_teams.records;
  check(records.length===4 && JSON.stringify(records)===JSON.stringify(await execute(scoped())),'packed and scoped exports have the same four user-facing records');
  const values=Object.fromEntries(records.map(r=>[r.entry,r.value]));
  for(const [entry,field,answer] of [['raidAbsences','category',reason],['raidRolePreferences','choice','yes']]){
    const list=values[entry];
    check(list.length===300 && JSON.stringify(list).length>20000 &&
      list.every((r,i)=>r.eventId===String(i+1).padStart(22,'0') && r.starts===1795700001+i && r[field]===answer),
      entry+' preserves all 300 ordered personal records across pages');
  }
  check(values.raidInvitations.length===24 && values.raidDesigns.length===1,'invitation and design records survive history paging');
  check(!['never-export','synthetic-private','not-mine',other,me].some(t=>JSON.stringify(records).includes(t)),
    'no subject identifiers, nonces, private keys or other members’ responses escape');
  const absences=selected.filter(r=>r.entry.startsWith('raidAbsences:'));
  const withMetadata=rows=>[{success:true,results:[...data[0].results.filter(r=>r.family!==3),...rows]}];
  function declined(rows) {
    try {plan.shape(withMetadata(rows));return false;} catch(e){return e.message==='privacy_copy_unconfirmed';}
  }
  check(declined(absences.slice(1)),'a missing first history page fails closed');
  await clearSettingsAttribution348(env,me).run();
  check((await execute(packed())).length===0 && (await execute(scoped())).length===0,
    'erased histories, invitations and designs disappear from both exports');
  check((await env.DB.prepare('SELECT count(*) AS n FROM site_settings WHERE updated_by=?1').bind(other).first()).n===2,
    'the other account’s responses remain intact');
  await seed(env,me,'absence354','category',reason,8192);
  const large=await env.DB.batch(plan.statements);
  check(plan.shape(large).raid_teams.records[0].value.length===8192 &&
    large[0].results.filter(r=>r.family===3).length===64,'8,192 rows fit in 64 D1 pages');
  await env.DB.prepare(`INSERT INTO site_settings(key,value,updated_by,updated_at)
    SELECT key||'-overflow',value,updated_by,updated_at FROM site_settings
    WHERE updated_by=?1 AND key GLOB 'raid-tools343:absence354:*' LIMIT 1`).bind(me).run();
  const tooMany=await env.DB.batch(plan.statements);
  let scopedHeld=false;
  try {await execute(scoped());} catch(e) {scopedHeld=e.message==='privacy_copy_unconfirmed';}
  check(tooMany[0].results.at(-1).entry==='raidAbsences:064' &&
    declined(tooMany[0].results.filter(r=>r.family===3)) && scopedHeld,
    'record 8,193 produces a D1 sentinel page and both export paths refuse a truncated copy');
  return checks;
}
export default {async fetch(_request,env) {
  try {return Response.json(await run(env.DB));}
  catch(error) {return new Response(String(error)+' '+(error.cause||'')+' '+error.stack,{status:500});}
}};
