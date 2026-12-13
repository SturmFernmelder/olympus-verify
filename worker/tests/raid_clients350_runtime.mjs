import {readCalendar219} from '../src/guild-calendar219';
import {operations343,tools343} from '../src/raid-ops343';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

const denied=async fn=>{try{await fn();return false;}catch{return true;}};
async function packed(text){
  const stream=new Response(text).body.pipeThrough(new CompressionStream('deflate'));
  return btoa(String.fromCharCode(...new Uint8Array(await new Response(stream).arrayBuffer())));
}
export async function checkClients350(env,check,o,r,api,officerCookie,regularCookie){
  const db=env.DB,id='client350'.padEnd(22,'p'),now=Math.floor(Date.now()/1000),start=now+10800;
  const name='Calendar Mage',key='calendar mage',guid='Player-6929-DDFF0350';
  await db.batch([
    db.prepare("INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Private title','Private plan',?2,60,?2+3600,?3,?4,?4,?2+86400)").bind(id,start,o.id,now),
    db.prepare("INSERT INTO characters(name_key,name,discord_id,status,bound_at,verified_at,guid) VALUES(?1,?2,?3,'member',?4,?4,?5)").bind(key,name,r.id,now,guid),
    db.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,character_name,character_key,decision,rsvp_starts_at,updated_at) VALUES(?,?,'yes',?,?,'accepted',?,?)").bind(id,r.id,name,key,start,now),
    db.prepare("INSERT INTO raid_signup_details333(event_id,discord_id,class_name,note,revision) VALUES(?,?,'mage','Private note',1)").bind(id,r.id)
  ]);
  try{
    const [e]=await readCalendar219(env,o,id);
    const tool=(v='view',input={},a=o)=>operations343(env,a,e,'clients',v,input);
    const compare=file=>tool('form',{file});
    const lines=async file=>(await compare(file)).lines.join(' ');
    const reserve=(a,v,f={})=>operations343(env,a,e,'reserves',v,f);
    await reserve(r,'form',{character:name,item:'19364'});
    const count=()=>db.prepare('SELECT count(*) FROM community_event_changes WHERE event_id=?').bind(id).first('count(*)');
    const at=await count(),csv=(await tool('csv')).copy,ics=(await tool('calendar')).copy,gargul=(await reserve(o,'export')).copy;
    check('organizer-only CSV, private UTC calendar and comparison cannot be requested as a regular member',
      await denied(()=>tool('csv',{},r))&&await denied(()=>tool('calendar',{},r))&&await denied(()=>tool('form',{file:csv},r))&&
      ![r.id,o.id,guid,'Private'].some(s=>(ics+csv).includes(s))&&!ics.includes(name));
    check('typed SoftRes reserve CSV and the exact Gargul zlib export round trip against current database proofs',
      csv==='ItemId,Name,Class,Note,Plus\r\n19364,Calendar Mage,mage,,0\r\n'&&
      (await lines(csv)).includes('1 exact name')&&(await lines(gargul)).includes('1 exact name'));
    const changed=await lines(csv.replace('19364','19365').replace(',,',',"private, note",'));
    check('changed and duplicated reserves never count as exact, and a private CSV note is never echoed',
      changed.includes('1 changed or multiple')&&!changed.includes('private')&&
      (await lines(csv+'19364,Calendar Mage,Mage,,0')).includes('0 exact name')&&
      await denied(()=>compare(csv.trim()+',extra')));
    const other=await packed(JSON.stringify({metadata:{id:'olympus-other',raidStartsAt:start},softreserves:[{name,class:'mage',items:[{id:19364}]}],hardreserves:[]}));
    const large=await packed(' '.repeat(70000)+'{}');
    check('truncated, wrong-event, over-expanded and oversized inputs fail closed',
      await denied(()=>compare(other))&&await denied(()=>compare(gargul.slice(0,-8)))&&await denied(()=>compare(large))&&
      await denied(()=>compare('z'.repeat(4001))));
    const logs=JSON.stringify({data:{reportData:{report:{masterData:{actors:[{type:'Player',name},{type:'Pet',name:'Other'},...Array.from({length:18},()=>({type:'NPC',name:'Ignored'}))]}}}}});
    const wrapped=JSON.parse(logs).data.reportData.report;
    check('Logs accepts a masterData wrapper but holds conflicting or incomplete sources',
      (await lines(JSON.stringify(wrapped))).includes('1 unique seat matches')&&
      await denied(()=>compare(JSON.stringify({...wrapped,actors:[]})))&&
      await denied(()=>compare(JSON.stringify({masterData:{...wrapped.masterData,errors:[]}}))));
    const duplicate=JSON.stringify({actors:[{type:'Player',name},{type:'Player',name}]});
    check('only unique Logs players are matched, never pets, NPCs, incomplete reports or ambiguous players',
      (await lines(logs)).includes('1 unique seat matches')&&(await lines(duplicate)).includes('0 unique seat matches')&&
      await denied(()=>compare(JSON.stringify({actors:[{name}]})))&&await denied(()=>compare('{"errors":[],"actors":[{"type":"Player","name":"Someone"}]}')));
    const index=tools343.findIndex(t=>t.key==='clients')+1;
    const interaction={type:3,guild_id:o.guild,data:{component_type:2,custom_id:['r222',o.id,o.deadline,'opsform',id,e.revision,index].join(':')}};
    const modal=raidModal222(interaction,o);
    const reply=await raidHub222(env,o,{type:5,guild_id:o.guild,data:{custom_id:modal.data.custom_id,
      components:[{type:1,components:[{type:4,custom_id:'file',value:logs}]}]}});
    assertGuildAnswer219(reply);
    check('the Discord modal accepts a real multi-row JSON structure longer than the legacy 500-character limit',
      logs.length>500&&modal.data.components[0].components[0].max_length===4000&&reply.embeds[0].description.includes('1 unique seat matches'));
    const get=async cookie=>(await api(cookie,'/raid-planning?view=signup&event='+id,null,'GET',env)).data;
    const owner=await get(officerCookie),member=await get(regularCookie);
    const post=(cookie,ctx,value,fields={})=>api(cookie,'/raid-planning',{viewer:ctx.viewer,event:id,revision:e.revision,action:'operation343',
      tool:'clients',value,fields},'POST',env);
    const webCSV=(await post(officerCookie,owner,'csv')).data;
    const webCheck=(await post(officerCookie,owner,'form',{file:webCSV.copy})).data;
    check('web catalog, private file download and comparison use the same authority and accepted reserve as Discord',
      owner.tools.some(x=>x.key==='clients')&&!member.tools.some(x=>x.key==='clients')&&webCSV.copy===csv&&
      webCheck.lines.join(' ').includes('1 exact name')&&(await post(officerCookie,owner,'calendar')).data.copy===ics&&
      (await post(regularCookie,member,'csv')).status!==200&&(await post(regularCookie,member,'form',{file:logs})).status!==200);
    const shifted=ics.replace(/DTEND:.+\r\n/,'DTEND:20991231T235959Z\r\n');
    check('single private calendar export round trips, flags drift and rejects invitations, duplicate starts and other Olympus dates',
      (await lines(ics)).includes('Start matches · End matches')&&(await lines(shifted)).includes('End differs')&&
      await denied(()=>compare(ics.replace('VERSION:2.0','VERSION:2.0\r\nMETHOD:REQUEST')))&&
      await denied(()=>compare(ics.replace('DTSTART:','DTSTART:20260101T120000Z\r\nDTSTART:')))&&
      await denied(()=>compare(ics.replace(id,'different'))));
    check('comparison leaves the reservation and signup untouched',await count()===at&&(await tool('csv')).copy===csv);
    const job='350c'.repeat(8);
    await db.prepare(`INSERT INTO privacy_serving_jobs(operation_id,subject_id,subject_generation,request_digest,
      original_session_version,original_session_expires,state,created_at,retain_until)
      VALUES(?1,?2,?3,?4,1,?5+600,'waiting_role',?5,?5+31622400)`).bind(job,r.id,'a'.repeat(32),'b'.repeat(64),now).run();
    try{
      check('an ordinary participant with a pending privacy job disappears from player matching and both reserve exports',
        (await lines(logs)).includes('0 unique seat matches')&&!(await tool('csv')).copy&&!(await reserve(o,'export')).copy);
    }finally{await db.prepare('DELETE FROM privacy_serving_jobs WHERE operation_id=?').bind(job).run();}
    await db.prepare("UPDATE characters SET status='left' WHERE guid=?").bind(guid).run();
    check('loss of current membership also excludes the choice from file comparison and CSV download',
      !(await tool('csv')).copy&&(await lines(csv)).includes('0 exact name'));
    await db.prepare('UPDATE community_events SET revision=revision+1 WHERE id=?').bind(id).run();
    check('a stale organizer view cannot export or compare',await denied(()=>tool('calendar'))&&await denied(()=>compare(logs)));
  }finally{
    await db.batch([db.prepare('DELETE FROM community_event_changes WHERE event_id=?').bind(id),
      db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(id),db.prepare('DELETE FROM community_events WHERE id=?').bind(id),
      db.prepare('DELETE FROM characters WHERE guid=?').bind(guid)]);
  }
}
