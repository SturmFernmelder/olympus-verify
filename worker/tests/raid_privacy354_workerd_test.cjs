'use strict';
// Real Workerd, current D1 schema and clock. Every off-box call is intercepted.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {buildSync} = require('esbuild');
const {Miniflare, convertV4MiniflareOptions, Log, LogLevel} = require('miniflare');
(async () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'olympus-raid-privacy-'));
  const script = buildSync({
    entryPoints: [path.join(__dirname, 'raid_privacy354_fixture.mjs')], bundle: true, write: false,
    format: 'esm', platform: 'browser', target: 'es2022', external: ['node:async_hooks'], logLevel: 'silent',
  }).outputFiles[0].text;
  const refused = [];
  const mf = new Miniflare(convertV4MiniflareOptions({
    rootPath: out, script, modules: true, compatibilityDate: '2026-09-01', compatibilityFlags: ['nodejs_compat'],
    cf: false, host: '127.0.0.1', port: 0, logRequests: false, log: new Log(LogLevel.NONE), telemetry: {enabled:false},
    unsafeRegisterWorker: false, unsafeLocalExplorer: false, unsafeObservability: false,
    resourceTmpPath: path.join(out, 'tmp'), resourcePersistencePath: path.join(out, 'persist'),
    isolatedResourcePersistencePath: path.join(out, 'isolated'), d1Databases: ['DB'],
    outboundService: async request => {
      refused.push(request.method);
      return new Response(null, {status:403});
    },
  }));
  try {
    const response = await mf.dispatchFetch('https://fixture.test/');
    const body = await response.text();
    assert.equal(response.status, 200, body.slice(0, 2000));
    const passed = JSON.parse(body);
    passed.forEach(label => console.log('PASS', label));
    assert.deepEqual(refused, [], 'Unexpected HTTP intercepted');
    console.log(passed.length, 'raid privacy checks passed in Workerd/D1');
  } finally {await mf.dispose();}
})().catch(error => {console.error(error); process.exitCode = 1;});
