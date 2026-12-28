import {operations343,tools343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {targets333} from '../src/raid-signup-details333';
import {profilesForm349,profileFileForm350} from '../src/raid-profiles349';
import {clearSettingsAttribution348} from '../src/raid-feeds-data348';
import {communityPackedExportPlan,communityScopedExportPlan} from '../src/community-data-registry';

const held=async f=>{try{await f();return false;}catch{return true;}};
const fields=overrides=>({slot:'1',name:'',start:'',title:'',details:'',...overrides});
const scope='raid-tools343:profile349:*';
export async function checkProfiles349(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,id='profiles349'.padEnd(22,'p'),at=Math.floor(Date.now()/1000);
  const when=Math.floor(at/60)*60+86400*7;
  const time=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
  const count=()=>db.prepare("SELECT COUNT(*) n FROM community_events WHERE starts_at=?1 AND title='Creation profile raid'").bind(when).first('n');
  const saved=()=>db.prepare("SELECT COUNT(*) n FROM site_settings WHERE key GLOB ? AND key NOT GLOB '*:0'").bind(scope).first('n');
  const projected=async(type,subject)=>{
    const plan=type(env,subject,['raid_teams']);
    return plan.shape(await db.batch(plan.statements)).raid_teams.records.filter(row=>row.entry.startsWith('raidCreationProfile:'));
  };
  const fixture=[['compositionTargets333','priest/holy=2',2],['signupDeadline332',90],['signupPause341'],
    ['raidSignupForm338',{questions:['Bring buffs?'],emoji:{tank:'🛡️'}}],
    ['seatPolicy335',{slot:'farm',version:3,limits:[{kind:'role',key:'healer',max:3}]}]];
  try{
    await db.batch([
      db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,capacity,role_targets,created_by,created_at,updated_at,retain_until)
        VALUES(?1,?1,'Template seed','Private staging text',?2,120,?2+7200,20,'{"tank":2,"healer":3,"damage":15}',?3,unixepoch(),unixepoch(),?2+36000)`).bind(id,at+7200,o.id),
      db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
        VALUES(?1,?2,'yes','accepted',?3,unixepoch())`).bind(id,r.id,at+7200),
      ...fixture.map(row=>db.prepare("INSERT INTO community_event_changes(event_id,action,at,fields) VALUES(?1,'updated',unixepoch(),?2)").bind(id,JSON.stringify(row)))]);
    const [event]=await readCalendar219(env,o,id);
    const run=(value,body={},actor=o,anchor=event)=>operations343(env,actor,anchor,'profiles',value,body);
    const preview=async data=>(await run('form',fields(data))).actions[0].value;
    const endpoint='/raid-planning';
    const get=async cookie=>(await api(cookie,endpoint+'?view=signup&event='+id,null,'GET',env)).data;
    const owner=await get(officerCookie),member=await get(regularCookie);
    const post=(value,body={},other=false,tool='profiles')=>api(other?regularCookie:officerCookie,endpoint,
      {viewer:(other?member:owner).viewer,action:'operation343',event:id,revision:1,tool,value,fields:body},'POST',env);
    check('creation profiles require a witnessed, authorized guild organizer',owner.tools.some(t=>t.key==='profiles')&&
      !member.tools.some(t=>t.key==='profiles')&&(await post('view',{},true)).status!==200&&
      await held(()=>run('view',{},r))&&await held(()=>run('view',{},{...o})));
    const index=tools343.findIndex(t=>t.key==='profiles')+1;
    const open=async(type,data)=>{
      const view=await raidHub222(env,o,{type,guild_id:o.guild,data});
      assertGuildAnswer219(view);
      return view;
    };
    const control=(v,label)=>v.components.flatMap(row=>row.components).find(c=>c.label===label||c.placeholder===label);
    const desk=await open(3,{custom_id:['r222',o.id,o.deadline,'opsview',id,event.revision,index].join(':'),component_type:2});
    const modal=raidModal222({type:3,guild_id:o.guild,data:{custom_id:control(desk,profilesForm349.title).custom_id,component_type:2}},o).data;
    const seed=fields({name:'Friday Farm',title:'Creation profile raid',details:'Bring an elixir'});
    const draft=await open(5,{custom_id:modal.custom_id,components:modal.components.map(({components:[f]})=>
      ({type:1,components:[{type:4,custom_id:f.custom_id,value:seed[f.custom_id]}]}))});
    const select=control(draft,'Choose an action'),token=select.options[0].value;
    check('Discord profile save is a private preview with bounded fields and no previous notes or signup data',
      modal.components.length===5&&modal.components.every(x=>x.components[0].label.length<=45)&&
      /Friday Farm/.test(draft.embeds[0].description)&&!/Private staging|accepted/.test(draft.embeds[0].description)&&
      !JSON.stringify(draft).includes(r.id)&&await saved()===0);
    const confirmed=await open(3,{custom_id:select.custom_id,component_type:3,values:[token]});
    check('Discord confirmation creates a single private setup visible to the organizer on the website',
      /Saved profile 1/.test(confirmed.embeds[0].description)&&await saved()===1&&
      (await post('view')).data.lines.some(l=>l.includes('Friday Farm'))&&await held(()=>run(token)));
    const fileWeb=(value,body={},other=false)=>post(value,body,other,'profilefile');
    const fileIndex=tools343.findIndex(t=>t.key==='profilefile')+1;
    const fileDesk=await open(3,{custom_id:['r222',o.id,o.deadline,'opsview',id,event.revision,fileIndex].join(':'),component_type:2});
    const exportsMenu=control(fileDesk,'Choose an action');
    const shown=await open(3,{custom_id:exportsMenu.custom_id,component_type:3,values:[exportsMenu.options[0].value]});
    const {copy:file}=(await fileWeb('export:1')).data,packet=JSON.parse(file);
    check('both clients export the same setup without profile name, private notes, event identifiers or signup data',
      shown.embeds[0].description.includes(file)&&packet.format==='olympus-raid-profile-v1'&&
      packet.signupForm.emoji.tank==='🛡️'&&packet.signupForm.questions[0]==='Bring buffs?'&&packet.seatPolicy.limits==='role/healer=3'&&
      packet.composition==='priest/holy=2'&&packet.lead===90&&packet.roleTargets.damage===15&&packet.capacity===20&&
      !['Private staging','Friday Farm','nonce','retain','starts',id,o.id,r.id].some(x=>file.includes(x))&&
      !member.tools.some(t=>t.key==='profilefile')&&(await fileWeb('export:1',{},true)).status!==200);
    const data={slot:'2',name:'Imported Farm',file};
    const form=raidModal222({type:3,guild_id:o.guild,data:{custom_id:control(fileDesk,profileFileForm350.title).custom_id,component_type:2}},o).data;
    const proposed=await open(5,{custom_id:form.custom_id,components:form.components.map(({components:[f]})=>
      ({type:1,components:[{type:4,custom_id:f.custom_id,value:data[f.custom_id]}]}))});
    const confirm=control(proposed,'Choose an action'),confirmValue=confirm.options[0].value;
    check('Discord import only previews the full setup and refuses a confirmation submitted to another tool',
      ['Imported Farm','20 seats','priest/holy=2','90 minutes','Bring buffs?','Automatic seating','Bring an elixir'].every(x=>
        proposed.embeds[0].description.includes(x))&&await held(()=>run(confirmValue))&&await saved()===1&&await count()===0);
    await open(3,{custom_id:confirm.custom_id,component_type:3,values:[confirmValue]});
    check('an imported profile round trips across clients and can only be saved once',
      await saved()===2&&(await fileWeb('export:2')).data.copy===file&&await count()===0&&
      await held(()=>operations343(env,o,event,'profilefile',confirmValue,{})));
    const invalid=[{format:'other'},{destination:'elsewhere'},{lead:43201},{minutes:1},{title:'@everyone'},
      {title:'Join discord.com/invite/raid'},{details:'Loot at example.org/private'},{details:'FTP://files/private'},
      {details:'mailto:coordinator'},{details:'API_TOKEN=fixture'},{title:'Test apiKey=fixture'},
      {details:'discord.com/api/webhooks/example/fixture'},{details:'https://example.org/api/webhooks/fixture'},
      {signupForm:{questions:['Checked example.org/plan?'],emoji:{}}},
      {capacity:19},{roleTargets:{tank:null,healer:1,damage:1}},{composition:'priest=2,priest/holy=1'},
      {signupForm:{questions:['First?','First?'],emoji:{}}},{signupForm:{questions:[],emoji:{tank:'<:shield:800000000000000350>'}}},
      {seatPolicy:{...packet.seatPolicy,limits:'role/member=1'}},{seatPolicy:{...packet.seatPolicy,grants:[]}}];
    for(const edit of invalid)check('profile import rejects invalid '+Object.keys(edit)[0]+' · '+invalid.indexOf(edit),
      await held(()=>operations343(env,o,event,'profilefile','form',{...data,file:JSON.stringify({...packet,...edit})})));
    const single={...packet,capacity:1,lead:1,roleTargets:{tank:1,healer:0,damage:0},composition:'warrior=1',seatPolicy:null,
      title:'MC · 8:30 p.m. CT',details:'Arrive by 20:15. Bring 2.5 stacks.',signupForm:{questions:['Ready by 20:30?','Can you tank?'],emoji:{}}};
    const replaceFile=await fileWeb('form',{...data,file:JSON.stringify(single,null,2)});
    const saveFile=replaceFile.data.actions[0].value;
    check('website import requests explicit replacement and shows one seat and a one-minute deadline',
      replaceFile.data.lines[0].includes('Replace Imported Farm')&&replaceFile.data.lines.some(l=>l.includes('1 seat ·')&&l.includes('1 minute before'))&&
      replaceFile.data.lines.some(l=>l.includes('Ready by 20:30?'))&&replaceFile.data.lines.some(l=>l.includes('8:30 p.m. CT'))&&
      (await fileWeb('export:2')).data.copy===file&&(await fileWeb(saveFile,{},true)).status!==200);
    check('confirmed website replacement preserves the source slot and existing raids',
      (await fileWeb(saveFile)).status===200&&(await fileWeb('export:1')).data.copy===file&&
      JSON.parse((await fileWeb('export:2')).data.copy).capacity===1&&await count()===0);
    await run((await run('remove:2')).actions[0].value);
    check('invalid numbers, mixed intents, unsafe text and expired signup deadlines fail before a schedule',
      await held(()=>preview({slot:'11',name:'Extra'}))&&await held(()=>preview({name:'Wrong',start:time(when)}))&&
      await held(()=>preview({name:'example.org'}))&&await held(()=>preview({start:time(when),details:'Check example.org/private'}))&&
      await held(()=>preview({name:'Unsafe',details:'@everyone'}))&&await held(()=>preview({start:time(at+600)}))&&
      await held(()=>preview({start:'2027-02-29 19:00 UTC'}))&&await held(()=>preview({start:'2027-03-14 02:30 America/Chicago'})));
    const obsolete=await preview({slot:'10',name:'Spare'}),
      second=await preview({slot:'10',name:'Alt Farm',title:'Creation profile raid'});
    check('concurrent previews cannot overwrite a more recent review',await held(()=>run(obsolete)));
    await run(second);
    const removeTen=(await run('remove:10')).actions[0].value;
    const replace=await run('form',fields({slot:'10',name:'Updated Farm',title:'Creation profile raid'}));
    await run(replace.actions[0].value);
    check('profile replacement invalidates a stale deletion and preserves separate profiles',await saved()===2&&await held(()=>run(removeTen))&&
      (await run('view')).lines.some(l=>l.includes('Updated Farm'))&&(await run('show:1')).lines[0].includes('Friday Farm'));
    const staged=await post('form',fields({start:time(when)}));
    check('a website date preview reports capacity, targets, deadline, signup questions and policy before creating anything',
      staged.status===200&&['20 seats','priest/holy=2','90 minutes','Bring buffs?','Automatic seating','Bring an elixir']
        .every(x=>staged.data.lines.join(' ').includes(x))&&await count()===0);
    const create=staged.data.actions[0].value;
    check('profile confirmations reject a forged signature or a different user',
      (await post(create.slice(0,-1)+(create.endsWith('x')?'y':'x'))).status!==200&&(await post(create,{},true)).status!==200);
    const race=await Promise.all([post(create),post(create)]);
    const made=race.find(x=>x.status===200)?.data.copy;
    check('racing website confirms share one event and repeat readback',!!made&&await count()===1&&
      race.filter(x=>x.status===200).every(x=>x.data.copy===made)&&(await post(create)).data.copy===made,{statuses:race.map(x=>x.status)});
    const [e]=await readCalendar219(env,o,made);
    check('new setup restores targets, icons and automatic seats and skips the old manual pause and participants',
      e.starts_at===when&&e.capacity===20&&e.duration_min===120&&e.signup_cutoff===when-90*60&&!e.signup_paused_at&&
      e.details==='Bring an elixir'&&e.yes===0&&e.accepted===0&&JSON.parse(e.seat_policy).limits[0].max===3&&
      JSON.parse(e.signup_form).emoji.tank==='🛡️'&&(await targets333(env,o,e))[0].spec==='holy'&&
      await db.prepare("SELECT json_extract(role_targets,'$.damage') d FROM community_events WHERE id=?").bind(made).first('d')===15);
    check('no post, reminder, roster or multiple creation records result from duplicated controls',
      !await db.prepare('SELECT 1 FROM community_event_deliveries WHERE event_id=?1 UNION ALL SELECT 1 FROM community_event_reminders WHERE event_id=?1 UNION ALL SELECT 1 FROM community_event_signups WHERE event_id=?1').bind(made).first()&&
      await db.prepare("SELECT COUNT(*) n FROM community_event_changes WHERE event_id=? AND action='created'").bind(made).first('n')===1&&
      await db.prepare("SELECT COUNT(*) n FROM audit WHERE subject=? AND action='community.event_created'").bind(made).first('n')===1);
    check('a saved profile without notes must supply them before a public scheduling review',
      await held(()=>preview({slot:'10',start:time(when)})));
    const duplicate=await preview({slot:'10',start:time(when),details:'Bring an elixir'});
    check('another slot cannot duplicate a scheduled title and instant',await held(()=>run(duplicate))&&await count()===1);
    const remove=(await run('remove:10')).actions[0].value;
    await run(remove);
    check('reviewed profile deletion leaves created raids untouched',await saved()===1&&await count()===1&&await held(()=>run(duplicate)));
    const pending=await preview({start:time(when+7200)});
    const copy=await projected(communityScopedExportPlan,o.id),packed=await projected(communityPackedExportPlan,o.id);
    check('both owner projections contain settings and preview without internal nonces or another member’s records',
      copy.length===2&&JSON.stringify(copy)===JSON.stringify(packed)&&copy.every(row=>row.value.settings.title==='Creation profile raid')&&
      !JSON.stringify(copy).includes('nonce')&&!(await projected(communityPackedExportPlan,r.id)).length);
    await db.prepare(`WITH RECURSIVE slots(n) AS (SELECT 2 UNION ALL SELECT n+1 FROM slots WHERE n<10)
      INSERT INTO site_settings(key,value,updated_by,updated_at)
      SELECT substr(key,1,length(key)-1)||n,json_set(value,'$.number',n),updated_by,updated_at
      FROM site_settings,slots WHERE key GLOB ?1 AND key GLOB '*:1' AND updated_by=?2`).bind(scope,o.id).run();
    const full=await projected(communityPackedExportPlan,o.id);
    const deskFull=await open(3,{custom_id:['r222',o.id,o.deadline,'opsview',id,event.revision,index].join(':'),component_type:2});
    check('ten saved profiles and one draft fit a private Discord menu and the packed account copy',
      full.length===11&&full.filter(row=>row.value.draft).length===1&&
      new Set(full.filter(row=>!row.value.draft).map(row=>row.value.number)).size===10&&
      control(deskFull,'Choose an action').options.length===10);
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.retain',unixepoch()) WHERE key GLOB ? AND key GLOB '*:0'").bind(scope).run();
    check('an expired preview cannot authorize another event',await held(()=>run(pending)));
    await db.prepare("UPDATE community_events SET op_id='team316:private349' WHERE id=?").bind(id).run();
    check('a private team event cannot seed a profile even for its creator',await held(()=>run('view')));
    const erase='800000000000000349';
    await db.prepare('UPDATE site_settings SET updated_by=? WHERE key GLOB ?').bind(erase,scope).run();
    await clearSettingsAttribution348(env,erase).run();
    check('account erasure clears both saved profiles and draft settings',!await db.prepare('SELECT 1 FROM site_settings WHERE key GLOB ?').bind(scope).first());
  }finally{
    await db.batch([
      db.prepare('DELETE FROM site_settings WHERE key GLOB ?').bind(scope),
      db.prepare("DELETE FROM site_settings WHERE key IN(SELECT 'raid-forum342:'||id FROM community_events WHERE title='Creation profile raid')"),
      db.prepare("DELETE FROM community_event_signups WHERE event_id=?").bind(id),
      db.prepare("DELETE FROM audit WHERE action='community.event_created' AND subject IN(SELECT id FROM community_events WHERE title='Creation profile raid')"),
      db.prepare("DELETE FROM community_event_changes WHERE event_id IN(SELECT id FROM community_events WHERE id=? OR title='Creation profile raid')").bind(id),
      db.prepare("DELETE FROM community_events WHERE id=? OR title='Creation profile raid'").bind(id)]);
  }
}
