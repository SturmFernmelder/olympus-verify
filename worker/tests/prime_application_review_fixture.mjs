import {reserveNotice358} from '../src/privacy-provider-messages';
import { readPrimeReview, listPrimeReviews, decidePrimeReview, primeReviewWebsite } from '../src/prime-application-review';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {canonicalSiteSessionBody,INCARNATION_SESSION_PURPOSE} from '../src/privacy-site-session-incarnation';
import {alertQueue370,advanceAlerts370} from '../src/raid-alerts370';
import {applicationEditToken219} from '../src/application-edit219';
import {handleApi,publicUser,saveApplication} from '../src/site-api';
import {sign} from '../src/site-core';
import {handlePrimeInteraction} from '../src/prime-discord';
import {approvalSteps358,postApproval358} from '../src/raid-approval358';
import {captureMembershipDecisionOrigin} from '../src/privacy-rejection-decision';
import {handleInteraction} from '../src/interactions';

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
  // .372. Exercise the same signed, edit-token-bound application and private review lanes used on the site.
  const editor=await sign(webEnv.COOKIE_SECRET,'application-editor/v1',JSON.stringify([mod,'2'.repeat(32),1,null]));
  const edited=()=>normal.prepare('SELECT * FROM site_applications WHERE discord_id=?1').bind(mod).first();
  const putMember=async(options={},interests={})=>{
    const form={position:'member',applicationTrack:'member',backups:[],character:'Fixture Character',class:'priest',role:'healer',
      avail:'e'+'0'.repeat(41),availTz:'Asia/Kathmandu',region:'eu',ack:true,board:false,editToken:await applicationEditToken219(await edited()),
      answers:{characterLevel:43,experience:payload.experience,why:payload.why,voice:payload.voice,raidInterest:true,raidPings:false,...interests},...options};
    const res=await handleApi(new Request('https://guild.example/api/application',{method:'PUT',
      headers:{Cookie:cookie,Origin:'https://guild.example','X-Olympus':'2','X-Olympus-Application-Editor':editor,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'},
      body:JSON.stringify(form)}),webEnv,'/api/application',()=>{});
    return {status:res.status,...await res.json()};
  };
  for(const availTz of [null,'Not/AZone','+03:30']){
    const refused=await putMember({availTz});
    check('missing, unknown and non-IANA zones are rejected '+String(availTz),refused.status===400&&refused.field==='availTz');
  }
  for(const bad of [{raidLeading:true,raidInterest:false},{raidLeading:'true'},{raidLeading:null}]){
    const refused=await putMember({},bad);
    check('leading requires explicit, consistent raid interests '+JSON.stringify(bad),refused.status===400&&refused.field==='raidInterest');
  }
  check('leading cannot request a leadership position or expose a private application',
    (await putMember({position:'raid_leader_na'},{raidLeading:true})).status===403&&
    (await putMember({board:true},{raidLeading:true})).status===403&&(await edited()).updated_at===100);
  const twoChoiceForm=await putMember();
  check('existing raid interest remains ordinary raiding',twoChoiceForm.status===200&&twoChoiceForm.application.answers.raidLeading===false);
  const leading=await putMember({},{raidLeading:true}),leader=leading.application;
  check('site leading retains member lane without opting in to alerts',leading.status===200&&leader.answers.raidLeading===true&&leader.answers.raidInterest===true&&
    leader.answers.raidPings===false&&!leader.answers.raidPingsAt&&leader.position==='member'&&!leader.answers.targetOffice&&!leader.boardAt);
  check('a stale form cannot clear a newer raid leading choice',(await putMember()).status===409);
  const shared=await readPrimeReview(env,officer,mod);
  check('private moderator queue and review reflect the same schedule and interest',
    (await listPrimeReviews(env,officer)).items.some(x=>x.id===mod&&x.raidLeading===true)&&shared.availTz===leader.availTz&&shared.avail===leader.avail&&
    shared.fields.some(f=>f.value==='Asia/Kathmandu')&&shared.fields.some(f=>f.value.includes('leading raids')));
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
  const notices='1554264944747216977';
  const raiderEnv={...webEnv,NOTICE_RATE_CAP:'30',DISCORD_APP_ID:'1550176895671341076',SITE_RAIDER_REVIEWERS:z,PRIVACY_ERASURE_ENABLED:'true',CHANNEL_NOTICES:notices,COMMUNITY_FEATURES:'trials'};
  const makeCookie=async(id,birth,expires=Math.floor(Date.now()/1000)+3600)=>{
    const body=canonicalSiteSessionBody({u:id,v:1,e:expires,g:null,n:birth});
    return '__Host-olg='+body+'.'+await sign(webEnv.COOKIE_SECRET,INCARNATION_SESSION_PURPOSE,body);
  };
  const zCookie=await makeCookie(z,'a'.repeat(32)),outsiderCookie=await makeCookie(outsider,'5'.repeat(32)),officerCookie=await makeCookie(officer,'4'.repeat(32));
  const raiderCall=(method='GET',path='/api/raider-applications',body,options={})=>handleApi(new Request('https://guild.example'+path,{
    method,headers:{'X-Olympus':options.version??'2',...(options.as?{'X-Olympus-Reviewer':options.as}:{}),Cookie:options.cookie??zCookie,Origin:options.origin??'https://guild.example','Content-Type':'application/json'},
    ...(body?{body:JSON.stringify(body)}:{})}),options.env??raiderEnv,path.split('?')[0],()=>{});
  const readRaider=async(id)=>{const r=await raiderCall('GET','/api/raider-applications?applicant='+id);return {status:r.status,body:await r.json()};};
  // Exercise the shared officer queue and both Discord announcement audiences
  // through the HTTP/session boundary, with all reads and writes on actual D1.
  {
  const reviewBase='/api/raider-applications?board=1';
  const portal=(method,url,body,cookie=officerCookie,as=officer)=>raiderCall(method,url,body,{cookie,as,env:{...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-portal'}});
  const expect=async(res,status=200)=>{
    const r=await res,body=await r.json();
    if (r.status!==status) throw new Error('Portal '+r.status+' expected '+status+' '+JSON.stringify(body).slice(0,230));
    return body;
  };
  await normal.batch(['newsOn','votingOpen'].map(k=>normal.prepare("INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES(?1,'true',100)").bind(k)));
  await expect(portal('GET',reviewBase,undefined,outsiderCookie),403);
  const queue=await expect(portal('GET',reviewBase));
  check('officer queue combines lanes without notes, own account or full answers',queue.items.some(x=>x.id===mod&&x.lane==='member')&&
    queue.items.some(x=>x.id===raider&&x.lane==='raider')&&!queue.items.some(x=>x.id===officer)&&!JSON.stringify(queue).includes('private'));
  const boardURL=reviewBase+'&lane=member&applicant='+mod;
  const ballot=await expect(portal('GET',boardURL));
  check('Vote keeps leading in membership and exposes schedule only on its authorized detail',
    queue.items.some(x=>x.id===mod&&x.lane==='member'&&x.raiding&&x.raidLeading===true)&&queue.items.every(x=>!('avail' in x)&&!('availTz' in x))&&
    ballot.avail===leader.avail&&ballot.availTz===leader.availTz&&ballot.fields.some(f=>f.label==='Weekly availability'&&f.value==='Asia/Kathmandu | Mon 6-9'));
  const cast={applicant:mod,revision:ballot.revision,vote:1};
  await expect(portal('PUT',boardURL,cast,officerCookie,z),409);
  await expect(portal('PUT',boardURL,cast,outsiderCookie,outsider),403);
  const voted=await expect(portal('PUT',boardURL,cast));
  check('officer-only actor-bound vote is counted once',voted.tally.support===1&&voted.tally.mine===1);
  const update=async status=>normal.prepare('UPDATE site_applications SET status=?2 WHERE discord_id=?1').bind(mod,status).run();
  await update('reviewing');
  const reopened=await expect(portal('GET',boardURL));
  check('review does not discard votes and stale writes are refused',reopened.tally.support===1&&reopened.revision!==cast.revision);
  await expect(portal('PUT',boardURL,cast),409);
  check('opposition replaces support',(await expect(portal('PUT',boardURL,{...cast,revision:reopened.revision,vote:-1}))).tally.oppose===1);
  check('officers can withdraw their vote',(await expect(portal('PUT',boardURL,{...cast,revision:reopened.revision,vote:0}))).tally.mine===0);
  await update('submitted');
  const candidate=queue.items.find(x=>x.id.startsWith('8')&&x.lane==='member').id;
  const pendingPath=reviewBase+'&lane=member&applicant='+candidate;
  const review=await expect(portal('GET',pendingPath));
  const decision={applicant:candidate,revision:review.revision,status:'accepted'};
  const vote={applicant:candidate,revision:review.revision,vote:1};
  await expect(portal('PUT',pendingPath,vote));
  await normal.prepare("UPDATE site_applications SET answers=json_set(answers,'$.why','New answer') WHERE discord_id=?1").bind(candidate).run();
  await expect(portal('PUT',pendingPath,decision),409);
  const next=await expect(portal('GET',pendingPath));
  check('new answers require a new vote and review',next.tally.support===0&&next.revision!==review.revision);
  const resolved=await expect(raiderCall('PUT',pendingPath,{...decision,revision:next.revision},{as:z,env:{...raiderEnv,CHANNEL_NOTICES:undefined}}));
  check('Forever officer without Asmon reviewer role can decide a regular membership',resolved.status==='accepted');
  await expect(portal('PUT',pendingPath,{...decision,revision:next.revision}),409);
  const editor='/api/news/editor';
  await expect(portal('GET',editor),403);
  const form=await expect(portal('GET',editor,undefined,outsiderCookie));
  check('sub-guild council can publish without vote access',!!form.opId&&form.canAnnounceForever);
  const publish={id:form.opId,title:'Council @here',body:'Body only on Olympus.',days:7,announceForever:true};
  const fresh=await expect(portal('POST',editor,publish,outsiderCookie));
  check('one acknowledged Forever announcement',fresh.discord==='pinged'&&!fresh.notice.createdBy);
  const repeat=await expect(portal('POST',editor,publish,outsiderCookie));
  check('repeat submission returns its site notice without a dispatch',repeat.replay&&!repeat.discord);
  const legacy=await expect(portal('GET',editor,undefined,outsiderCookie));
  await expect(portal('POST',editor,{id:legacy.opId,title:'Guild only',body:'Secret',days:1},outsiderCookie));
  const shared=await expect(portal('GET','/api/news?view=announcements',undefined,zCookie));
  check('shared view excludes private notices, author and activity figures',shared.notices.length===1&&shared.notices[0].title===publish.title&&
    Object.keys(shared).length===1&&!JSON.stringify(shared).includes(outsider));
  }
  const zDto=publicUser(raiderEnv,{discord_id:z,denied:0,in_server:1},false);
  check('a stale reviewer allowlist grants neither officer nor admin authority',!zDto.canReviewRaiderApplications&&!zDto.isAdmin&&!zDto.canVote);
  check('unlisted members and unrelated officers cannot enter Raider review',(await raiderCall('GET',undefined,undefined,{cookie:outsiderCookie})).status===403&&(await raiderCall('GET',undefined,undefined,{cookie:officerCookie})).status===403);
  check('current Forever officer role supersedes obsolete allowlists',(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,SITE_RAIDER_REVIEWERS:''}})).status===200&&(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,SITE_RAIDER_REVIEWERS:z+',invalid'}})).status===200);
  check('malformed Forever configuration fails closed',(await raiderCall('GET',undefined,undefined,{env:{...raiderEnv,DISCORD_APP_ID:''}})).status===403);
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
  const accepted=await (await raiderCall('PUT','/api/raider-applications?board=1&lane=raider&applicant='+raider,{applicant:raider,revision:rf.body.revision,status:'accepted'},{as:z})).json();
  check('authorized Raider decision succeeds once and rejects repeat',accepted.status==='accepted'&&(await decide(raider,rf.body.revision)).status===409);
  check('a new acceptance posts a generic update to the current member',accepted.notice==='posted');
  const duplicate={type:'application',id:raider,actor:z,birth:'7'.repeat(32),generation:null,position:'raider',created:100,updated:100};
  check('a duplicate dispatch cannot reuse the original notice',await postApproval358(raiderEnv,duplicate)==='held');
  const interaction=(id,channel=notices)=>({id:'600000000000000007',type:3,channel_id:channel,guild_id:guild,member:{user:{id},roles:[]},data:{custom_id:'primeapp:next-steps'}});
  const nextSteps=async(id,channel)=>(await (await handlePrimeInteraction(raiderEnv,interaction(id,channel))).json()).data;
  const ownSteps=await nextSteps(raider);
  check('acceptance alone asks about current status without inferring a Trial role or showing staff notes',ownSteps.flags===64&&
    !ownSteps.allowed_mentions.parse.length&&ownSteps.content.includes('accepted for a trial')&&ownSteps.content.includes('PRIME invite')&&
    ownSteps.content.includes('current trial status')&&!/Trial role|Discord Raider role|memo|sensitive-reference|Fixture/.test(ownSteps.content));
  check('a different viewer cannot read the applicant outcome',!(await nextSteps(outsider)).content.includes('accepted'));
  check('another room or guild does not reveal approval',!(await nextSteps(raider,team)).content.includes('accepted')&&
    !await approvalSteps358(raiderEnv,{...interaction(raider),guild_id:team}));
  const slash=await (await handleInteraction(raiderEnv,{...interaction(raider),type:2,data:{name:'verify-status'}})).json();
  check('private status reads the same member outcome without displacing verification',slash.data.flags===64&&
    slash.data.embeds?.[0].description===ownSteps.content&&slash.data.content.includes('No characters yet'));
  check('team and reminder instructions preserve member choice',ownSteps.content.includes('Team calendar')&&ownSteps.content.includes('Mention me if attending'));
  check('unrelated interactions cannot read an approval',!await approvalSteps358(raiderEnv,{...interaction(raider),data:{custom_id:'other'}}));
  await normal.prepare('UPDATE site_users SET denied=1 WHERE discord_id=?1').bind(raider).run();
  check('suspension invalidates old buttons',!(await nextSteps(raider)).content.includes('accepted'));
  await normal.prepare('UPDATE site_users SET denied=0 WHERE discord_id=?1').bind(raider).run();
  await normal.prepare("UPDATE site_applications SET backup1=NULL WHERE discord_id=?1").bind(mixed).run();
  const rejected=await (await decide(mixed,(await readRaider(mixed)).body.revision,'declined')).json();
  check('a decline triggers a neutral notice and private status',rejected.status==='declined'&&rejected.notice==='unknown'&&(await nextSteps(mixed)).content.includes('Declined')&&!(await nextSteps(mixed)).content.includes('accepted'));
  const trialBody={opId:'A'.repeat(22),discordId:raider,reviewDueAt:new Date(Date.now()+86400000).toISOString().replace(/\.\d{3}Z$/,'Z')};
  const ownerCookie=await makeCookie(owner,'1'.repeat(32));
  const trialCall=(path,body)=>raiderCall('POST','/api/admin/community/trials'+path,body,{cookie:ownerCookie});
  const created=await (await trialCall('',trialBody)).json();
  const activeSteps=(await nextSteps(raider)).content;
  check('a separate trial start notifies once and permits Trial guidance',created.notice==='posted'&&
    activeSteps.includes('Trial in progress')&&activeSteps.includes('Trial role in Discord'));
  await normal.prepare("UPDATE site_applications SET backup1='member' WHERE discord_id=?1").bind(raider).run();
  const mixedActive=(await nextSteps(raider)).content;
  check('an active trial with a mixed ballot gives the due date without suggesting a role',
    mixedActive.includes('Review due')&&mixedActive.includes('support ticket')&&mixedActive.includes('PRIME invite')&&!/accepted|Trial role|raid hub/.test(mixedActive));
  await normal.prepare('UPDATE site_applications SET backup1=NULL WHERE discord_id=?1').bind(raider).run();
  const replay=await (await trialCall('',trialBody)).json();
  check('replaying trial creation sends no notice',replay.replay&&!replay.notice);
  const update={id:trialBody.opId,revision:created.trial.revision,action:'conclude',outcome:'passed',reason:'review_passed'};
  const passed=await (await trialCall('/update',update)).json();
  check('passing a trial replaces the Trial instructions with the Raider role',passed.notice==='posted'&&
    (await nextSteps(raider)).content.includes('Discord Raider role')&&!(await nextSteps(raider)).content.includes('Trial role in Discord'));
  check('a stale trial decision cannot notify again',(await trialCall('/update',update)).status===409);
  await normal.prepare("UPDATE site_applications SET status='declined' WHERE discord_id=?1").bind(raider).run();
  const unrelated=(await nextSteps(raider)).content;
  check('a generic trial pass never confers a Raider decision',
    unrelated.includes('Trial passed')&&!/accepted|Raider|raid hub/.test(unrelated));
  await normal.batch([
    normal.prepare("UPDATE site_applications SET status='accepted' WHERE discord_id=?1").bind(raider),
    normal.prepare('UPDATE community_trials SET started_at=(SELECT reviewed_at-1 FROM site_applications WHERE discord_id=?1) WHERE id=?2').bind(raider,trialBody.opId),
  ]);
  const older=(await nextSteps(raider)).content;
  check('a trial predating the approval does not imply a Raider role',
    older.includes('Trial passed')&&older.includes('current trial status')&&!older.includes('Discord Raider role'));
  await normal.prepare('UPDATE community_trials SET retain_until=unixepoch() WHERE id=?1').bind(trialBody.opId).run();
  const expired=(await nextSteps(raider)).content;
  check('an expired trial is not disclosed or mistaken for a new Trial role',
    expired.includes('current trial status')&&!/Trial passed|Trial role|Discord Raider role/.test(expired));
  // Use the same pre-wrapper request snapshot and six-statement decision plan
  // as the administrator route. Two tabs may hold the same review concurrently.
  const admin=async(path,body,proof)=>{
    const req=new Request('https://guild.example'+path,{
      method:body?'POST':'GET',headers:{'X-Olympus':'2',Cookie:ownerCookie,Origin:'https://guild.example',
      'Content-Type':'application/json',...(proof?{'X-Olympus-Decision-Target':proof,'X-Olympus-Decision-Action':'business_only'}:{})},
      ...(body?{body:JSON.stringify(body)}:{})});
    captureMembershipDecisionOrigin(req,{...raiderEnv,DB:db});
    return handleApi(req,raiderEnv,path.split('?')[0],()=>{});
  };
  const prepareApproval=async(id)=>(await (await admin('/api/admin/users/'+id+'/decision-target?route=status&decisionAction=business_only')).json()).targetToken;
  const acceptAsAdmin=(id,proof)=>admin('/api/admin/applications/'+id+'/status',{status:'accepted',note:'staff memo'},proof);
  await normal.prepare("INSERT INTO site_applications(discord_id,position,character,fallback,answers,status,created_at,updated_at) VALUES(?1,'raid_leader_na','Officer fixture',0,'{}','reviewing',100,100)").bind(officer).run();
  const firstApproval=await prepareApproval(officer);
  check('original admin decision has an application proof',typeof firstApproval==='string');
  const competing=await Promise.all([acceptAsAdmin(officer,firstApproval),acceptAsAdmin(officer,firstApproval)]);
  const winner=competing.find(r=>r.status===200);
  check('concurrent administrator saves notify the new Raid Leader once',winner&&(await winner.json()).notice==='posted'&&competing.some(r=>r.status===409));
  const leaderSteps=(await nextSteps(officer)).content;
  check('leader guidance requires a separate appointment',leaderSteps.includes('High Council')&&leaderSteps.includes('no permissions')&&!leaderSteps.includes('Trial role'));
  const note=await acceptAsAdmin(officer,await prepareApproval(officer));
  check('saving an unchanged acceptance cannot ping again',note.status===200&&!(await note.json()).notice);
  // The serving admission proof requires the NA/EU migration to have run.
  await normal.prepare("INSERT INTO site_applications(discord_id,position,character,region,fallback,answers,status,created_at,updated_at) VALUES(?1,'raid_leader_eu','Legacy fixture','eu',0,'{}','reviewing',100,100)").bind(outsider).run();
  const legacy=await acceptAsAdmin(outsider,await prepareApproval(outsider));
  check('a migrated EU Raid Leader acceptance gives the same appointment guidance',
    legacy.status===200&&(await legacy.json()).notice==='posted'&&(await nextSteps(outsider)).content===leaderSteps);
  for(const [targetOffice,expected] of [['office_74',true],['raid_leader_eu',true],['raid_leader_na',false]]){
    await normal.prepare('UPDATE site_applications SET answers=?2 WHERE discord_id=?1')
      .bind(outsider,JSON.stringify({applicationTrack:'officer',targetOffice})).run();
    check('migrated EU office matches the website projection for '+targetOffice,
      (await nextSteps(outsider)).content.includes('High Council')===expected);
  }
  await normal.prepare("UPDATE site_applications SET answers='{}',class_lead='mage' WHERE discord_id=?1").bind(outsider).run();
  check('an additional class leadership choice prevents specific appointment advice',
    !(await nextSteps(outsider)).content.includes('High Council'));
  await normal.prepare("UPDATE site_applications SET position='raid_leader_eu',status='submitted',answers=?2 WHERE discord_id=?1")
    .bind(mixed,JSON.stringify({applicationTrack:'officer',targetOffice:'office_14'})).run();
  const conflicting=await acceptAsAdmin(mixed,await prepareApproval(mixed));
  check('a contradictory office never sends leadership instructions',conflicting.status===200&&(await conflicting.json()).notice==='held'&&!(await nextSteps(mixed)).content.includes('High Council'));
  await normal.prepare("UPDATE site_applications SET position='raider',answers='{}',reviewed_by=?2 WHERE discord_id=?1").bind(mixed,z).run();
  const unknownProof={...duplicate,id:mixed,birth:'9'.repeat(32)};
  const blockedRecipient={...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-blocked',BLOCKING_ROLE_IDS:'1399774654893133864'};
  check('blocked and timed-out recipients cannot be pinged',await postApproval358(blockedRecipient,unknownProof)==='held'&&
    await postApproval358({...raiderEnv,DISCORD_BOT_TOKEN:'synthetic-raider-timeout'},unknownProof)==='held');
  check('privacy custody cannot be disabled for a decision notice',await postApproval358({...raiderEnv,PRIVACY_ERASURE_ENABLED:'false'},unknownProof)==='held');
  check('another Asmongold channel cannot take over the notice',await postApproval358({...raiderEnv,CHANNEL_NOTICES:team},unknownProof)==='held');
  check('the notice rate cap suppresses a new post and records the hold',await postApproval358({...raiderEnv,NOTICE_RATE_CAP:'1'},unknownProof)==='held'&&
    (await db.prepare("SELECT COUNT(*) n FROM audit WHERE action='notice.suppressed'").first()).n===1);
  await normal.prepare("UPDATE site_applications SET status='submitted',reviewed_by=NULL,reviewed_at=NULL WHERE discord_id=?1").bind(mixed).run();
  const unknown=await (await decide(mixed,(await readRaider(mixed)).body.revision)).json();
  check('an unknown Discord outcome preserves the saved application',unknown.status==='accepted'&&unknown.notice==='unknown'&&(await nextSteps(mixed)).content.includes('accepted'));
  check('an unknown Discord outcome cannot be retried',await postApproval358(raiderEnv,unknownProof)==='held'&&
    (await db.prepare("SELECT COUNT(*) n FROM privacy_provider_messages WHERE state='unknown' AND purpose='notice'").first()).n===2);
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
  const spent=await db.prepare("SELECT count(*) n FROM audit WHERE action='notice.reserved' AND ts>unixepoch()-60").first();
  const slots=await Promise.all([0,1].map(()=>reserveNotice358(normal,String(spent.n+1))));
  check('two senders racing for the last slot cannot exceed the shared cap',spent.n>0&&slots.filter(Boolean).length===1);
  check('a missing Discord acknowledgement does not release a slot',!(await reserveNotice358(normal,String(spent.n+1))));
  // Regular members use the same status-notice machinery from the admin,
  // website and Discord review paths, without disclosing answers to the channel.
  const alertsEnv={...raiderEnv,EVENT_DISCORD_DELIVERY:'on'};
  const firstMember=await admin('/api/admin/applications/'+mod+'/status',{status:'reviewing',note:'private memo'},await prepareApproval(mod));
  check('ordinary Member status changes notify via the admin path',firstMember.status===200&&(await firstMember.json()).notice==='posted'&&
    (await nextSteps(mod)).content.includes('Under review'));
  const memberRev=await readPrimeReview(alertsEnv,officer,mod);
  const memberResolved=await decidePrimeReview(alertsEnv,officer,mod,memberRev.revision,'accepted','discord');
  check('ordinary Member approval notifies once with private status',memberResolved.notice==='posted'&&
    (await nextSteps(mod)).content.includes('Accepted')&&
    await refused(()=>decidePrimeReview(alertsEnv,officer,mod,memberRev.revision,'accepted','discord'),409));
  const account=()=>normal.prepare('SELECT * FROM site_applications WHERE discord_id=?1').bind(mod).first();
  const beforeAlert=await account();
  const prefs=async(a,ping,extra={})=>saveApplication(alertsEnv,{discord_id:mod},{editToken:await applicationEditToken219(a),raidPings:ping,raidAlertsOnly:true,...extra});
  check('accepted users can change only alerts, never answers or status',(await prefs(beforeAlert,true,{status:'submitted'})).status===400&&
    (await prefs(beforeAlert,true)).status===200&&(await prefs(beforeAlert,false)).status===409);
  const afterAlert=await account(), opted=JSON.parse(afterAlert.answers);
  check('the alert opt-in keeps existing review metadata and answers',opted.raidPings===true&&opted.raidPingsAt>0&&
    opted.why===payload.why&&afterAlert.updated_at===beforeAlert.updated_at&&afterAlert.status==='accepted'&&afterAlert.reviewed_by===officer);
  check('turning alerts off takes effect immediately',(await prefs(afterAlert,false)).status===200&&JSON.parse((await account()).answers).raidPings===false);
  const now=Math.floor(Date.now()/1000), event='u'.repeat(22), forum='raid-forum342:'+event;
  const wire=JSON.stringify({state:'posted',revision:1,starts:now+3600,threadId:'700000000000000088',messageId:'700000000000000088'});
  const opt=(id,age)=>normal.prepare("UPDATE site_applications SET answers=json_set(answers,'$.raidPings',json('true'),'$.raidPingsAt',CAST(?2 AS INTEGER)) WHERE discord_id=?1").bind(id,now-age);
  await normal.batch([opt(raider,1800),opt(other,-3600),opt(applicant,1800),
    normal.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_at,updated_at,retain_until) VALUES(?1,?1,'Secret date',?2+3600,60,?2+7200,?2,?2,?2+7400)").bind(event,now),
    normal.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,?3)").bind(forum,wire,now)]);
  check('pre-existing forum posts are not backfilled',await advanceAlerts370(alertsEnv)==='idle');
  await normal.batch(alertQueue370(alertsEnv,event,wire));
  const race=await Promise.all([advanceAlerts370(alertsEnv),advanceAlerts370(alertsEnv)]);
  check('racing ticks notify only the original active opt-in once '+race.join(','),race.filter(x=>x==='posted').length===1&&await advanceAlerts370(alertsEnv)==='idle');
  await normal.batch(alertQueue370(alertsEnv,event,wire));
  check('a replay cannot reuse a spent provider claim',await advanceAlerts370(alertsEnv)==='held');
  await normal.batch([...alertQueue370(alertsEnv,event,wire),normal.prepare("UPDATE community_events SET status='cancelled' WHERE id=?1").bind(event)]);
  check('cancelled raids never send a queued alert',await advanceAlerts370(alertsEnv)==='done');
  return Response.json(checks);
}};
