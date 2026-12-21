import {readCalendar219} from '../src/guild-calendar219';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {unsigned344} from '../src/raid-unsigned344';
import {members403} from '../src/raid-signups403';

const refused=async fn=>{try{await fn();return false;}catch{return true;}};
export async function checkUnsigned344(env,check,o,r){
  const db=env.DB,at=Math.floor(Date.now()/1000),start=at+60000;
  const source='from344'.padEnd(22,'p'),target='to344'.padEnd(22,'p');
  const subject="'8000000003440000'||printf('%02d',x)";
  const n="WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<32) ";
  const event=(id,title,starts)=>db.prepare(`INSERT INTO community_events
    (id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,?2,?3,60,?3+3600,?4,?5,?5,?3+172800)`).bind(id,title,starts,o.id,at);
  try{
    await db.batch([
      event(source,'Unsigned source',start-60),event(target,'Upcoming',start),
      db.prepare(n+`INSERT INTO site_users(discord_id,username,first_login,last_login,denied,in_server)
        SELECT ${subject},'Tester '||printf('%02d',x),?1,?1,x=7,x<>9 FROM n`).bind(at),
      db.prepare(n+`INSERT INTO members(discord_id,banned) SELECT ${subject},x=10 FROM n`),
      db.prepare(n+`INSERT INTO characters(name_key,name,guid,discord_id,status,bound_at)
        SELECT 'private344'||x,'Private344'||x,'Player-344-'||printf('%08x',x),${subject},'member',?1 FROM n`).bind(at),
      db.prepare("INSERT INTO privacy_subjects(subject_id,generation,state,revision,created_at,updated_at) VALUES(?1,?2,'retiring',1,?3,?3)")
        .bind('800000000344000008','e'.repeat(32),at),
      db.prepare(n+`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,decision)
        SELECT ?1,${subject},'yes',?2-(x=6),?3,CASE x WHEN 4 THEN 'bench' WHEN 5 THEN NULL ELSE 'accepted' END FROM n`).bind(source,start-60,at),
      db.prepare(n+`INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at)
        SELECT ?1,${subject},CASE x WHEN 1 THEN 'no' WHEN 2 THEN 'yes' ELSE 'tentative' END,?2-(x=2),?3 FROM n WHERE x<=3`).bind(target,start,at)
    ]);
    const [e]=await readCalendar219(env,o,target);
    const read=(v,fields={},actor=o)=>unsigned344(env,actor,e,v,fields);
    const compare=()=>read('form',{source});
    const [choice]= (await read('view')).actions.filter(x=>x.value.startsWith('raid:'+source+':'));
    check('missing replies offers a choice of owned raids and refuses other actors, malformed IDs and self-comparisons',
      !!choice&&await refused(()=>read('form',{source},r))&&await refused(()=>read('form',{source:target}))&&
      await refused(()=>read('form',{source:'other'})));
    const first=await read(choice.value),more=first.actions.find(x=>x.label==='More missing replies').value;
    const second=await read(more),prev=second.actions.find(x=>x.label==='Previous missing replies').value;
    const click=async(a,custom_id,option)=>{
      const out=await raidHub222(env,a,{type:3,guild_id:a.guild,data:{component_type:option?3:2,custom_id,...(option?{values:[option]}:{})}});
      assertGuildAnswer219(out);
      return out;
    };
    const tool=(out,label)=>out.components.flatMap(row=>row.components).find(c=>c.label===label||c.placeholder===label);
    const menu=a=>click(a,['r222',a.id,a.deadline,'raidops',target,1,1].join(':'));
    const list=await click(o,tool(await menu(o),'Missing replies').custom_id);
    const select=tool(list,'Choose an action');
    const fromDiscord=await click(o,select.custom_id,select.options.find(x=>x.value===choice.value).value);
    check('the live Discord control contract shows the organizer the same first page and offers no comparison to a raider',
      !tool(await menu(r),'Missing replies')&&fromDiscord.embeds[0].description===first.lines.join('\n'));
    const display=[...first.lines,...second.lines].filter(line=>line.startsWith('• '));
    check('only eligible current accepted Yes seats without any reply appear, excluding privacy holds, unqualified accounts and all withdrawals',
      first.lines.includes('25 eligible accepted seats · 3 replied · 22 missing.')&&first.lines.some(l=>l.startsWith('1 replied before'))&&
      display.length===22&&display.every((label,i)=>label==='• Tester '+(11+i))&&
      !JSON.stringify(first).includes('8000000003440000')&&!JSON.stringify(first).includes('Private344'));
    check('private pagination moves both directions, returns the same rows as the event ID form, and refuses tampered continuations',
      first.lines.join() === (await read(prev)).lines.join() && first.lines.join()===(await compare()).lines.join() &&
      more.length<100&&await refused(()=>read(more.replace(':2:',':3:')))&&await refused(()=>read(more,{},r)));
    const provider=async mode=>(await fetch('https://discord.com/__fixture/resources343',{method:'POST',body:JSON.stringify({mode})})).json();
    const role='800000000000403001',full=Array.from({length:1000},(_,i)=>({user:{id:String(800000000000000100n+BigInt(i))},roles:[role]}));
    check('role comparison refuses duplicate IDs and missing pages',
      await refused(()=>members403(role,async()=>[full[0],full[0]]))&&
      await refused(()=>members403(role,async after=>after==='0'?full:null)));
    const policy='raid-notification354:forever';
    await db.prepare('INSERT INTO site_settings(key,value,updated_at) VALUES(?1,?2,unixepoch())')
      .bind(policy,JSON.stringify({roles:[role],alarms:[60],archive:60})).run();
    try{
      await provider('audience403');
      await db.prepare("UPDATE characters SET verified_at=? WHERE name_key LIKE 'private344%'").bind(at).run();
      const item=(await read('view')).actions.find(x=>x.label.includes('Practice team'));
      const report=await read(item.value),continuation=report.actions.find(x=>x.label==='Next page').value;
      check('approved role shows only verified members without an RSVP, skipping bots, pending members, timeouts and privacy holds',
        report.lines[0].includes('22 missing replies')&&report.lines.includes('• Tester 11')&&
        (await read(continuation)).lines.includes('• Tester 32')&&
        !JSON.stringify(report).includes('8000000003440000')&&continuation.length<=100&&
        await refused(()=>read(item.value,{},r))&&await refused(()=>read(continuation.replace('role:0:','role:1:'))));
      await db.prepare("UPDATE characters SET verified_at=NULL WHERE name_key='private34411'").run();
      check('role reports close when eligibility changes before pagination',
        await refused(()=>read(continuation))&&(await read(item.value)).lines[0].includes('21 missing replies'));
    }finally{
      await provider('off');
      await db.prepare('DELETE FROM site_settings WHERE key=?').bind(policy).run();
      await db.prepare("UPDATE characters SET verified_at=NULL WHERE name_key LIKE 'private344%'").run();
    }
    const operation='344a'.repeat(8);
    await db.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
      original_session_version,original_session_expires,state,created_at,retain_until)
      VALUES(?1,'800000000344000011',?2,?3,1,?4+600,'waiting_role',?4,?4+31622400)`)
      .bind(operation,'a'.repeat(32),'b'.repeat(64),at).run();
    const pending=await compare();
    check('an open privacy request hides names and counts before subject retirement and invalidates saved pages',
      pending.lines.includes('24 eligible accepted seats · 3 replied · 21 missing.')&&
      !pending.lines.includes('• Tester 11')&&await refused(()=>read(more)));
    await db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(operation).run();
    await db.prepare("UPDATE site_users SET denied=1 WHERE discord_id='800000000344000011'").run();
    check('eligibility change invalidates a page and immediately removes the held name',
      await refused(()=>read(more))&&!(await compare()).lines.includes('• Tester 11'));
    await db.prepare("UPDATE site_users SET denied=0 WHERE discord_id='800000000344000011'").run();
    await db.prepare('UPDATE community_events SET signup_generation=signup_generation+1 WHERE id=?').bind(target).run();
    check('a change to the destination signup generation invalidates paging even at the same count',await refused(()=>read(more)));
    await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(source).run();
    check('source revision change invalidates the earlier picker',await refused(()=>read(choice.value)));
    await db.prepare('UPDATE community_events SET created_by=? WHERE id=?').bind(r.id,source).run();
    check('even an administrator cannot read another organizer’s source roster or see its title in the picker',
      await refused(compare)&&!(await read('view')).lines.some(l=>l.includes('Unsigned source')));
    await db.prepare("UPDATE community_events SET created_by=?1,op_id='team316:hidden344' WHERE id=?2").bind(o.id,source).run();
    check('a private team source cannot be compared even by its organizer',await refused(compare));
    await db.prepare('UPDATE community_events SET op_id=id WHERE id=?').bind(source).run();
    await db.prepare('UPDATE community_events SET created_by=? WHERE id=?').bind(r.id,target).run();
    check('the target must also be the original organizer’s current event',await refused(compare)&&await refused(()=>read('view')));
    await db.prepare("UPDATE community_events SET created_by=?1,status='cancelled' WHERE id=?2").bind(o.id,target).run();
    check('cancellation closes this tool and comparisons wrote no signup or decision',
      await refused(compare)&&(await db.prepare(`SELECT count(*) n FROM community_event_signups
        WHERE event_id=? AND revision=1 AND decision IS NULL`).bind(target).first('n'))===3);
  }finally{
    await db.batch([
      db.prepare("DELETE FROM privacy_serving_jobs WHERE subject_id='800000000344000011'"),
      db.prepare('DELETE FROM community_event_signups WHERE event_id IN (?,?)').bind(source,target),
      db.prepare('DELETE FROM community_events WHERE id IN (?,?)').bind(source,target),
      db.prepare("DELETE FROM privacy_subjects WHERE subject_id='800000000344000008'"),
      db.prepare("DELETE FROM characters WHERE discord_id LIKE '8000000003440000__'"),
      db.prepare("DELETE FROM members WHERE discord_id LIKE '8000000003440000__'"),
      db.prepare("DELETE FROM site_users WHERE discord_id LIKE '8000000003440000__'")
    ]);
  }
}
