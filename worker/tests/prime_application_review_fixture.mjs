import { readPrimeReview, listPrimeReviews, decidePrimeReview, primeReviewWebsite } from '../src/prime-application-review';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {canonicalSiteSessionBody,INCARNATION_SESSION_PURPOSE} from '../src/privacy-site-session-incarnation';
import {handleApi,publicUser} from '../src/site-api';
import {sign} from '../src/site-core';

let revokeSession;
let revokeRaiderSession;
let revokeRaiderStanding;

export default {async fetch(_request,bindings){
  if(new URL(_request.url).pathname==='/revoke'){
    await revokeSession();
    return new Response(null,{status:204});
  }
  if(new URL(_request.url).pathname==='/revoke-raider'){
    await revokeRaiderSession();
    return new Response(null,{status:204});
  }
  if(new URL(_request.url).pathname==='/depart-raider'){
    await revokeRaiderStanding();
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

  // Dedicated Raider authority does not make its holder an administrator or a
  // Member reviewer. These requests traverse the signed HTTP entry and native D1.
  const z='207680002987130880', raider='700000000000000007',core='700000000000000008',mixed='700000000000000009';
  const raiderPayload={...payload,applicationTrack:'raider',characterLevel:60,targetOffice:null};
  await normal.batch([
    normal.prepare("INSERT INTO site_users(discord_id,username,first_login,last_login,in_server,denied,session_version,account_incarnation) VALUES(?1,'Z fixture',100,100,1,0,1,?2)").bind(z,'a'.repeat(32)),
    ...[raider,core,mixed].map(id=>normal.prepare("INSERT INTO site_users(discord_id,username,first_login,last_login,in_server,denied,session_version,account_incarnation) VALUES(?1,'Fixture',100,100,1,0,1,?2)").bind(id,id.slice(-1).repeat(32))),
    ...[z,raider,core,mixed].map(id=>normal.prepare("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at,admin_note) VALUES(?1,'raider','Raider fixture',0,?2,'submitted',100,100,'private memo')").bind(id,JSON.stringify(raiderPayload))),
  ]);
  const raiderEnv={...webEnv,SITE_RAIDER_REVIEWERS:z};
  const makeCookie=async(id,birth,expires=Math.floor(Date.now()/1000)+3600)=>{
    const body=canonicalSiteSessionBody({u:id,v:1,e:expires,g:null,n:birth});
    return '__Host-olg='+body+'.'+await sign(webEnv.COOKIE_SECRET,INCARNATION_SESSION_PURPOSE,body);
  };
  const zCookie=await makeCookie(z,'a'.repeat(32)),outsiderCookie=await makeCookie(outsider,'5'.repeat(32)),officerCookie=await makeCookie(officer,'4'.repeat(32));
  const raiderCall=(method='GET',path='/api/raider-applications',body,options={})=>handleApi(new Request('https://guild.example'+path,{
    method,headers:{'X-Olympus':options.version??'2',Cookie:options.cookie??zCookie,Origin:options.origin??'https://guild.example','Content-Type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{})}),options.env??raiderEnv,path.split('?')[0],()=>{});
  const readRaider=async(id)=>{const r=await raiderCall('GET','/api/raider-applications?applicant='+id);return {status:r.status,body:await r.json()};};
  const zDto=publicUser(raiderEnv,{discord_id:z,denied:0,in_server:1},false);
  check('dedicated reviewer capability leaves isAdmin false',zDto.canReviewRaiderApplications===true&&zDto.isAdmin===false);
  check('unlisted members and unrelated officers cannot enter Raider review',(await raiderCall('GET',undefined,undefined,{cookie:outsiderCookie})).status===403&&(await raiderCall('GET',undefined,undefined,{cookie:officerCookie})).status===403);
  check('missing or malformed reviewer configuration fails closed',(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,SITE_RAIDER_REVIEWERS:''}})).status===403&&(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,SITE_RAIDER_REVIEWERS:z+',invalid'}})).status===403);
  check('Raider access does not grant Member-review access',(await raiderCall('GET','/api/prime-applications')).status===403);
  for(const path of ['/api/admin/applications','/api/admin/settings','/api/admin/users/'+other+'/deny','/api/admin/users/'+other+'/delete','/api/admin/export/applications']){
    const method=path.includes('/users/')?'POST':'GET';
    check('Raider reviewer cannot access '+path,(await raiderCall(method,path,method==='POST'?{}:undefined)).status===403);
  }
  const rq=await raiderCall(),rqBody=await rq.json();
  check('Raider queue uses bounded pagination and excludes self',rq.status===200&&rqBody.items.length===10&&!rqBody.items.some(row=>row.id===z)&&rqBody.next===rqBody.items.at(-1).id);
  const rr=await readRaider(raider);
  check('Raider detail projects permitted answers without private staff data',rr.status===200&&rr.body.level===60&&rr.body.fields.some(f=>f.value==='Classic raider')&&!JSON.stringify(rr.body).includes('private')&&!JSON.stringify(rr.body).includes('sensitive-reference'));
  check('Raider review refuses Member and self application ids',(await readRaider(other)).status===404&&(await readRaider(z)).status===404);
  await normal.prepare("UPDATE site_applications SET answers=json_set(answers,'$.targetOffice','office_25') WHERE discord_id=?1").bind(core).run();
  check('historical Core Raider target remains available',(await readRaider(core)).status===200);
  await normal.prepare("UPDATE site_applications SET answers='{}' WHERE discord_id=?1").bind(core).run();
  check('legacy pure Raider applications remain available',(await readRaider(core)).status===200);
  for(const answers of ['not json',JSON.stringify({...raiderPayload,applicationTrack:'officer'}),JSON.stringify({...raiderPayload,targetOffice:'office_14'})]){
    await normal.prepare('UPDATE site_applications SET answers=?2 WHERE discord_id=?1').bind(mixed,answers).run();
    check('malformed or leadership intent stays outside Raider review: '+answers.slice(0,30),(await readRaider(mixed)).status===404);
  }
  await normal.prepare("UPDATE site_applications SET answers=?2,backup1='member' WHERE discord_id=?1").bind(mixed,JSON.stringify(raiderPayload)).run();
  check('mixed-choice Raider applications remain with administrators',(await readRaider(mixed)).status===404);
  const decide=(id,revision,status='accepted',options={})=>raiderCall('PUT','/api/raider-applications',{applicant:id,revision,status},options);
  check('Raider decisions require same origin and the current page version',(await decide(raider,rr.body.revision,'accepted',{origin:'https://other.example'})).status===403&&(await decide(raider,rr.body.revision,'accepted',{version:'0'})).status===409);
  await normal.prepare("UPDATE site_applications SET answers=json_set(answers,'$.why','Same-second edit') WHERE discord_id=?1").bind(raider).run();
  check('same-second Raider edits invalidate reviewed decisions',(await decide(raider,rr.body.revision)).status===409);
  const rf=await readRaider(raider);
  const accepted=await decide(raider,rf.body.revision);
  check('authorized Raider decision succeeds once and rejects repeat',(await accepted.json()).status==='accepted'&&(await decide(raider,rf.body.revision)).status===409);
  const raiderStored=await db.prepare('SELECT status,admin_note,reviewed_by FROM site_applications WHERE discord_id=?1').bind(raider).first();
  const raiderAudit=await db.prepare("SELECT actor,details FROM audit WHERE action='site.application_status' AND subject=?1").bind(raider).all();
  check('Raider decisions preserve private notes and record one audit',raiderStored.status==='accepted'&&raiderStored.admin_note==='private memo'&&raiderStored.reviewed_by===z&&raiderAudit.results.length===1&&raiderAudit.results[0].actor===z);
  const coreBefore=await readRaider(core);
  await normal.batch([
    normal.prepare('DELETE FROM site_applications WHERE discord_id=?1').bind(core),normal.prepare('DELETE FROM site_users WHERE discord_id=?1').bind(core),
    normal.prepare("INSERT INTO site_users(discord_id,username,first_login,last_login,in_server,denied,session_version,account_incarnation) VALUES(?1,'Fixture',100,100,1,0,1,?2)").bind(core,'e'.repeat(32)),
    normal.prepare("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at) VALUES(?1,'raider','Raider fixture',0,'{}','submitted',100,100)").bind(core),
  ]);
  check('recreated Raider account invalidates the prior revision',(await decide(core,coreBefore.body.revision)).status===409);
  const cf=await readRaider(core);
  revokeRaiderStanding=()=>normal.prepare('UPDATE site_users SET in_server=0 WHERE discord_id=?1').bind(z).run();
  check('loss of site membership during the live check prevents the decision',(await decide(core,cf.body.revision,'accepted',{env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-depart'}})).status===409&&(await db.prepare('SELECT status FROM site_applications WHERE discord_id=?1').bind(core).first()).status==='submitted');
  await normal.prepare('UPDATE site_users SET in_server=1 WHERE discord_id=?1').bind(z).run();
  check('expired and missing reviewer sessions are refused',(await raiderCall('GET',undefined,undefined,{cookie:await makeCookie(z,'a'.repeat(32),1)})).status===401&&(await raiderCall('GET',undefined,undefined,{cookie:''})).status===401);
  await normal.prepare('UPDATE site_users SET denied=1 WHERE discord_id=?1').bind(z).run();
  check('suspended reviewer cannot read or decide',(await raiderCall()).status===403&&(await decide(core,cf.body.revision)).status===403);
  await normal.prepare('UPDATE site_users SET denied=0 WHERE discord_id=?1').bind(z).run();
  check('a blocked reviewer role is refused',(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-blocked',BLOCKING_ROLE_IDS:'1399774654893133864'}})).status===403);
  check('active and malformed Discord timeouts are refused',(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-timeout'}})).status===403&&(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-malformed-timeout'}})).status===403);
  check('expired Discord timeout does not block a current reviewer',(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-expired-timeout'}})).status===200);
  revokeRaiderSession=()=>normal.prepare('UPDATE site_users SET session_version=session_version+1 WHERE discord_id=?1').bind(z).run();
  let raiderBlocked=false;
  try { raiderBlocked=(await decide(core,cf.body.revision,'accepted',{env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-revoke'}})).status!==200; }
  catch(e) { raiderBlocked=String(e).includes('privacy_site_request_held')||String(e).includes('malformed JSON'); }
  check('revocation during live Raider membership check prevents the decision',raiderBlocked&&(await db.prepare('SELECT status FROM site_applications WHERE discord_id=?1').bind(core).first()).status==='submitted');
  await normal.batch([normal.prepare('DELETE FROM site_applications WHERE discord_id=?1').bind(z),normal.prepare('DELETE FROM site_users WHERE discord_id=?1').bind(z)]);
  check('deleted reviewer account cannot reuse the signed session',(await raiderCall()).status===401);
  return Response.json(checks);
}};
