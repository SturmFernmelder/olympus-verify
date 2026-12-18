// The signed HTTP requests below run the real dispatcher, privacy fences and replay ledger.
import worker from '../src/index';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {ASMONGOLD_ID as source, VERIFY_APP_ID} from '../src/forever-discord';
import {foreverNicknameButton392} from '../src/forever-nickname392';
import {countingD1,fullScans} from './d1_statement_budget.mjs';

const layout='recorded-live-pre-seal-20261017', epoch='b'.repeat(32);
export default {async fetch(request,{DB:db,key}) {
  if (new URL(request.url).pathname==='/setup') {
    const catalogue=JSON.parse(raidAdmissionCatalogue316(layout));
    async function batch(rows) {
      while(rows.length) await db.batch(rows.splice(0,40).map(row=>db.prepare(row.sql)));
    }
    await batch([...catalogue.tables,...catalogue.indexes,{sql:catalogue.slotSQL}]);
    await db.batch([
      db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch),
      db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)"),
      db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())"),
    ]);
    await batch(catalogue.triggers);
    return Response.json(foreverNicknameButton392());
  }
  const meter=countingD1(db), work=[];
  const env={
    DB:meter.native, PUBLIC_BASE_URL:'https://verify.example', SITE_HOST:'guild.example',
    SITE_GUILD_ID:source, GUILD_ID:source, DISCORD_APP_ID:VERIFY_APP_ID, DISCORD_PUBLIC_KEY:key,
    DISCORD_BOT_TOKEN:'synthetic-392', PRIVACY_WRITE_ADMISSION_ENABLED:'true',
    PRIVACY_WRITE_ADMISSION_LAYOUT:layout, PRIVACY_WRITE_ADMISSION_EPOCH:epoch,
  };
  meter.start();
  const res=await worker.fetch(request,env,{waitUntil(p){work.push(p);}});
  await Promise.all(work);
  const statements=meter.stop(), headers=new Headers(res.headers);
  headers.set('X-Statement-Count',String(statements.length));
  if (request.headers.has('X-Test-Plans')) {
    const plans=await fullScans(db,statements,['privacy_subjects','seen_interactions']);
    if (!plans.explained || plans.scans.length || plans.unresolved.length) throw Error('Unindexed interaction or privacy read');
    headers.set('X-Test-Plans',String(plans.explained));
  }
  return new Response(res.body,{status:res.status, headers});
}};
