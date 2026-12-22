'use strict';
// node tests/raid_log410_workerd_test.cjs. The only alternate source is the
// synthetic GM enrollment. The packet builder is the actual Python Watcher.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {build} = require('esbuild');
const {Miniflare, Log, LogLevel, convertV4MiniflareOptions} = require('miniflare');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const root=path.resolve(__dirname,'..');
const observer='Player-9999-00000001';
const pin=createHash('sha256').update('prime-guild-master|1|'+observer).digest('hex');
const enrollment={name:'synthetic-enrollment',setup(plugin){
  plugin.onResolve({filter:/^\.\/prime-realm-enrollment$/},()=>({path:'gm',namespace:'fixture'}));
  plugin.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`export const PRIME_GUILD_MASTER_SHA256='${pin}';`}));
}};
function packets(){
  const script=`
import json, time
from raid_log_upload410 import signed_body, PATH
from raid_sync411 import signed_sources411
now = int(time.time())
observer, player = 'Player-9999-00000001', 'Player-9999-00000002'
def pull(start, size=20, boss=3337, gm=observer, players=None):
    return dict(start=start, end=start+40, size=size, boss=boss, observer=gm,
                players=players if players is not None else [gm, player])
def packet(*rows, mode='record', at=now):
    return signed_body(list(rows), mode, 'fixture-member-secret', at)
start = now-3600
one = pull(start)
def provider(mode, names=('Winter Healer',), at=now):
    return signed_sources411([(start, 20, list(names))], mode, 'fixture-member-secret', at)

other = 'Player-9999-00000003'
print(json.dumps(dict(path=PATH, record=packet(one), preview=packet(one, mode='preview'),
    wcl=provider('wcl', ('Winter Healer', 'Winter Healer', 'Summer Healer')),
    reviewed=signed_sources411([(1797000000, 20, ['Winter Healer'])], 'reviewed', 'fixture-member-secret', now),
    unmatched=provider('wcl', ('Winter Tank',)), expired=provider('wcl', at=now-360),
    sheet=provider('sheet', at=now-2), corrected=provider('sheet', ('Winter Tank',), now-1),
    upcoming=signed_sources411([(now+86400, 20, ['Winter Healer'])], 'sheet', 'fixture-member-secret', now+1),
    futureReport=signed_sources411([(now+86400, 20, ['Winter Healer'])], 'wcl', 'fixture-member-secret', now+1),
    restored=provider('sheet'), emptySheet=signed_sources411([], 'sheet', 'fixture-member-secret', now),
    invalid=packet(one, pull(start+900, 25)), stale=packet(one, at=now-360),
    old=packet(pull(now-8*86400)), future=packet(pull(now+30)),
    wrong=packet(pull(start, gm=other)), absent=packet(pull(start, players=[other, player])),
    duplicate=packet(pull(start, players=[observer, player, player])),
    unknown=packet(pull(start, players=[observer,other])),
    multiple=packet(one, pull(start, 10, 3483), pull(start, 40, 1084), one))))
`;
  return JSON.parse(execFileSync(process.env.PYTHON||'python',['-B','-c',script],{
    cwd:path.resolve(root,'../watcher'),encoding:'utf8',timeout:30000
  }));
}
// The .413 Worker runs the actual OAuth, guild discovery and fight parsing.
// Fail the first attempt on its second report so a partial result would be visible.
function mockLogs(input,outbound){
  const now=input.record.at,first=input.record.pulls[0][0];
  const codes=['CloudTenRaid0001','CloudTwenty00002'];
  const listing=codes.map((code,i)=>({code,visibility:'public',startTime:(first+(i?0:300)-11)*1000}));
  let attempt=0;
  return async request=>{
    const refuse=()=>{outbound.push('unexpected request');return new Response(null,{status:403});};
    const header=name=>request.headers.get(name);
    if(request.method!=='POST')return refuse();
    if(request.url==='https://www.warcraftlogs.com/oauth/token'){
      if(header('Authorization')!=='Basic '+Buffer.from('synthetic-client:synthetic-secret').toString('base64')||
         header('Content-Type')!=='application/x-www-form-urlencoded'||
         await request.text()!=='grant_type=client_credentials')return refuse();
      outbound.push('token');
      return Response.json({access_token:'mock-access-'+(++attempt)});
    }
    if(request.url!=='https://www.warcraftlogs.com/api/v2/client'||header('Content-Type')!=='application/json'||
       header('Authorization')!=='Bearer mock-access-'+attempt)return refuse();
    const {query,variables:v}=await request.json();
    const data=reportData=>Response.json({data:{reportData}});
    if(query.includes('query Recent(')){
      if(Object.keys(v).sort().join()!=='end,guild,limit,page,start'||v.guild!==836891||v.page!==1||v.limit!==20)return refuse();
      if(v.end<=(now-86400+180)*1000){
        if(v.start<(now-604800)*1000||v.start>=v.end||v.end-v.start>50*3600*1000)return refuse();
        outbound.push('history');
        return data({reports:{current_page:1,has_more_pages:false,data:[]}});
      }
      if(v.end-v.start!==48*3600*1000||Math.abs(v.end-now*1000)>180000)return refuse();
      outbound.push('guild');
      return data({reports:{current_page:1,has_more_pages:false,data:[
        ...listing,{code:'HiddenRaid000003',visibility:'unlisted',startTime:first*1000}
      ]}});
    }
    const index=codes.indexOf(v.code);
    if(!query.includes('query Attendance(')||!query.includes('allowUnlisted: false')||
       Object.keys(v).join()!=='code'||index<0)return refuse();
    outbound.push(index?'twenty':'ten');
    if(attempt===1&&index===1)return Response.json({errors:[{message:'synthetic report failure'}]});
    const report=listing[index];
    return data({report:{...report,endTime:report.startTime+90000,guild:{id:836891},region:{slug:'us'},
      masterData:{actors:[{id:1,type:'Player',server:'Normal-US',name:'Winter-Healer'}]},
      fights:[{encounterID:3337,gameZone:{id:index?2981:3052},difficulty:3,size:index?20:10,
        startTime:11000,endTime:71000,inProgress:false,kill:false,friendlyPlayers:[1]}]}});
  };
}
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-raid-log-'));
  try{
    const bundle=await build({entryPoints:[path.join(__dirname,'raid_log410_runtime.mjs')],absWorkingDir:root,
      bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],
      tsconfig:path.join(root,'tsconfig.json'),plugins:[enrollment],logLevel:'silent'});
    const outbound=[],input=packets();
    const mf=new Miniflare(convertV4MiniflareOptions({rootPath:temp,script:bundle.outputFiles[0].text,modules:true,
      compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],host:'127.0.0.1',port:0,cf:false,
      telemetry:{enabled:false},log:new Log(LogLevel.WARN),logRequests:false,unsafeRegisterWorker:false,
      unsafeLocalExplorer:false,unsafeObservability:false,d1Databases:{DB:'raid-history'},
      resourceTmpPath:path.join(temp,'tmp'),resourcePersistencePath:path.join(temp,'persist'),
      isolatedResourcePersistencePath:path.join(temp,'isolated'),outboundService:mockLogs(input,outbound)}));
    try{
      const response=await mf.dispatchFetch('https://fixture.example/',{method:'POST',body:JSON.stringify(input)});
      const result=await response.json();
      for(const name of result.checks)console.log('PASS',name);
      assert.equal(response.status,200,result.error);
      assert.deepEqual(outbound,[...Array.from({length:3},()=>['token','guild','ten','twenty']).flat(),'token','history']);
      console.log('PASS',result.checks.length,'raid history checks without external traffic');
    }finally{await mf.dispose();}
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
