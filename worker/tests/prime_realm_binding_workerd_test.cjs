'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {build} = require('esbuild');
const {Miniflare,Log,LogLevel,convertV4MiniflareOptions} = require('miniflare');

(async () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'prime-realm-'));
  const root = path.resolve(__dirname,'..');
  const fixtureHash = createHash('sha256').update('prime-guild-master|1|Player-9999-00000001').digest('hex');
  // Only the independently provisioned enrollment is a fixture. The handler, rank policy, auth,
  // database, clocks and overlap checks execute from their production modules.
  const fixtureEnrollment = {name:'fixture-enrollment',setup(plugin) {
    plugin.onResolve({filter:/^\.\/prime-realm-enrollment$/},()=>({path:'enrollment',namespace:'fixture'}));
    plugin.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`export const PRIME_GUILD_MASTER_SHA256 = '${fixtureHash}';`}));
  }};
  try {
    for (const scenario of ['cogm','production','canonical','recorded-live','desktop-scale']) {
      const productionPin=scenario==='production';
      const desktopScale=scenario==='desktop-scale';
      const bundle = await build({entryPoints:[path.join(__dirname,'prime_realm_binding_runtime.mjs')],absWorkingDir:root,
        bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],
        tsconfig:path.join(root,'tsconfig.json'),plugins:productionPin?[]:[fixtureEnrollment],logLevel:'silent'});
      const outbound=[],standingReads=[];
      let cursorMemberAttempts=0, recurringReads=0, desktopReads=0;
      const mf = new Miniflare(convertV4MiniflareOptions({rootPath:temp,script:bundle.outputFiles[0].text,modules:true,
        compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],host:'127.0.0.1',port:0,cf:false,
        telemetry:{enabled:false},log:new Log(LogLevel.WARN),logRequests:false,unsafeRegisterWorker:false,
        unsafeLocalExplorer:false,unsafeObservability:false,d1Databases:{DB:'prime-'+scenario},
        resourceTmpPath:path.join(temp,'tmp'),resourcePersistencePath:path.join(temp,'persist'),
        isolatedResourcePersistencePath:path.join(temp,'isolated'),outboundService:async request=>{
          const url=new URL(request.url),id=url.pathname.split('/').pop();
          const standing=request.headers.get('Authorization')?.match(/^Bot synthetic-member-lookup-(.+)$/)?.[1];
          if(standing) {
            assert.equal(request.method,'GET');
            assert.equal(url.origin,'https://discord.com');
            assert.equal(url.pathname,'/api/v10/guilds/236932545793490944/members/'+id);
            standingReads.push(standing+':'+id.slice(-2));
            switch(standing) {
              case 'desktop-cycle': {
                assert.equal(id,'800000000000000015');
                const status=['absent','ordinary','knight','ordinary'][desktopReads++];
                assert.ok(status,'unscoped or duplicate desktop member lookup');
                if(status==='absent')return Response.json({code:10007},{status:404});
                return Response.json({user:{id},roles:status==='knight'?['1299841745550311535']:[]});
              }
              case 'desktop-kinds':
                assert.match(id,/^80000000000000001[235]$/);
                return Response.json({user:{id},roles:id.endsWith('12')?[]:['1299841745550311535']});
              case 'desktop-rank-race':
                assert.equal(id,'800000000000000015');
                assert.equal((await mf.dispatchFetch('http://fixture.invalid/fixture-demote-veteran/'+scenario)).status,204);
                return Response.json({user:{id},roles:['1299841745550311535']});
              case 'desktop-auth': return Response.json({code:0},{status:401});
              case 'desktop-scale':
                assert.match(id,/^8200000000000000(?:0[1-9]|1[0-5])$/);
                return Response.json({user:{id},roles:[]});
              case 'desktop-limit': return Response.json({retry_after:65},{status:429,headers:{'Retry-After':'65'}});
              case 'desktop-ambiguous': return new Response(null,{status:404});
              case 'desktop-position':
                assert.equal(id,'800000000000000016');
                return Response.json({user:{id},roles:[]});
              case 'desktop-race':
                assert.equal((await mf.dispatchFetch('http://fixture.invalid/fixture-unlink-veteran/'+scenario)).status,204);
                return Response.json({user:{id},roles:['1299841745550311535']});
              case 'recurring': {
                assert.equal(id,'800000000000000015');
                const transitions=['absent','ordinary','knight','knight','ordinary','ordinary'];
                const state=transitions[recurringReads++];
                assert.ok(state,'unexpected additional recurring lookup');
                if(state==='absent')return Response.json({code:10007},{status:404});
                return Response.json({user:{id},roles:state==='knight'?['1299841745550311535']:[]});
              }
              case 'unlink':
              case 'unlink-veteran':
                assert.equal((await mf.dispatchFetch('http://fixture.invalid/fixture-'+standing+'/'+scenario)).status,204);
                return Response.json({code:10007,message:'Unknown Member'},{status:404});
              case 'absent': return Response.json({code:10007,message:'Unknown Member'},{status:404});
              case 'guild404': return Response.json({code:10004},{status:404});
              case 'other404': return Response.json({code:10013},{status:404});
              case 'bare404': return new Response(null,{status:404});
              case 'forbidden': return Response.json({code:10007},{status:403});
              case 'unauthorized': return Response.json({code:10007},{status:401});
              case 'bad-code': return Response.json({code:'10007'},{status:404});
              case 'cursor':
                if(id.endsWith('15')) return Response.json({code:10007},{status:404});
                if(++cursorMemberAttempts===1)return Response.json({retry_after:1},{status:429,headers:{'Retry-After':'1'}});
                return Response.json({user:{id},roles:[]});
              case 'bad-utf8': return new Response(Uint8Array.from([...Buffer.from('{"code":10007,"message":"'),255,34,125]),
                {status:404,headers:{'Content-Type':'application/json'}});
              case 'bad-json': return new Response('{',{status:404,headers:{'Content-Type':'application/json'}});
              case 'oversized': return Response.json({code:10007,message:'x'.repeat(5000)},{status:404});
              case 'html': return new Response('{"code":10007}',{status:404,headers:{'Content-Type':'text/html'}});
              case 'wrong-id': return Response.json({user:{id:'800000000000999999'},roles:[]});
              case 'malformed-roles': return Response.json({user:{id},roles:null});
              case 'unavailable': return new Response(null,{status:503});
              case 'found': return Response.json({user:{id},roles:['1299841745550311535']});
              default: throw Error('unexpected fixture');
            }
          }
          outbound.push(request.method+' '+url.pathname);
          if(request.method==='GET'&&url.hostname==='discord.com'&&['800000000000000012','800000000000000013','800000000000000015','800000000000000016'].includes(id)){
            if(request.headers.get('Authorization')==='Bot synthetic-interrupt-observation'&&id.endsWith('12')){
              assert.equal((await mf.dispatchFetch('http://fixture.invalid/fixture-unlink/'+scenario)).status,204);
            }
            if(request.headers.get('Authorization')==='Bot synthetic-observation-limited'&&id.endsWith('13')){
              return Response.json({retry_after:65},{status:429,headers:{'Retry-After':'65'}});
            }
            if(request.headers.get('Authorization')==='Bot synthetic-advance-roster-during-discord'){
              const advanced=await mf.dispatchFetch('http://fixture.invalid/fixture-advance/'+scenario);
              assert.equal(advanced.status,204);
            }
            const knight=(id.endsWith('13')||id.endsWith('15'))&&request.headers.get('Authorization')!=='Bot synthetic-without-knight';
            return Response.json({user:{id},roles:knight?['1299841745550311535']:[]});
          }
          return new Response(null,{status:503});
        }}));
      try {
        const response=await mf.dispatchFetch('http://fixture.invalid/'+scenario);
        const payload=await response.json();
        assert.equal(response.status,200,JSON.stringify(payload));
        // Count what actually reached the external transport. Any lookup for a pending
        // Initiate or changed rank, or any role mutation, fails this assertion.
        const bulkVeteran=[15,16],attended=[12,13,12,13,15,15,...bulkVeteran,...bulkVeteran,12],background=[12,13,12,13,12,13];
        assert.deepEqual(outbound,productionPin||desktopScale?[]:[12,13,12,12,13,...attended.slice(0,8),15,...attended.slice(8),...background,...bulkVeteran,15,15,15,...(scenario==='cogm'?[15,15]:[])].map(id=>
          'GET /api/v10/guilds/236932545793490944/members/8000000000000000'+id));
        const standingCases=['absent','bare404','guild404','other404','forbidden','unauthorized','bad-code',
          'bad-json','bad-utf8','oversized','html','wrong-id','malformed-roles','unavailable','found','absent'];
        assert.deepEqual(standingReads,productionPin?[]:desktopScale?Array.from({length:15},(_,n)=>'desktop-scale:'+String(n+1).padStart(2,'0')):[...Array(4).fill('desktop-cycle:15'),
          'desktop-kinds:12','desktop-kinds:13','desktop-kinds:15','desktop-rank-race:15',
          'desktop-position:16','desktop-auth:15','desktop-limit:15','desktop-ambiguous:15','desktop-race:15',...standingCases.map(value=>value+':13'),
          'forbidden:12','unlink:13','absent:15','bare404:15','other404:15','cursor:15','cursor:16','cursor:16','unlink-veteran:15',
          ...Array(6).fill('recurring:15')]);
        for (const row of payload.checks)console.log('PASS ['+scenario+'] '+row);
      } finally { await mf.dispose(); }
    }
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
})().catch(error=>{console.error(error);process.exitCode=1;});
