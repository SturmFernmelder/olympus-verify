import {readCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {raidFeed348} from '../src/raid-feeds348';
import {clearSettingsAttribution348,raidFeedRows348} from '../src/raid-feeds-data348';
import {SITE_STATE_SQL,settingsFrom} from '../src/site-data';
import {RULESET_SETTINGS_KEYS} from '../src/ruleset-profile';

const held=async f=>{try{await f();return false;}catch{return true;}};
const provider=async mode=>(await fetch('https://discord.com/__fixture/resources343',
  {method:'POST',body:JSON.stringify({mode})})).json();
export async function checkFeeds348(env,check,o,r,feedFetch){
  const db=env.DB,now=Math.floor(Date.now()/1000),id=n=>('feed348'+n).padEnd(22,'x');
  const start=n=>now+770000+n*900,site='https://'+env.SITE_HOST,api=site+'/api/raid-rsvps';
  const key="key GLOB 'raid-tools343:feed348:*'",job='348c'.repeat(8);
  const access=(url,init)=>raidFeed348(new Request(url,init),env);
  const auth=v=>({headers:{Authorization:'Bearer '+v}});
  const read=v=>access(api,auth(v));
  const projected=()=>db.prepare(raidFeedRows348).bind(r.id).first();
  const stored=()=>db.prepare('SELECT key,value FROM site_settings WHERE updated_by=? AND '+key).bind(r.id).all();
  const events=Array.from({length:7},(_,n)=>db.prepare(`INSERT INTO community_events(id,op_id,title,details,
    starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until,status)
    VALUES(?1,?2,'Private title','Private notes',?3,15,?3+900,?4,?5,?5,?3+86400,?6)`)
    .bind(id(n),n===2?'team316:secret348':id(n),start(n),o.id,now,n===3?'cancelled':'scheduled'));
  const replies=events.map((_,n)=>db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at)
    VALUES(?1,?2,?3,?4,?5)`).bind(id(n),n===4?o.id:r.id,n===5?'no':n===1?'tentative':'yes',start(n)-(n===6?60:0),now));
  try{
    await provider('reset');
    await db.batch([...events,...replies]);
    const [e]=await readCalendar219(env,r,id(0));
    const run=(v='view',a=r)=>operations343(env,a,e,'feeds',v,{});
    const preview=async v=>(await run(v)).actions[0].value;
    const commit=async v=>run(await preview(v));
    const server=(v,actor=o)=>operations343(env,actor,e,'serverapi',v,{});
    const confirm=async v=>server((await server(v)).actions[0].value);
    const first=(await server('refresh')).actions[0].value;
    check('server key management requires a live organizer and explicit confirmation',
      await held(()=>server('view',r))&&await held(()=>server(first,r))&&!(await server('view')).copy);
    const privileged=(await server(first)).copy,serverRead=await read(privileged);
    const data355=await serverRead.json();
    check('server projection exposes aggregate metadata, with no team dates, titles, accounts or secret retrieval',
      /^sf_[\w-]{43}$/.test(privileged)&&serverRead.status===200&&data355.raids.some(d=>d.revision===1&&
        d.accepted===0&&d.bench===0&&Date.parse(d.startUtc)===start(4)*1000&&Date.parse(d.signupClosesUtc)===start(4)*1000)&&
      !data355.raids.some(d=>Date.parse(d.startUtc)===start(2)*1000)&&
      ![o.id,r.id,'Private',privileged].some(v=>JSON.stringify(data355).includes(v))&&
      !JSON.stringify(await server('view')).includes(privileged)&&await held(()=>server(first)));
    const planning=(await confirm('client')).copy;
    const brief=await (await read(planning)).json();
    check('organizer client grants are opt-in and aggregate only, with distinct keys',
      !data355.format&&brief.format==='olympus-planning-v1'&&brief.scope==='server'&&
      brief.raids.some(d=>Date.parse(d.startUtc)===start(4)*1000&&d.yes===1&&d.acceptedByRole.tank===0)&&
      ![o.id,r.id,'Private',planning].some(v=>JSON.stringify(brief).includes(v)));
    const fresh=(await confirm('refresh')).copy;
    check('rotating back to standard invalidates the extended key',(await read(planning)).status===404);
    const ownProjection=JSON.stringify(await db.prepare(raidFeedRows348).bind(o.id).first());
    check('server refresh revokes previous bearer, rejects query keys and coexists with personal keys',
      (await read(privileged)).status===404&&(await read(fresh)).status===200&&(await access(api+'?key='+fresh)).status===404&&
      !JSON.stringify(await run('view',o)).includes(fresh)&&
      ownProjection.includes('server')&&!ownProjection.includes(fresh));
    const admins=env.SITE_ADMINS;env.SITE_ADMINS='';
    const suspended=(await read(fresh)).status;
    env.SITE_ADMINS=admins;
    await confirm('revoke');
    check('organizer permission loss and explicit revocation deny further reads',suspended===404&&(await read(fresh)).status===404);
    const create=await preview('issue:ics');
    check('private feed requires an explicit, original actor confirmation and keeps previews side-effect free',
      create.length<=100&&await held(()=>run(create,o))&&await held(()=>run(create.replace('ics','api')))&&!await projected());
    const all=(await commit('schedule:api')).copy,allDates=(await (await read(all)).json()).raids;
    const allWhen=allDates.map(d=>Date.parse(d.startUtc)/1000);
    check('guild time feed includes unsigned dates but never team or cancelled dates',allWhen.includes(start(4))&&!allWhen.includes(start(2))&&!allWhen.includes(start(3))&&allDates.every(d=>d.rsvp==='scheduled')&&!JSON.stringify(allDates).includes('Private'));
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())")
      .bind('raid-tools343:advanced355:'+id(0),JSON.stringify({starts:start(0),revision:1,retain:start(0),options:{alarms:[23],trigger:'yes'}})).run();
    const dynamic=(await commit('dynamic:ics')).copy,adaptive=await (await access(dynamic)).text();
    check('adaptive personal calendar follows raid choices privately and never exposes role data',
      adaptive.includes('TRIGGER:-PT23M')&&!adaptive.includes('advanced355')&&!adaptive.includes(r.id)&&await held(()=>run('dynamic:api')));
    const alarm=(await commit('alarm:ics')).copy,alertText=await (await access(alarm)).text();
    check('private calendar contains three opt-in alarms per response and no Discord alerts',(alertText.match(/BEGIN:VALARM/g)||[]).length===6&&alertText.includes('TRIGGER:-PT1440M')&&await held(()=>run('alarm:api')));
    check('different scope invalidates an earlier empty-slot preview',await held(()=>run(create)));
    const client=(await commit('client:api')).copy, proposals=await (await read(client)).json();
    const unsigned=proposals.raids.find(d=>Date.parse(d.startUtc)===start(4)*1000);
    check('a personal client can only prepare unsigned first replies and never sees another member or a team date',
      unsigned?.proposal?.choice===null&&unsigned.response===null&&proposals.choices.includes('tank')&&
      proposals.raids.some(d=>Date.parse(d.startUtc)===start(5)*1000&&d.response==='no'&&!d.needsReconfirmation)&&
      proposals.raids.some(d=>Date.parse(d.startUtc)===start(6)*1000&&d.needsReconfirmation)&&
      !proposals.raids.some(d=>[start(2),start(3)].includes(Date.parse(d.startUtc)/1000))&&
      !proposals.raids.some(d=>[start(0),start(1),start(5),start(6)].includes(Date.parse(d.startUtc)/1000)&&d.proposal)&&
      ![o.id,r.id,'Private',client].some(v=>JSON.stringify(proposals).includes(v)));
    const [offer]=await readCalendar219(env,r,id(4));
    const proposal=JSON.stringify({...unsigned.proposal,choice:'tank'});
    check('client file round-trips through signed-in review without writing a reply',
      (await operations343(env,r,offer,'exchange','form',{file:proposal})).actions[0].label.includes('tank')&&
      await held(()=>operations343(env,r,e,'exchange','form',{file:proposal}))&&
      !await db.prepare('SELECT 1 FROM community_event_signups WHERE discord_id=? AND event_id=?').bind(r.id,id(4)).first());
    const itinerary=(await commit('client:ics')).copy;
    const cal403=await (await access(itinerary)).text();
    check('itinerary is a separate private calendar, without actor strings or unconfirmed dates',
      cal403.includes('SUMMARY:Olympus raid (Yes)')&&!cal403.includes('Scheduled')&&!cal403.includes('Private title'));
    const url=(await commit('issue:ics')).copy,calendarKey=new URL(url).searchParams.get('key');
    const apiKey=(await commit('issue:api')).copy;
    check('personal key rotation revokes both previous scopes',(await read(all)).status===404&&(await access(alarm)).status===404);
    const status=JSON.stringify(await run()),persisted=JSON.stringify((await stored()).results);
    const own=JSON.stringify(await projected());
    // Exercise the real settings query while personal keys exist. Shadow the
    // table only for the all-switches fixture so no live fixture settings change.
    const wanted=[...Object.keys(settingsFrom(env,[])).filter(k=>k!=='reservedQueueOnSite'),...RULESET_SETTINGS_KEYS];
    const candidates=[...wanted,'reservedQueueOnSite','raid-tools343:prefs348:actor','raid-tools343:feed348:ics:digest',
      'newsWebhook:private','federation330:member','nickname233:member','forever:membership','unknown:private'];
    const [ordinary,fixture]=await db.batch([
      db.prepare(SITE_STATE_SQL),
      db.prepare("WITH site_settings(key,value) AS (SELECT value,'test' FROM json_each(?1)) "+SITE_STATE_SQL).bind(JSON.stringify(candidates))
    ]);
    check('ordinary site loads read only stored switches and game identity while private keys exist',
      ordinary.results.every(row=>wanted.includes(row.key))&&fixture.results.length===wanted.length&&
      wanted.every(k=>fixture.results.some(row=>row.key===k)));
    check('read keys are high entropy, shown once, persisted only as digests, excluded from subject copy',
      [apiKey,calendarKey].every(s=>/^[\w-]{43}$/.test(s)&&![own,status,persisted].some(t=>t.includes(s)))&&
      apiKey!==calendarKey&&own.includes('ics')&&own.includes('api')&&!/proof|feed348:/.test(own)&&
      !status.includes('digest')&&await held(()=>run(create)));
    const ics=await access(url),json=await read(apiKey);
    check('valid subscriptions return private uncacheable data without CORS, redirects or browser cookies',
      ics.status===200&&json.status===200&&ics.headers.get('content-type').startsWith('text/calendar')&&
      [ics,json].every(x=>x.headers.get('cache-control').includes('no-store')&&x.headers.get('referrer-policy')==='no-referrer'&&
        !['set-cookie','location','access-control-allow-origin'].some(k=>x.headers.has(k))));
    if(ics.status!==200||json.status!==200)throw Error('feed fixture HTTP '+ics.status+' / '+json.status);
    const cal=await ics.text(),data=await json.json();
    const selected=data.raids.filter(d=>Date.parse(d.startUtc)/1000>=start(0)&&Date.parse(d.startUtc)/1000<=start(6));
    check('calendar and API expose only own current affirmative guild dates without private charter, moved, cancelled, withdrawn or other signups',
      selected.length===2&&selected[0].rsvp==='yes'&&selected[1].rsvp==='tentative'&&
      selected.every(d=>cal.includes('UID:'+d.uid+'@olympus\r\n'))&&
      ![r.id,o.id,id(0),id(1),'Private title','Private notes',apiKey,calendarKey].some(s=>cal.includes(s)||JSON.stringify(data).includes(s))&&
      cal.endsWith('END:VCALENDAR\r\n')&&cal.split('\r\n').every(line=>line.length<=75));
    const served=await feedFetch(new Request(url),env);
    const servedApi=await feedFetch(new Request(api,auth(apiKey)),env);
    check('original Worker admits exact private subscription and API routes without cookies',
      served.status===200&&(await served.text())===cal&&servedApi.status===200&&JSON.stringify(await servedApi.json())===JSON.stringify(data));
    const encoded=url.replace('.ics','%2Eics');
    for(const alt of [url.replace(env.SITE_HOST,'old.example'),url.replace(env.SITE_HOST,'verify.example'),
       url.replace('.ics?','.ics/?'),encoded,encoded.replace(env.SITE_HOST,'old.example'),url.replace('https:','http:')]){
      const denied=await feedFetch(new Request(alt),env);
      check('Worker refuses alias, encoded or trailing private calendar paths without forwarding the key',
        denied.status===404&&!denied.headers.has('location')&&!(await denied.text()).includes(calendarKey));
    }
    for(const [target,init] of [[api,auth(calendarKey)],[url.replace(calendarKey,apiKey)], [url+'&extra=1'],
      [url,auth(apiKey)],[api+'?key='+apiKey],[api],[url.replace('https:','http:')],[url.replace(env.SITE_HOST,'old.example')],[url,{method:'POST'}]]){
      const denied=await access(target,init);
      check('invalid scope, transport or query cannot read either feed',denied.status===404&&!(await denied.text()));
    }
    await provider('left');
    check('left source server blocks private feed and issuance', (await read(apiKey)).status===404&&await held(()=>commit('issue:api')));
    await provider('wickRecipient');
    check('Forever quarantine holds feeds even if the source guild still approves', (await access(url)).status===404);
    await provider('limited');
    check('Discord rate limits cannot release data or log detail', (await read(apiKey)).status===503);
    await provider('reset');
    await db.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
      original_session_version,original_session_expires,state,created_at,retain_until) VALUES(?1,?2,?3,?4,1,?5+600,'waiting_role',?5,?5+31622400)`)
      .bind(job,r.id,'a'.repeat(32),'b'.repeat(64),now).run();
    check('pending privacy job suspends a still-current private key', (await read(apiKey)).status===404);
    await db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?1').bind(job).run();
    await db.prepare('UPDATE site_users SET session_version=session_version+1 WHERE discord_id=?1').bind(r.id).run();
    check('a logout version change invalidates both keys without an event selection', (await access(url)).status===404&&(await read(apiKey)).status===404);
    await db.prepare('UPDATE site_users SET session_version=?2 WHERE discord_id=?1').bind(r.id,r.version).run();
    const rotate=await preview('issue:api'),next=(await run(rotate)).copy;
    check('rotation rejects replay and disables the old key independently of the calendar',
      await held(()=>run(rotate))&&(await read(apiKey)).status===404&&(await read(next)).status===200&&(await access(url)).status===200);
    await commit('revoke:ics');
    check('revocation leaves no download and cannot replay the original issuance even after a slot is vacated',
      (await access(url)).status===404&&await held(()=>run(create))&&(await read(next)).status===200);
    const after=await stored();
    const rev=after.results.find(v=>v.key.includes(':api:'));
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.retain',unixepoch()-1) WHERE key=?").bind(rev.key).run();
    check('expiry prevents access and is surfaced in key status',(await read(next)).status===404&&JSON.stringify(await run()).includes('expired'));
    await db.prepare('UPDATE site_settings SET value=? WHERE key=?').bind(rev.value,rev.key).run();
    await db.prepare("INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES('raid-tools343:prefs348:fixture','{}',unixepoch(),?)").bind(r.id).run();
    await clearSettingsAttribution348(env,r.id).run();
    check('erasure destroys capabilities and preferences and leaves only anonymous expiring tombstones',
      !await projected()&&(await read(next)).status===404&&
      !await db.prepare("SELECT 1 FROM site_settings WHERE key IN (?1,?2,'raid-tools343:prefs348:fixture')").bind(...after.results.map(x=>x.key)).first()&&
      (await db.prepare("SELECT COUNT(*) n FROM site_settings WHERE key GLOB 'raid-tools343:cleared348:*' AND updated_by IS NULL AND value='{\u0022retain\u0022:0}'").first('n'))>=3);
  }finally{
    await provider('off');
    await db.batch([
      db.prepare("DELETE FROM site_settings WHERE key=?1 OR (key GLOB 'raid-tools343:feed348:server:*' AND updated_by=?2)").bind('raid-tools343:advanced355:'+id(0),o.id),
      db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?1').bind(job),
      db.prepare('UPDATE site_users SET session_version=?2 WHERE discord_id=?1').bind(r.id,r.version),
      db.prepare("DELETE FROM site_settings WHERE key GLOB 'raid-tools343:cleared348:*' OR key='raid-tools343:prefs348:fixture' OR ("+key+" AND updated_by=?)").bind(r.id),
      db.prepare("DELETE FROM community_event_signups WHERE event_id GLOB 'feed348*'"),
      db.prepare("DELETE FROM community_events WHERE id GLOB 'feed348*'")
    ]);
  }
}
