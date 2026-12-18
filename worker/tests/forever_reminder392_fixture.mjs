import worker from '../src/index.ts';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {VERIFY_APP_ID,OLYMPUS_FOREVER_ID as guild,ASMONGOLD_ID as source,FOREVER_RAID_CHANNEL as raid} from '../src/forever-discord';
import {calendarSignals384} from '../src/raid-series336';
import {deliverNicknameReminder392 as deliver} from '../src/forever-reminder392';
import {CANONICAL_RANKS233,CANONICAL_PROFILE233} from '../src/canonical-ranks233';
import {countStatements} from '../src/roster-effects';
import {countingD1,fullScans} from './d1_statement_budget.mjs';

const key='forever:nickname-reminder:392',channel='1578862259348832431',button='forever:nickname:392';
const layout='recorded-live-pre-seal-20261017',epoch='b'.repeat(32);
const provider=async mode=>(await fetch('https://fixture.test/control',{method:'POST',body:JSON.stringify({mode})})).json();
async function setup(db){
  const catalogue=JSON.parse(raidAdmissionCatalogue316(layout));
  async function batch(rows){while(rows.length)await db.batch(rows.splice(0,40).map(r=>db.prepare(r.sql)));}
  await batch([...catalogue.tables,...catalogue.indexes,{sql:catalogue.slotSQL}]);
  await db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch).run();
  await db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)").run();
  await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())").run();
  await batch(catalogue.triggers);
  await provider('ok');
}
function config(DB){
  return {DB,GUILD_ID:source,SITE_GUILD_ID:source,
    CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:source,
      ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))}),
    PRIVACY_WRITE_ADMISSION_ENABLED:'true',PRIVACY_WRITE_ADMISSION_LAYOUT:layout,PRIVACY_WRITE_ADMISSION_EPOCH:epoch,
    PRIVACY_ERASURE_ENABLED:'true',PRIVACY_NATIVE_ERASURE_ENABLED:'true',DISCORD_BOT_TOKEN:'synthetic',COOKIE_SECRET:'test-392',DISCORD_APP_ID:VERIFY_APP_ID,
    EVENT_DISCORD_DELIVERY:'on',COMMUNITY_FEATURES:'events',FOREVER_RAID_CHANNEL_ID:raid,INTROS_GUILD_ID:source,
    INTROS_CHANNELS:'raid-signups='+raid,SITE_HOST:'olympus.roachcouncil.com',PUBLIC_BASE_URL:'https://olympus-verify.roach-council.workers.dev'};
}
async function run(raw){
  const meter=countingD1(raw),db=createPrivacyWriteAdmissionDatabase(meter.native,'writer',layout,epoch),env=config(db),checks=[];
  const check=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
  const reset=async mode=>{await db.prepare('DELETE FROM site_settings WHERE key=?').bind(key).run();await provider(mode);};
  const age=()=>db.prepare('UPDATE site_settings SET updated_at=unixepoch()-3600 WHERE key=?').bind(key).run();
  const receipt=async()=>JSON.parse(await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value'));
  const due=async()=>!!(await calendarSignals384(env,false)).nickname;
  for(const changed of [{GUILD_ID:guild},{SITE_GUILD_ID:guild},{DISCORD_APP_ID:guild},{SITE_HOST:'example.com'},
    {PUBLIC_BASE_URL:'https://fixture.test'},{EVENT_DISCORD_DELIVERY:'off'},{COMMUNITY_FEATURES:''},{FOREVER_RAID_CHANNEL_ID:channel},
    {PRIVACY_ERASURE_ENABLED:'false'},{PRIVACY_NATIVE_ERASURE_ENABLED:'false'},{PRIVACY_WRITE_ADMISSION_ENABLED:'false'},{DB:raw}]){
    if(await deliver({...env,...changed})!=='disabled')throw Error('accepted wrong installation');
  }
  check(!(await receipt())&&!(await provider()).requests.length,'Unapproved installations and raw databases cannot claim or post.');
  meter.start();
  const signal=await calendarSignals384(countStatements(env,{used:0}),true);
  const preflight=meter.stop(),bytes=Math.max(...preflight.map(r=>new TextEncoder().encode(r.sql).length));
  check(signal.nickname===1&&preflight.length===2&&bytes<100000,'One combined scheduling query plus admission proof · '+bytes+' bytes.');
  const {signal:signed}=await provider(),jobs=[];
  check(signed&&JSON.parse(signed.body).kind==='forever-nickname','The real minute schedule emits the nickname continuation without a fresh roster.');
  const dispatch=signature=>worker.fetch(new Request(signed.url,{method:'POST',body:signed.body,
    headers:{'Content-Type':'application/json','X-Olympus-Role-Continuation':signature}}),
    {...env,DB:meter.native},{waitUntil(p){jobs.push(p);}});
  check((await dispatch('unsigned')).status===401&&!jobs.length,'Unsigned scheduling is refused.');
  meter.start();
  check((await dispatch(signed.signature)).status===202&&jobs.length===1,'The signed continuation schedules one delivery.');
  await Promise.all(jobs);
  const delivery=meter.stop(),plans=await fullScans(raw,delivery,['site_settings','seen_interactions']);
  check(delivery.length<30&&!plans.scans.length&&!plans.unresolved.length,'Indexed delivery work · '+delivery.length+' physical D1 statements.');
  check((await dispatch(signed.signature)).status===409&&jobs.length===1,'A replay cannot dispatch again.');
  const {post,requests}=await provider(),r=await receipt();
  check(post.flags===4096&&post.enforce_nonce===true&&post.nonce&&JSON.stringify(post.allowed_mentions)==='{"parse":[]}'&&
    !/@|<|\d{17}/.test(post.content)&&/character name/.test(post.content)&&post.components.length===1&&
    post.components[0].components.length===1&&post.components[0].components[0].custom_id===button,
    'One silent, no-mention nickname action with no member data.');
  check(requests.length===6&&requests.at(-2)[0]==='POST'&&requests.at(-1)[0]==='GET'&&
    requests.at(-1)[1]==='/channels/'+channel+'/messages/'+r.message&&r.message==='1583477029782514000'&&
    r.state==='confirmed'&&r.guild===guild&&r.channel===channel&&/^[a-f0-9]{64}$/.test(r.digest),
    'A separate GET verifies the exact message, bot, text, button and suppression before confirmation.');
  await age();
  check(!await due()&&await deliver(env)==='skipped'&&(await provider()).requests.length===6,'A past receipt permanently prevents a second reminder.');
  for(const mode of ['otherBot','wrongGuild','wrongType','renamed','readOnly','private','quarantine']){
    await reset(mode);
    check(await deliver(env)==='held'&&!(await provider()).post&&!await due(),'No dispatch on '+mode+'.');
  }
  await age();
  await provider('ok');
  const concurrent=await Promise.all([deliver(env),deliver(env)]);
  check(concurrent.includes('confirmed')&&concurrent.includes('skipped')&&(await provider()).requests.length===6,
    'A stale metadata check allows just one concurrent dispatcher.');
  for(const mode of ['lostSend','refused','invalidAck','lostRead','otherId','otherAuthor','mutedOff','modified','disabled']){
    await reset(mode);
    const state=await deliver(env),r=await receipt(),calls=(await provider()).requests.length;
    await age();
    const expected=mode==='refused'?'refused':mode==='lostSend'||mode==='invalidAck'?'unknown':'acknowledged';
    check(state===expected&&r.state===expected&&!!r.message===(state==='acknowledged')&&!await due()&&
      await deliver(env)==='skipped'&&(await provider()).requests.length===calls,'No false confirmation or second POST on '+mode+'.');
  }
  // Simulate an invocation lost after the last D1 check and before an HTTP reply.
  await db.prepare("UPDATE site_settings SET value=json_set(value,'$.state','sending'),updated_at=1 WHERE key=?").bind(key).run();
  check(!await due()&&await deliver(env)==='skipped','A crash after dispatch admission never permits another send.');
  await reset('ok');
  const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const hex=bytes=>[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
  const publicKey=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
  const hub=async guild_id=>{
    const body=JSON.stringify({type:2,guild_id,channel_id:raid,id:guild_id===guild?'800000000000000391':'800000000000000390',
      application_id:VERIFY_APP_ID,member:{user:{id:'800000000000000392',username:'fixture'},roles:[]},
      data:{name:'raid',options:[{name:'hub',type:1}]},token:'test-token-123456789012345'});
    const time=String(Math.floor(Date.now()/1000)),work=[];
    const sig=await crypto.subtle.sign('Ed25519',pair.privateKey,new TextEncoder().encode(time+body));
    const result=await worker.fetch(new Request(env.PUBLIC_BASE_URL+'/interactions',{method:'POST',body,
      headers:{'Content-Type':'application/json','X-Signature-Ed25519':hex(sig),'X-Signature-Timestamp':time}}),
      {...env,DB:meter.native,DISCORD_PUBLIC_KEY:publicKey},{waitUntil(p){work.push(p);}});
    await Promise.all(work);
    return (await result.json()).data;
  };
  const newcomer=await hub(guild);
  check(newcomer.flags===64&&newcomer.allowed_mentions.parse.length===0&&newcomer.components[0].components[0].custom_id===button&&
    newcomer.content.includes('PRIME character link')&&!(await hub(source)).components&&!(await provider()).post,
    'An unverified Forever /raid hub user receives a private nickname option and no raid access. Asmongold does not.');
  return checks;
}
export default {scheduled(event,env,ctx){return worker.scheduled(event,config(env.DB),ctx);},async fetch(request,env){
  try{
    if(new URL(request.url).pathname==='/setup'){await setup(env.DB);return new Response('ready');}
    return Response.json(await run(env.DB));
  }
  catch(e){return new Response(String(e.stack||e),{status:500});}
}};
