import '../src/index.ts';
import {raidAdmissionCatalogue316} from '../src/raid-schema316';
import {ADMISSION_PROTOCOL} from '../src/privacy-write-admission-catalogue';
import {createPrivacyWriteAdmissionDatabase} from '../src/privacy-write-admission';
import {VERIFY_APP_ID,OLYMPUS_FOREVER_ID as guild,ASMONGOLD_ID as source,FOREVER_RAID_CHANNEL as raid} from '../src/forever-discord';
import {DISCORD_BOT_OWNER_225 as actor} from '../src/discord-command-owner225';
import {calendarSignals384} from '../src/raid-series336';
import {advanceRaidAnnouncement375,announcementDue375} from '../src/raid-announcement-refresh375';
import {componentsOf,hashOf} from '../src/community-event-delivery';
import {forumPreview342} from '../src/raid-forum-provider342';
import {links389} from '../src/raid-linked-config389';
import {countingD1} from './d1_statement_budget.mjs';

const friday='rW5OoYQFUuI77e8u_TOOFQ',saturday='wgDtefn8l4WV1-sFnCa7fA';
const player='810000000000000000',nonce='abcdefghijklmnopqrstuv';
const provider=async(command={})=>(await fetch('https://fixture.test/control',
  {method:'POST',body:JSON.stringify(command)})).json();
async function setup(db){
  const layout='recorded-live-pre-seal-20261017',epoch='b'.repeat(32),catalogue=JSON.parse(raidAdmissionCatalogue316(layout));
  async function batch(rows){while(rows.length)await db.batch(rows.splice(0,40).map(r=>db.prepare(r.sql)));}
  await batch([...catalogue.tables,...catalogue.indexes,{sql:catalogue.slotSQL}]);
  await db.prepare("INSERT INTO privacy_write_admission VALUES(1,?1,0,'','',0,0,?2,'serving')").bind(ADMISSION_PROTOCOL,epoch).run();
  await db.prepare("INSERT INTO privacy_rejection_expiry_control VALUES(1,'original-guild-rejection-expiry-v1',0,0)").run();
  await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES('auditTypedNames','115',unixepoch())").run();
  await batch(catalogue.triggers);
  return {DB:createPrivacyWriteAdmissionDatabase(db,'writer',layout,epoch),GUILD_ID:source,SITE_GUILD_ID:source,
    PRIVACY_WRITE_ADMISSION_ENABLED:'true',PRIVACY_WRITE_ADMISSION_LAYOUT:layout,PRIVACY_WRITE_ADMISSION_EPOCH:epoch,
    DISCORD_BOT_TOKEN:'synthetic',COOKIE_SECRET:'synthetic-391',DISCORD_APP_ID:VERIFY_APP_ID,EVENT_DISCORD_DELIVERY:'on',
    COMMUNITY_FEATURES:'events',FOREVER_RAID_CHANNEL_ID:raid,INTROS_GUILD_ID:source,INTROS_CHANNELS:'raid-signups='+raid,
    SITE_HOST:'olympus.roachcouncil.com',SITE_ADMINS:actor,COMMUNITY_ORGANIZERS:actor};
}
async function run(raw){
  const meter=countingD1(raw),env=await setup(meter.native),db=env.DB,checks=[];
  const check=(ok,name)=>{if(!ok)throw Error(name);checks.push(name);};
  const sql=(q,...args)=>args.length?db.prepare(q).bind(...args):db.prepare(q);
  const row=async k=>(await sql('SELECT value FROM site_settings WHERE key=?',k).first())?.value;
  const due=async()=>!!await sql('SELECT 1 WHERE '+announcementDue375).first();
  const measured=async(label,fn)=>{
    meter.start();
    const result=await fn(),log=meter.stop(),longest=Math.max(...log.map(x=>new TextEncoder().encode(x.sql).length));
    check(log.length>0&&log.length<100&&longest<100000,label+' · '+log.length+' physical D1 statements · longest SQL '+longest+' bytes');
    return result;
  };
  const setting=(key,data)=>sql(`INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())
    ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at`,key,JSON.stringify(data)).run();
  for(const [uid,name,key] of [[actor,'Organizer','organizer'],[player,'Hidden player','hidden'],['810000000000000001','Withdrawn player','absent']]){
    await sql('INSERT INTO members(discord_id) VALUES(?)',uid).run();
    await sql("INSERT INTO site_users(discord_id,first_login,last_login,global_name,username) VALUES(?,1,2,?,?)",uid,name,key).run();
    await sql("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at) VALUES(?,?,?,'member',1,2)",key,name,uid).run();
  }
  for(const id of [friday,saturday]){
    // Move only the test isolate's windows to tomorrow, even after the live dates end.
    const pair=links389[id],starts=Math.floor(Date.now()/1000)+86400,ends=starts+14400;
    Object.assign(pair,{starts,ends});
    const thread=pair.signup,notice=pair.notice,transfer='raid-tools343:transfer:'+id,local='raid-transition356:forever';
    const connection={data:thread,nonce,starts,retain:ends+86400};
    await setting(transfer,connection);
    const event={id,revision:1,starts_at:starts,duration_min:240,title:id===friday?'Friday summit':'Saturday barrows'};
    await sql(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,created_by,
      created_at,updated_at,retain_until) VALUES(?1,?1,?2,'Meet at the portal.',?3,240,?4,20,?5,unixepoch(),unixepoch(),?4+86400)`,
      id,event.title,starts,ends,actor).run();
    await sql(`INSERT INTO community_event_signups(event_id,discord_id,status,character_key,character_name,raid_role,
      rsvp_starts_at,updated_at,decision,decision_revision,write_nonce,remind_mention)
      VALUES(?,?,'yes','hidden','Hidden player','damage',?,unixepoch(),'accepted',1,?,1)`,id,player,starts,nonce).run();
    await sql(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
      VALUES(?,'updated',?,unixepoch(),json_array('raidVisibility382',0,'date'))`,id,player).run();
    await sql(`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,write_nonce)
      VALUES(?,'810000000000000001','no',?,unixepoch(),?)`,id,starts,nonce).run();
    const body={content:forumPreview342(event).content,components:componentsOf(id,1,'',false,true),allowed_mentions:{parse:[]}};
    const message={id:notice,channel_id:raid,author:{id:VERIFY_APP_ID,bot:true},type:0,attachments:[],embeds:[],
      mentions:[],mention_roles:[],mention_everyone:false,content:body.content,components:body.components};
    await sql(`INSERT INTO community_event_deliveries(event_id,purpose,event_revision,starts_at,guild_id,channel_id,message_id,
      frozen_content,payload_hash,op_id,claim_nonce,state,actor,session_version,created_at,updated_at,retain_until,result_code,actor_account_incarnation)
      SELECT ?1,'publication',1,?2,?3,?4,?5,?6,?7,?8,?9,'posted',discord_id,session_version,unixepoch(),unixepoch()-301,
      ?2+150000,'published',account_incarnation FROM site_users WHERE discord_id=?10`,
      id,starts,guild,raid,notice,body.content,await hashOf(body),nonce,'p'.repeat(22),actor).run();
    const read=()=>sql('SELECT * FROM community_event_deliveries WHERE event_id=?',id).first();
    const replies=async()=>JSON.stringify((await sql('SELECT * FROM community_event_signups WHERE event_id=? ORDER BY discord_id',id).all()).results);
    const original=await replies(),initial=await read(),prior=await row(transfer);
    const forward=()=>sql('UPDATE community_event_deliveries SET updated_at=unixepoch()-301 WHERE event_id=?',id).run();
    const tick=async(mode='ok',advance=true)=>{
      if(advance)await forward();
      await provider({mode});
      await advanceRaidAnnouncement375(env);
      return provider();
    };
    const copy=result=>result.message.embeds[0]?.description??'';
    const total=(r,n=7)=>copy(r).includes('Raid-Helper · '+n+' replies');
    const reads=r=>r.requests.filter(([,p])=>p==='/api/v4/events/'+thread).length;
    await provider({reset:true,thread,message,actor,starts});
    const signal=await measured('Original announcement due signal',()=>calendarSignals384(env,true));
    check(signal.series===1&&await due(),'The signed series continuation wakes for the existing announcement.');
    const first=await measured('Original message update',()=>tick('ok',false));
    const current=await read(),orig=copy(first);
    const receipt=async()=>JSON.parse(await row('raid-tools343:sync391:'+id));
    const accepted=await receipt();
    const snapshot=async()=>(await sql("SELECT key,value,updated_by FROM site_settings WHERE key GLOB ? ORDER BY key",'raid-tools343:legacy392:'+id+':*').all()).results;
    const saved=await snapshot();
    check(saved.length===7&&saved.every(x=>!x.updated_by&&!/Vendor secret|Private provider note|81000000000000000|Hidden player/.test(JSON.stringify(x)))&&
      saved.some(x=>JSON.parse(x.value).origin==='bench'&&JSON.parse(x.value).position===5&&JSON.parse(x.value).entered===starts-3596),
      'Protected original order includes the bench and absences without copying names, notes or IDs.');
    check(accepted.state==='synced'&&accepted.message===notice&&accepted.revision===1&&accepted.proof===current.result_code&&
      accepted.retain===connection.retain&&accepted.counts.replies===7&&accepted.counts.held===0&&
      !/Vendor secret|Private provider note|81000000000000000|Hidden player/.test(JSON.stringify(accepted)),
      'An aggregate-only receipt follows verified readback on the original notice.');
    check(total(first)&&orig.includes(thread)&&orig.includes('Meet at the portal.')&&
      ['Tank','Healer','Melee','Ranged','Bench','Tentative','Absent'].every(k=>orig.includes(k)),
      'The paired date shows each role, original thread and Olympus directions. '+event.title);
    check(first.patches.length===1&&current.message_id===notice&&current.result_code.startsWith('published382:')&&
      JSON.stringify(first.message.components)===JSON.stringify(body.components)&&first.message.content===body.content&&
      JSON.stringify(first.message.embeds[0].fields).includes('1 private')&&await replies()===original,
      'The only write edits the original notice, keeps its buttons, and separates private Olympus signups.');
    const quiet=await tick('ok',false),same=await tick();
    check(reads(quiet)===reads(first)&&reads(same)>reads(quiet)&&same.patches.length===1&&!await due(),
      'No early read, and an unchanged later scan sends no second edit.');
    if(id===friday){
      for(const mode of ['quarantine','foreign','tamper']){
        const held=await tick(mode);
        check(held.patches.length===1&&(await read()).result_code===current.result_code,
          'The signed card stays untouched on '+mode+'.');
      }
      const lost=await tick('lost'),leased=await read();
      check(lost.patches.length===2&&total(lost,8)&&leased.result_code.startsWith('refresh375:')&&(await receipt()).proof===accepted.proof&&
        (await tick('extra',false)).patches.length===2,'A lost response leaves a lease without repeating the edit.');
      const settled=await tick('extra');
      check(settled.patches.length===2&&(await read()).result_code.startsWith('published382:')&&total(settled,8)&&(await receipt()).counts.replies===8,
        'Independent signed readback settles a successful PATCH without a replay.');
      const duplicate=await tick('duplicate'),unusable=await tick('unusable');
      check(/held/i.test(copy(duplicate))&&/held/i.test(copy(unusable))&&copy(duplicate)!==copy(unusable),
        'Duplicate IDs and unusable rows are held separately from primary-role totals.');
      for(const mode of ['formerThread','locked','archived','noViewer','noBot','limited','badJSON','otherGuild','otherPost','moved','short','oversize']){
        const safe=await tick(mode);
        const held=await receipt();
        check(copy(safe).includes('Raid-Helper · check original')&&!/\d+ replies/.test(copy(safe))&&held.state==='held'&&held.counts===null,
          'No stale provider counts when the source is '+mode+'.');
      }
      await setting(local,{mode:'finish',nonce});
      const earlier=await snapshot(),empty=await tick('empty'),afterEmpty=await snapshot();
      check(total(empty,0)&&afterEmpty.length===earlier.length&&afterEmpty.every((x,n)=>{
        const next=JSON.parse(x.value),prev=JSON.parse(earlier[n].value);
        return !next.latest&&next.origin===prev.origin&&next.position===prev.position&&next.plan===prev.plan;
      }),'Empty provider read suppresses current prompts and retains the original order.');
      const back=await tick();
      check(total(back),'Existing connections continue during finish mode.');
      await setting(local,{mode:'local',nonce});
      const stopped=await tick();
      check(!copy(stopped).includes('Raid-Helper')&&reads(stopped)===reads(back),
        'Olympus-only mode suppresses vendor requests and removes the appendix.');
      await sql('DELETE FROM site_settings WHERE key=?',local).run();
      await setting(transfer,{...connection,data:''});
      const disconnected=await tick();
      check(!copy(disconnected).includes('Raid-Helper')&&reads(disconnected)===reads(stopped),
        'A disconnected source stays disconnected.');
      await setting(transfer,connection);
      await forward();
      await Promise.all([advanceRaidAnnouncement375(env),advanceRaidAnnouncement375(env)]);
      const raced=await provider();
      check(total(raced)&&raced.patches.length===disconnected.patches.length+1,'Concurrent sweeps issue a single PATCH.');
      const gone=await tick('departed');
      check(!gone.message.embeds.length&&gone.message.content===message.content&&
        JSON.stringify(gone.message.components)===JSON.stringify(message.components),
        'Lost publisher rights permit only the existing privacy scrub.');
    }
    const last=await read();
    check(await replies()===original&&await row(transfer)===prior&&last.message_id===notice&&last.claim_nonce===initial.claim_nonce&&
      last.op_id===initial.op_id&&last.payload_hash===initial.payload_hash&&
      !await row('raid-forum342:'+id)&&!await row('raid-alert370:'+id)&&
      !/Vendor secret|Private provider note|81000000000000000/.test(JSON.stringify(last)),
      'Original signups, withdrawals, decisions, reminder setting, transfer receipt and message custody remain intact.');
    await db.batch([sql('DELETE FROM site_settings WHERE key=?',transfer),sql('DELETE FROM community_event_changes WHERE event_id=?',id),
      sql('DELETE FROM community_event_signups WHERE event_id=?',id),sql('DELETE FROM community_event_deliveries WHERE event_id=?',id),
      sql('DELETE FROM community_events WHERE id=?',id)]);
  }
  return checks;
}
export default {async fetch(request,env){
  try{return Response.json(await run(env.DB));}
  catch(e){return new Response(String(e.stack||e),{status:500});}
}};
