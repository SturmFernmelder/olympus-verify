import {archive349,advanceArchive349} from '../src/raid-archive349';
import {componentsOf} from '../src/community-event-delivery';
import {forumPreview342} from '../src/raid-forum-provider342';
import {forumPayload342} from '../src/raid-forum342';
import {fieldsDigest382} from '../src/raid-snapshot382';
import {rosterFields382} from '../src/raid-roster-view382';
import {seriesDue336} from '../src/raid-series336';
import {sign} from '../src/site-core';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

const denied=async task=>{try{await task();return false;}catch{return true;}};
const fixture=async(mode,data)=>(await fetch('https://discord.com/__fixture/raid-archive349',{
  method:'POST',body:JSON.stringify({mode,...data})
})).json();
export async function checkArchive349(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,old=env.EVENT_DISCORD_DELIVERY,at=Math.floor(Date.now()/1000),thread='800000000000034902';
  const eventId='archive349'.padEnd(22,'A'),series='archive349'.padEnd(22,'S'),publication='p'.repeat(43);
  const receipt='raid-forum342:'+eventId,key='raid-tools343:archive349:'+eventId;
  const rule='raid-tools343:archive-series349:'+series,parent='raid-series336:'+series;
  const get=async key=>JSON.parse(await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value'));
  const save=(key,v)=>db.prepare('INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())').bind(key,JSON.stringify(v)).run();
  const clean=()=>db.batch([
    db.prepare('DELETE FROM site_settings WHERE key IN (?,?,?,?)').bind(key,receipt,rule,parent),
    db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(eventId),
    db.prepare('DELETE FROM community_events WHERE id=?').bind(eventId)]);
  async function setup(mode,auto=false,offset=-3900){
    await clean();
    const starts=at+offset,retain=starts+3600+30*86400;
    const e={id:eventId,revision:1,title:'Raid archive',starts_at:starts,duration_min:60,retain,retain_until:retain};
    await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?6)`).bind(e.id,e.title,starts,o.id,at-10000,retain).run();
    const q={state:'posted',due:starts-600,starts,revision:1,retain,threadId:thread,messageId:thread,
      token:await forumPayload342(env,e),nonce:'b'.repeat(22)};
    if(auto){
      q.series=series;q.seal=publication;
      await save(parent,{status:'active',publication:{seal:publication}});
      await db.prepare(`INSERT INTO community_event_changes(event_id,action,actor,at,fields)
        VALUES(?1,'updated',NULL,unixepoch(),json_array('seriesMember336',?2))`).bind(e.id,series).run();
    }
    q.proof=await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([e.id,o.id,o.birth,o.generation,o.version,1,starts,q.due,q.nonce,q.token,
      ...(auto?[series,publication]:[])]));
    await save(receipt,q);
    const {patches}=await fixture(mode,{...forumPreview342(e),components:componentsOf(e.id,1,'',false,true)});
    const run=(value='view',a=o)=>archive349(env,a,e,value,{});
    const preview=async choice=>(await run(choice)).actions[0].value;
    const enable=async(choice='date0')=>run(await preview(choice));
    return {run,preview,enable,patches,q,custom:delay=>archive349(env,o,e,'form',{group:'date',delay})};
  }
  try{
    env.EVENT_DISCORD_DELIVERY='on';
    const f=await setup('ok'),yes=await f.preview('date0');
    const custom=await f.custom('43');
    check('custom archive delay stays in a signed preview and rejects fractional or excessive minutes',custom.actions[0].value.startsWith('date43:')&&await Promise.all(['-1','1.2','10081'].map(x=>f.custom(x).then(()=>false,()=>true))).then(v=>v.every(Boolean)));
    const press=async custom_id=>{
      const result=await raidHub222(env,o,{type:3,guild_id:o.guild,data:{custom_id,component_type:2}});
      assertGuildAnswer219(result);
      return result.components.flatMap(row=>row.components);
    };
    const menu=await press(['r222',o.id,o.deadline,'raidops',eventId,1,2].join(':'));
    const options=await press(menu.find(b=>b.label==='Archive signup thread').custom_id);
    const web=async cookie=>(await api(cookie,'/raid-planning?view=signup&event='+eventId,null,'GET',env)).data;
    const site=await web(officerCookie),member=await web(regularCookie);
    const view=await api(officerCookie,'/raid-planning',{viewer:site.viewer,action:'operation343',event:eventId,
      revision:1,tool:'archive',value:'view',fields:{}},'POST',env);
    check('the website and private Discord archive tool expose the same creator controls',
      site.tools.some(t=>t.key==='archive')&&!member.tools.some(t=>t.key==='archive')&&view.status===200&&
      JSON.stringify(view.data.actions)===JSON.stringify(options[0].options)&&options.some(c=>c.label===view.data.definition.title&&c.custom_id.includes(':opsform:'))&&view.data.links[0].url===options.find(c=>c.style===5)?.url);
    check('archive preview is private and only a signed decision by the original organizer can arm it',
      yes.length<=100&&await denied(()=>f.run(yes,r))&&await denied(()=>f.run(yes+'!'))&&!await get(key)&&
      await advanceArchive349(env)==='idle');
    await f.run(yes);
    check('date confirmation cannot replay and an earlier cancellation prevents the due worker from writing',
      await denied(()=>f.run(yes))&&await f.enable('dateoff')&&await advanceArchive349(env)==='idle'&&(await fixture()).patches===f.patches);
    await f.enable('date60');
    check('the deadline is measured from raid end even after signup and raid start',
      (await get(key)).due===at-300+3600&&await advanceArchive349(env)==='idle');
    await f.enable();
    const raced=await Promise.all([advanceArchive349(env),advanceArchive349(env)]);
    check('concurrent archive continuations issue one PATCH with archived only and check the resulting thread',
      raced.includes('archived')&&(await get(key)).mode==='archived'&&(await fixture()).patches===f.patches+1&&
      await advanceArchive349(env)==='idle'&&await denied(()=>f.enable()));
    for(const [mode,expected] of [['foreign','thread'],['locked','thread'],['edited','thread'],['denied','permissions'],
        ['quarantine','permissions'],['already','already'],['lost','unknown'],['refusal','refused']]){
      const t=await setup(mode);
      await t.enable();
      const status=await advanceArchive349(env);
      check('archive handles '+mode+' without repeat or overreach',
        status===expected&&await advanceArchive349(env)==='idle'&&(await fixture()).patches===t.patches+Number(['lost','refusal'].includes(mode)));
    }
    const edited=await setup('ok');await edited.enable();
    await db.prepare('UPDATE community_events SET revision=2 WHERE id=?').bind(eventId).run();
    check('a revision change invalidates an approved date',await advanceArchive349(env)==='changed'&&(await fixture()).patches===edited.patches);
    const forged=await setup('ok');await forged.enable();
    await save(receipt,{...forged.q,proof:'x'.repeat(43)});
    check('a changed forum proof cannot authorize a thread even with a valid ID',
      await advanceArchive349(env)==='changed'&&(await fixture()).patches===forged.patches);
    // The signup card's display changes at the start without a calendar edit.
    // The timer was approved against either the first post or an edited one.
    const roster382=await fieldsDigest382(env,eventId,1,rosterFields382([],5200));
    const presentation=async(q,display375)=>({...q,display375,
      proof:await sign(env.COOKIE_SECRET,'raid-forum342',JSON.stringify([eventId,o.id,o.birth,o.generation,o.version,
        q.revision,q.starts,q.due,q.nonce,q.token,...(q.series?[q.series,q.seal]:[]),display375,q.threadId]))});
    const clear=async q=>{
      const closed=await presentation(q,'closed');
      const name=new Date(q.starts*1000).toISOString().slice(0,10)+' UTC · Raid archive';
      await fixture('ok',{name,content:'**Signups closed** · <t:'+q.starts+':F>\nOpen /raid hub for the current calendar.',components:[]});
      await save(receipt,closed);
    };
    for(const mode of ['legacy','open']){
      const test=await setup('ok');
      const q=mode==='legacy'?test.q:await presentation(test.q,'open');
      await save(receipt,{...q,roster382});
      await test.enable();
      check('a rich '+mode+' starter waits for redaction without losing date approval',
        await advanceArchive349(env)==='idle'&&(await get(key)).mode==='armed'&&(await fixture()).patches===test.patches);
      await save(receipt,{...q,refreshPending:await presentation(q,'closed')});
      check('a pending '+mode+' card update cannot consume the archive timer',
        await advanceArchive349(env)==='idle'&&(await get(key)).mode==='armed');
      await clear(q);
      check('a signed '+mode+' to closed transition preserves the one-shot date timer',
        await advanceArchive349(env)==='archived'&&await advanceArchive349(env)==='idle'&&(await fixture()).patches===test.patches+1);
    }
    const replaced=await setup('ok');
    await replaced.enable();
    await clear({...replaced.q,nonce:'x'.repeat(22)});
    check('a signed replacement post cannot reuse the original archive approval',
      await advanceArchive349(env)==='changed'&&(await fixture()).patches===replaced.patches);
    const seriesFixture=async()=>{
      const t=await setup('ok',true);await t.enable('series0');
      check('existing series posts predate the archive grant and are skipped',await advanceArchive349(env)==='idle');
      // Move just the confirmation clock in this signed fixture. All scheduler
      // eligibility, publication and claim checks still run on real D1.
      const policy=await get(rule);policy.at=at-5000;delete policy.mac;
      policy.mac=await sign(env.COOKIE_SECRET,'raid-archive-receipt349',JSON.stringify([rule,policy]));
      await save(rule,policy);
      return t;
    };
    const skip=await seriesFixture();
    await skip.enable('dateoff');
    check('an individual skip overrides a recurring rule',await advanceArchive349(env)==='idle'&&(await fixture()).patches===skip.patches);
    const cancelled=await seriesFixture();
    await cancelled.enable('seriesoff');
    check('stopping inherited archives also covers posted dates',await advanceArchive349(env)==='idle'&&(await fixture()).patches===cancelled.patches);
    const later=await seriesFixture();
    await save(receipt,{...later.q,roster382});
    check('an inherited archive also waits for roster redaction without writing a date override',
      await advanceArchive349(env)==='idle'&&!await get(key)&&(await fixture()).patches===later.patches);
    await clear(later.q);
    check('a new signed series post triggers the existing scheduler and is archived once',
      await seriesDue336(env)&&await advanceArchive349(env)==='archived'&&await advanceArchive349(env)==='idle'&&
      (await fixture()).patches===later.patches+1&&!(await fixture()).unexpected);
    const override=await setup('ok',true);await override.enable();
    await save(rule,{mode:'armed',retain:at-1});
    check('a stale series approval cannot override an independent date timer',
      await advanceArchive349(env)==='archived'&&(await fixture()).patches===override.patches+1);
  }finally{
    await fixture('off');env.EVENT_DISCORD_DELIVERY=old;await clean();
  }
}
