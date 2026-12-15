import {recurring343,publicationTime343} from '../src/raid-recurring343';
import {advanceSeries336,configureSeries336,seriesView336} from '../src/raid-series336';
import {forumOperation342,advanceForum342,forumButton342} from '../src/raid-forum342';
import {sign} from '../src/site-core';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {metadataFields219} from '../src/guild-calendar-metadata219';

// The outbound fixture is installed by qualification-workerd. No live services.
const fixture=async mode=>(await fetch('https://discord.com/__fixture/raid-forum342',{
  method:'POST',body:JSON.stringify({mode})
})).json();

export async function checkRecurring343(env,check,o,r,api,officerCookie){
  const db=env.DB,now=Math.floor(Date.now()/1000),day=86400;
  const utc=t=>Date.parse(t+'Z')/1000;
  const sunday={days:0,time:'12:00'};
  const stamp=(t,p=sunday)=>publicationTime343(utc(t),p);
  check('Chicago noon follows both DST changes and Sundays go back a full week',
    stamp('2027-03-09T00:00')===utc('2027-03-07T18:00')&&
    stamp('2027-03-16T00:00')===utc('2027-03-14T17:00')&&
    stamp('2027-11-09T01:00')===utc('2027-11-07T18:00')&&
    stamp('2027-03-21T18:00')===utc('2027-03-14T17:00'));
  check('custom local dates omit missing and repeated Chicago hours',
    stamp('2027-03-16T00:00',{days:1,time:'02:30'})===null&&
    stamp('2027-11-09T01:00',{days:1,time:'01:30'})===null&&
    stamp('2027-03-16T00:00',{days:1,time:'12:15'})===utc('2027-03-14T17:15'));

  const prev=env.EVENT_DISCORD_DELIVERY;
  env.EVENT_DISCORD_DELIVERY='on';
  const first=await fixture('ok'),seriesKeys=[];
  const key=id=>'raid-forum342:'+id;
  const read=async id=>JSON.parse(await db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key(id)).first('value'));
  const denied=async fn=>{try{await fn();return false;}catch{return true;}};
  const trigger=async id=>{
    // Move only this signed fixture deadline. Real Worker clocks, authorization,
    // CAS claims, scheduler guards and the Discord readback remain intact.
    const q=await read(id);
    q.due=Math.floor(Date.now()/1000)-1;
    q.proof=await sign(env.COOKIE_SECRET,'raid-forum342',
      JSON.stringify([id,o.id,o.birth,o.generation,o.version,q.revision,q.starts,q.due,q.nonce,q.token,q.series,q.seal]));
    await db.prepare('UPDATE site_settings SET value=?1 WHERE key=?2').bind(JSON.stringify(q),key(id)).run();
  };
  async function start(label,days){
    const e={id:('recurring343'+label).padEnd(22,'x'),revision:1};
    await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
      VALUES(?1,?1,'Recurring 343 fixture '||?5,'Private preparation',?2,60,?2+3600,?3,?4,?4,?2+2592000)`)
      .bind(e.id,now+day,o.id,now,label).run();
    const view=()=>seriesView336(env,o,e.id);
    const change=async d=>configureSeries336(env,o,e.id,1,(await view()).s?.revision??0,d?
      {zone:'UTC',wall:new Date((now+d*day)*1000).toISOString().slice(0,16),weeks:1}:null);
    await change(days);
    const k=(await view()).raw.key;
    seriesKeys.push(k);
    const dates=async()=>(await db.prepare("SELECT id,starts_at FROM community_events WHERE substr(op_id,1,33)=? ORDER BY starts_at")
      .bind('series336:'+k.slice('raid-series336:'.length)+':').all()).results;
    const run=(value='view',fields={})=>recurring343(env,o,e,value,fields);
    const opt=async()=>run((await run('sunday')).actions[0].value);
    const stop=async()=>run((await run()).actions.find(a=>a.value.startsWith('off')).value);
    return {e,k,view,run,change,dates,opt,stop};
  }
  try{
    const a=await start('first',2);
    const control=(id,value)=>({type:3,guild_id:o.guild,data:{custom_id:id,component_type:value?3:2,...(value?{values:[value]}:{})}});
    const open=async i=>{
      const answer=await raidHub222(env,o,i);
      assertGuildAnswer219(answer);
      return {controls:answer.components.flatMap(r=>r.components),description:answer.embeds[0].description};
    };
    const tools=await open(control(['r222',o.id,o.deadline,'raidops',a.e.id,1,1].join(':')));
    const tool=label=>open(control(tools.controls.find(b=>b.label===label).custom_id));
    const posts=await tool('Recurring signup posts'),presets=await tool('Advanced templates');
    const launch=posts.controls.find(b=>b.label==='Preview recurring signup posts');
    const modal=raidModal222(control(launch.custom_id),o);
    const customPreview=await open({type:5,guild_id:o.guild,data:{custom_id:modal.data.custom_id,
      components:modal.data.components.map(r=>({type:1,components:[{type:4,custom_id:r.components[0].custom_id,
        value:r.components[0].custom_id==='days'?'1':'08:15'}]}))}});
    const selector=presets.controls.find(b=>b.type===3);
    const example=await open(control(selector.custom_id,selector.options.find(x=>x.value==='sample20').value));
    check('private Discord previews both a custom posting time and reusable template without enrollment',
      customPreview.description.includes('08:15')&&example.description.includes('OLY1 180 20')&&!(await a.view()).s.publication);
    const status=await advanceSeries336(env);
    const [existing]=await a.dates();
    const manual={due:now+1200},seed=a.e.id;
    const p=await forumOperation342(env,o,seed,1,{action:'forumPreview',...manual});
    await forumOperation342(env,o,seed,1,{action:'forumSchedule',...manual,token:p.token});
    check('existing series have no enrollment and current signup posts are preserved',
      status==='created'&&existing&&!await read(existing.id)&&!(await a.view()).s.publication);
    const preview=await a.run('sunday'),choice=preview.actions[0].value;
    check('original organizer must confirm, custom timing is validated and previews send nothing',
      choice.length<=95&&!preview.lines.join('').includes('Private preparation')&&!(await a.view()).s.publication&&
      await denied(()=>recurring343(env,r,a.e,choice,{}))&&await denied(()=>a.run(choice+'x'))&&
      await denied(()=>a.run('form',{days:'15',time:'12:00'}))&&await denied(()=>a.run('form',{days:'3',time:'25:15'}))&&
      (await fixture()).posts===first.posts);
    await a.run(choice);
    const custom=await a.run('form',{days:'2',time:'16:45'});
    check('stale consent cannot replay and the preview respects selected timing',await denied(()=>a.run(choice))&&
      custom.lines.some(l=>l.includes('16:45'))&&!await read(existing.id));
    await a.run(custom.actions[0].value);
    await Promise.all([advanceSeries336(env),advanceSeries336(env)]);
    await advanceSeries336(env);
    const all=await a.dates(),[,second,third]=all;
    const secondQ=await read(second.id),thirdQ=await read(third.id);
    check('calendar creation and automatic posting commit once per occurrence under concurrent advances',
      all.length===3&&!await read(existing.id)&&secondQ.state==='queued'&&thirdQ.state==='queued'&&secondQ.seal===thirdQ.seal&&
      !JSON.stringify(secondQ).includes(o.id)&&secondQ.due===publicationTime343(second.starts_at,{days:2,time:'16:45'}));
    await trigger(second.id);
    const sent=await Promise.all([advanceForum342(env),advanceForum342(env)]);
    check('automatic jobs use the same terminal claim and readback as manual jobs',
      sent.filter(s=>s==='posted').length===1&&(await read(second.id)).state==='posted'&&(await fixture()).posts===first.posts+1);
    const posted=await fixture(),thread=posted.thread.id;
    const update=eventId=>api(officerCookie,'/events/update',{eventId,revision:1,durationMin:240},'POST',env);
    const edit=await update(second.id);
    await advanceSeries336(env);
    const refreshed=await fixture(),current=await read(second.id);
    check('a rolling series updates its existing starter without changing the publication rule or other dates',
      edit.status===200&&refreshed.thread.id===thread&&refreshed.posts===posted.posts&&refreshed.edits===posted.edits+1&&
      refreshed.message.content.includes('4 hours (240 minutes)')&&await forumButton342(env,second.id,2,thread,thread)&&
      current.series===secondQ.series&&current.seal===secondQ.seal&&(await read(third.id)).revision===1);
    const future=await update(third.id);
    await advanceSeries336(env);
    const revision=await read(third.id);
    check('an edited future occurrence retains the approved automatic publication time and grant',
      future.status===200&&revision.state==='queued'&&revision.revision===2&&revision.due===thirdQ.due&&
      revision.series===thirdQ.series&&revision.seal===thirdQ.seal&&(await fixture()).posts===posted.posts);
    await a.stop();
    const audit=await db.prepare(`SELECT fields FROM community_event_changes
      WHERE event_id=? AND actor=? AND json_extract(fields,'$[0]')='seriesPublication343'`).bind(seed,o.id).all();
    check('an organizer privacy copy can label each opt-in and opt-out without exposing scheduling approvals',
      audit.results.length===3&&audit.results.every(x=>metadataFields219(x.fields)?.length===1)&&
      !metadataFields219(JSON.stringify(['seriesPublication343','invalid'])));
    check('opting out clears outstanding automatic dates but preserves posted and manual receipts',
      (await read(third.id)).state==='none'&&(await read(second.id)).state==='posted'&&(await read(seed)).state==='queued'&&
      !(await a.view()).s.publication&&await denied(()=>a.run(custom.actions[0].value)));
    await a.change(null);
    const b=await start('second',9);
    await b.opt();
    await advanceSeries336(env);
    const [old]=await b.dates();
    const queued=await read(old.id);
    await b.change(11);
    check('editing the series clock ends the old grant and cancels its queued dates',queued.state==='queued'&&
      queued.due===publicationTime343(old.starts_at,sunday)&&(await read(old.id)).state==='none'&&!(await b.view()).s.publication);
    await b.opt();
    await advanceSeries336(env);
    await advanceSeries336(env);
    const [,changed,last]=await b.dates();
    await fixture('unknown');
    await trigger(changed.id);
    const uncertain=await advanceForum342(env);
    await b.change(null);
    check('stopping the series clears unclaimed timers and never retries an uncertain delivery',
      uncertain==='unknown'&&(await read(changed.id)).state==='unknown'&&(await read(last.id)).state==='none'&&
      await advanceForum342(env)==='idle'&&(await fixture()).posts===first.posts+2);
  }finally{
    await fixture('off');
    env.EVENT_DISCORD_DELIVERY=prev;
    const pending=await db.prepare("SELECT id FROM community_events WHERE title IN ('Recurring 343 fixture first','Recurring 343 fixture second')").all();
    const cleanup=seriesKeys.map(k=>db.prepare('DELETE FROM site_settings WHERE key=?').bind(k));
    for(const {id} of pending.results)cleanup.push(db.prepare('DELETE FROM site_settings WHERE key=?').bind(key(id)),
      db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id));
    if(cleanup.length)await db.batch(cleanup);
  }
}
