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
(async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'olympus-raid-log-'));
  try{
    const bundle=await build({entryPoints:[path.join(__dirname,'raid_log410_runtime.mjs')],absWorkingDir:root,
      bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],
      tsconfig:path.join(root,'tsconfig.json'),plugins:[enrollment],logLevel:'silent'});
    const outbound=[];
    const mf=new Miniflare(convertV4MiniflareOptions({rootPath:temp,script:bundle.outputFiles[0].text,modules:true,
      compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],host:'127.0.0.1',port:0,cf:false,
      telemetry:{enabled:false},log:new Log(LogLevel.WARN),logRequests:false,unsafeRegisterWorker:false,
      unsafeLocalExplorer:false,unsafeObservability:false,d1Databases:{DB:'raid-history'},
      resourceTmpPath:path.join(temp,'tmp'),resourcePersistencePath:path.join(temp,'persist'),
      isolatedResourcePersistencePath:path.join(temp,'isolated'),outboundService:async request=>{
        outbound.push(request.method);
        return new Response(null,{status:403});
      }}));
    try{
      const response=await mf.dispatchFetch('https://fixture.example/',{method:'POST',body:JSON.stringify(packets())});
      const result=await response.json();
      for(const name of result.checks)console.log('PASS',name);
      assert.equal(response.status,200,result.error);
      assert.deepEqual(outbound,[]);
      console.log('PASS',result.checks.length,'raid history checks without external traffic');
    }finally{await mf.dispose();}
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
