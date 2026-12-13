import {configureSeries336,seriesView336,advanceSeries336} from '../src/raid-series336';
import {operations343} from '../src/raid-ops343';
import {readCalendar219} from '../src/guild-calendar219';

export async function checkRollover349(env,check,o,r){
 const db=env.DB,at=Math.floor(Date.now()/1000),id='rollover349'.padEnd(22,'r'),start=at+86400;
 const held=async run=>{try{await run();return false;}catch{return true;}};
 let series;
 await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
 VALUES(?1,?1,'Weekly review 349','Hidden notes',?2,45,?2+2700,?3,?4,?4,?2+2592000)`).bind(id,start,o.id,at).run();
 try{
   const [e]=await readCalendar219(env,o,id);
   const run=(v='view',a=o)=>operations343(env,a,e,'rollover',v,{});
   check('a single date has no assumed recurring authority',(await run()).lines[0].includes('Single date')&&await held(()=>run('view',r)));
   await configureSeries336(env,o,id,1,0,{zone:'UTC',wall:new Date((start+7*86400)*1000).toISOString().slice(0,16),weeks:1});
   series=(await seriesView336(env,o,id)).raw.key;
   const view=await run();
   check('recurrence alone never implies forum publication',view.lines.some(l=>l.includes('Automatic posts off'))&&view.lines.some(l=>l.includes('Next date')));
   const collision='duplicate349'.padEnd(22,'d'),planned=Math.floor((start+7*86400)/60)*60;
   await db.prepare(`INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
    VALUES(?1,?1,'weekly review 349','',?2,45,?2+2700,?3,?4,?4,?2+2592000)`).bind(collision,planned,o.id,at).run();
   check('a planned collision holds generation without moving the series', (await run()).lines.some(l=>l.includes('already has this title'))&&
      await advanceSeries336(env)==='held'&&(await seriesView336(env,o,id)).s.anchor===id);
   await db.prepare('DELETE FROM community_events WHERE id=?').bind(collision).run();
   await db.prepare("UPDATE site_settings SET value=json_set(value,'$.check',unixepoch()-1) WHERE key=?").bind(series).run();
   const make=await advanceSeries336(env);
   const post=(await run()).lines.join('\n');
   check('after the real calendar rollover both occurrences appear with no invented receipts',make==='created'&&
     post.split('No Olympus post').length===3&&!post.includes('Hidden notes')&&!post.includes(o.id));
   await db.prepare("INSERT INTO site_settings(key,value,updated_at) VALUES(?,json_object('data','dummy','starts',?2),unixepoch())").bind('raid-tools343:transfer:'+id,start).run();
   check('a source pairing is visible separately from an Olympus receipt',(await run()).lines.some(l=>l.includes('Raid-Helper link on file'))&&
      (await run('past')).lines.some(l=>l.includes('No dates')));
 }finally{
   await db.batch([db.prepare("DELETE FROM site_settings WHERE key IN (?,?)").bind(series||'missing','raid-tools343:transfer:'+id),
     db.prepare("DELETE FROM community_event_changes WHERE event_id IN(SELECT id FROM community_events WHERE title='Weekly review 349')"),
     db.prepare("DELETE FROM community_events WHERE title='Weekly review 349'")]);
 }
}
