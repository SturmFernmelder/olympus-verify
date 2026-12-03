'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const {buildSync} = require('esbuild');
const {Miniflare,Log,LogLevel,convertV4MiniflareOptions} = require('miniflare');
const worker = path.resolve(__dirname,'..');
const guild='236932545793490944', announcement='1554265182379839669', lobby='1554264786055987200';
const category='300000000000000001', bot='300000000000000002', mod='300000000000000003', officer='300000000000000004';
const muted='1313930158406766674', quarantine='1399774654893133864';
const applicantLabel='📋prime-applications', reviewLabel='🔍prime-application-review';
const originalIds={'prime-applications':'1578158756397719562','prime-application-review':'1578158761640468621'};
async function main() {
  const role = {id:guild,type:0,allow:'65536',deny:'1024'};
  const chan = (id,type,name,parent_id) => ({id,type,name,guild_id:guild,parent_id,topic:null,permission_overwrites:[role]});
  const channels = [chan(announcement,0,'guild-announcements',category),chan(lobby,0,'join-olympus',category),chan(category,4,'Guild',null)];
  const messages=new Map(), writes=[];
  const restricted = [
    {id:muted,type:0,allow:'0',deny:'2098966421764945'},
    {id:quarantine,type:0,allow:'0',deny:'377957125121'},
  ];
  const liveRoles=[mod,officer,guild,muted,quarantine];
  let addRestrictionsAfterPin=true;
  let afterPin;
  let seq=0, providerCalls=0, refuseChannel=false, loseChannel=false, loseMessage=false, community=true;
  const next=()=>String(710000000000000000n+BigInt(++seq));
  const bundle=buildSync({stdin:{contents:
    "import {setupPrimeDiscordChannels,readPrimeDiscordChannels} from './src/prime-discord-channels'; export default {async fetch(r,e){try{return Response.json(new URL(r.url).pathname==='/ids'?await readPrimeDiscordChannels(e):await setupPrimeDiscordChannels(e,r.method==='POST'));}catch(e){return Response.json({error:e.message},{status:409});}}}",
    resolveDir:worker},bundle:true,write:false,format:'esm',platform:'browser',external:['node:async_hooks']}).outputFiles[0].text;
  const mf=new Miniflare(convertV4MiniflareOptions({name:'prime-channel-test',script:bundle,modules:true,compatibilityDate:'2026-09-01',
    compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),
    bindings:{GUILD_ID:guild,INTROS_GUILD_ID:guild,INTROS_CHANNELS:'guild-announcements='+announcement+',join-olympus='+lobby,DISCORD_APP_ID:bot,DISCORD_BOT_TOKEN:'fixture',ROLE_MODERATOR:mod,ROLE_OFFICER:officer},
    outboundService:async req=>{
      const url=new URL(req.url), p=url.pathname.replace('/api/v10',''), method=req.method;
      providerCalls++;
      assert.equal(url.origin,'https://discord.com');
      if(method!=='GET')writes.push(method+' '+p);
      if(p==='/users/@me')return Response.json({id:bot,bot:true});
      if(p==='/guilds/'+guild)return Response.json({id:guild,features:community?['COMMUNITY']:[]});
      if(p==='/guilds/'+guild+'/roles')return Response.json(liveRoles.map(id=>({id})));
      if(p==='/guilds/'+guild+'/channels'){
        if(method==='GET'){
          if(addRestrictionsAfterPin && messages.size===2 && [...messages.values()].every(m=>m.pinned)){
            for (const channel of channels.filter(c=>c.name==='prime-applications'||c.name==='prime-application-review'))
              channel.permission_overwrites.push(...restricted.map(row=>({...row})));
            addRestrictionsAfterPin=false;
          }
          return Response.json(channels);
        }
        assert.equal(method,'POST');
        if(refuseChannel){refuseChannel=false;return Response.json({code:50013,message:'Missing Permissions'},{status:403});}
        const payload=await req.json();
        const created={...payload,id:originalIds[payload.name]??next(),guild_id:guild};
        channels.push(created);
        if(loseChannel){loseChannel=false;return new Response('',{status:502});}
        return Response.json(created);
      }
      const [, ,cid,kind,mid,pinId]=p.split('/');
      const ch=channels.find(c=>c.id===cid);
      if(!ch)return Response.json({message:'Unknown channel',code:10003},{status:404});
      if(!kind){
        if(method==='PATCH'){assert.equal(cid,announcement);assert.deepEqual(await req.json(),{type:5});ch.type=5;}
        return Response.json(ch);
      }
      if(kind==='messages'&&mid==='pins'){
        assert.equal(method,'PUT');messages.get(pinId).pinned=true;
        if(afterPin) afterPin(cid);
        return new Response(null,{status:204});
      }
      if(kind==='messages'&&method==='POST'){
        const payload=await req.json();assert.deepEqual(payload.allowed_mentions,{parse:[]});assert.equal(payload.enforce_nonce,true);
        const msg={...payload,id:next(),channel_id:cid,pinned:false,author:{id:bot,bot:true}};
        messages.set(msg.id,msg);
        if(loseMessage){loseMessage=false;return new Response('',{status:502});}
        return Response.json(msg);
      }
      if(kind==='messages'&&method==='GET')return Response.json(mid?messages.get(mid):[...messages.values()].filter(m=>m.channel_id===cid));
      throw Error('Unexpected provider call');
    }}));
  try {
    const db=await mf.getD1Database('DB');
    const schema=fs.readFileSync(path.join(worker,'schema.sql'),'utf8');
    await db.prepare(schema.match(/CREATE TABLE IF NOT EXISTS intro_posts \([\s\S]*?\n\);/)[0]).run();
    const call=async (pathname='/',method='GET')=>{
      const res=await mf.dispatchFetch('http://worker.test'+pathname,{method});
      return {status:res.status,body:await res.json()};
    };
    const preview=await call();
    assert.equal(preview.status,200,JSON.stringify(preview.body));assert.equal(preview.body.applicant.channelId,null);
    community=false;assert.equal((await call('/','POST')).status,409);community=true;
    channels.push(chan(next(),0,'prime-application-review',category));
    assert.equal((await call('/','POST')).status,409);channels.pop();assert.equal(writes.length,0);
    for(const [name,label] of [['prime-applications',applicantLabel],['prime-application-review',reviewLabel]]){
      channels.push(chan(originalIds[name],0,label,category));
      assert.equal((await call('/','POST')).status,409);
      assert.equal(writes.length,0);
      channels.pop();
    }
    assert.equal((await call('/ids')).body,null);
    refuseChannel=true;
    assert.equal((await call('/','POST')).status,409);
    assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM intro_posts').first('n'),0);
    loseChannel=true;
    assert.equal((await call('/','POST')).status,409);
    assert.equal(channels.filter(c=>c.name==='prime-applications').length,1);
    assert.equal((await call('/ids')).body,null);
    const unbound=channels.find(c=>c.name==='prime-applications');
    assert.equal(await db.prepare('SELECT channel_id FROM intro_posts WHERE intro_key=?').bind(unbound.name).first('channel_id'),'');
    unbound.name=applicantLabel;
    const beforeUnbound=writes.length;
    assert.equal((await call('/','POST')).status,409);
    assert.equal(writes.length,beforeUnbound);
    unbound.name='prime-applications';
    loseMessage=true;
    assert.equal((await call('/','POST')).status,409);
    assert.equal(messages.size,1);assert.equal((await call('/ids')).body,null);
    const configured=await call('/','POST');
    assert.equal(configured.status,200,JSON.stringify(configured.body));
    assert.deepEqual(configured.body.announcement,{id:announcement,type:5});
    assert.equal(channels[0].permission_overwrites[0],role);assert.equal(channels[0].parent_id,category);
    const ids=(await call('/ids')).body;
    assert.equal(ids.applicant,configured.body.applicant.channelId);assert.equal(ids.review,configured.body.review.channelId);
    const pub=channels.find(c=>c.id===ids.applicant), priv=channels.find(c=>c.id===ids.review);
    assert.equal(addRestrictionsAfterPin,false);
    for (const channel of [pub,priv]) assert.deepEqual(channel.permission_overwrites.slice(-2),restricted);
    const view=1n<<10n;
    assert.ok((BigInt(pub.permission_overwrites.find(r=>r.id===guild).allow)&view)!==0n);
    assert.ok((BigInt(priv.permission_overwrites.find(r=>r.id===guild).deny)&view)!==0n);
    assert.deepEqual(priv.permission_overwrites.filter(r=>(BigInt(r.allow)&view)!==0n).map(r=>r.id).sort(),[mod,officer,bot].sort());
    assert.ok([...messages.values()].every(m=>m.pinned));
    assert.deepEqual([...messages.values()].flatMap(m=>m.components[0].components.map(b=>b.custom_id)),['primeapp:apply','primeapp:status','primeapp:queue']);
    const n=writes.length;
    assert.deepEqual((await Promise.all([call('/','POST'),call('/','POST')])).map(r=>r.status),[200,200]);assert.equal(writes.length,n);
    pub.name=applicantLabel;
    priv.name=reviewLabel;
    for(const method of ['GET','POST']){
      const res=await call('/',method);
      assert.equal(res.status,200,JSON.stringify(res.body));assert.deepEqual(res.body,configured.body);
      assert.equal(writes.length,n);
    }
    async function expectIdentityHold(){
      const res=await call('/','POST');
      assert.equal(res.status,409,JSON.stringify(res.body));assert.equal(writes.length,n);
      assert.deepEqual((await call('/ids')).body,ids);
    }
    for(const [channel,plain,decorated] of [[pub,'prime-applications',applicantLabel],[priv,'prime-application-review',reviewLabel]]){
      for(const competingName of [plain,decorated]){
        channels.push({...channel,id:next(),name:competingName});
        await expectIdentityHold();channels.pop();
      }
      const boundId=channel.id;
      channel.id=next();
      await expectIdentityHold();
      await db.prepare('UPDATE intro_posts SET channel_id=? WHERE intro_key=?').bind(channel.id,plain).run();
      const wrongBoundRoom=await call('/','POST');
      assert.equal(wrongBoundRoom.status,409);assert.equal(writes.length,n);
      await db.prepare('UPDATE intro_posts SET channel_id=? WHERE intro_key=?').bind(boundId,plain).run();
      channel.id=boundId;
      channel.name='📎'+plain;
      await expectIdentityHold();channel.name=decorated;
    }
    const original=priv.permission_overwrites;
    const rejected=async (rows,reason)=>{
      priv.permission_overwrites=rows;
      try {
        const res=await call('/','POST');
        assert.equal(res.status,409);assert.ok(res.body.error.includes(reason),res.body.error);
        assert.equal(writes.length,n);
      } finally { priv.permission_overwrites=original; }
    };
    const change=(id,values)=>original.map(r=>r.id===id?{...r,...values}:r);
    await rejected(change(muted,{allow:'1024'}),'Muted overwrite grants a permission');
    await rejected(change(quarantine,{allow:'2048'}),'Quarantine overwrite grants a permission');
    await rejected(change(muted,{deny:'0'}),'Muted overwrite has no restriction');
    for(const deny of ['-1','00','1.0','18446744073709551616',1]) await rejected(change(muted,{deny}),'malformed permission overwrite');
    await rejected(change(quarantine,{type:1}),'unexpected member-specific');
    await rejected([...original,restricted[1]],'duplicate permission overwrite');
    for(const allow of ['0','1024'])
      await rejected([...original,{id:'300000000000000008',type:0,allow,deny:'2048'}],'unexpected role overwrite for 300000000000000008');
    await rejected(change(guild,{allow:'1024'}),'required permissions changed for @everyone');
    await rejected(original.filter(r=>r.id!==bot),'missing required permissions for the bot');
    liveRoles.pop();
    await rejected(original,'unexpected role overwrite for '+quarantine);
    liveRoles.push(quarantine);
    const reviewPin=configured.body.review.messageId;
    messages.get(reviewPin).pinned=false;
    afterPin=cid=>{assert.equal(cid,ids.review);priv.name='📎prime-application-review';};
    const renamedAfterPin=await call('/','POST');
    assert.equal(renamedAfterPin.status,409,JSON.stringify(renamedAfterPin.body));
    assert.deepEqual(writes.slice(n),['PUT /channels/'+ids.review+'/messages/pins/'+reviewPin]);
    assert.deepEqual((await call('/ids')).body,ids);
    afterPin=undefined;priv.name=reviewLabel;
    assert.deepEqual((await call('/','POST')).body,configured.body);
    channels.splice(3);channels[0].type=0;messages.clear();await db.prepare('DELETE FROM intro_posts').run();
    const before=providerCalls;
    assert.equal((await call('/','POST')).status,200);
    assert.equal(providerCalls-before,15);
    console.log('Workerd/D1 passed: preview, Community and custody guards, lost-reply recovery, original IDs and pins after approved emoji renames, rejection of unbound or ambiguous names and post-pin drift, exact intake and review permissions, injected moderation restrictions, and repeat setup. Fresh configuration used 15 Discord requests.');
  } finally {await mf.dispose();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
