import {raidHub222,raidModal222} from '../src/raid-hub222';
import {pointButton339,walletButton339} from '../src/raid-points-ui339';
import {writeRaidPoints339} from '../src/raid-points339';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {captureGuildActor219} from '../src/guild-command-authority219';
import {OLYMPUS_FOREVER_ID,ASMONGOLD_ID} from '../src/forever-discord';
import {communityScopedEraseStatements} from '../src/community-data-registry';

export async function checkPoints339(env,check,o,m){
 const db=env.DB,at=Math.floor(Date.now()/1000),start=at-1800,event='points339-raids'.padEnd(22,'x');
 const native=async(a,type,data,guild=OLYMPUS_FOREVER_ID)=>{const view=await raidHub222(env,a,{type,guild_id:guild,data});assertGuildAnswer219(view);return view;};
 const click=(a,key,choice)=>native(a,3,{custom_id:key,component_type:choice===undefined?2:3,...(choice===undefined?{}:{values:[choice]})});
 const parts=view=>view.components.flatMap(r=>r.components);
 const select=(v,label)=>{const found=parts(v).find(c=>c.label===label||c.placeholder===label);if(!found)throw Error('missing control '+label);return found;};
 const submit=(a,control,values)=>{
   const modal=raidModal222({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:control,component_type:2}},a);
   if(modal?.type!==9||modal.data.components.length!==values.length)throw Error('points modal');
   return native(a,5,{custom_id:modal.data.custom_id,components:modal.data.components.map((row,i)=>({type:1,components:[{type:4,custom_id:row.components[0].custom_id,value:values[i]}]}))});
 };
 const held=async f=>{try{await f();return false;}catch{return true;}};
 const put=(who,points,lot)=>writeRaidPoints339(env,who,event,1,who.deadline,'spend',who.id,lot,points);
 const count=async(q='',params=[])=>db.prepare('SELECT COUNT(*) n FROM raid_points339 WHERE event_id=? '+q).bind(event,...params).first('n');
 await db.batch([db.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)VALUES(?1,?1,'Native points',?2,60,?2+3600,?3,?2,?2,?2+86400)").bind(event,start,o.id),
   db.prepare("INSERT INTO community_event_signups(event_id,discord_id,character_name,character_key,status,rsvp_starts_at,updated_at,decision,decision_revision)VALUES(?1,?2,'Native member','native member','yes',?3,?3,'accepted',1)").bind(event,m.id,start),
   db.prepare("INSERT INTO community_event_attendance(event_id,discord_id,state,recorded_at)VALUES(?1,?2,'present',?3)").bind(event,m.id,start+15)]);
 const organizer=await click(o,pointButton339(o,event,1).custom_id),member=await click(m,pointButton339(m,event,1).custom_id);
 const members=await click(o,select(organizer,'Award attendance points').custom_id),menu=select(members,'Choose a participant');
 const recipient=await click(o,menu.custom_id,menu.options[0].value),award=select(recipient,'Enter award amount…').custom_id;
 const withoutAttendance={...env,COMMUNITY_FEATURES:'events'};
 const pausedOfficer=await captureGuildActor219(withoutAttendance,{type:2,data:{name:'raid'},guild_id:OLYMPUS_FOREVER_ID,member:{user:{id:o.id}}},at,at);
 const dormantClick=id=>raidHub222(withoutAttendance,pausedOfficer,{type:3,guild_id:OLYMPUS_FOREVER_ID,data:{component_type:2,custom_id:id}});
 const disabledView=await dormantClick(pointButton339(o,event,1).custom_id),disabledWallet=await dormantClick(walletButton339(o).custom_id);
 check('disabling attendance hides award recipients and refuses a stale award without blocking the existing wallet or organizer ledger',
  !parts(disabledView).some(c=>c.label==='Award attendance points')&&parts(disabledView).some(c=>c.label==='Review raid ledger')&&
  disabledWallet.content.includes('virtual raid points')&&await held(()=>dormantClick(select(organizer,'Award attendance points').custom_id))&&
  await held(()=>writeRaidPoints339(withoutAttendance,pausedOfficer,event,1,pausedOfficer.deadline,'award',m.id,0,100))&&await count()===0);
 const reverse=async receipt=>{
   const h=await click(o,select(organizer,'Review raid ledger').custom_id),menu=select(h,'Review a reversal');
   const r=await click(o,menu.custom_id,receipt);
   return click(o,select(r,'Confirm reversal').custom_id);
 };
 const wallet=()=>click(m,walletButton339(m).custom_id);
 await db.prepare("UPDATE community_event_attendance SET source='observed' WHERE event_id=? AND discord_id=?").bind(event,m.id).run();
 const missingOfficer=await submit(o,award,['100']);
 await db.prepare("UPDATE community_event_attendance SET source='officer' WHERE event_id=? AND discord_id=?").bind(event,m.id).run();
 check('losing officer-confirmed attendance after the amount form opens prevents the award',missingOfficer.content.startsWith('No new entry')&&await count()===0);
 const [a,b]=await Promise.all([submit(o,award,['100']),submit(o,award,['100'])]);
 check('native Forever DKP awards one virtual attendance credit on concurrent submissions; signed actor, venue and organizer controls hold',
   [a,b].filter(v=>v.content.startsWith('Recorded 100')).length===1&&await count()===1&&
   !parts(member).some(c=>c.label==='Review raid ledger')&&await held(()=>click(m,award))&&await held(()=>native(o,3,{custom_id:pointButton339(o,event,1).custom_id,component_type:2},ASMONGOLD_ID)));
 const original=await db.prepare("SELECT receipt FROM raid_points339 WHERE event_id=? AND kind='award'").bind(event).first('receipt');
 const pay=select(await click(m,pointButton339(m,event,1).custom_id),'Spend my points…').custom_id;
 check('members cannot spend a previous wallet on a raid before its organizer activates points',!parts(member).some(c=>c.label==='Spend my points…'));
 const spends=await Promise.all([submit(m,pay,['75','4']),submit(m,pay,['75','5'])]);
 const spend=await db.prepare("SELECT lot,receipt FROM raid_points339 WHERE event_id=? AND kind='spend'").bind(event).first();
 const rotatedEnv={...env,COOKIE_SECRET:'fixture-key-rotated'},newActor=await captureGuildActor219(rotatedEnv,{type:2,data:{name:'raid'},guild_id:OLYMPUS_FOREVER_ID,member:{user:{id:o.id}}},at,at);
 const repeat=await put(m,1,spend.lot),rotated=await writeRaidPoints339(rotatedEnv,newActor,event,1,newActor.deadline,'award',m.id,0,99);
 check('separate loot lots contend on one real balance; earlier lots and awards remain single-use after changed amount or key rotation',
   spends.filter(x=>x.content.startsWith('Recorded 75')).length===1&&!repeat.applied&&!rotated.applied&&(await wallet()).content.includes('25 virtual raid points')&&await count()===2);
 const refused=await reverse(original),refund=await reverse(spend.receipt),again=await held(()=>reverse(spend.receipt)),undo=await reverse(original);
 check('organizer confirms append-only reversals, credit reversal cannot make the balance negative, repeated spend reversal is refused',
   refused.content.includes('No change')&&refund.content.includes('Reversal recorded')&&again&&undo.content.includes('Reversal recorded')&&await count()===4&&(await wallet()).content.includes('0 virtual raid points'));
 await db.prepare("UPDATE community_event_signups SET decision='bench' WHERE event_id=? AND discord_id=?").bind(event,m.id).run();
 check('current seat loss, an unavailable venue and a stale occurrence block additional writes',
   !parts(await click(m,pointButton339(m,event,1).custom_id)).some(c=>c.label==='Spend my points…')&&!(await put(m,1,6)).applied&&await held(()=>writeRaidPoints339(env,o,event,2,o.deadline,'award',m.id,0,5))&&await count()===4);
 // Seed a retained receipt page. All newly submitted actions above used the native controls.
 const oldCredit='oldPoints339'.padEnd(22,'x');
 await db.prepare("INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,at)VALUES(?1,?2,?3,?4,?5,'award',0,20,?5)").bind('historyCredit339'.padEnd(22,'x'),m.id,o.id,oldCredit,start-86400).run();
 await db.prepare("WITH RECURSIVE n(i) AS(VALUES(30) UNION ALL SELECT i+1 FROM n WHERE i<41) INSERT INTO raid_points339(receipt,subject,recorded_by,event_id,starts_at,kind,lot,amount,at) SELECT printf('TestLedger%012d',i),?1,?1,?2,?3,'spend',i,-1,?3 FROM n").bind(m.id,event,start).run();
 const organizerLedger=await click(o,select(organizer,'Review raid ledger').custom_id),older=await click(o,select(organizerLedger,'Next page').custom_id);
 const walletPage=await wallet(),walletOlder=await click(m,select(walletPage,'Older entries').custom_id);
 check('organizer and member can continue actual private ledger pages with disjoint entries, and reversed receipts cannot be selected',
  [organizerLedger,walletPage].every(page=>page.content.includes('TestLedger000000000041')&&!page.content.includes('TestLedger000000000030'))&&
  [older,walletOlder].every(page=>page.content.includes('TestLedger000000000030')&&!page.content.includes('TestLedger000000000041'))&&
  !parts(older).some(c=>c.options?.some(option=>option.value===original||option.value===spend.receipt)));
 await db.prepare("DELETE FROM raid_points339 WHERE event_id=? AND receipt LIKE 'TestLedger%'").bind(event).run();
 await db.prepare('DELETE FROM raid_points339 WHERE event_id=?').bind(oldCredit).run();
 const before=await db.prepare("SELECT count(*) n FROM raid_points339 WHERE recorded_by=? AND subject=?").bind(o.id,m.id).first('n');
 const capture={...env,DB:{prepare(sql){return {bind(...args){return {sql,args};}};}}};
 const erase=id=>communityScopedEraseStatements(capture,id,['raid_teams']).filter(s=>s.sql.includes('raid_points339')).map(s=>db.prepare(s.sql).bind(...s.args));
 // These actual registered statements preserve a participant's wallet when another account erases.
 await db.batch(erase(o.id));
 check('registered organizer erasure removes their attribution and preserves the participant ledger',before===3&&await count()===4&&await count('AND recorded_by IS NULL')===3);
 await db.batch(erase(m.id));
 check('registered participant erasure deletes their wallet entries, including counter-entries',await count()===0&&(await wallet()).content.includes('0 virtual raid points'));
 await db.batch([db.prepare('DELETE FROM community_event_attendance WHERE event_id=?').bind(event),db.prepare('DELETE FROM community_event_signups WHERE event_id=?').bind(event),db.prepare('DELETE FROM community_events WHERE id=?').bind(event)]);
}
