import {readCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

const refused=async fn=>{try{await fn();return false;}catch{return true;}};
export async function checkDraw345(env,check,o,r){
  const db=env.DB,id='draw345'.padEnd(22,'d'),at=Math.floor(Date.now()/1000),start=at+900;
  const key='raid-tools343:draw:'+id+':'+start;
  const read=()=>db.prepare('SELECT value FROM site_settings WHERE key=?').bind(key).first('value');
  const decision=d=>db.prepare('UPDATE community_event_signups SET decision=? WHERE event_id=? AND discord_id=?').bind(d,id,r.id).run();
  try{
    await db.batch([
      db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
        VALUES(?1,?1,'Draw fixture',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,o.id,at),
      db.prepare(`INSERT INTO community_event_signups(event_id,discord_id,status,decision,rsvp_starts_at,updated_at)
        VALUES(?1,?2,'yes','accepted',?3,?4),(?1,?5,'yes','accepted',?3,?4)`).bind(id,o.id,start,at,r.id)
    ]);
    const [e]=await readCalendar219(env,o,id);
    const tool=(a,value='view',fields={})=>operations343(env,a,e,'draw',value,fields);
    const dice=dice=>tool(r,'form',{dice});
    const click=async(a,custom_id,value)=>{
      const answer=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{custom_id,component_type:value?3:2,...(value?{values:[value]}:{})}});
      assertGuildAnswer219(answer);
      return answer;
    };
    const control=(answer,name)=>answer.components.flatMap(x=>x.components).find(x=>x.label===name||x.placeholder===name);
    const open=async a=>{
      const menu=await click(a,['r222',a.id,a.deadline,'raidops',id,1,1].join(':'));
      return click(a,control(menu,'Dice & seat draw').custom_id);
    };
    const member=await open(r),organizer=await open(o);
    const form=raidModal222({type:3,data:{custom_id:control(member,'Roll privately').custom_id,component_type:2}},r);
    const answer=await raidHub222(env,r,{type:5,guild_id:r.guild,data:{custom_id:form.data.custom_id,components:[
      {type:1,components:[{type:4,custom_id:'dice',value:'4d6kh3+2'}]}
    ]}});
    assertGuildAnswer219(answer);
    const [total,rolled,kept]=answer.embeds[0].description.split('\n');
    const highest=rolled.slice(7).split(', ').map(Number).sort((a,b)=>b-a).slice(0,3);
    check('Discord private dice keep the highest and apply a modifier, without organizer controls',
      kept==='Kept '+highest.join(', ')&&total.endsWith('total '+(highest.reduce((a,b)=>a+b,0)+2))&&
      !control(member,'Choose an action')&&await refused(()=>tool(r,'pick:1')));
    const low=(await dice('2d20kl1-3')).lines;
    check('low dice and the largest private expression are bounded and leave the event ledger alone',
      low[0].endsWith('total '+(Math.min(...low[1].slice(7).split(', ').map(Number))-3))&&
      (await dice('20d1000000+1000000')).lines[1].split(', ').length===20&&!(await read())&&
      !await db.prepare('SELECT 1 FROM community_event_changes WHERE event_id=?').bind(id).first());
    for(const bad of ['0d20','21d2','2d1','1d1000001','2d20kl3','d6-1000001','2d4;drop','d20+1d2'])
      check('invalid private expression refused · '+bad,await refused(()=>dice(bad)));

    const select=control(organizer,'Choose an action');
    const preview=await click(o,select.custom_id,select.options[1].value);
    const token=control(preview,'Choose an action').options[0].value;
    check('preview never draws and binds the organizer and count',token.length<100&&!(await read())&&
      await refused(()=>tool(r,token))&&await refused(()=>tool(o,token.replace('pick:2:','pick:1:'))));
    await decision('bench');
    check('a changed seat cancels consent and leaves only one eligible pick',
      await refused(()=>tool(o,token))&&(await tool(o)).actions.length===1&&!(await read()));
    await decision('accepted');
    const mode=async mode=>await (await fetch('https://discord.com/__fixture/resources343',{method:'POST',body:JSON.stringify({mode})})).json();
    try{
      await mode('reset');
      const voice=(await tool(o,'form',{dice:'voice 1'})).actions[0].value;
      await mode('voiceAuthorized');
      // The captured actor is scoped to this exact Env object. Change only
      // the synthetic policy and prove we reached the second provider read.
      const admins=env.SITE_ADMINS,organizers=env.COMMUNITY_ORGANIZERS,leader=env.ROLE_RAID_LEADER;
      try{
        env.SITE_ADMINS='';env.COMMUNITY_ORGANIZERS='';env.ROLE_RAID_LEADER='800000000000000889';
        check('an organizer who loses the raid role during a live voice check cannot spend the draw',
          await refused(()=>tool(o,voice))&&(await mode()).lapseObserved&&!(await read()));
      }finally{
        env.SITE_ADMINS=admins;
        if(organizers===undefined)delete env.COMMUNITY_ORGANIZERS;else env.COMMUNITY_ORGANIZERS=organizers;
        if(leader===undefined)delete env.ROLE_RAID_LEADER;else env.ROLE_RAID_LEADER=leader;
      }
      await mode('movedVoice');
      check('a changed voice audience invalidates a preview without drawing',await refused(()=>tool(o,voice))&&await refused(()=>tool(o,'voice:2'))&&!(await read()));
      for(const m of ['badVoice','voiceRate']){
        await mode(m);
        check('incomplete voice check refuses to quietly drop a seat · '+m,await refused(()=>tool(o,'voice:1')));
      }
      await mode('absentVoice');
      const consent=(await tool(o,'voice:1')).actions[0].value;
      await tool(o,consent);
      const result=await read();
      check('only accepted seats in the organizer’s room are drawn, with no live channel or identity retained',
        JSON.parse(result).voiceCount===1&&JSON.parse(result).picks[0]===0&&!result.includes(o.id)&&!result.includes('800000000000000891')&&
        await refused(()=>tool(o,'pick:1'))&&(await tool(o)).lines.some(l=>l.includes('1 in voice of 2')));
      await db.prepare('DELETE FROM site_settings WHERE key=?').bind(key).run();
    }finally{await mode('off');}
    const confirm=(await tool(o,'pick:2')).actions[0].value;
    const race=await Promise.allSettled([tool(o,confirm),tool(o,confirm)]);
    const raw=await read(),row=JSON.parse(raw),view=(await tool(o)).lines;
    check('racing confirmations produce a single stable draw without replacement and store no participant IDs',
      race.filter(v=>v.status==='fulfilled').length===1&&new Set(row.picks).size===2&&row.picks.length===2&&
      view.filter(line=>line.includes('pool position')).length===2&&view.includes('Receipt '+row.receipt)&&
      !raw.includes(o.id)&&!raw.includes(r.id)&&!JSON.stringify(await tool(r)).includes(row.receipt)&&
      await refused(()=>tool(o,confirm))&&await read()===raw);
    const second=(await tool(o,'r2:pick:1')).actions[0].value;
    check('additional draws are organizer-only and bound to the reviewed slot',
      await refused(()=>tool(r,'r2:view'))&&await refused(()=>tool(o,second.replace('r2:','r3:'))));
    const extra=await tool(o,second);
    check('independent draw with an immutable second receipt keeps the first result unchanged',
      extra.lines.some(s=>s.startsWith('Receipt ')&&s!=='Receipt '+row.receipt)&&await read()===raw&&await refused(()=>tool(o,second)));
    await decision('bench');
    check('a changed eligible roster withholds results without enabling a redraw',
      (await tool(o)).lines.some(l=>l.includes('withheld'))&&await refused(()=>tool(o,'r3:view'))&&await refused(()=>tool(o,'pick:1'))&&await read()===raw);
    await decision('accepted');
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.receipt','other') WHERE key=?").bind(key).run();
    check('a damaged receipt is never a fresh draw', (await tool(o)).lines.some(l=>l.includes('withheld'))&&
      await refused(()=>tool(o,'pick:1')));
    await db.prepare("UPDATE community_events SET op_id='team316:draw345' WHERE id=?").bind(id).run();
    check('private team raids cannot use the guild tool',await refused(()=>tool(o))&&await refused(()=>dice('d20')));
  }finally{
    await db.batch([
      db.prepare('DELETE FROM site_settings WHERE key=? OR key=?').bind(key,key+':r2'),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_events WHERE id=?').bind(id)
    ]);
  }
}
