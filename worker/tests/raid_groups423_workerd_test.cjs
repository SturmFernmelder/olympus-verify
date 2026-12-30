'use strict';
// Only private interaction replies and the one local OAuth login can leave
// this synthetic Worker. Even one attempt at a channel write fails the run.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {buildSync} = require('esbuild');
const {Miniflare, convertV4MiniflareOptions, Log, LogLevel} = require('miniflare');
const discord = require('./raid_move416_provider.cjs')();
const replies = new Map(), unexpected = [];
async function outboundService(request) {
  const u = new URL(request.url), p = u.pathname.replace(/^\/api\/v10/, '');
  if (u.origin !== 'https://discord.com') {
    unexpected.push(request.method);
    return new Response(null, {status:403});
  }
  if (request.method === 'POST' && p === '/oauth2/token') {
    assert.equal((await request.formData()).get('code'), 'fixture-groups-423');
    return Response.json({access_token:'fixture-423-local'});
  }
  if (request.method === 'GET') {
    if (p.startsWith('/__fixture/reply/')) return Response.json(replies.get(p.split('/').at(-1)) ?? null);
    if (request.headers.get('Authorization') === 'Bearer fixture-423-local') {
      if (p === '/users/@me') return Response.json({id:'800000000000000761',username:'Organizer',global_name:null,avatar:null});
      if (p === '/users/@me/guilds/236932545793490944/member') return Response.json({pending:false,roles:['1552077551839617104']});
    }
    if (p === '/guilds/1578862258392408185/members/800000000000000762')
      return Response.json({user:{id:'800000000000000762',username:'Leader',bot:false},roles:['1578862258501460034'],pending:false});
    return discord(request,p);
  }
  const m = /^\/webhooks\/1550176895671341076\/fixture-groups-423-(\d+)\/messages\/@original$/.exec(p);
  if (m && request.method === 'PATCH') {
    const reply = await request.json();
    assert.ok(!replies.has(m[1]));
    assert.deepEqual(reply.allowed_mentions, {parse:[]});
    assert.ok(reply.components.length <= 5);
    for (const row of reply.components) {
      assert.ok(row.components.length > 0 && row.components.length <= 5);
      for (const c of row.components) {
        assert.ok(!c.custom_id || c.custom_id.length <= 100);
        if (c.type === 3) {
          assert.equal(row.components.length,1);
          assert.ok(c.options.length > 0 && c.options.length <= 25);
          for (const o of c.options) assert.ok(o.value.length <= 100 && o.label.length <= 100 && (o.description?.length ?? 0) <= 100);
        }
      }
    }
    replies.set(m[1],reply);
    return new Response(null,{status:204});
  }
  unexpected.push(request.method);
  return new Response(null, {status:403});
}

(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(),'olympus-groups-423-'));
  const script = buildSync({entryPoints:[path.join(__dirname,'raid_groups423_fixture.mjs')],bundle:true,
    write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],logLevel:'silent'}).outputFiles[0].text;
  const mf = new Miniflare(convertV4MiniflareOptions({
    rootPath:out,script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.WARN),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,resourceTmpPath:path.join(out,'tmp'),
    resourcePersistencePath:path.join(out,'persist'),isolatedResourcePersistencePath:path.join(out,'isolated'),
    d1Databases:['DB'],outboundService
  }));
  try {
    const response = await mf.dispatchFetch('https://fixture.test/'), body = await response.text();
    assert.equal(response.status,200,body.slice(0,1900));
    const result = JSON.parse(body);
    assert.equal(result.calls,replies.size);
    assert.deepEqual(unexpected,[]);
    for (const label of result.checks) console.log('PASS', label);
    console.log('PASS only private interaction replies, no outbound posts or mentions');
  } finally { await mf.dispose(); }
})().catch(e => { console.error(e); process.exitCode=1; });
