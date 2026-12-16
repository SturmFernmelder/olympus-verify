'use strict';
// Exercise the actual ICU database used by Workerd. No network or system zone assumptions.
const assert = require('node:assert/strict');
const {buildSync} = require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel} = require('miniflare');

const cases = [
  ['2027-01-02 8:00 PM','America/Chicago',['2027-01-03T02:00']],
  ['2027-07-02 20:00','America/Chicago',['2027-07-03T01:00']],
  ['2027-03-14 02:15','America/Chicago',[]],
  ['2027-11-07 1:30 am','America/Chicago',['2027-11-07T06:30','2027-11-07T07:30']],
  ['2027-10-31 02:30','Europe/Berlin',['2027-10-31T00:30','2027-10-31T01:30']],
  ['2027-04-04 01:45','Australia/Lord_Howe',['2027-04-03T14:45','2027-04-03T15:15']],
  ['2027-10-03 02:15','Australia/Lord_Howe',[]],
  ['2011-12-30 12:00','Pacific/Apia',[]],
  ['2028-02-29 12:00 AM','Asia/Kathmandu',['2028-02-28T18:15']],
  ['2027-01-01 12:00 PM','Pacific/Kiritimati',['2026-12-31T22:00']],
  ['2027-01-01 00:00','America/St_Johns',['2027-01-01T03:30']],
  ['2027-01-01 00:00','Etc/GMT+12',['2027-01-01T12:00']],
  ['2027-01-01 00:00','UTC',['2027-01-01T00:00']],
];
const invalid = [
  ...['2027-02-29 18:00','2027-04-31 18:00','2027-13-13 15:00','2027-12-01 24:00',
    '2027-12-01 00:45 PM','2027-12-01 13:20 AM','2027-12-01 13:60','2027-12-01 13:20Z',
    '2027-12-01 13:00 -08:00',null,' '.repeat(1000)].map(input => [input,'UTC']),
  ...['Australia/Fiction','+01:00','-05:00','','UTC\n',null].map(zone => ['2027-07-02 20:00',zone]),
];
const queries = ['','cHiCaGo','New York','US/Central','são paulo','Kolkata','Kyiv','America/Argentina/Buenos_Aires',
  'America','Not_a_country','*'.repeat(101),'UTC+14'];
const contents = `
  import {zoneList380,findZones380,localChoices380,localLabel380} from '../src/raid-zones380';
  export default { async fetch(request) {
    const {cases,invalid,queries} = await request.json();
    const zones = zoneList380();
    const ts = Date.UTC(2027,0,15,18,30)/1000;
    const bad = zones.filter(zone => !localChoices380(localLabel380(ts,zone),zone).includes(ts));
    const missing = Intl.supportedValuesOf('timeZone').filter(zone => !zones.includes(zone));
    const choices = cases.map(([input,zone]) => {
      const times = localChoices380(input,zone);
      return [times,times.map(at => localLabel380(at,zone))];
    });
    const accepted = invalid.filter(([input,zone]) => {
      try { localChoices380(input,zone); return true; } catch { return false; }
    });
    return Response.json({zones,bad,missing,choices,accepted,results:queries.map(findZones380)});
  }};
`;
(async () => {
  const script = buildSync({stdin:{contents,resolveDir:__dirname},bundle:true,format:'esm',target:'es2022',
    write:false,platform:'browser',logLevel:'silent'}).outputFiles[0].text;
  const mf = new Miniflare(convertV4MiniflareOptions({
    script,modules:true,compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat','global_fetch_strictly_public'],
    cf:false,host:'127.0.0.1',port:0,logRequests:false,log:new Log(LogLevel.NONE),telemetry:{enabled:false},
    unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,
    outboundService:async () => new Response(null,{status:403}),
  }));
  try {
    const response = await mf.dispatchFetch('https://zones.test/',{method:'POST',body:JSON.stringify({cases,invalid,queries})});
    const body = await response.text();
    assert.equal(response.status,200,body.slice(0,1000));
    const {zones,bad,missing,choices,accepted,results} = JSON.parse(body);
    assert.ok(zones.length>400 && zones.includes('UTC'));
    assert.equal(new Set(zones).size,zones.length);
    assert.deepEqual(missing,[]);
    assert.deepEqual(bad,[]);
    for (const [i,[input,zone,expected]] of cases.entries()) {
      const [times,labels] = choices[i];
      assert.deepEqual(times,expected.map(iso => Date.parse(iso+':00Z')/1000),zone+' '+input);
      if (labels.length===2) assert.equal(labels[0],labels[1]);
      for (const label of labels) assert.match(label,/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    }
    assert.deepEqual(accepted,[]);
    assert.deepEqual(results[0],zones);
    const canonical = zone => new Intl.DateTimeFormat('en-US',{timeZone:zone}).resolvedOptions().timeZone;
    ['America/Chicago','America/New_York','America/Chicago','America/Sao_Paulo','Asia/Kolkata','Europe/Kyiv',
      'America/Argentina/Buenos_Aires'].forEach((zone,i) => assert.ok(results[i+1].includes(canonical(zone)),queries[i+1]));
    assert.ok(results[8].length>25);
    assert.deepEqual(results[9],[]);
    assert.deepEqual(results[10],[]);
    assert.equal(results[11][0],'Etc/GMT-14');
    console.log('PASS Workerd raid clock:',zones.length,'zones round-tripped,',cases.length,'time cases,',
      invalid.length,'invalid inputs rejected,',queries.length,'searches');
  } finally { await mf.dispose(); }
})().catch(error => {console.error(error);process.exitCode=1;});
