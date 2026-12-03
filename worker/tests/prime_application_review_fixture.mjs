import { readPrimeReview, listPrimeReviews, decidePrimeReview, primeReviewWebsite } from '../src/prime-application-review';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {canonicalSiteSessionBody,INCARNATION_SESSION_PURPOSE} from '../src/privacy-site-session-incarnation';
import {handleApi} from '../src/site-api';
import {sign} from '../src/site-core';

let revokeSession;

export default {async fetch(_request,bindings){
  if(new URL(_request.url).pathname==='/revoke'){
    await revokeSession();
    return new Response(null,{status:204});
  }
  const db=bindings.DB, catalogue=JSON.parse(raidAdmissionCatalogue316('canonical')), epoch='e'.repeat(32);
  const setup=[...catalogue.tables,...catalogue.indexes].map(row=>db.prepare(row.sql));
  setup.push(db.prepare(catalogue.slotSQL));
  while(setup.length) await db.batch(setup.splice(0,40));
  const owner='700000000000000001',mod='700000000000000002',applicant='700000000000000003',officer='700000000000000004',outsider='700000000000000005',other='700000000000000006';
  const team='571363393555136512',guild='236932545793490944';
  const payload={experience:'Classic raider',why:'I want to join this guild',voice:'listen',applicationTrack:'member',characterLevel:43,
    references:[{kind:'discord',key:'sensitive-reference',label:'private reference'}],_privateOther:'private administrative data'};
  const user=(id)=>db.prepare("INSERT INTO site_users(discord_id,username,first_login,last_login,in_server,denied,session_version,account_incarnation) VALUES(?1,'Fixture',100,100,1,0,1,?2)").bind(id,id.slice(-1).repeat(32));
  const app=(id)=>db.prepare("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at,admin_note) VALUES(?1,'member','Fixture Character',0,?2,'submitted',100,100,'private memo')").bind(id,JSON.stringify(payload));
  await db.batch([db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch),
    db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',100)"),
    ...[owner,mod,applicant,officer,outsider,other].map(user),app(mod),app(applicant),app(other)]);
  await db.exec("WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<1000) INSERT INTO site_users(discord_id,username,first_login,last_login,in_server,denied,session_version,account_incarnation) SELECT printf('80000000000000%04d',i),'Fixture',100,100,1,0,1,lower(hex(randomblob(16))) FROM n");
  await db.exec("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at) SELECT discord_id,CASE WHEN CAST(substr(discord_id, -2) AS INTEGER)%5=0 THEN 'raider' ELSE 'member' END,'Roster fixture',0,'{}','submitted',100,100 FROM site_users WHERE discord_id LIKE '8%'");
  const triggers=catalogue.triggers.map(r=>db.prepare(r.sql));while(triggers.length)await db.batch(triggers.splice(0,40));
  const recorded=[],checks=[];
  const normal=createPrivacyWriteAdmissionDatabase(db,'writer','canonical',epoch);
  // Capture logical statement count and verify the query plan on the same native 1,000-member fixture.
  const metered={prepare(sql){recorded.push(sql);return normal.prepare(sql);},batch:normal.batch.bind(normal)};
  const env={DB:metered,GUILD_ID:guild,SITE_GUILD_ID:guild,SITE_ADMINS:owner,DISCORD_BOT_TOKEN:'synthetic-review',ROLE_MODERATOR:team,
    ROLE_OFFICER:'1554262223038324840',ROLE_GUILD_LEADER:'1554261979684933742',ROLE_GUILD_MASTER:'1554261979684933742'};
  function check(name,yes){if(!yes)throw Error(name);checks.push(name);}
  async function refused(work,status){try {await work();return false;}catch(e){if(e.status!==status)throw Error('Expected '+status+' but received '+String(e));return true;}}
  check('regular member cannot access a review',await refused(()=>listPrimeReviews(env,outsider),403));
  const at=recorded.length,queue=await listPrimeReviews(env,mod);
  check('scoped moderator queue pages at ten rows',queue.items.length===10&&queue.next===queue.items[9].id&&queue.items.some(x=>x.id===applicant));
  check('queue has a two-statement logical ceiling',recorded.length-at<=2);
  const plan=await db.prepare('EXPLAIN QUERY PLAN '+recorded.at(-1)).bind('',mod).all();
  check('queue plan indexes both accounts and application selection',plan.results.some(x=>/SEARCH a USING INDEX/.test(x.detail))&&plan.results.some(x=>/SEARCH u USING INDEX/.test(x.detail)));
  const page2=await listPrimeReviews(env,mod,queue.next);
  check('second page advances past all previous ids',page2.items.length===10&&page2.items.every(x=>x.id>queue.next));
  const detail=await readPrimeReview(env,officer,applicant);
  check('officer reads the submitted PRIME fields, level and revision',detail.level===43&&detail.fields.some(f=>f.value==='Classic raider')&&detail.revision.length===32);
  check('scoped review excludes staff note, reference identifiers and arbitrary answers',!JSON.stringify(detail).includes('private')&&!JSON.stringify(detail).includes('sensitive-reference'));
  check('an authorized reviewer can see their application as an applicant but cannot moderate it',await readPrimeReview(env,mod,mod)===null&&!queue.items.some(x=>x.id===mod));
  await normal.prepare("UPDATE site_applications SET backup1='raid_leader' WHERE discord_id=?1").bind(other).run();
  check('mixed and leadership membership choices stay outside the delegated workflow',await readPrimeReview(env,mod,other)===null);
  await normal.prepare("UPDATE site_applications SET backup1=NULL,answers=json_set(answers,'$.applicationTrack','officer') WHERE discord_id=?1").bind(other).run();
  check('mismatched application intent cannot be accepted as Member',await readPrimeReview(env,mod,other)===null);
  await normal.prepare("UPDATE site_applications SET answers=json_set(answers,'$.why','Changed in the same second') WHERE discord_id=?1").bind(applicant).run();
  check('same-second applicant edit invalidates the reviewed revision',await refused(()=>decidePrimeReview(env,mod,applicant,detail.revision,'accepted','discord'),409));
  const fresh=await readPrimeReview(env,mod,applicant),beforeWrite=recorded.length;
  const primary=await decidePrimeReview(env,mod,applicant,fresh.revision,'declined','discord');
  check('a decision stays within four logical D1 statements',recorded.length-beforeWrite<=4);
  check('Discord decision is recorded in the existing application',primary.status==='declined');
  const final=await db.prepare("SELECT status,reviewed_by,reviewed_at,answers,admin_note FROM site_applications WHERE discord_id=?1").bind(applicant).first();
  const stamp=JSON.parse(final.answers)._olympusOrdinaryDeclineV1;
  check('ordinary decline preserves notes and stamps the original account, creation and review seconds',final.status==='declined'&&final.reviewed_by===mod&&final.admin_note==='private memo'&&JSON.stringify(stamp)===JSON.stringify(['3'.repeat(32),100,final.reviewed_at]));
  const web=await primeReviewWebsite(new Request('https://guild.example/api/prime-applications?applicant='+applicant),env,officer);
  check('website reads the same Discord outcome',web.status===200&&(await web.json()).status==='declined');
  check('stale second moderator cannot overwrite the first decision',await refused(()=>decidePrimeReview(env,officer,applicant,fresh.revision,'accepted','website'),409));
  const evidence=await db.prepare('SELECT actor,subject,details FROM audit WHERE subject=?1 AND action=?2').bind(applicant,'site.application_status').all();
  check('only one decision audit exists and records actor, subject and surface',evidence.results.length===1&&evidence.results[0].actor===mod&&JSON.parse(evidence.results[0].details).source==='discord');
  await normal.prepare("UPDATE site_applications SET answers=json_set(answers,'$.applicationTrack','member'),status='submitted' WHERE discord_id=?1").bind(other).run();
  const open=await readPrimeReview(env,mod,other);
  // Account births are immutable. Recreate the same Discord ID and identical application under a new birth.
  await normal.batch([
    normal.prepare('DELETE FROM site_applications WHERE discord_id=?1').bind(other),
    normal.prepare('DELETE FROM site_users WHERE discord_id=?1').bind(other),
    normal.prepare("INSERT INTO site_users(discord_id,username,first_login,last_login,in_server,denied,session_version,account_incarnation) VALUES(?1,'Fixture',100,100,1,0,1,?2)").bind(other,'d'.repeat(32)),
    normal.prepare("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at,admin_note) VALUES(?1,'member','Fixture Character',0,?2,'submitted',100,100,'private memo')").bind(other,JSON.stringify(payload)),
  ]);
  check('a new account incarnation invalidates old buttons',await refused(()=>decidePrimeReview(env,mod,other,open.revision,'accepted','website'),409));
  const latest=await readPrimeReview(env,owner,other);
  const put=async(version)=>await primeReviewWebsite(new Request('https://guild.example/api/prime-applications',{method:'PUT',headers:{'X-Olympus':version},body:JSON.stringify({applicant:other,revision:latest.revision,status:'accepted'})}),env,owner);
  check('old page versions cannot make decisions',(await put('0')).status===409);
  check('a current website decision is delivered on Discord',(await put('2')).status===200&&(await readPrimeReview(env,mod,other)).status==='accepted');
  const webEnv={...env,DB:normal,COOKIE_SECRET:'fixture-only-cookie',SITE_HOST:'guild.example',PUBLIC_BASE_URL:'https://bot.example',PRIVACY_WRITE_ADMISSION_ENABLED:'true',PRIVACY_WRITE_ADMISSION_LAYOUT:'canonical',PRIVACY_WRITE_ADMISSION_EPOCH:epoch};
  const cookieBody=canonicalSiteSessionBody({u:mod,v:1,e:Math.floor(Date.now()/1000)+3600,g:null,n:'2'.repeat(32)});
  const cookie='__Host-olg='+cookieBody+'.'+await sign(webEnv.COOKIE_SECRET,INCARNATION_SESSION_PURPOSE,cookieBody);
  const target=page2.items[0].id,verified=await readPrimeReview(env,mod,target);
  const webCall=(method,cookieHeader,origin,body,transport=webEnv)=>{
    const uri='https://guild.example/api/prime-applications';
    return handleApi(new Request(uri,{method,headers:{'X-Olympus':'2',Cookie:cookieHeader,Origin:origin,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),transport,'/api/prime-applications',()=>{});
  };
  check('site HTTP handler requires a genuine signed-in session',(await webCall('GET','','https://guild.example')).status===401&&(await webCall('GET',cookie,'https://guild.example')).status===200);
  const payloadDecision={applicant:target,revision:verified.revision,status:'accepted'};
  check('cross-origin moderator decisions are refused before processing',(await webCall('PUT',cookie,'https://other.example',payloadDecision)).status===403);
  revokeSession=()=>normal.prepare('UPDATE site_users SET session_version=session_version+1 WHERE discord_id=?1').bind(mod).run();
  let blocked=false;
  try {
    const result=await webCall('PUT',cookie,'https://guild.example',payloadDecision,{...webEnv,DISCORD_BOT_TOKEN:'synthetic-review-revoke'});
    blocked=result.status!==200;
  } catch(e) { blocked=String(e).includes('privacy_site_request_held')||String(e).includes('malformed JSON'); }
  const saved=await db.prepare('SELECT status FROM site_applications WHERE discord_id=?1').bind(target).first();
  const after=await db.prepare('SELECT session_version FROM site_users WHERE discord_id=?1').bind(mod).first();
  check('revoking the original site session during the live Discord role check prevents the decision',blocked&&after.session_version===2&&saved.status==='submitted');
  return Response.json(checks);
}};
