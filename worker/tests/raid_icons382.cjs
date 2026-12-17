'use strict';
// Real Workerd, D1 and checked-in web artwork. All provider calls terminate
// in this local fixture. Only the issuance window uses an injected test clock.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {build}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const classes=['druid','hunter','mage','paladin','priest','rogue','shaman','warlock','warrior'];
const images=new Map(classes.map(cls=>[cls,readFileSync(join(__dirname,'../public/static/wow/class-'+cls+'.png'))]));
const png='data:image/png;base64,';
const endpoint='https://discord.com/api/v10/applications/1550176895671341076/emojis';
const contents=`
  import {raidIcons382,setupRaidIcons382} from '../src/raid-icons382';
  export default {async fetch(request,bindings){
    const {cmd,second,overrides}=await request.json();
    globalThis.testSecond=second;
    const env={DB:bindings.DB,ASSETS:{fetch:(u,o)=>fetch(u,o)},DISCORD_BOT_TOKEN:'local-synthetic-fixture',
      DISCORD_APP_ID:'1550176895671341076',SITE_HOST:'olympus.roachcouncil.com',
      GUILD_ID:'236932545793490944',SITE_GUILD_ID:'236932545793490944',
      FOREVER_RAID_CHANNEL_ID:'1578863624179548270',EVENT_DISCORD_DELIVERY:'on',...overrides};
    if(cmd==='clear'){
      await env.DB.prepare("CREATE TABLE IF NOT EXISTS site_settings(key TEXT PRIMARY KEY,value TEXT,updated_at INTEGER)").run();
      await env.DB.prepare("DELETE FROM site_settings").run();
    }
    if(cmd==='setup')await setupRaidIcons382(env);
    if(cmd==='race')await Promise.all([setupRaidIcons382(env),setupRaidIcons382(env)]);
    if(cmd==='read')return Response.json(await raidIcons382(env));
    return Response.json(await env.DB.prepare('SELECT COUNT(*) n FROM site_settings').first('n'));
  }};
`;

(async()=>{
  const result=await build({stdin:{contents,resolveDir:__dirname},bundle:true,format:'esm',target:'es2022',
    write:false,platform:'browser',external:['node:async_hooks'],logLevel:'silent',plugins:[{
      name:'fixture-clock',setup(b){
        b.onResolve({filter:/^\.\/db$/},arg=>arg.importer.endsWith('raid-icons382.ts')?{path:'clock',namespace:'clock'}:undefined);
        b.onLoad({filter:/.*/,namespace:'clock'},()=>({contents:'export const now=()=>globalThis.testSecond;'}));
      }
    }]});
  let items=[],posts=[],reads=0,assets=0,mode='',unexpected=false;
  const icon=(cls,n)=>({name:'olv_class_'+cls,id:'9000000000000000'+n,animated:false,managed:false,available:true});
  const mf=new Miniflare(convertV4MiniflareOptions({
    script:result.outputFiles[0].text,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,d1Databases:{DB:'icons-382'},
    outboundService:async request=>{
      const cls=classes.find(c=>request.url==='https://olympus.roachcouncil.com/static/wow/class-'+c+'.png');
      if(cls&&request.method==='GET'&&!request.headers.has('authorization')){
        assets++;
        return new Response(mode==='badImage'?'not a png':images.get(cls),{headers:{'Content-Type':'image/png'}});
      }
      if(request.url===endpoint&&request.method==='GET'){
        reads++;
        if(mode==='denied')return new Response(null,{status:403});
        if(mode==='truncated')return Response.json({items:[],has_more:true});
        if(mode==='damaged')return Response.json({items:[{}]});
        if(mode==='rate')return new Response(null,{status:429});
        if(mode==='invalidReadback'&&posts.length)return Response.json({items:[]});
        return Response.json({items},{headers:mode==='exhausted'?{'X-RateLimit-Remaining':'0'}:{}});
      }
      if(request.url===endpoint&&request.method==='POST'){
        const data=await request.json(),key=classes.find(c=>data.name==='olv_class_'+c);
        posts.push(data.name);
        if(!key||Object.keys(data).sort().join(',')!=='image,name'||data.image!==png+images.get(key).toString('base64')){
          unexpected=true;
          return new Response(null,{status:400});
        }
        if(mode==='uncertain')return new Response(null,{status:502});
        const created=icon(key,classes.indexOf(key)+1);
        items.push(created);
        if(mode==='lostAck')return new Response(null,{status:503});
        return Response.json(created,{status:201,headers:mode==='postLimit'?{'X-RateLimit-Remaining':'0'}:{}});
      }
      unexpected=true;
      return new Response(null,{status:403});
    }
  }));
  async function run(cmd,overrides={},second=1797512400){
    const res=await mf.dispatchFetch('https://icons.test/',{method:'POST',body:JSON.stringify({cmd,overrides,second})});
    const body=await res.text();
    assert.equal(res.status,200,body.slice(0,240));
    assert.equal(unexpected,false,'only fixed application inventory, approved images and exact upload bodies');
    return JSON.parse(body);
  }
  async function reset(next=''){
    await run('clear');
    items=[];posts=[];reads=0;assets=0;mode=next;
  }
  try{
    await reset();
    for(const key of ['DISCORD_APP_ID','GUILD_ID','SITE_GUILD_ID','SITE_HOST','FOREVER_RAID_CHANNEL_ID']){
      assert.deepEqual(await run('read',{[key]:'other'}),{});
      assert.equal(await run('setup',{[key]:'other'}),0);
    }
    assert.equal(await run('setup',{EVENT_DISCORD_DELIVERY:'off'}),0);
    for(const sec of [1797465599,1798156800])assert.equal(await run('setup',{},sec),0);
    assert.deepEqual([reads,assets,posts.length],[0,0,0]);
    assert.deepEqual(await run('read'),{});
    assert.deepEqual([reads,assets,posts.length],[1,0,0]);
    for(const problem of ['denied','truncated','damaged','rate','exhausted','badImage']){
      await reset(problem);
      assert.deepEqual(await run('read'),{});
      assert.equal(await run('setup'),0);
      assert.equal(posts.length,0);
    }
    await reset();
    items=[icon('druid',1),icon('druid',2)];
    assert.deepEqual(await run('read'),{});
    assert.equal(await run('setup'),0);
    items=[icon('druid',1),icon('mage',1)];
    assert.deepEqual(await run('read'),{});
    assert.equal(await run('setup'),0);
    items=[{...icon('hunter',2),available:false},{...icon('mage',3),animated:true},{...icon('shaman',7),managed:true}];
    assert.deepEqual(await run('read'),{});
    await reset();
    items=[icon('priest',5)];
    assert.equal((await run('read')).priest,'<:olv_class_priest:90000000000000005>');
    assert.equal(await run('setup'),8);
    assert.equal(posts.length,8);
    assert.equal(posts.includes('olv_class_priest'),false);
    assert.equal((await run('read')).priest,'<:olv_class_priest:90000000000000005>');
    await reset();
    assert.equal(await run('race'),9);
    assert.deepEqual(posts.sort(),classes.map(c=>'olv_class_'+c).sort());
    assert.equal(await run('setup'),9);
    const icons=await run('read',{},1798156801);
    assert.deepEqual(Object.keys(icons).sort(),classes);
    for(const item of items)assert.equal(icons[item.name.slice(10)],'<:'+item.name+':'+item.id+'>');
    items=[];
    assert.equal(await run('setup'),9);
    assert.equal(posts.length,9,'no automatic replacement of a deleted icon');
    for(const failure of ['uncertain','invalidReadback']){
      await reset(failure);
      assert.equal(await run('setup'),1);
      assert.equal(await run('setup'),1);
      assert.equal(posts.length,1);
    }
    for(const failure of ['postLimit','lostAck']){
      await reset(failure);
      assert.equal(await run('setup'),1);
      assert.equal(posts.length,1);
      mode='';
      assert.equal(await run('setup'),9);
      assert.equal(new Set(posts).size,9);
      assert.equal(posts.length,9);
    }
    console.log('PASS Workerd/D1 website icons, application isolation, exact bytes, rollout window, concurrent setup and ambiguous readback.');
  }finally{await mf.dispose();}
})().catch(error=>{console.error(error);process.exitCode=1;});
