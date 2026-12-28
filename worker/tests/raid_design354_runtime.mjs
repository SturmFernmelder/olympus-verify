import {rsvpFixture417} from './raid_applications417_runtime.mjs';
import {dictionary354,matches354} from '../src/raid-categories354';
import {operations343,tools343} from '../src/raid-ops343';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {cadenceField354} from '../src/raid-cadence354';
import {nextSeries336,advanceSeries336,seriesView336} from '../src/raid-series336';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {communityPackedExportPlan,communityScopedExportPlan} from '../src/community-data-registry';

const held=async fn=>{try{await fn();return false;}catch{return true;}};
const option=(v,label)=>v.actions.find(x=>x.label.startsWith(label)).value;
export async function checkDesign354(env,check,o,r,api,cookie,ordinary){
  const db=env.DB,id='design354'.padEnd(22,'s'),at=Math.floor(Date.now()/1000),start=at+7320;
  const slot='raid-signup-template330:'+o.guild+':pickup';
  const incompatible='raid-signup-template330:'+o.guild+':farm';
  const priorFarm=await db.prepare('SELECT * FROM site_settings WHERE key=?').bind(incompatible).first();
  const before=await db.prepare('SELECT * FROM site_settings WHERE key=?').bind(slot).first();
  const copy=async(plan,user)=>{
    const v=plan(env,user,['raid_teams']);
    return v.shape(await db.batch(v.statements)).raid_teams.records.filter(x=>x.entry==='raidDesigns');
  };
  try{
    await db.batch([
      db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Design test',?2,120,?2+7200,?3,unixepoch(),unixepoch(),?2+2592000)").bind(id,start,o.id),
      db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,decision,raid_role,rsvp_starts_at,updated_at) VALUES(?1,?2,'yes','accepted','healer',?3,unixepoch())").bind(id,r.id,start),
      db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,spec,revision) VALUES(?1,?2,'priest','holy',1)").bind(id,r.id),
      db.prepare("INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())").bind(slot,JSON.stringify({revision:17,settings:{minutes:160,capacity:20,roleTargets:null}}))]);
    const [e]=await readCalendar219(env,o,id);
    const run=(tool,value='view',f={},actor=o)=>operations343(env,actor,e,tool,value,f);
    const signup=async c=>(await api(c,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
    const owner=await signup(cookie),viewer=await signup(ordinary);
    const post=(body,restricted=false)=>api(restricted?ordinary:cookie,'/raid-planning',
      {viewer:(restricted?viewer:owner).viewer,event:id,revision:e.revision,...body},'POST',env);
    const website=(tool,value='view',fields={},restricted=false)=>post({action:'operation343',tool,value,fields},restricted);
    check('design and creation controls require current organizer authority',owner.tools.some(t=>t.key==='quick')&&
      (await website('vocabulary','view',{},true)).status!==200&&await held(()=>run('quick','view',{},r)));
    for(const key of ['quick','vocabulary']){
      const idx=tools343.findIndex(t=>t.key===key)+1;
      const view=await raidHub222(env,o,{type:3,guild_id:o.guild,data:{component_type:2,
        custom_id:['r222',o.id,o.deadline,'opsview',id,e.revision,idx].join(':')}});
      assertGuildAnswer219(view);
      const btn=view.components.flatMap(row=>row.components).find(c=>c.label===tools343[idx-1].form.title);
      const modal=raidModal222({type:3,guild_id:o.guild,data:{custom_id:btn.custom_id,component_type:2}},o);
      check(key+' private Discord menu and input fit',modal.data.components[0].components[0].label.length<=45);
    }
    const vocab=(v,f)=>run('vocabulary',v,f);
    const squad=dictionary354('Melee = Champion > role/melee').groups[0];
    check('split damage aliases never assume a preference from class alone',
      matches354(squad,{role:'damage',preference:'melee'})&&!matches354(squad,{role:'damage',cls:'warrior'})&&
      !matches354(squad,{role:'damage',preference:'ranged'}));
    const starter=await vocab('starter:specs');
    check('individual aliases expose the exact class, spec and role and reject mentions and ambiguous choices',
      starter.copy.includes('Torch > mage/fire+damage')&&await held(()=>vocab('form',{text:'Team = @everyone > role/healer'}))&&
      await held(()=>vocab('form',{text:'Team = Bear > warrior, bear > druid'})));
    const example=(await vocab('view')).copy;
    const review=await vocab('form',{text:example});
    const save=review.actions[0].value;
    await vocab(save);
    check('named groups support class, spec and role selectors, reject replays and refuse invalid combinations',
      await held(()=>vocab(save))&&await held(()=>vocab('form',{text:'Bad = priest/fury'}))&&await held(()=>vocab('form',{text:'@everyone = priest'})));
    const list=await run('explorer','categories');
    const clerics=option(list,'Clerics');
    const one=await run('explorer',clerics);
    check('roster filter matches a current accepted declaration, keeps the original role and offers custom order',
      one.title==='Progression crew'&&one.lines.some(l=>l.includes('priest/holy')&&l.includes('healer')&&l.includes('Clerics'))&&one.actions.length<=25);
    const progress=await run('layout','form',{code:'',order:'POB',color:'',style:''});
    check('a private layout includes seat progress, open spots and waitlist without adding names',
      progress.card.lines.length===3&&progress.card.lines[1].includes('No fixed capacity')&&progress.actions.length<=25);
    const card=await run('layout','form',{code:'',order:'GS',color:'',style:''});
    const keep=option(card,'Add to my cards');
    await run('layout',keep);
    const gallery=await run('layout','gallery');
    const restored=await run('layout',option(gallery,'Use 1'));
    const anonymous=await run('layout',option(restored,'Copy anonymous'));
    check('reusable card shows named composition without leaking it through anonymous export',
      restored.card.title==='Progression crew'&&restored.card.lines[0].includes('Clerics 1')&&!anonymous.copy.includes('Clerics')&&await held(()=>run('layout',keep)));
    const saved=await copy(communityPackedExportPlan,o.id);
    check('both privacy copies cover private vocabulary and gallery without another actor or draft nonce',
      saved.length===1&&JSON.stringify(saved)===JSON.stringify(await copy(communityScopedExportPlan,o.id))&&
      !JSON.stringify(saved).includes('nonce')&&!(await copy(communityPackedExportPlan,r.id)).length);
    await run('layout',option(gallery,'Remove 1'));

    const labels=(v='view',actor=r)=>run('labels',v,{},actor);
    const publicList=async()=>(await website('labels','view',{},true)).data;
    const share=async()=>vocab((await vocab('sharing')).actions[0].value);
    check('personal category labels are hidden before an explicit per-date approval',
      !(await publicList()).actions&&viewer.tools.some(t=>t.key==='labels'));
    await share();
    const menu=await publicList(),group=option(menu,'Clerics');
    // The new Discord interaction arrives after the website menu was drawn.
    const issued=Math.floor(Date.now()/1000);
    r=await captureGuildActor219(env,{type:2,data:{name:'raid'},guild_id:r.guild,member:{user:{id:r.id}}},issued,issued);
    const pick=option(await labels(group),'2. paladin / holy');
    let declaration=option(await labels(pick),'Confirm my declaration');
    // Interleave a second real D1 commit just after reading the design or
    // immediately before the actor's write batch. Do not synthesize results.
    const revokeDuring=async(fn,mode,afterRead=false)=>{
      const original=await db.prepare("SELECT key,value FROM site_settings WHERE key GLOB 'raid-tools343:designer354:*' AND updated_by=?").bind(o.id).first();
      const v=JSON.parse(original.value);
      if(mode==='nonce')v.nonce='new-publication';
      if(mode==='date')v.display=[];
      const update=db.prepare('UPDATE site_settings SET value=?,updated_by=? WHERE key=? AND value=?')
        .bind(JSON.stringify(v),mode==='issuer'?r.id:o.id,original.key,original.value);
      let interleaved=false;
      env.DB={prepare:q=>db.prepare(q),async batch(statements){
        if(!afterRead&&!interleaved&&statements.length>2)interleaved=(await update.run()).meta.changes===1;
        const rows=await db.batch(statements);
        if(afterRead&&!interleaved)interleaved=(await update.run()).meta.changes===1;
        return rows;
      }};
      try{await fn();return false;}
      catch(error){
        if(!error.message.startsWith('Reopen Signup by category'))throw error;
        return interleaved;
      }finally{
        env.DB=db;
        await db.prepare('UPDATE site_settings SET value=?,updated_by=? WHERE key=?').bind(original.value,o.id,original.key).run();
      }
    };
    check('issuer withdrawal after the initial read keeps the shared heading and menu private',
      await revokeDuring(()=>labels(),'issuer',true));
    const reserve=JSON.stringify(['reserve343','fixture',start,'priest']);
    await db.prepare("INSERT INTO community_event_changes(event_id,action,actor,at,fields) VALUES(?,'updated',?,unixepoch(),?)").bind(id,r.id,reserve).run();
    const hasReserve=()=>db.prepare('SELECT 1 FROM community_event_changes WHERE event_id=? AND actor=? AND fields=?').bind(id,r.id,reserve).first();
    check('unsharing this date during a class confirmation leaves the declaration and item reserve intact',
      await revokeDuring(()=>labels(declaration),'date')&&await hasReserve()&&
      await db.prepare("SELECT 1 FROM raid_signup_details333 WHERE event_id=? AND discord_id=? AND class_name='priest' AND revision=1").bind(id,r.id).first());
    const specChoice=async(spec,verb)=>{
      const group=option(await labels(),'Clerics');
      const choice=(await labels(group)).actions.find(b=>b.label.includes(spec)).value;
      return option(await labels(choice),verb);
    };
    const advanced=(v,fields={})=>website('advanced',v,fields);
    const cap=await advanced('form',{lang:'',alarms:'',trigger:'',roles:'',specs:'1'});
    const outdatedBackup=await specChoice('priest / discipline','Add backup');
    const limited=await advanced(cap.data.actions[0].value);
    check('website single-spec limit holds the older choice on both surfaces',limited.status===200&&
      await held(()=>labels(outdatedBackup))&&await held(()=>specChoice('priest / discipline','Add backup')));
    await advanced((await advanced('reset:specs')).data.actions[0].value);
    const backup=await specChoice('priest / discipline','Add backup');
    const backupResult=await website('labels',backup,{},true);
    check('an additional spec belongs only to the original signup and preserves primary, reserve and seat',
      backupResult.status===200&&await held(()=>labels(backup))&&await held(()=>labels(backup,o))&&await hasReserve()&&
      await db.prepare("SELECT 1 FROM raid_signup_details333 d JOIN community_event_signups s ON d.discord_id=s.discord_id AND d.event_id=s.event_id WHERE d.event_id=? AND d.discord_id=? AND d.class_name='priest' AND d.spec='holy' AND d.revision=1 AND s.decision='accepted'").bind(id,r.id).first());
    await labels(await specChoice('priest / shadow','Add backup'));
    const altCopy=async plan=>{const v=plan(env,r.id,['raid_teams']);return v.shape(await db.batch(v.statements)).raid_teams.records.find(x=>x.entry==='raidAltSpecs');};
    const alternatives=await altCopy(communityPackedExportPlan);
    check('both officer review and private exports reflect two backups without exposing their proof',
      (await vocab('flex:0')).lines.some(l=>l.includes('discipline, shadow'))&&alternatives.value[0].additional.join()==='discipline,shadow'&&
      JSON.stringify(alternatives)===JSON.stringify(await altCopy(communityScopedExportPlan))&&!JSON.stringify(alternatives).includes('nonce'));
    await labels(await specChoice('priest / shadow','Remove backup'));
    check('removing one backup preserves the other and holds a superseded declaration',await held(()=>labels(declaration))&&
      (await vocab('flex:0')).lines.some(l=>l.endsWith('discipline')));
    declaration=await specChoice('paladin / holy','Confirm my declaration');
    const idx=tools343.findIndex(t=>t.key==='labels')+1;
    const choose=v=>raidHub222(env,r,{type:3,guild_id:r.guild,data:{component_type:3,values:[v],
      custom_id:['r222',r.id,r.deadline,'opschoose',id,e.revision,idx].join(':')}});
    const reply=await choose(declaration);
    assertGuildAnswer219(reply);
    check('a website category selection submits one canonical class and spec in Discord only for the original player',
      menu.title==='Progression crew'&&(await vocab('flex:0')).lines.some(l=>l.includes('No additional'))&&!await hasReserve()&&reply.embeds[0].description.includes('Declaration saved')&&
      !JSON.stringify(menu).includes(o.id)&&await held(()=>labels(declaration))&&await held(()=>labels(declaration,o))&&
      await db.prepare("SELECT 1 FROM raid_signup_details333 WHERE event_id=? AND discord_id=? AND class_name='paladin' AND spec='holy'").bind(id,r.id).first());
    const firstReply=async()=>{
      const group=option(await labels('view',o),'Support');
      const role=option(await labels(group,o),'1. healer');
      return option(await labels(role,o),'Confirm my healer RSVP');
    };
    const outdated=await firstReply();
    await share();
    check('hiding a shared list withdraws old signup controls',!(await publicList()).actions&&await held(()=>labels(outdated,o)));
    await share();
    const response=await firstReply();
    check('an issuer or publication change at the RSVP write boundary leaves the player without a reply',
      await revokeDuring(()=>labels(response,o),'nonce')&&await revokeDuring(()=>labels(response,o),'issuer')&&
      !await db.prepare("SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=?").bind(id,o.id).first());
    const posted=await website('labels',response);
    check('role aliases require a personally confirmed first reply and never overwrite one',
      posted.status===200&&posted.data.application417==='healer'&&await rsvpFixture417(env,o,id,e.revision,'healer')&&await held(()=>labels(response,o))&&
      await db.prepare("SELECT 1 FROM community_event_signups WHERE event_id=? AND discord_id=? AND raid_role='healer' AND decision IS NULL").bind(id,o.id).first());
    await clearSettingsAttribution348(env,r.id).run();
    check('erasure removes additional choices',!(await altCopy(communityPackedExportPlan)));
    const priorGroup=option(await labels(),'Clerics');
    const remove=await vocab(option(await vocab('view'),'Remove Clerics'));
    await vocab(remove.actions[0].value);
    check('an organizer edit requires a fresh signup share',!(await publicList()).actions&&await held(()=>labels(priorGroup)));
    const reset=await vocab('reset');
    await vocab(reset.actions[0].value);
    check('separate category removal invalidates the old roster page and reset is explicit',
      await held(()=>run('explorer',clerics))&&!(await vocab('view')).actions.some(x=>x.label==='Review reset'));

    const instant=Math.floor(at/60)*60+17*86400;
    const local=when=>new Date(when*1000).toISOString().slice(0,16);
    const line=local(instant).replace('T',' ')+' UTC slot=pickup min=90 roles=2/4/14 lead=30 | Quick test | Shared title';
    const quick=text=>run('quick','form',{line:text});
    const first=await quick(line);
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.revision',18) WHERE key=?").bind(slot).run();
    check('a changed shared starter, unknown flags, repeated flags and an over-capacity request fail closed',
      await held(()=>run('quick',first.actions[0].value))&&await held(()=>quick(line.replace('min=90','url=evil')))&&
      await held(()=>quick(line.replace('min=90','min=90 min=30')))&&await held(()=>quick(line.replace('min=90','cap=12'))));
    const form={questions:['Review example.org first?'],emoji:{}};
    await db.prepare('INSERT OR REPLACE INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())')
      .bind(incompatible,JSON.stringify({revision:1,settings:{minutes:120,capacity:40,roleTargets:null,signupForm:form}})).run();
    const starters=await run('quick'),blank=await quick(line.replace('slot=pickup','slot=blank'));
    check('one incompatible shared template is excluded without blocking blank or another valid starter',
      !starters.actions.some(x=>x.value==='start:12')&&starters.actions.some(x=>x.value==='start:13')&&
      blank.actions[0].value.startsWith('create:14:')&&await held(()=>quick(line.replace('slot=pickup','slot=farm'))));
    const v2=(await run('quick','v2:20')).copy,goals=await quick(v2);
    check('the multi-line raid creator previews class goals and rejects duplicates, destinations and overfilled goals',
      goals.lines.some(l=>l.includes('priest/holy=1'))&&await held(()=>quick(v2+'\ncap=30'))&&
      await held(()=>quick(v2+'\nchannel=other'))&&await held(()=>quick(v2.replace('warrior=1','warrior=20'))));
    const proposed=await website('quick','form',{line});
    const create=proposed.data.actions[0].value;
    const result=await run('quick',create),again=await run('quick',create);
    const [raid]=await readCalendar219(env,o,result.copy);
    check('one-line web preview and private Discord confirmation create only one guild date with reviewed settings',
      result.copy===again.copy&&raid.title==='Quick test'&&raid.capacity===20&&raid.duration_min===90&&raid.signup_cutoff===instant-1800&&
      !(await db.prepare('SELECT 1 FROM community_event_signups WHERE event_id=?1 UNION ALL SELECT 1 FROM community_event_deliveries WHERE event_id=?1').bind(result.copy).first()));
    const every={action:'series',days:10,wall:local(at+3*86400),zone:'UTC',seriesRevision:0};
    const denied=await post({...every,days:25}),ok=await post(every),created=await advanceSeries336(env);
    const state=await seriesView336(env,o,id);
    const stopped=await post({action:'stopSeries',seriesRevision:1});
    check('ten-day cadence is editable and the scheduler advances its local date exactly once',denied.status!==200&&ok.status===200&&
      created==='created'&&state.s.wall===local(at+13*86400)&&stopped.status===200);
    const daily=nextSeries336({wall:'2027-03-14T02:30',zone:'America/Chicago',weeks:cadenceField354('1d')},Date.parse('2027-03-14T00:00Z')/1000);
    check('daily gaps skip the missing local hour and old two-week fields preserve meaning',
      daily.wall==='2027-03-15T02:30'&&cadenceField354('2')===2&&await held(()=>cadenceField354('0d')));
    const user='800000000000000354';
    await db.prepare("UPDATE site_settings SET updated_by=? WHERE key GLOB 'raid-tools343:designer354:*'").bind(user).run();
    await clearSettingsAttribution348(env,user).run();
    check('account erasure removes personal designs',!await db.prepare("SELECT 1 FROM site_settings WHERE key GLOB 'raid-tools343:designer354:*'").first());
  }finally{
    const clause=" IN (SELECT id FROM community_events WHERE title IN ('Design test','Quick test'))";
    await db.batch([
      db.prepare('DELETE FROM site_settings WHERE key=?').bind(incompatible),
      db.prepare("DELETE FROM site_settings WHERE key=? OR key GLOB 'raid-tools343:designer354:*' OR key GLOB 'raid-tools343:profile349:*' OR key GLOB 'raid-tools343:spec355:*'").bind(slot),
      db.prepare('DELETE FROM raid_signup_details333 WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare("DELETE FROM audit WHERE action='community.event_created' AND subject"+clause),
      db.prepare('DELETE FROM community_event_changes WHERE event_id'+clause),
      db.prepare("DELETE FROM community_events WHERE title IN ('Design test','Quick test')")]);
    if(priorFarm)await db.prepare('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)')
      .bind(incompatible,priorFarm.value,priorFarm.updated_at,priorFarm.updated_by).run();
    if(before)await db.prepare('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)')
      .bind(slot,before.value,before.updated_at,before.updated_by).run();
  }
}
