// Drive the actual signed interaction entry and ledger with the admitted D1 schema.
import worker from '../src/index';
import {provision} from './qualification_runtime_test.mjs';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID,FOREVER_RAID_CHANNEL,VERIFY_APP_ID} from '../src/forever-discord';
import {CANONICAL_PROFILE233,CANONICAL_RANKS233} from '../src/canonical-ranks233';

const actor='800000000000000101',event='fixture418'.padEnd(22,'a');
const hex=b=>[...new Uint8Array(b)].map(n=>n.toString(16).padStart(2,'0')).join('');
const fixture=action=>fetch('https://discord.com/__fixture/menu418/'+action,{method:'POST'}).then(r=>r.json());
export default {async fetch(_request,{DB}){
  const cfg=await provision(DB),db=cfg.DB,at=Math.floor(Date.now()/1000);
  const keys=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
  const env={...cfg,DB,GUILD_ID:ASMONGOLD_ID,SITE_GUILD_ID:ASMONGOLD_ID,INTROS_GUILD_ID:ASMONGOLD_ID,
    INTROS_CHANNELS:'raid-signups=800000000000000789',SITE_ADMINS:actor,FOREVER_RAID_CHANNEL_ID:FOREVER_RAID_CHANNEL,DISCORD_APP_ID:VERIFY_APP_ID,
    DISCORD_PUBLIC_KEY:hex(await crypto.subtle.exportKey('raw',keys.publicKey)),COMMUNITY_FEATURES:'events',
    EVENT_DISCORD_DELIVERY:'on',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,
      profile:CANONICAL_PROFILE233,guildId:ASMONGOLD_ID,ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
  await db.batch([
    db.prepare('INSERT INTO site_users(discord_id,username,first_login,last_login,in_server) VALUES(?1,?2,?3,?3,1)').bind(actor,'Tester',at),
    db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at) VALUES('tester','Tester',?1,'member',?2,?2)").bind(actor,at),
    db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Menu check',?3+7200,90,?3+12600,?2,?3,?3,?3+90000)").bind(event,actor,at)
  ]);
  // Inject the same overloaded schema transport reported on production, or
  // rotate subject generation in real D1 after the original claim was bound.
  const transport=DB.fetcher,sendNative=transport.fetch;
  let fault,seq=0;
  Object.defineProperty(transport,'fetch',{configurable:true,value:async(input,init)=>{
    if(fault&&typeof init?.body==='string'){
      const q=JSON.parse(init.body);
      if(q.sql?.includes('privacy_current_schema_requires_attended_setup')){
        ++fault.proofs;
        if(fault.mode==='persistent'||['overload','window'].includes(fault.mode)&&fault.proofs===1){
          if(fault.mode==='overload'){
            const task=fault;
            const timer=setTimeout(()=>{task.expired=true;task.release();},3200);
            try{await task.ack;}finally{clearTimeout(timer);}
          }
          const error=fault.mode==='window'?'D1 DB is overloaded. Too many resources consumed within a 10 second window':'D1 DB is overloaded. Too many requests queued.';
          return Response.json({success:false,error},{status:500});
        }
      }
      if(Array.isArray(q)&&q.some(s=>s.sql.includes('INSERT INTO seen_interactions'))){
        ++fault.claims;
        if(fault.mode==='lost'){
          const sent=await Reflect.apply(sendNative,transport,[input,init]);
          await sent.arrayBuffer();
          throw Error('Network connection lost.');
        }
      }
      if(fault.mode==='privacy'&&!fault.claims&&Array.isArray(q)&&q.some(s=>s.sql.includes('generation AS subjectGeneration'))){
        ++fault.blocked;
        return Response.json([{success:false,error:'D1 DB is overloaded. Too many requests queued.'}],{status:500});
      }
      const readActor=Array.isArray(q)&&q.some(s=>s.sql.includes('u.account_incarnation AS birth'));
      if(fault.mode==='menu'&&readActor){
        ++fault.blocked;
        return Response.json([{success:false,error:'D1 DB is overloaded. Too many requests queued.'}],{status:500});
      }
      if(fault.mode==='rotate'&&!fault.changed&&readActor){
        fault.changed=true;
        await db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at) VALUES(?1,?2,'active',1,unixepoch(),unixepoch())").bind(actor,'d'.repeat(32)).run();
      }
    }
    return Reflect.apply(sendNative,transport,[input,init]);
  }});
  const click=(action,flags=64)=>({
    type:3,id:String(900000000000041800n+BigInt(++seq)),token:'fixture-menu-418-only-private',
    application_id:VERIFY_APP_ID,guild_id:OLYMPUS_FOREVER_ID,channel_id:FOREVER_RAID_CHANNEL,
    member:{user:{id:actor,username:'Tester'},roles:[]},message:{id:'800000000000041811',flags,channel_id:FOREVER_RAID_CHANNEL},
    data:{component_type:2,custom_id:['r222',actor,at+145,action].join(':')}
  });
  const send=async(i,mode='normal')=>{
    await fixture(mode);
    const body=JSON.stringify(i),ts=String(Math.floor(Date.now()/1000)),pending=[];
    const sig=hex(await crypto.subtle.sign('Ed25519',keys.privateKey,new TextEncoder().encode(ts+body)));
    let release;
    const ack=new Promise(resolve=>{release=resolve;});
    fault={mode,proofs:0,claims:0,blocked:0,expired:false,changed:false,ack,release};
    const response=await worker.fetch(new Request('https://verify.example/interactions',{method:'POST',body,
      headers:{'Content-Type':'application/json','X-Signature-Timestamp':ts,'X-Signature-Ed25519':mode==='forged'?'0'.repeat(128):sig}}),
      env,{waitUntil(p){pending.push(p);}});
    // The provider holds the member response until this real callback exists.
    const result=await response.text();
    release();
    await fixture('release');
    await Promise.all(pending);
    const {proofs,claims,blocked,expired,changed}=fault;
    fault=null;
    return {status:response.status,cache:response.headers.get('Cache-Control'),frame:response.headers.get('X-Frame-Options'),initial:response.status===200?JSON.parse(result):result,
      proofs,claims,blocked,early:!expired,changed,...await fixture('read')};
  };
  const create=click('create:-:0:1'),assign=click('assign:'+event+':1:1'),lost=click('create:-:0:1');
  return Response.json({
    create:await send(create,'slow'),
    assign:await send(assign,'slow'),
    replay:await send(assign),
    overload:await send(click('create:-:0:1'),'overload'),
    window:await send(click('assign:'+event+':1:1'),'window'),
    persistent:await send(assign,'persistent'),
    privacy:await send(click('create:-:0:1'),'privacy'),
    lost:await send(lost,'lost'),
    lostReplay:await send(lost),
    menu:await send(click('create:-:0:1'),'menu'),
    denied:await send(click('assign:'+event+':1:1'),'denied'),
    forged:await send(click('create:-:0:1'),'forged'),
    public:await send(click('create:-:0:1',0)),
    modal:await send(click('find:-:0:1')),
    rotate:await send(click('assign:'+event+':1:1'),'rotate'),
    counts:await db.prepare('SELECT (SELECT count(*) FROM community_events) events,(SELECT count(*) FROM community_event_signups) signups').first()
  });
}};
