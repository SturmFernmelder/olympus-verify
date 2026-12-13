import {operations343,tools343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {DISCORD_BOT_OWNER_225 as owner} from '../src/discord-command-owner225';

const held=async fn=>{try{await fn();return false;}catch{return true;}};
const option=(v,prefix)=>v.actions.find(c=>c.label.startsWith(prefix)).value;
const includes=(v,s)=>v.lines.some(l=>l.includes(s));
export async function checkGroups356(env,check,o,r){
  const db=env.DB,id='permissions356'.padEnd(22,'g'),at=Math.floor(Date.now()/1000),start=at+7200;
  const cfg={...env,SITE_ADMINS:[o.id,owner].join(','),DISCORD_BOT_TOKEN:'synthetic-groups356'};
  const mode=s=>{cfg.DISCORD_BOT_TOKEN='synthetic-groups356'+(s?'-'+s:'');};
  const capture=id=>captureGuildActor219(cfg,{type:2,data:{name:'raid'},guild_id:o.guild,member:{user:{id}}},at,at);
  const policy='raid-groups356:forever',draft='raid-tools343:group-review356',board='raid-tools343:prep356:'+id;
  const temporary='raid-resources343:'+id;
  const read=k=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(k).first('value');
  const prior=await db.prepare('SELECT * FROM site_settings WHERE key IN (?,?)').bind(policy,draft).all();
  const hadMember=!!await db.prepare('SELECT 1 FROM members WHERE discord_id=?').bind(owner).first();
  const existed=!!await db.prepare('SELECT 1 FROM site_users WHERE discord_id=?').bind(owner).first();
  const hadSubject=!!await db.prepare('SELECT 1 FROM privacy_subjects WHERE subject_id=?').bind(owner).first();
  try{
    const [a,leader,member]=await Promise.all([capture(owner),capture(o.id),capture(r.id)]);
    await db.batch([
      db.prepare('DELETE FROM site_settings WHERE key IN (?,?)').bind(policy,draft),
      db.prepare('INSERT OR IGNORE INTO members(discord_id,banned) VALUES(?,0)').bind(owner),
      db.prepare("INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) VALUES('groupstest356','Fixture','Player-3560-CFFEABCD',?1,'member',?2,?2)").bind(owner,at),
      db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Preparation',?2,60,?2+3600,?3,unixepoch(),unixepoch(),?2+86400)").bind(id,start,o.id)
    ]);
    let [e]=await readCalendar219(cfg,member,id);
    const settings=(v='view',fields={},actor=a)=>operations343(cfg,actor,e,'grouproles',v,fields);
    const prep=(v='view',actor=member)=>operations343(cfg,actor,e,'groups',v,{});
    const control=(actor,key,action='opsview')=>['r222',actor.id,actor.deadline,action,id,e.revision,tools343.findIndex(t=>t.key===key)+1].join(':');
    const menu=async(actor,key,choice)=>{
      const data=choice?{component_type:3,values:[choice],custom_id:control(actor,key,'opschoose')}:{component_type:2,custom_id:control(actor,key)};
      const view=await raidHub222(cfg,actor,{type:3,guild_id:actor.guild,data});
      assertGuildAnswer219(view);
      return view;
    };
    const fields={raiders:'800000000000035611',assistants:'800000000000035612',managers:'800000000000035613'};
    const review=async(v='form',f=fields)=>option(await settings(v,v==='form'?f:{}),'Apply');
    const original=await prep(),organizer=await prep('view',leader);
    check('permission groups default off, organizer keeps prep, only the owner edits roles',
      !original.actions&&!includes(original,'Flasks')&&includes(organizer,'Event organizer')&&option(organizer,'Prioritize')&&
      await held(()=>settings('view',{},leader))&&await held(()=>settings('view',{},member)));
    const ownerMenu=await menu(a,'grouproles');
    const btn=ownerMenu.components.flatMap(row=>row.components).find(c=>c.label==='Review permission groups');
    const modal=raidModal222({type:3,guild_id:a.guild,data:{component_type:2,custom_id:btn.custom_id}},a);
    const list=await settings('roles:0');
    check('owner can browse eligible roles and open the three-field Discord form',
      modal.data.components.length===3&&modal.data.components.every(r=>r.components[0].label.length<=45)&&
      includes(list,'Supply crew')&&!includes(list,'Integration')&&!includes(list,'Quarantine'));
    for(const bad of [a.guild,'1579159787281850475','800000000000035614',fields.managers,'1234',r.id])
      check('invalid or overlapping preparation role is refused · '+bad,await held(()=>review('form',{...fields,raiders:bad})));
    const discard=await settings('form',fields);
    await settings(option(discard,'Discard'));
    check('discarded review is powerless',await held(()=>settings(option(discard,'Apply')))&&await read(policy)===null);
    const apply=await review();
    check('owner review alone has no effect and no display names are stored',!(await prep()).actions&&!(await read(draft)).includes('Supply crew'));
    for(const state of ['missing','rename','managed','duplicate','outage']){
      mode(state);
      check('cannot confirm against changed or unavailable roles · '+state,await held(()=>settings(apply))&&await read(policy)===null);
    }
    mode();
    await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())")
      .bind(temporary,JSON.stringify({state:'review',role:fields.raiders})).run();
    check('a renamed seat role held for cleanup stays out of the directory and confirmation',
      !includes(await settings('roles:0'),'Supply crew')&&await held(()=>settings(apply))&&await read(policy)===null);
    await db.prepare('DELETE FROM site_settings WHERE key=?').bind(temporary).run();
    await settings(apply);
    const supply=await prep(),flasks=option(supply,'Mark ready · Flasks');
    check('confirmation applies once and a raider sees only supply controls without role inventory',
      await held(()=>settings(apply))&&includes(supply,'Raiders')&&!JSON.stringify(supply).includes(fields.managers)&&
      supply.actions.length===4&&!supply.actions.some(c=>/Prioritize|Summon/.test(c.label)));
    for(const state of ['lost','managed','missing','quarantine','outage']){
      mode(state);
      check('changed live grant prevents a previously displayed task · '+state,await held(()=>prep(flasks))&&await read(board)===null);
    }
    mode('lost');
    check('role loss hides the shared board',!(await prep()).actions&&!includes(await prep(),'Flasks'));
    mode();
    const result=await menu(member,'groups',flasks);
    check('private Discord selection writes a shared task and refuses repeated or foreign use',
      result.embeds[0].description.includes('Ready · Flasks')&&await held(()=>prep(flasks))&&await held(()=>prep(flasks,leader)));
    mode('both');
    const assistant=await prep();
    check('multiple current groups give assistant coordination without manager controls',
      includes(assistant,'Raiders, Assistants')&&option(assistant,'Reopen · Flasks')&&option(assistant,'Mark ready · Summon')&&
      !assistant.actions.some(c=>/Prioritize|cooldown/.test(c.label)));
    await prep(option(assistant,'Mark ready · Summon'));
    mode('manager');
    const manager=await prep();
    check('manager cannot sign off unfinished preparation or obtain staff access',
      !manager.actions.some(c=>c.label.startsWith('Sign off'))&&await held(()=>settings('view',{},member))&&
      await held(()=>operations343(cfg,member,e,'advanced','view',{})));
    await prep(option(manager,'Prioritize · Voice'));
    const managerTask=option(await prep(),'Mark ready · Interrupt');
    mode('assistant');
    check('priority is visible to the crew and a manager action cannot survive demotion',
      includes(await prep(),'Priority · Voice')&&await held(()=>prep(managerTask)));
    for(const label of ['Raid food','Repair','Voice'])await prep(option(await prep(),'Mark ready · '+label));
    mode('manager');
    await prep(option(await prep(),'Mark ready · Interrupt'));
    await prep(option(await prep(),'Sign off'));
    mode();
    const locked=await prep();
    check('signed-off preparation stays read only for raiders',includes(locked,'Signed off')&&locked.actions.length===1);
    await prep(option(await prep('view',leader),'Reopen preparation'),leader);
    await prep(option(await prep('view',leader),'Reopen · Flasks'),leader);
    const beforeReset=option(await prep(),'Mark ready · Flasks'),individual=await review('reset:raiders');
    check('a reset also requires review',!!(await prep()).actions);
    await settings(individual);
    mode('assistant');
    check('reset for one group does not disable another',includes(await prep(),'Assistants'));
    mode();
    check('a removed role immediately loses the checklist',!(await prep()).actions&&await held(()=>prep(beforeReset)));
    await settings(await review());
    check('reapplying a role cannot revive an old task',await held(()=>prep(beforeReset)));
    const record=await read(board),beforeEdit=option(await prep(),'Mark ready · Flasks');
    check('checklist remains anonymous and bounded by the event',
      JSON.parse(record).retain===e.retain_until&&![r.id,o.id,owner,fields.raiders].some(x=>record.includes(x))&&
      (await db.prepare('SELECT updated_by FROM site_settings WHERE key=?').bind(board).first()).updated_by===null);
    const reset=await review('reset:all');
    await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(id).run();
    check('stale event object cannot read a board or confirm settings',await held(()=>prep())&&await held(()=>settings(reset)));
    [e]=await readCalendar219(cfg,member,id);
    check('event edits start fresh and retire previous controls',includes(await prep(),'0 of 6')&&await held(()=>prep(beforeEdit))&&await held(()=>settings(reset)));
    const fresh=await prep();
    const concurrent=await Promise.allSettled(['Flasks','Raid food'].map(task=>prep(option(fresh,'Mark ready · '+task))));
    check('two simultaneous edits to the same checklist cannot overwrite each other',
      concurrent.filter(v=>v.status==='fulfilled').length===1&&includes(await prep(),'1 of 6'));
    await settings(await review('reset:all'));
    check('reviewed reset leaves only organizer controls',!(await prep()).actions&&option(await prep('view',leader),'Prioritize'));
    await db.prepare("UPDATE community_events SET status='cancelled' WHERE id=?").bind(id).run();
    check('cancelled events have no writable preparation controls',!(await prep('view',leader)).actions&&!((await settings()).form));
  }finally{
    await db.batch([
      db.prepare('DELETE FROM site_settings WHERE key IN (?,?,?,?)').bind(policy,draft,board,temporary),
      ...prior.results.map(v=>db.prepare('INSERT INTO site_settings(key,value,updated_at,updated_by) VALUES(?,?,?,?)').bind(v.key,v.value,v.updated_at,v.updated_by)),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
      db.prepare("DELETE FROM characters WHERE name_key='groupstest356'")
    ]);
    if(!hadMember)await db.prepare('DELETE FROM members WHERE discord_id=?').bind(owner).run();
    if(!existed)await db.prepare('DELETE FROM site_users WHERE discord_id=?').bind(owner).run();
    if(!hadSubject)await db.prepare('DELETE FROM privacy_subjects WHERE subject_id=?').bind(owner).run();
  }
}
