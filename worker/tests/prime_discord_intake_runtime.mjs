import {handlePrimeDiscordIntake,isPrimeSubmitAction} from '../src/prime-discord-intake';
import {privacyBoundSubjectEnv,privacySubjectKey,readPrivacySubject} from '../src/privacy-serving-authority';
import {availBits} from '../src/site-data';
import {scheduleFields,scheduleText} from '../src/prime-discord-intake-fields';
import {primeApplicant,primeApplicationReceipt} from '../src/prime-discord-intake-account';

export async function checkPrimeDiscordIntake(base,raw,check) {
  const env={...base,SITE_GUILD_ID:base.GUILD_ID};
  const actor='800000000000000811', channel='800000000000000819', stranger='800000000000000812';
  const fields=(values)=>Object.entries(values).map(([custom_id,v])=>({type:18,component:Array.isArray(v)?
    {type:3,custom_id,values:v}:{type:4,custom_id,value:v}}));
  const call=async (type,custom_id,values={},who=actor,overrides={})=>{
    const b=privacyBoundSubjectEnv(env,who,await readPrivacySubject(env,who));
    const r=await handlePrimeDiscordIntake(b,{id:'800000000000000813',token:'fixture',guild_id:env.GUILD_ID,channel_id:channel,
      member:{user:{id:who,username:'fixture-applicant'},roles:[],pending:false},
      type,data:{custom_id,components:fields(values)},...overrides});
    return r.json();
  };
  const button=(message,label)=>message.data.components.flatMap(r=>r.components).find(c=>c.label===label).custom_id;
  const stepOne=await call(3,'primeapp:apply');
  check('PRIME application opens a native form and writes no profile or draft',stepOne.type===9&&stepOne.data.components.length===5&&
    !await raw.prepare('SELECT 1 FROM site_users WHERE discord_id=?').bind(actor).first());
  const char={first:'Ñò',last:'Example',level:'51',class:['priest'],role:['healer']};
  check('both name fields and level are required',
    (await call(5,stepOne.data.custom_id,{...char,last:''})).data.content.includes('separately')&&
    (await call(5,stepOne.data.custom_id,{...char,level:''})).data.content.includes('level'));
  const choose=async(key,change,plan='alerts')=>{
    const s=await call(5,key,change);
    const chooser=await call(3,button(s,'Choose membership'),{},actor,{message:{flags:64,embeds:s.data.embeds}});
    return call(5,chooser.data.custom_id,{summary:s.data.embeds[0].description,region:['na_central'],plans:[plan]});
  };
  const review=await choose(stepOne.data.custom_id,char);
  check('membership step returns private consent and character review',review.data.flags===64&&review.data.content.includes('permanent')&&review.data.embeds[0].description.includes('Ñò Example'));
  const finish=button(review,'I understand · Continue'), message={flags:64,embeds:review.data.embeds};
  check('copied continuation cannot open another member’s application',(await call(3,finish,{},stranger,{message})).type===4);
  const final=await call(3,finish,{},actor,{message});
  check('final modal collects availability, voice and both written answers',final.type===9&&final.data.components.length===5);
  const answers={summary:review.data.embeds[0].description,schedule:'America/Chicago | Sun 22-02; Tue 10-14',
    voice:['listen'],experience:'I started playing last month.',why:'I want to help other members learn dungeons.'};
  check('bad availability never provisions an applicant',(await call(5,final.data.custom_id,{...answers,schedule:'Not/AZone | Mon 18-21'})).data.content.includes('IANA')&&
    !await raw.prepare('SELECT 1 FROM site_users WHERE discord_id=?').bind(actor).first());
  const submitted=await call(5,final.data.custom_id,answers);
  const saved=await raw.prepare('SELECT a.*,u.in_server,s.state FROM site_applications a JOIN site_users u USING(discord_id) JOIN privacy_subjects s ON s.subject_id=u.discord_id WHERE discord_id=?').bind(actor).first();
  check('genuine first-time Discord applicant persists in the canonical intake and active privacy lifecycle',
    submitted.data.content.includes('saved for moderator')&&saved.status==='submitted'&&saved.state==='active'&&saved.character==='Ñò Example'&&
    JSON.parse(saved.answers).characterLevel===51&&JSON.parse(saved.answers).raidInterest===true&&JSON.parse(saved.answers).raidPings===true&&JSON.parse(saved.answers).why===answers.why&&saved.board_at===null&&saved.avail_tz==='America/Chicago'&&availBits(saved.avail).filter(Boolean).length===8);
  check('same-week schedule across midnight round trips with site timezone',
    scheduleFields(scheduleText(saved.avail,saved.avail_tz)).avail===saved.avail);
  const replay=await call(5,final.data.custom_id,answers);
  check('successful submit cannot be replayed into a second application',replay.data.content.includes('expired')&&
    (await raw.prepare("SELECT COUNT(*) AS n FROM audit WHERE actor=? AND action='site.application_submitted'").bind(actor).first()).n===1);
  const menu=await call(3,'primeapp:status'),profile=await call(3,button(menu,'Profile & references'));
  const optional={specialization:['holy'],professions:'Mining, Cooking',references:'Example Person',logs:'https://example.com/logs',extra:'Optional notes.'};
  const changed=await call(5,profile.data.custom_id,optional);
  const after=JSON.parse((await raw.prepare('SELECT answers FROM site_applications WHERE discord_id=?').bind(actor).first()).answers);
  check('optional profile fields save while preserving required answers and character level',changed.data.content.includes('changes were saved')&&after.specialization==='holy'&&after.characterLevel===51&&
    after.why===answers.why&&after.references[0].label==='Example Person'&&after.professions.includes('mining'));
  const readMain=()=>raw.prepare('SELECT character,class,answers,updated_at FROM site_applications WHERE discord_id=?').bind(actor).first();
  async function editClass(className,plan='raid'){
    const menu=await call(3,'primeapp:status'),edit=await call(3,button(menu,'Edit character & answers'));
    const summary=await choose(edit.data.custom_id,{...char,class:[className]},plan);
    const details=await call(3,button(summary,'I understand · Continue'),{},actor,{message:{flags:64,embeds:summary.data.embeds}});
    if(plan==='lead'){
      const id=details.data.custom_id;
      check('leading keeps the private deferred submit route and a different alert choice needs a new signature',
        id.length<=100&&isPrimeSubmitAction(id.slice('primeapp:'.length))&&
        (await call(5,id.replace(':submit-lead:',':submit-lead-alerts:'),answers)).data.content.includes('expired'));
    }
    return call(5,details.data.custom_id,{...answers,summary:summary.data.embeds[0].description});
  }
  for(const [plan,interested,leading,pings] of [['lead',true,true,false],['lead-alerts',true,true,true],['details',false,false,false]]){
    const result=await editClass('priest',plan);
    const current=JSON.parse((await readMain()).answers);
    check('Discord member plan '+plan+' preserves the chosen interests and explicit alert consent',
      result.data.content.includes('saved')&&current.raidInterest===interested&&current.raidLeading===leading&&current.raidPings===pings&&
      !!current.raidPingsAt===pings&&current.applicationTrack==='member'&&!current.targetOffice);
    if(leading)check('private Discord status shows the saved choice '+plan,
      (await call(3,'primeapp:status')).data.content.includes('Raid leading · alerts '+(pings?'on':'off')));
  }
  const oldAlt='ot1.111111111111.druid.30.0100';
  const builds={version:1,characters:[
    {character:'Ñò Example',class:'priest',build30:'',build60:''},
    {character:'Other Example',class:'druid',build30:oldAlt,build60:''}]};
  await env.DB.prepare("UPDATE site_applications SET answers=json_set(answers,'$.talentBuilds',json(?2)) WHERE discord_id=?1")
    .bind(actor,JSON.stringify(builds)).run();
  const swapped=await editClass('mage'),mage=await readMain(),swappedAnswers=JSON.parse(mage.answers);
  check('Discord class change resets class specialization and reanchors only the empty main while retaining historical alt builds',
    swapped.data.content.includes('specialization for your new class')&&mage.class==='mage'&&!swappedAnswers.specialization&&
    swappedAnswers.raidInterest===true&&swappedAnswers.raidPings===false&&swappedAnswers.talentBuilds.characters[0].class==='mage'&&swappedAnswers.talentBuilds.characters[1].build30===oldAlt&&
    swappedAnswers.professions.includes('mining')&&swappedAnswers.extra===after.extra);
  for(const key of ['$.talentBuild','$.talentBuilds.characters[0].build30']){
    await env.DB.prepare('UPDATE site_applications SET answers=json_set(answers,?2,?3) WHERE discord_id=?1')
      .bind(actor,key,'ot1.111111111111.mage.30.0100').run();
    const before=await readMain(),hold=await editClass('rogue'),unchanged=await readMain();
    check('Discord class change explicitly holds the saved main build at '+key,hold.data.content.includes('Talent builds')&&
      unchanged.class===before.class&&unchanged.answers===before.answers&&unchanged.updated_at===before.updated_at);
    await env.DB.prepare('UPDATE site_applications SET answers=?2 WHERE discord_id=?1').bind(actor,mage.answers).run();
  }
  const open=await call(3,'primeapp:status'),withdraw=await call(3,button(open,'Withdraw application'));
  await env.DB.prepare("UPDATE site_applications SET answers=json_set(answers,'$.extra','Website edit') WHERE discord_id=?").bind(actor).run();
  check('website edit between withdrawal confirmation and click wins',(await call(3,button(withdraw,'Confirm withdrawal'))).data.content.includes('expired'));
  const fresh=await call(3,'primeapp:status'),confirmed=await call(3,button(fresh,'Withdraw application'));
  check('applicant may withdraw the exact reviewed application',(await call(3,button(confirmed,'Confirm withdrawal'))).data.content.includes('was withdrawn'));
  const otherInteraction={guild_id:env.GUILD_ID,channel_id:channel,member:{user:{id:stranger,username:'fixture-next'},roles:[]}};
  const absent=await primeApplicant(env,otherInteraction);
  let rolledBack=false;
  try{await primeApplicationReceipt(env,otherInteraction,absent).commit(
    env.DB.prepare("UPDATE site_applications SET status='submitted' WHERE discord_id=?1 AND 0").bind(stranger),'site.application_submitted');}
  catch{rolledBack=true;}
  check('lost original submission rolls back both first-time account enrollment and audit',rolledBack&&
    !await raw.prepare('SELECT 1 FROM site_users WHERE discord_id=?').bind(stranger).first()&&!await readPrivacySubject(env,stranger)&&
    !await raw.prepare('SELECT 1 FROM audit WHERE actor=?').bind(stranger).first());
  await env.DB.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,original_session_version,original_session_expires,state,created_at,retain_until)
    VALUES(lower(hex(randomblob(16))),?1,lower(hex(randomblob(16))),lower(hex(randomblob(32))),0,0,'held',unixepoch(),unixepoch()+31622400)`).bind(stranger).run();
  check('outstanding subject erasure blocks intake without affecting unrelated current applicants',
    (await call(3,'primeapp:apply',{},stranger)).data.content.includes('cannot open')&&
    (await call(3,'primeapp:status')).data.content.includes('Withdrawn'));
  await env.DB.prepare("UPDATE privacy_serving_jobs SET state='complete',completed_at=unixepoch() WHERE subject_id=?1").bind(stranger).run();
  await env.DB.prepare("INSERT INTO privacy_denial_markers(subject_key,denied_at,retain_until,reason) VALUES(?1,unixepoch(),unixepoch()+31536000,'rejected_guild_application_or_membership')")
    .bind(await privacySubjectKey(env,stranger)).run();
  check('denial marker prevents profile creation',(await call(3,'primeapp:apply',{},stranger)).type===4&&!await raw.prepare('SELECT 1 FROM site_users WHERE discord_id=?').bind(stranger).first());
}
