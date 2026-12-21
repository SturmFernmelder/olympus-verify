import {operations343} from '../src/raid-ops343';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {readCalendar219} from '../src/guild-calendar219';
import {pointWallet339,pointsOpen339,writeRaidPoints339} from '../src/raid-points339';
import {communityScopedEraseStatements} from '../src/community-data-registry';

const refused=async f=>{try{await f();return false;}catch{return true;}};
const fields=(operation,amount,rows='all',reason='correction')=>({operation,amount,rows,reason});
export async function checkDkp348(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,id='dkp348-guild'.padEnd(22,'z'),start=Math.floor(Date.now()/1000)-900;
  const prefix='raid-tools343:dkp:'+id+':'+start+':';
  const wallet=a=>pointWallet339(env,a,a.deadline);
  const balance=async a=>(await wallet(a)).balance;
  const count=()=>db.prepare("SELECT count(*) n FROM raid_points339 WHERE subject IN (?,?)").bind(o.id,r.id).first('n');
  if(await count())throw Error('DKP needs isolated test wallets');
  await db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'DKP fixture',?2,60,?2+3600,?3,?2,?2,?2+86400)`).bind(id,start,o.id).run();
  try{
    for(const [a,name] of [[o,'Test Officer'],[r,'Test Attendee']]){
      await db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,character_name,character_key,status,rsvp_starts_at,updated_at,decision,decision_revision)
        VALUES(?1,?2,?3,lower(?3),'yes',?4,?4,'accepted',1)`).bind(id,a.id,name,start).run();
      await db.prepare(`INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at,source)
        VALUES(?1,?2,'present',?3,'officer')`).bind(id,a.id,start+10).run();
    }
    const [e]=await readCalendar219(env,o,id);
    const tool=(value,body={},a=o)=>operations343(env,a,e,'dkp',value,body);
    const preview=async body=>(await tool('form',body)).actions[0].value;
    const click=async(a,key,choice)=>{
      const view=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{custom_id:key,component_type:choice?3:2,...(choice?{values:[choice]}:{})}});
      assertGuildAnswer219(view);
      return view;
    };
    const control=(v,text)=>v.components.flatMap(row=>row.components).find(c=>c.label===text||c.placeholder===text);
    const menu=a=>click(a,['r222',a.id,a.deadline,'raidops',id,1,1].join(':'));
    const firstPage=await menu(o);
    check('the finder shares the first page with DKP without displacing staff controls',
      !!control(firstPage,'Find a raid command')&&!!control(firstPage,'DKP adjustments')&&
      firstPage.components.length<=5&&firstPage.components.every(row=>row.components.length<=5));
    const desk=await click(o,control(firstPage,'DKP adjustments').custom_id);
    const open=control(desk,'Preview DKP adjustment');
    const modal=raidModal222({type:3,guild_id:o.guild,data:{custom_id:open.custom_id,component_type:2}},o);
    const pot=fields('split','11','1,2','share');
    const view=await raidHub222(env,o,{type:5,guild_id:o.guild,data:{custom_id:modal.data.custom_id,components:
      modal.data.components.map(row=>({type:1,components:[{type:4,custom_id:row.components[0].custom_id,value:pot[row.components[0].custom_id]}]}))}});
    assertGuildAnswer219(view);
    const select=control(view,'Choose an action'),confirm=select.options[0].value;
    check('Discord DKP shows the whole split, rounding, identities and reason privately before any write',
      view.embeds[0].description.includes('Test Officer · 0 → 6')&&view.embeds[0].description.includes('Test Attendee · 0 → 5')&&
      view.embeds[0].description.includes('share')&&!JSON.stringify(view).includes(r.id)&&confirm.length<=100&&await count()===0);
    check('members cannot see DKP controls or authorize an adjustment and a forged amount fails',
      !control(await menu(r),'DKP adjustments')&&await refused(()=>tool('view',{},r))&&await refused(()=>tool(confirm,{},r))&&
      await refused(()=>tool(confirm.replace(':11:',':12:')))&&await count()===0);
    for(const bad of [fields('set','10001'),fields('split','1'),fields('split','20001'),fields('multiply','10.01'),
      fields('add','0'),fields('add','10001'),fields('subtract','-1'),fields('subtract','1'),fields('add','01'),
      fields('set','2','1,1'),fields('set','1','9'),fields('set','1','1','private'),fields('multiply','1e2')])
      check('DKP rejects out-of-range, duplicate or unreviewed input '+Object.values(bad).join(' '),await refused(()=>preview(bad)));
    const attendance=source=>db.prepare('UPDATE community_event_attendance SET source=? WHERE event_id=? AND discord_id=?').bind(source,id,r.id).run();
    await attendance('observed');
    check('changed officer attendance blocks the entire previewed split',await refused(()=>tool(confirm))&&await count()===0);
    await attendance('officer');
    const native=await click(o,select.custom_id,confirm);
    check('Discord applies the split once without activating attendance spending or disclosing another wallet',
      native.embeds[0].description.includes('2 changes recorded')&&await balance(o)===6&&await balance(r)===5&&
      !(await pointsOpen339(env,o,id,e.revision,start,o.deadline)).active&&await refused(()=>tool(confirm))&&
      (await wallet(r)).rows[0].kind==='DKP split · share');
    const endpoint='/raid-planning',get=async cookie=>(await api(cookie,endpoint+'?view=signup&event='+id,null,'GET',env)).data;
    const owner=await get(officerCookie),member=await get(regularCookie);
    const post=(cookie,viewer,value,body={})=>api(cookie,endpoint,{viewer,action:'operation343',event:id,revision:1,tool:'dkp',value,fields:body},'POST',env);
    const standings=await post(officerCookie,owner.viewer,'standings');
    check('event points standings are private, read-only and show no account keys',
      standings.status===200&&standings.data.lines[1].includes('Test Officer · 6 points')&&
      !JSON.stringify(standings.data).includes(o.id)&&!JSON.stringify(standings.data).includes(r.id)&&
      !standings.data.definition&&(await post(regularCookie,member.viewer,'standings')).status!==200&&await count()===2);
    const staged=await post(officerCookie,owner.viewer,'form',fields('multiply','1.50','2','bonus'));
    check('website DKP is organizer-only and a multiplier rounds a fractional balance down on preview',
      owner.tools.some(t=>t.key==='dkp')&&!member.tools.some(t=>t.key==='dkp')&&staged.status===200&&
      staged.data.lines.some(line=>line.includes('Test Attendee · 5 → 7'))&&(await post(regularCookie,member.viewer,'view')).status!==200);
    const raceToken=staged.data.actions[0].value;
    const race=await Promise.all([post(officerCookie,owner.viewer,raceToken),post(officerCookie,owner.viewer,raceToken)]);
    check('racing website confirmations scale only once and share the existing wallet',
      race.filter(x=>x.status===200).length===1&&await balance(r)===7&&await balance(o)===6&&await count()===3);
    const first=await preview(fields('set','3')),second=await preview(fields('set','4','2'));
    await tool(second);
    check('one changed wallet blocks every participant in an earlier batch without consuming a loot lot',
      await refused(()=>tool(first))&&await balance(o)===6&&await balance(r)===4&&
      (await wallet(r)).rows[0].kind==='DKP set · correction'&&(await wallet(r)).rows[0].lot===0);
    const ledger=await tool('ledger:0'),reverse=ledger.actions.find(b=>b.label.includes('set · correction'));
    const undo=(await tool(reverse.value)).actions[0].value;
    await tool(undo);
    check('matched DKP reversal restores the prior balance once and preserves the original receipt',
      await balance(r)===7&&await refused(()=>tool(undo))&&await refused(()=>tool(first))&&
      (await wallet(r)).rows[0].reversed_receipt===(await wallet(r)).rows[1].receipt);
    const award=await writeRaidPoints339(env,o,id,1,o.deadline,'award',r.id,0,2);
    const spend=await writeRaidPoints339(env,r,id,1,r.deadline,'spend',r.id,1,8);
    const split=ledger.actions.find(b=>b.label.includes('split · share'));
    check('ordinary awards and spending still work and spending prevents a negative group undo',
      award.applied&&spend.applied&&await balance(r)===1&&await refused(()=>tool(split.value))&&await balance(o)===6);
    const index=(await db.prepare("SELECT key,value FROM site_settings WHERE key GLOB ?").bind(prefix+'*').all()).results;
    check('DKP occurrence index contains only expiring signed references',
      index.length===3&&index.every(x=>Object.keys(JSON.parse(x.value)).sort().join(',')==='retain,seal')&&
      ![r.id,o.id,'Test Attendee','Test Officer'].some(s=>JSON.stringify(index).includes(s)));
    const capture={...env,DB:{prepare(sql){return {bind(...args){return {sql,args};}};}}};
    const erase=a=>db.batch(communityScopedEraseStatements(capture,a.id,['raid_teams']).filter(q=>q.sql.includes('raid_points339')).map(q=>db.prepare(q.sql).bind(...q.args)));
    await erase(o);
    check('officer erasure removes attribution and their own wallet while preserving other balances',
      await balance(o)===0&&await balance(r)===1&&!await db.prepare('SELECT 1 FROM raid_points339 WHERE recorded_by=? LIMIT 1').bind(o.id).first());
    await erase(r);
    check('participant erasure removes all adjustments and reversals and leaves no readable ledger item',
      await count()===0&&(await tool('ledger:0')).actions.length===1);

    // Add 39 separate accounts. Refuse an oversized raid before selecting
    // all, then bench one and exercise the actual 40-person Discord preview.
    const numbered="WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<39) ";
    const subject="'8000000003480000'||printf('%02d',x)",name="'Participant '||printf('%02d',x)||' Long character name trial'";
    await db.batch([
      db.prepare(numbered+"INSERT INTO site_users(discord_id,username,first_login,last_login) SELECT "+subject+",'private348'||x,?1,?1 FROM n").bind(start),
      db.prepare(numbered+"INSERT INTO members(discord_id) SELECT "+subject+" FROM n"),
      db.prepare(numbered+"INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at,verified_at) SELECT lower("+name+"),"+name+",'Player-348-'||printf('%08x',x),"+subject+",'member',?1,?1 FROM n").bind(start),
      db.prepare(numbered+"INSERT INTO community_event_signups(event_id,discord_id,character_name,character_key,status,rsvp_starts_at,updated_at,decision) SELECT ?1,"+subject+","+name+",lower("+name+"),'yes',?2,?2,'accepted' FROM n").bind(id,start),
      db.prepare(numbered+"INSERT INTO community_event_attendance(event_id,discord_id,state,source,recorded_at) SELECT ?1,"+subject+",'present','officer',?2 FROM n").bind(id,start+10)
    ]);
    check('selecting all never silently truncates 41 attendees',!(await tool('view')).form&&await refused(()=>preview(fields('add','1'))));
    await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=? AND discord_id='800000000348000039'").bind(id).run();
    const full=await tool('form',fields('split','400000','all','share'));
    const token=full.actions[0].value;
    const before=env.SITE_ADMINS;
    try{
      env.SITE_ADMINS='';
      check('losing current adjustment authority cancels the approval',await refused(()=>tool(token))&&await count()===0);
    }finally{env.SITE_ADMINS=before;}
    const bulk=await click(o,select.custom_id,token);
    const bulkLedger=await click(o,control(bulk,'Choose an action').custom_id,'ledger:0');
    const menu348=control(bulkLedger,'Choose an action');
    const reviewed=await click(o,menu348.custom_id,menu348.options.find(v=>v.value.startsWith('undo:')).value);
    const totals=await db.prepare("SELECT count(*) n,sum(amount) pot FROM raid_points339 WHERE event_id GLOB 'DKP*' AND starts_at=?").bind(start).first();
    check('one maximum split reaches all 40 seats, preserves the total and fits both Discord reviews',
      full.lines.length===42&&token.length<=100&&totals.n===40&&totals.pot===400000&&
      reviewed.embeds[0].description.split('\n').length===42&&reviewed.embeds[0].description.length<=4096&&
      !await db.prepare("SELECT 1 FROM raid_points339 WHERE subject='800000000348000039'").first());
    check('scaling may not exceed the per-member bound and subtract cannot go negative',
      await refused(()=>preview(fields('multiply','10')))&&await refused(()=>preview(fields('subtract','10001'))));
    await tool(await preview(fields('subtract','10000')));
    await tool(await preview(fields('add','12','1,40','bonus')));
    check('subtract applies to every selected seat and add supports both ends of the selection mask',
      await balance(o)===12&&await balance(r)===0&&
      await db.prepare("SELECT sum(amount) n FROM raid_points339 WHERE subject='800000000348000038'").first('n')===12);
    const rankMenu=control(desk,'Choose an action');
    const ranked=await click(o,rankMenu.custom_id,rankMenu.options.find(x=>x.label==='Points standings').value);
    const places=ranked.embeds[0].description.split('\n').slice(1);
    check('Discord standings share places on a tie, retain roster row numbers and exclude the bench',
      places.length===40&&places[0].startsWith('1. Test Officer')&&places[1].startsWith('1. Participant 38')&&
      places[1].endsWith('roster row 40')&&places[2].startsWith('3. Test Attendee')&&!places.some(line=>line.includes('Participant 39')));
    await tool(await preview(fields('set','0','all','season')));
    check('set zero resets reviewed positive balances without inserting zero entries',await balance(o)===0&&
      await db.prepare("SELECT count(*) n FROM raid_points339 WHERE event_id GLOB 'DKP04*' AND starts_at=?").bind(start).first('n')===2);
  }finally{
    await db.batch([
      db.prepare('DELETE FROM raid_points339 WHERE event_id=? OR event_id IN (SELECT substr(key,-22) FROM site_settings WHERE key GLOB ?)').bind(id,prefix+'*'),
      db.prepare('DELETE FROM site_settings WHERE key GLOB ?').bind(prefix+'*'),
      db.prepare('DELETE FROM community_event_attendance WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
      db.prepare("DELETE FROM characters WHERE discord_id GLOB '8000000003480000??'"),
      db.prepare("DELETE FROM members WHERE discord_id GLOB '8000000003480000??'"),
      db.prepare("DELETE FROM site_users WHERE discord_id GLOB '8000000003480000??'")
    ]);
  }
}
