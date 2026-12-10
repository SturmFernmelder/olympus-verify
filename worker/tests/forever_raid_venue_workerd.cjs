'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {buildSync}=require('esbuild');
const {Miniflare,convertV4MiniflareOptions,Log,LogLevel}=require('miniflare');
const source='236932545793490944', forever='1578862258392408185', app='1550176895671341076', actor='888888888888888888';
const channel='1578863624179548270', oldChannel='888888888888888880', root=path.resolve(__dirname,'..');
const bundle=buildSync({stdin:{resolveDir:root,contents:`

import {interactionVenueAllowed} from './src/forever-discord';
import {inventoryPanel} from './src/federated-ban-inventory';
import {destination,sourceDestination} from './src/community-event-delivery';
import {ensureRaidParticipant} from './src/forever-raid-account';
import {captureGuildActor219} from './src/guild-command-authority219';
import {CANONICAL_RANKS233,CANONICAL_PROFILE233} from './src/canonical-ranks233';
export default {async fetch(req,b){
  const p=new URL(req.url).pathname;
  const env={...b,COMMUNITY_FEATURES:'events',CANONICAL_RANKS233:JSON.stringify({version:1,enabled:true,profile:CANONICAL_PROFILE233,guildId:b.GUILD_ID,
    ranks:CANONICAL_RANKS233.map(r=>({...r,permissions:'0'}))})};
  if(p==='/init'){
    const ddl=[
      'CREATE TABLE site_users(discord_id TEXT PRIMARY KEY,account_incarnation TEXT DEFAULT (lower(hex(randomblob(16)))),username TEXT,account_created INTEGER,server_joined INTEGER,first_login INTEGER,last_login INTEGER,checked_at INTEGER,in_server INTEGER,session_version INTEGER,denied INTEGER DEFAULT 0)',
      'CREATE TABLE privacy_subjects(subject_id TEXT PRIMARY KEY,generation TEXT,state TEXT,revision INTEGER,created_at INTEGER,updated_at INTEGER)',
      'CREATE TABLE privacy_denial_markers(subject_key TEXT, retain_until INTEGER)',
      'CREATE TABLE privacy_serving_jobs(subject_id TEXT,state TEXT)',
      'CREATE TABLE site_settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at INTEGER NOT NULL)',
      'CREATE TABLE members(discord_id TEXT,banned INTEGER)',
      'CREATE TABLE characters(discord_id TEXT,status TEXT,verified_at INTEGER,guid TEXT,name_key TEXT)',
      'CREATE TABLE community_event_signups(event_id TEXT,discord_id TEXT,status TEXT,decision TEXT,rsvp_starts_at INTEGER)',
      'CREATE TABLE community_events(id TEXT PRIMARY KEY,op_id TEXT,title TEXT,status TEXT,starts_at INTEGER,ends_at INTEGER,retain_until INTEGER)',
      'CREATE TABLE raid_team_events316(event_id TEXT PRIMARY KEY,team_id TEXT,title TEXT,group_mask INTEGER,assembly_minutes INTEGER)',
      'CREATE TABLE raid_team_invites316(event_id TEXT,seat_id TEXT,answer TEXT,character_guid TEXT)',
      'CREATE TABLE raid_team_seats316(id TEXT PRIMARY KEY,team_id TEXT,discord_id TEXT,account_birth TEXT,state TEXT,character_guid TEXT,group_number INTEGER)',
      'CREATE TABLE raid_teams316(id TEXT PRIMARY KEY,status TEXT)',
      "INSERT INTO characters VALUES('${actor}','member',unixepoch(),'guid','hero')"];
    await env.DB.batch(ddl.map(s=>env.DB.prepare(s)));
    return Response.json(CANONICAL_RANKS233[0].roleId);
  }
  if (p==='/inventory'||p==='/deny'||p==='/lost-access') {
    let calls=0;
    return inventoryPanel(env,'${actor}', async()=>p==='/inventory'||(p==='/lost-access'&&++calls===1),new URL(req.url).searchParams.get('action')||'totals');
  }
  if(p==='/ingress')return Response.json([['${forever}','raid'],['${forever}','verify'],['${forever}','olympus-admin'],['700000000000000001','raid'],['${source}','verify']].map(([guild_id,name])=>interactionVenueAllowed(env,{type:2,guild_id,data:{name}})));
  if(p==='/venues')return Response.json([sourceDestination(env),destination(env),destination({...env,SITE_GUILD_ID:'wrong'}),destination({...env,FOREVER_RAID_CHANNEL_ID:'888888888888888888'})]);
  if(p==='/counts')return Response.json(await env.DB.prepare('SELECT (SELECT count(*) FROM site_users) AS accounts,(SELECT count(*) FROM privacy_subjects) AS subjects').first());
  if(p==='/site-departed'){await env.DB.prepare('UPDATE site_users SET in_server=0').run();return Response.json(await env.DB.prepare('SELECT session_version FROM site_users').first('session_version'));}
  if(p==='/site-version')return Response.json(await env.DB.prepare('SELECT session_version FROM site_users WHERE in_server=1').first('session_version'));
  if(p==='/erasure'){await env.DB.prepare("UPDATE privacy_subjects SET state='erasing'").run();return new Response('OK');}
  const raid=p!=='/nonraid';const guild=p==='/wrong'||!raid?'${source}':'${forever}';
  const i={type:2,guild_id:guild,member:{user:{id:'${actor}',username:'Fixture'}},data:{name:raid?'raid':'lookup'}};
  const t=Math.floor(Date.now()/1000);
  try {
    const a=await captureGuildActor219(env,i,t,t);
    if (p==='/conflicts') {
      const db=env.DB,t=Math.floor(Date.now()/1000)+3600,subject=a.id;
      const samples=[
        ['one','regular','First Raid',t,t+3600,'yes',null,0],
        ['adjacent','regular2','Starts at boundary',t+3600,t+7200,'yes',null,0],
        ['private','team316:1','Calendar',t+3900,t+5700,'yes',null,0],
        ['withdrawn','team316:2','Calendar',t+300,t+900,'yes',null,0],
        ['rebooked','old','Old RSVP',t+600,t+1500,'yes',null,-1],
        ['declined','new','Declined seat',t+900,t+1800,'yes','declined',0]];
      for(const [id,op,title,start,end,status,choice,offset] of samples) {
        await db.batch([db.prepare("INSERT INTO community_events VALUES(?,?,?,'scheduled',?,?,?)").bind(id,op,title,start,end,end+86400),
          db.prepare('INSERT INTO community_event_signups VALUES(?,?,?,?,?)').bind(id,subject,status,choice,start+offset)]);
      }
      await db.batch([db.prepare("INSERT INTO raid_teams316 VALUES('team','recruiting')"),
        db.prepare("INSERT INTO raid_team_events316 VALUES('private','team','Private raid',0,15),('withdrawn','team','Former raid title',0,0)"),
        db.prepare("INSERT INTO raid_team_seats316 VALUES('seat','team',?,?,'primary','guid',1),('old','team',?,?,'withdrawn','guid',1)").bind(subject,a.birth,subject,a.birth),
        db.prepare("INSERT INTO raid_team_invites316 VALUES('private','seat','confirmed','guid'),('withdrawn','old','confirmed','guid')")]);
      return Response.json(await (await import('./src/raid-conflicts330')).raidConflicts330(env,a));
    }
    return Response.json({guild:a.guild});
  }catch{return Response.json({held:true});}
}};`},bundle:true,platform:'browser',format:'esm',target:'es2022',external:['node:async_hooks'],write:false}).outputFiles[0].text;
let mode='',role='',reads=0,sourceReads=0,secondPass=false;
const mf=new Miniflare(convertV4MiniflareOptions({name:'forever-venue',script:bundle,modules:true,d1Databases:['DB'],compatibilityDate:'2026-09-01',compatibilityFlags:['nodejs_compat'],
  cf:false,host:'127.0.0.1',port:0,log:new Log(LogLevel.NONE),logRequests:false,unsafeRegisterWorker:false,telemetry:{enabled:false},
  bindings:{GUILD_ID:source,SITE_GUILD_ID:source,SITE_HOST:'olympus.roachcouncil.com',DISCORD_APP_ID:app,INTROS_GUILD_ID:source,INTROS_CHANNELS:'raid-signups='+oldChannel,
    DISCORD_BOT_TOKEN:'fixture',FOREVER_RAID_CHANNEL_ID:channel,COOKIE_SECRET:'synthetic local key',BLOCKING_ROLE_IDS:'999999999999999997'},
  outboundService:async req=>{
    const url=new URL(req.url);assert.equal(url.origin,'https://discord.com');assert.equal(req.method,'GET');
    const prefix='/api/v10/guilds/';
    if(url.pathname===prefix+source+'/members/'+actor){
      sourceReads++;
      return Response.json({user:{id:actor,username:'Fixture'},roles:mode==='missing-role'?[]:mode==='blocked'?[role,'999999999999999997']:[role]});
    }
    const target=url.pathname.slice(prefix.length).split('/'); assert.equal(target[1],'bans');assert.ok([source,forever].includes(target[0])); reads++;
    const base=100000000000000000n;
    const after=BigInt(url.searchParams.get('after')||0),limit=Number(url.searchParams.get('limit'));
    assert(Number.isInteger(limit)&&limit>=1&&limit<=1000);
    const ids=target[0]===source?Array.from({length:1001},(_,n)=>base+BigInt(n)):
      [base+10n,base+BigInt(mode==='drift'&&secondPass?1003:1002)];
    return Response.json(ids.filter(id=>id>after).slice(0,limit).map(id=>({user:{id:String(id)}})));
  }}));
const json=async p=>(await mf.dispatchFetch('http://fixture'+p)).json();
const control=(view,label)=>{
  const button=view.data.components.flatMap(row=>row.components).find(b=>b.label===label);
  assert(button,view.data.content);assert(button.custom_id.startsWith('primeapp:bans:'));
  return '/inventory?action='+encodeURIComponent(button.custom_id.slice('primeapp:bans:'.length));
};
async function finishInventory(view){
  for(let i=0;i<15&&view.data.content.includes('in progress');i++){
    assert.equal(view.data.flags,64);
    secondPass=view.data.content.includes('Pass 2 of 2');
    const before=reads;
    view=await json(control(view,'Continue comparison'));
    assert(reads-before>0&&reads-before<=2,'one authorized click reads at most one page per server');
  }
  assert.equal(view.data.flags,64);
  return view;
}
(async()=>{
  role=await json('/init');assert.deepEqual(await json('/ingress'),[true,false,false,false,true]);
  const [asmon,dest,invalid,wrongChannel]=await json('/venues');assert.equal(asmon.channel,oldChannel);assert.equal(dest.guild,forever);assert.equal(dest.channel,channel);assert.equal(invalid,null);assert.equal(wrongChannel,null);
  assert.ok((await json('/wrong')).held);assert.equal(sourceReads,0);
  mode='missing-role';assert.ok((await json('/raid')).held);
  mode='blocked';assert.ok((await json('/raid')).held);assert.deepEqual(await json('/counts'),{accounts:0,subjects:0});
  mode='';assert.deepEqual(await json('/raid'),{guild:forever});assert.equal((await json('/nonraid')).guild,source);
  assert.deepEqual(await json('/counts'),{accounts:1,subjects:1});assert.deepEqual(await json('/raid'),{guild:forever});
  const oldVersion=await json('/site-departed');mode='missing-role';assert.ok((await json('/raid')).held);assert.equal(await json('/site-version'),null);
  mode='';assert.deepEqual(await json('/raid'),{guild:forever});assert.equal(await json('/site-version'),oldVersion+1);
  const conflicts=(await json('/conflicts')).embeds[0].description;
  assert.equal(conflicts.split('\n').length,2);assert.match(conflicts,/First Raid \/ Private raid/);assert.match(conflicts,/Private raid \/ Starts at boundary/);
  assert.doesNotMatch(conflicts,/Former raid title|Old RSVP|Declined seat/);
  await mf.dispatchFetch('http://fixture/erasure');assert.ok((await json('/raid')).held);
  assert.match((await json('/deny')).data.content,/required/);assert.equal(reads,0);
  const first=await json('/inventory');assert.match(first.data.content,/Pass 1 of 2/);assert.equal(reads,2);
  const matched=await finishInventory(first),receipt=matched.data.content;
  assert.match(receipt,/Asmongold only: \*\*1000\*\*/);assert.match(receipt,/Forever only: \*\*1\*\*/);assert.match(receipt,/both: \*\*1\*\*/);
  mode='drift';secondPass=false;
  const changed=await finishInventory(await json(control(matched,'Start fresh comparison')));
  assert.match(changed.data.content,/changed between the two complete reads/);
  mode='';assert.match((await json(control(changed,'Start fresh comparison').replace('/inventory?','/lost-access?'))).data.content,/required/);
  console.log('PASS Forever raid venue, source role and privacy checks, first use in Discord, both native ban lists and changed readbacks.');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>mf.dispose());
