'use strict';
// One local Workerd process, genuine D1 bindings, synthetic Discord HTTP only.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),cp=require('node:child_process');
const {buildSync}=require('esbuild'),{Miniflare,Log,LogLevel,convertV4MiniflareOptions}=require('miniflare');
const root=path.resolve(__dirname,'..');
const plannerOnly=process.argv.length===4&&process.argv[2]==='--group'&&process.argv[3]==='raidPlanner';
const out=plannerOnly?fs.mkdtempSync(path.join(require('node:os').tmpdir(),'olympus-raid-planner-')):process.argv[2];
const targets=plannerOnly?[]:process.argv.slice(3);
if(!out||!path.isAbsolute(out)||!fs.statSync(out).isDirectory()||targets.some(x=>!['lease','treasury','reconciliation'].includes(x))||new Set(targets).size!==targets.length)throw Error('invalid_runtime_arguments');
const kinds=plannerOnly?['raidPlanner']:['baseline',...targets],calls=[],handoffs=[],present=new Set(),blocked='800000000000000103';
if(plannerOnly)console.log('RAID_PLANNER_OUTPUT '+out);
const canonicalGuild='236932545793490944',canonicalSubject='800000000000000399',canonicalGM='1554261979684933742',canonicalBot='800000000000000002',canonicalBotRole='888888888888888888';
const liveMember='800000000000000400',liveOfficer='800000000000000401',liveAlt='800000000000000402',canonicalMember='1552077551839617104',canonicalOfficer='1554262223038324840';
const canonicalPresent=new Map([canonicalSubject,liveMember,liveOfficer,liveAlt].map(id=>[id,new Set()]));
const canonicalAllowedGrants=new Map([[canonicalSubject,canonicalGM],[liveMember,canonicalMember],[liveOfficer,canonicalOfficer]]);
const departureMessages=[],departureDeletes=[];
const directoryViewer='800000000000000781',directoryTarget='800000000000000782',directoryReplay='800000000000000783',directoryOfficer='800000000000000789';
const raidOrganizer='800000000000000761',raidAttendee='800000000000000762',raidOwner='472099715253796864';
const raidNotice330=require('../tests/raid_notice_provider330.cjs')();
const announcement375=require('../tests/raid_announcement_provider375.cjs')();
const forum342=require('../tests/raid_forum_provider342.cjs')();
const import343=require('../tests/raid_import343_provider.cjs')();
const archive349=require('../tests/raid_archive349_provider.cjs')();
const native349=require('../tests/raid_native349_provider.cjs')();
const board343=require('../tests/raid_board343_provider.cjs')();
const brand348=require('../tests/raid_brand348_provider.cjs')();
const hooks348=require('../tests/raid_webhooks348_provider.cjs')();
const raidResources343=require('../tests/raid_resources343_provider.cjs')();
const raidGroups356=require('../tests/raid_groups356_provider.cjs')();
const raidInvite395=require('../tests/raid_invites395_provider.cjs')();
const raidDivision394=require('../tests/raid_division394_provider.cjs')();
const raidCutover330=require('../tests/raid_cutover_provider330.cjs')();
const availability331=require('../tests/raid_availability_provider331.cjs')();
const teamAccounts=['800000000000000861','800000000000000862','800000000000000863','800000000000000864'];
const oauthFixtures=new Map([
  ...teamAccounts.map((id,i)=>['raid-team-test-'+i,{id,token:'raid-team-token-'+i,username:'raid_team_'+i,roles:[]}]),
  ['directory-test-only',{id:directoryViewer,token:'directory-profile-test-only',username:'directory_test',roles:[directoryOfficer]}],
  ['raid-organizer-test-only',{id:raidOrganizer,token:'raid-organizer-token',username:'raid_organizer',roles:[directoryOfficer]}],
  ['raid-notice-test-only',{id:'800000000000000769',token:'raid-notice-token',username:'raid_notice',roles:[]}],
  ['raid-attendee-test-only',{id:raidAttendee,token:'raid-attendee-token',username:'raid_attendee',roles:[]}],
  ['raid-owner-test-only',{id:raidOwner,token:'raid-owner-token',username:'raid_owner',roles:[directoryOfficer]}],
]);
let directoryReplays=0;
let directoryReply=null;
let ownerReadHeld=false,unknownDepartureSubject=null,loseSharedCompletion=false;
const bundle=buildSync({entryPoints:[path.join(root,'tests/qualification_runtime_test.mjs')],absWorkingDir:root,bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',external:['node:async_hooks'],tsconfig:path.join(root,'tsconfig.json'),logLevel:'silent'}).outputFiles[0].text;
let mf,complete=false;
const observations=[];
async function run(){
  try{
    mf=new Miniflare(convertV4MiniflareOptions({rootPath:out,script:bundle,modules:true,name:'bounded-qualification',compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],host:'127.0.0.1',port:0,cf:false,log:new Log(LogLevel.NONE),logRequests:false,telemetry:{enabled:false},unsafeRegisterWorker:false,unsafeLocalExplorer:false,unsafeObservability:false,
      resourceTmpPath:path.join(out,'runtime-tmp'),resourcePersistencePath:path.join(out,'runtime-persist'),isolatedResourcePersistencePath:path.join(out,'runtime-isolated'),
      d1Databases:Object.fromEntries(kinds.map(k=>['DB_'+k,'qualification-'+k])),outboundService:async request=>{
        const u=new URL(request.url),p=u.pathname.replace(/^\/api\/v10/,'');
        const inviteReply=await raidInvite395(request,u,p);if(inviteReply)return inviteReply;
        const divisionReply=await raidDivision394(request,u,p);if(divisionReply)return divisionReply;
        const announcementReply=await announcement375(request,u,p);if(announcementReply)return announcementReply;
        const nativeReply=await native349(request,u,p);if(nativeReply)return nativeReply;
        const archiveReply=await archive349(request,u,p);if(archiveReply)return archiveReply;
        const brandReply=await brand348(request,u,p);if(brandReply)return brandReply;
        const hookReply=await hooks348(request,u);if(hookReply)return hookReply;
        const raidResources343Reply=await raidResources343(request,u,p);if(raidResources343Reply)return raidResources343Reply;
        const groups356Reply=await raidGroups356(request,u,p);if(groups356Reply)return groups356Reply;
        const board343Reply=await board343(request,u,p);if(board343Reply)return board343Reply;
        const import343Reply=await import343(request,u,p);if(import343Reply)return import343Reply;
        const forumReply=await forum342(request,u,p);if(forumReply)return forumReply;
        const schedule370=/^Bot synthetic-schedule370-(officer|council|sub|lead|prime|member|expired|pending)$/.exec(request.headers.get('Authorization')||'');
        if(schedule370){
          assert.equal(u.origin,'https://discord.com');assert.equal(request.method,'GET');
          // This planner can schedule, but has no readable meeting-room inventory.
          if(schedule370[1]==='lead'&&['/guilds/1578862258392408185','/guilds/1578862258392408185/channels','/channels/1581033163721805924'].includes(p))
            return Response.json({message:'No channel inventory'},{status:403});
          const subject=/^\/guilds\/(1578862258392408185|236932545793490944)\/members\/(\d{17,20})$/.exec(p);
          assert.ok(subject);
          const office={officer:'1578862258501460035',council:'1578862258413641928',sub:'1579150288793636955',
            lead:'1578862258501460034',prime:'1579626637950062642',pending:'1578862258501460035',expired:'1578862258501460035'}[schedule370[1]];
          return Response.json({user:{id:subject[2],username:'fixture',bot:false},
            roles:subject[1]===canonicalGuild?(schedule370[1]==='member'?[]:[canonicalMember]):office?[office]:[],
            pending:schedule370[1]==='pending',communication_disabled_until:schedule370[1]==='expired'?new Date(Date.now()+60000).toISOString():null});
        }
        if(request.headers.get('Authorization')==='Bot synthetic-signup-deadline'){
          assert.equal(u.origin,'https://discord.com');assert.equal(request.method,'GET');
          if(p==='/users/@me')return Response.json({id:'1550176895671341076',bot:true});
          if(p==='/guilds/1578862258392408185')return Response.json({id:'1578862258392408185',owner_id:'800000000000034199',
            roles:[{id:'1578862258392408185',permissions:'1024'},{id:'1552077551839617104',permissions:'1048576'}]});
          if(p==='/channels/1581033163721805924')return Response.json({id:'1581033163721805924',name:'raid-leads',
            guild_id:'1578862258392408185',type:0,permission_overwrites:[{id:'800000000000000761',type:1,allow:'65536',deny:'0'}]});
          if(p==='/guilds/1578862258392408185/channels'){
            const row={guild_id:'1578862258392408185',type:2,parent_id:'800000000000034100',permission_overwrites:[]};
            return Response.json([
              {...row,id:row.parent_id,name:'Division I — Mount Olympus',type:4,parent_id:null},
              {...row,id:'800000000000034101',name:'OLYMPUS PRIME Main Raid (40)'},
              {...row,id:'800000000000034102',name:'OLYMPUS PRIME Raid A (20)',permission_overwrites:[{id:'800000000000000762',type:1,allow:'0',deny:'1024'}]},
              {...row,id:'800000000000034103',name:'OLYMPUS PRIME Raid B (20)',permission_overwrites:[{id:'1552077551839617104',type:0,allow:'0',deny:'1048576'}]},
              {...row,id:'800000000000034104',name:'OLYMPUS PRIME Raid A1 (10)',parent_id:'800000000000034198'},
              {...row,id:'800000000000034105',name:'OLYMPUS PRIME Raid A2 (10)',type:0},
              {...row,id:'800000000000034106',name:'OLYMPUS PRIME Raid B1 (10)'},
              {...row,id:'800000000000034107',name:'OLYMPUS PRIME Raid B1 (10)'},
              {...row,id:'800000000000034108',name:'OLYMPUS PRIME Raid B2 (10)'},
            ]);
          }
          if(p==='/guilds/1578862258392408185/emojis')return Response.json([{id:'800000000000000991',name:'shield',roles:[],available:true},{id:'800000000000000993',name:'bow',roles:[],available:true}]);
          if(p==='/guilds/1578862258392408185/emojis/800000000000000991')return Response.json({id:'800000000000000991',name:'shield',roles:[],animated:false,available:true});
          if(p==='/guilds/1578862258392408185/emojis/800000000000000992')return Response.json({id:'800000000000000992',name:'reserved',roles:['800000000000000003'],available:true});
          const member=/^\/guilds\/(236932545793490944|1578862258392408185)\/members\/(80000000000000076[129])$/.exec(p);
          assert(member,'exact fixture guild and signup participant');
          return Response.json({user:{id:member[2],username:'fixture',bot:false},pending:false,roles:['1552077551839617104']});
        }
        if(u.origin==='https://verify.example'&&u.pathname==='/internal/roles242/continue'){
          assert.equal(request.method,'POST');assert.equal(u.search,'');
          const text=await request.text(),body=JSON.parse(text),signature=crypto.createHmac('sha256','qualification-cookie-only').update('role-continuation280-v2\n'+u.origin+'\n'+text).digest('hex');
          assert.equal(request.headers.get('X-Olympus-Role-Continuation'),signature,'actual handoff HMAC');
          assert.equal(body.version,2);assert(['requests','sweep'].includes(body.kind));assert.equal(Object.keys(body).sort().join(','),body.kind==='requests'?'at,kind,nonce,version':'at,kind,nonce,sweep,version');
          assert(Number.isSafeInteger(body.at)&&Math.abs(Math.floor(Date.now()/1000)-body.at)<=60);
          if(body.kind==='sweep')assert.deepEqual(body.sweep,{id:'f'.repeat(32),n:5});
          handoffs.push({kind:body.kind,sweep:body.sweep??null,status:body.kind==='requests'?503:202});
          return new Response(null,{status:body.kind==='requests'?503:202});
        }
        assert.equal(u.origin,'https://discord.com','only synthetic Discord HTTP is permitted');
        assert.equal(u.search,'','unexpected outbound query');
        const cutoverReply=await raidCutover330(request,p);if(cutoverReply)return cutoverReply;
        const pollReply=await availability331(request,p);if(pollReply)return pollReply;
        const raidNoticeReply=await raidNotice330(request,p);if(raidNoticeReply)return raidNoticeReply;
        if(request.method==='GET'&&p==='/__fixture/member-profile')return Response.json({last:directoryReply});
        if(request.method==='PATCH'&&p==='/webhooks/800000000000000002/directory-ephemeral-test-only/messages/@original'){
          const body=await request.json();
          assert.deepEqual(Object.keys(body).sort(),['allowed_mentions','content']);
          assert.deepEqual(body.allowed_mentions,{parse:[]});assert(body.content.length<=2000);
          assert.equal(request.headers.get('Authorization'),null);
          directoryReply=body;
          return new Response(null,{status:204});
        }
        if(request.method==='POST'&&p==='/oauth2/token'){
          const form=await request.formData(),account=oauthFixtures.get(form.get('code'));
          assert(account,'unknown local OAuth fixture');
          assert.equal(form.get('client_secret'),'directory-client-test-only');
          return Response.json({access_token:account.token});
        }
        if(request.method==='GET'&&(p==='/users/@me'&&request.headers.get('Authorization')?.startsWith('Bearer ')||p==='/users/@me/guilds/800000000000000001/member')){
          const account=[...oauthFixtures.values()].find(a=>request.headers.get('Authorization')==='Bearer '+a.token);
          assert(account,'OAuth account must match its original token');
          return Response.json(p==='/users/@me'?{id:account.id,username:account.username,global_name:null,avatar:null}:{pending:false,roles:account.roles});
        }
        if(u.pathname==='/__fixture/departure'){
          assert.equal(request.method,'POST');const control=await request.json();
          assert.deepEqual(Object.keys(control),['action']);
          if(control.action==='hold-owner')ownerReadHeld=true;
          else if(control.action==='unknown-member-delete')unknownDepartureSubject=liveMember;
          else if(control.action==='lose-shared-completion')loseSharedCompletion=true;
          else assert.equal(control.action,'observe');
          return Response.json({messages:departureMessages,deletes:departureDeletes,
            memberPresent:canonicalPresent.get(liveMember).has(canonicalMember),officerPresent:canonicalPresent.get(liveOfficer).has(canonicalOfficer)});
        }
         if(u.pathname==='/__fixture/strip-member'){
           assert.equal(request.method,'POST');assert.equal(await request.text(),'');
           const roles=canonicalPresent.get(liveMember);assert(roles.has(canonicalMember),'only an actually granted mock Member may be stripped');roles.delete(canonicalMember);
           calls.push({method:'POST',path:p,fixtureControl:'strip-member'});
           return Response.json({fixtureControl:'strip-member',subject:liveMember,role:canonicalMember,wasPresent:true,present:roles.has(canonicalMember)});
         }
        calls.push({method:request.method,path:p});
        if(request.method==='GET'&&p.startsWith('/guilds/800000000000000001/members/')){
          const id=p.split('/').at(-1);
          if(id===raidOrganizer||id===raidOwner||id===raidAttendee||id==='800000000000000769'||teamAccounts.includes(id))return Response.json({user:{id,bot:false},pending:false,roles:id===raidOrganizer||id===raidOwner?[directoryOfficer]:[]});
          if([directoryViewer,directoryTarget,directoryReplay,'800000000000000784','800000000000000785','800000000000000787'].includes(id)){
            if(id==='800000000000000787')return new Response(null,{status:503});
            if(id==='800000000000000785')return Response.json({message:'Unknown Member'},{status:404});
            const officer=id===directoryViewer||id===directoryReplay&&directoryReplays++===0;
            return Response.json({user:{id,bot:false},roles:officer?[directoryOfficer]:[],pending:id==='800000000000000784'});
          }
        }
        if(request.method==='GET'&&p==='/guilds/'+canonicalGuild){
          if(ownerReadHeld){ownerReadHeld=false;return new Response(null,{status:503});}
          return Response.json({id:canonicalGuild,owner_id:canonicalSubject});
        }
        if(request.method==='POST'&&/^\/channels\/80000000000000077[78]\/messages$/.test(p)){
          const body=await request.json();assert.deepEqual(body.allowed_mentions,{parse:[]});
          const id=String(800000000000002001n+BigInt(departureMessages.length));
          departureMessages.push({id,channel:p.split('/')[2],content:body.content});
          if(loseSharedCompletion&&body.content.includes('removal acknowledged and confirmed')){loseSharedCompletion=false;throw Error('Synthetic lost completion POST response');}
          return Response.json({id});
        }
        if(p==='/users/@me'||p.startsWith('/guilds/'+canonicalGuild+'/'))assert(u.pathname.startsWith('/api/v10/'),'exact canonical Discord API prefix');
        if(request.method==='GET'&&p==='/users/@me')return Response.json({id:canonicalBot,bot:true});
        if(request.method==='GET'&&p==='/guilds/'+canonicalGuild+'/roles')return Response.json([{id:canonicalGuild,name:'@everyone',position:0,permissions:'0',managed:false},{id:canonicalBotRole,name:'Fixture Bot',position:100,permissions:'268435456',managed:false},{id:canonicalGM,name:'Olympus Guild Master',position:50,permissions:'0',managed:false},{id:canonicalOfficer,name:'Olympus Officer',position:40,permissions:'0',managed:false},{id:canonicalMember,name:'Olympus Member',position:1,permissions:'0',managed:false}]);
        if(request.method==='GET'&&p==='/guilds/'+canonicalGuild+'/members/'+canonicalBot)return Response.json({user:{id:canonicalBot,bot:true},roles:[canonicalBotRole]});
        for(const [id,roles]of canonicalPresent){
          if(request.method==='GET'&&p==='/guilds/'+canonicalGuild+'/members/'+id)return Response.json({user:{id},roles:[...roles]});
          const role=canonicalAllowedGrants.get(id);
          if(role&&request.method==='PUT'&&p==='/guilds/'+canonicalGuild+'/members/'+id+'/roles/'+role){roles.add(role);return new Response(null,{status:204});}
          if(role&&request.method==='DELETE'&&p==='/guilds/'+canonicalGuild+'/members/'+id+'/roles/'+role){
            assert([liveMember,liveOfficer,canonicalSubject].includes(id),'only actually granted fixture departure roles may be removed');
            assert(roles.has(role),'a departure may not repeat an already-attempted DELETE');
            departureDeletes.push({subject:id,role});roles.delete(role);
            if(unknownDepartureSubject===id){unknownDepartureSubject=null;throw Error('synthetic response loss after original mock DELETE');}
            return new Response(null,{status:204});
          }
        }
        if(request.method==='GET'&&p==='/guilds/800000000000000001/roles')return Response.json([{id:'800000000000000010'},{id:'800000000000000011'}]);
        const member=p.match(/^\/guilds\/800000000000000001\/members\/(80000000000000010[123])$/);
        if(request.method==='GET'&&member)return Response.json({user:{id:member[1]},roles:member[1]===blocked?['800000000000000011']:present.has(member[1])?['800000000000000010']:[]});
        if(request.method==='PUT'&&p==='/guilds/800000000000000001/members/800000000000000101/roles/800000000000000010'){present.add('800000000000000101');return new Response(null,{status:204});}
        throw Error('unexpected synthetic Discord effect: '+request.method+' '+p);
      }}));
    await mf.ready;
    for(const target of kinds){
      const started=performance.now(),response=await mf.dispatchFetch('http://fixture.invalid/'+target,{method:'POST'}),raw=await response.text();
      fs.writeFileSync(path.join(out,'runtime-'+target+'.json'),raw+'\n',{flag:'wx'});
      assert.equal(response.status,200,target+' runtime failure: '+raw);
      const observation=JSON.parse(raw);observations.push({...observation,elapsedSeconds:(performance.now()-started)/1000});
      assert.equal(observation.complete,true);assert.equal(observation.actualLocalWorkerdD1,true);assert(observation.checks.length>0&&observation.checks.every(x=>x.passed===true));
      for(const check of observation.checks)console.log('PASS '+target+': '+check.name);
      if(target==='baseline'){
        const cache=observation.checks.find(x=>x.name==='current authenticated cache retires the officer-signed wake capability')?.observed;
        assert(cache,'actual Workerd queue response is required for the Watcher round trip');
        const probe=cp.spawnSync(process.env.OLYMPUS_LUA_PYTHON||'python',[path.join(root,'../watcher/tests/queue_capability281_probe.py')],{input:JSON.stringify(cache),encoding:'utf8',windowsHide:true,timeout:20000});
        fs.writeFileSync(path.join(out,'watcher-cache281.stdout.log'),probe.stdout||'',{flag:'wx'});
        fs.writeFileSync(path.join(out,'watcher-cache281.stderr.log'),probe.stderr||'',{flag:'wx'});
        assert.equal(probe.status,0,'actual cache to actual Watcher failed: '+(probe.stderr||probe.error||probe.stdout));
        console.log(probe.stdout.trim());
      }
    }
    const fixtureControl=x=>x.method==='POST'&&x.path==='/__fixture/strip-member'&&x.fixtureControl==='strip-member';
    assert.deepEqual(calls.filter(x=>Object.hasOwn(x,'fixtureControl')),targets.includes('reconciliation')?[{method:'POST',path:'/__fixture/strip-member',fixtureControl:'strip-member'}]:[],'only the exact synthetic Member-strip control is excluded from provider effects');
    const effects=calls.filter(x=>x.method!=='GET'&&!fixtureControl(x));
    const baselineEffects=plannerOnly?[]:[{method:'PUT',path:'/guilds/800000000000000001/members/800000000000000101/roles/800000000000000010'}];
    assert.deepEqual(effects,[...baselineEffects,...(targets.includes('reconciliation')?[
      {method:'PUT',path:'/guilds/'+canonicalGuild+'/members/'+canonicalSubject+'/roles/'+canonicalGM},
      {method:'PUT',path:'/guilds/'+canonicalGuild+'/members/'+liveMember+'/roles/'+canonicalMember},
      {method:'PUT',path:'/guilds/'+canonicalGuild+'/members/'+liveMember+'/roles/'+canonicalMember},
      {method:'PUT',path:'/guilds/'+canonicalGuild+'/members/'+liveOfficer+'/roles/'+canonicalOfficer},
      {method:'POST',path:'/channels/800000000000000778/messages'},
      {method:'POST',path:'/channels/800000000000000777/messages'},
      {method:'DELETE',path:'/guilds/'+canonicalGuild+'/members/'+liveOfficer+'/roles/'+canonicalOfficer},
      {method:'POST',path:'/channels/800000000000000777/messages'},
      {method:'POST',path:'/channels/800000000000000778/messages'},
      {method:'POST',path:'/channels/800000000000000777/messages'},
      {method:'POST',path:'/channels/800000000000000777/messages'},
      {method:'DELETE',path:'/guilds/'+canonicalGuild+'/members/'+liveMember+'/roles/'+canonicalMember},
      {method:'POST',path:'/channels/800000000000000777/messages'},
      {method:'DELETE',path:'/guilds/'+canonicalGuild+'/members/'+canonicalSubject+'/roles/'+canonicalGM},
      {method:'POST',path:'/channels/800000000000000777/messages'},
    ]:[])],'exact eligible grants, bounded officer/departure notices, and the three owned departure DELETE attempts only; unknown/cross-policy/drift must not add effects');
    console.log('PASS exact eligible grants, truthful notices and owned departure attempts; no extra or repeated effect');
    assert.deepEqual(handoffs.map(x=>[x.kind,x.status]),targets.includes('reconciliation')?[['requests',503],['sweep',202]]:[],'failed requests handoff must not suppress or repeat the independent sweep');
    if(targets.includes('reconciliation'))console.log('PASS signed request503 and independent same-generation sweep202 each attempted once in order');
    complete=true;
  }finally{
    if(mf)await mf.dispose();
    fs.writeFileSync(path.join(out,'runtime-result.json'),JSON.stringify({complete,actualLocalWorkerdD1:observations.some(x=>x.actualLocalWorkerdD1===true),targets:kinds,observations,syntheticHTTP:calls,syntheticHandoffs:handoffs,providerCalls:0,clockOverrides:false,d1MethodOverrides:false,scope:'Local behavioral verification; no production or aggregate Native acceptance claim.'},null,2)+'\n',{flag:'wx'});
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
