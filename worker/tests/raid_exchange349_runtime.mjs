import {applicationFixture417} from './raid_applications417_runtime.mjs';
import {readCalendar219,rsvpCalendar219} from '../src/guild-calendar219';
import {operations343} from '../src/raid-ops343';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {raidHub222} from '../src/raid-hub222';

export async function checkExchange349(env,check,o,r,api,officerCookie,regularCookie){
 const db=env.DB,at=Math.floor(Date.now()/1000),id='exchange349'.padEnd(22,'e'),start=at+86400;
 const held=async run=>{try{await run();return false;}catch{return true;}};
 const replies=()=>db.prepare('SELECT status,raid_role,decision,revision,remind_mention FROM community_event_signups WHERE event_id=?').bind(id).all();
 await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
 VALUES(?1,?1,'Exchange date','Hidden notes',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,o.id,at).run();
 try{
   const [e]=await readCalendar219(env,r,id);
   const run=(a,v='view',fields={})=>operations343(env,a,e,'exchange',v,fields);
   const read=await api(regularCookie,'/raid-planning?view=signup&event='+id,null,'GET',env);
   const post=(value,fields={})=>api(regularCookie,'/raid-planning',{action:'operation343',event:id,revision:1,tool:'exchange',viewer:read.data.viewer,value,fields},'POST',env);
   const file=(await post('view')).data.copy;
   check('signed-in portable RSVP has no name, account IDs, notes or event ID',file&&![r.id,o.id,id,'Hidden','Exchange date'].some(x=>file.includes(x))&&file===(await run(r)).copy);
   const src=JSON.parse(file),choice='healer',data={file:JSON.stringify({...src,choice})};
   check('file alone grants nothing and extra fields, forged dates and another member are refused',
     await held(()=>run(o,'form',data))&&await held(()=>run(r,'form',{file:JSON.stringify({...src,choice,seat:'yes'})}))&&
     await held(()=>run(r,'form',{file:JSON.stringify({...src,choice,revision:2})}))&&await held(()=>run(r,'form',{file})));
   const preview=await post('form',data),approve=preview.data.actions[0].value;
   check('file preview does not submit and confirmation cannot be repurposed',!(await replies()).results.length&&approve.length<=100&&
      await held(()=>run(o,approve))&&await held(()=>run(r,approve.replace('healer','tank'))));
   const press=async custom_id=>{
     const out=await raidHub222(env,r,{type:3,guild_id:r.guild,data:{custom_id,component_type:2}});
     assertGuildAnswer219(out);return out;
   };
   const menu=await press(['r222',r.id,r.deadline,'raidops',id,1,1].join(':'));
   const tool=menu.components.flatMap(row=>row.components).find(b=>b.label==='Import or export my RSVP');
   const display=await press(tool.custom_id);
   check('same private exchange opens on Discord',display.embeds[0].description.includes(file));
   const full=await run(r,approve);
   check('an import still needs a complete application before saving',full.application417==='healer'&&!(await replies()).results.length);
   const save=()=>api(regularCookie,'/events/rsvp',{eventId:id,eventRevision:1,revision:0,status:'yes',...applicationFixture417('healer')},'PUT',env);
   const results=await Promise.all([save(),save()]);
   const rows=(await replies()).results;
   check('concurrent import records one new preference with no seat or mentions',
     results.filter(x=>x.status===200).length===1&&rows.length===1&&rows[0].status==='yes'&&rows[0].raid_role==='healer'&&
     rows[0].decision===null&&rows[0].revision===1&&!rows[0].remind_mention&&JSON.parse((await run(r)).copy).choice==='healer');
   await rsvpCalendar219(env,r,id,1,'absent');
   check('an existing withdrawal cannot be overwritten by a client',await held(()=>run(r,approve))&&(await replies()).results[0].status==='no');
   const other=JSON.parse((await run(o)).copy);
   const token=(await run(o,'form',{file:JSON.stringify({...other,choice:'tank'})})).actions[0].value;
   await db.prepare("UPDATE community_events SET starts_at=starts_at+900,ends_at=ends_at+900,revision=revision+1 WHERE id=?").bind(id).run();
   check('date changes invalidate a prior file and confirmation',await held(()=>run(o,token))&&(await replies()).results.length===1);
 }finally{
   await db.batch(['community_event_signups','community_event_changes','community_events'].map(t=>db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+'=?').bind(id)));
 }
}
