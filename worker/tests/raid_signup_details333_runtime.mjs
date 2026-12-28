import {finishApplication417} from './raid_applications417_runtime.mjs';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {communityScopedExportPlan} from '../src/community-data-registry';
import {checkGuildSeats335} from './raid_guild_seats335_runtime.mjs';
import {checkRaidUtilities337} from './raid_utilities337_runtime.mjs';

export async function checkSignupDetails333(env,check,officer,member,id,initialRev,editCapacity,website){
 const db=env.DB,venue=officer.guild;
 const controls=answer=>answer.components.flatMap(r=>r.components);
 const find=(view,label)=>controls(view).find(c=>c.label===label||c.placeholder===label);
 const native=async(a,type,data)=>{const v=await raidHub222(env,a,{type,guild_id:venue,data});assertGuildAnswer219(v);return v;};
 const send=(a,custom_id,v)=>native(a,3,{custom_id,component_type:v===undefined?2:3,...(v===undefined?{}:{values:[v]})});
 const click=(a,view,label)=>send(a,find(view,label).custom_id);
 const event=(a,act='roster',rev=initialRev)=>send(a,['r222',a.id,a.deadline,act,id,rev,1].join(':'));
 const modal=(a,view,label)=>raidModal222({type:3,guild_id:venue,data:{component_type:2,custom_id:find(view,label).custom_id}},a).data.custom_id;
 const submit=(a,custom_id,value)=>native(a,5,{custom_id,components:[{type:1,components:[{type:4,custom_id:'value',value}]}]});
 const held=async(fn)=>{try{await fn();return false;}catch{return true;}};
 const signup=()=>db.prepare('SELECT status,revision,decision,rsvp_starts_at,write_nonce FROM community_event_signups WHERE event_id=? AND discord_id=?').bind(id,member.id).first();
 const details=()=>db.prepare('SELECT * FROM raid_signup_details333 WHERE event_id=? AND discord_id=?').bind(id,member.id).first();
 let overview=await click(officer,await event(officer),'Signup details & targets');
 const form=modal(officer,overview,'Edit targets…');
 check('active organizers alone see class targets and unrecognized or overlapping requirements are rejected',!find(await event(member),'Signup details & targets')&&
   await held(()=>submit(officer,form,'priest/protection=3'))&&await held(()=>submit(officer,form,'priest=2\npriest/holy=2')));
 const saved=await submit(officer,form,'priest/holy=2\nwarrior=3');const rev=initialRev+1;
 overview=await click(officer,saved,'Signup details & targets');
 let own=await click(member,await event(member,'roster',rev),'Class, spec & organizer note');
 check('native member and organizer see current event targets',own.embeds[0].description.includes('Priest / Holy × 2')&&overview.embeds[0].description.includes('0 / 2 assigned'));
 const start=await signup(),startDetails=(await details())??{revision:0},picker=find(own,'Choose the class you plan to play'),priest=picker.options.find(c=>c.label==='Priest');
 const withSpecs=await send(member,picker.custom_id,priest.value),specs=find(withSpecs,'Choose your Priest specialization');
 own=await send(member,specs.custom_id,specs.options.find(c=>c.label==='Holy').value);
 check('native class-bound spec picker rejects another class spec and saves declared specialization',await held(()=>send(member,specs.custom_id,'protection'))&&(await details()).spec==='holy');
 const notef=modal(member,own,'Add organizer note…');
 const conflicting=await Promise.all([submit(member,notef,'Raid note one'),submit(member,notef,'Raid note two')]);
 const row=await details(),mineConfirmed=conflicting.filter(v=>v.content==='Your signup details were saved.').length;
 overview=await click(officer,await event(officer,'roster',rev),'Signup details & targets');
 check('two edits race safely and an event organizer sees only the accepted optional note',mineConfirmed===1&&row.revision===startDetails.revision+2&&JSON.stringify(overview).includes(row.note));
 const copy=async(a)=>{const plan=communityScopedExportPlan(env,a.id,['events']);return plan.shape(await db.batch(plan.statements));};
 const ownCopy=await copy(member),officerCopy=await copy(officer);
 check('individual account copies retain the actual member class/spec and note only for their owner',
   ownCopy.events.signups.some(s=>s.eventId===id&&s.signupClass==='priest'&&s.signupSpec==='holy'&&s.organizerNote===row.note)&&!JSON.stringify(officerCopy).includes(row.note));
 const exportCard=await event(officer,'roster',rev),csv=await click(officer,exportCard,'Export roster (.csv)');
 check('the private organizer note is also withheld from roster CSV',!JSON.stringify(csv).includes(row.note));
 check('own signup class and note preserve the existing RSVP, class role, seat status, original nonce and revision',
   JSON.stringify(start)===JSON.stringify(await signup())&&await held(()=>click(member,overview,'Edit targets…'))&&
   !JSON.stringify(await event(member,'roster',rev)).includes(row.note));
 await db.prepare('UPDATE community_event_signups SET decision=\'accepted\' WHERE event_id=? AND discord_id=?').bind(id,member.id).run();
 overview=await click(officer,await event(officer,'roster',rev),'Signup details & targets');
 check('organizer composition counts accepted non-withdrawn participants on the current occurrence',overview.embeds[0].description.includes('1 / 2 assigned'));
 await checkRaidUtilities337(env,check,officer,member,id,rev);
 const next=await send(member,find(await event(member,'roster',rev),'Your signup preference').custom_id,'absent');
 const afterWithdrawal=await signup(),survivor=await details();
 check('withdrawal immediately removes the private note and class and releases any assigned place',!survivor&&afterWithdrawal.status==='no'&&afterWithdrawal.decision===null&&next.content.startsWith('Your withdrawal was recorded.'),
   {status:afterWithdrawal.status,decision:afterWithdrawal.decision,detailsExist:!!survivor,confirmed:next.content});
 await finishApplication417(env,member,await send(member,find(await event(member,'roster',rev),'Your signup preference').custom_id,'healer'),'healer',{signupSpec:'discipline'});
 own=await click(member,await event(member,'roster',rev),'Class, spec & organizer note');
 check('rejoining does not restore the old note or specialization',!JSON.stringify(own).includes(row.note)&&JSON.stringify(own).includes('Discipline'));
 const below=await editCapacity(2,rev),same=await db.prepare('SELECT revision,capacity FROM community_events WHERE id=?').bind(id).first();
 const revisedTargets=await submit(officer,modal(officer,overview,'Edit targets…'),'priest/holy=2');
 const within=await editCapacity(2,rev+1);
 const fresh=await click(officer,await event(officer,'roster',rev+2),'Signup details & targets');
 check('web capacity edits cannot invalidate Discord composition targets and succeed after a current organizer lowers them',
   below.data.error==='composition_targets_over_capacity'&&same.revision===rev&&same.capacity===null&&revisedTargets.content.includes('saved')&&
   within.status===200&&fresh.embeds[0].description.includes('0 / 2 assigned'));
 await checkGuildSeats335(env,check,officer,member,website);
}
