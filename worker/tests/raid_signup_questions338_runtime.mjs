import {finishApplication417} from './raid_applications417_runtime.mjs';
import {extraRaidButton330,presetQuestionModal338} from '../src/raid-extra330';
import {raidHub222,raidModal222} from '../src/raid-hub222';
import {questionModal338,questionButton338} from '../src/raid-signup-questions338';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {OLYMPUS_FOREVER_ID} from '../src/forever-discord';
import {readCalendar219} from '../src/guild-calendar219';
import {readAnswers338,parseForm338} from '../src/raid-signup-form-data338';
export async function checkQuestions338(env,check,organizer,member){
 const guild=OLYMPUS_FOREVER_ID,formType=(a,data)=>({type:3,guild_id:guild,member:{user:{id:a.id}},data});
 const page=(a,custom_id,selected)=>formType(a,{custom_id,component_type:selected?3:2,...(selected?{values:[selected]}:{})});
 const request=async(a,i)=>{const r=await raidHub222(env,a,i);assertGuildAnswer219(r);return r;};
 const click=(a,id,choice)=>request(a,page(a,id,choice));
 const controls=v=>v.components.flatMap(r=>r.components);
 const btn=(v,label)=>{const x=controls(v).find(c=>c.label===label);if(!x)throw Error('Missing form fixture control '+label);return x.custom_id;};
 const edit=(a,id)=>raidModal222(page(a,id),a).data.custom_id;
 const submit=(a,id,data,interaction='800000000000000931')=>request(a,{id:interaction,type:5,guild_id:guild,data:{custom_id:id,
   components:Object.entries(data).map(([custom_id,value])=>({type:1,components:[{type:4,custom_id,value}]}))}});
 const refused=async(fn)=>{try{await fn();return false;}catch{return true;}};
 const at=Math.floor(Date.now()/1000),home=await click(organizer,extraRaidButton330(organizer).custom_id);
 const slot=await click(organizer,btn(home,'Pickup')),numeric=await submit(organizer,edit(organizer,btn(slot,'Configure template…')),{minutes:'90',capacity:'9',tank:'1',healer:'2',damage:'6'});
 const configure=edit(organizer,btn(numeric,'Questions & emoji…')),questions='Can you stay until the end?\nWhich consumable will you bring?';
 check('organizer cannot save restricted foreign or ambiguous emoji, duplicate questions or multiple emoji per choice',
  await refused(()=>submit(organizer,configure,{questions,emoji:'tank=<:reserved:800000000000000992>'}))&&
  await refused(()=>submit(organizer,configure,{questions:'Need?\nneed?',emoji:''}))&&
  await refused(()=>submit(organizer,configure,{questions,emoji:'tank=💚💜'}))&&readAnswers338('[["a","yes"],["A","no"]]')===null&&await refused(()=>parseForm338('Q','unavailable=💚')));
 const saved=await submit(organizer,configure,{questions,emoji:'healer=💚\ntank=<:shield:800000000000000991>\nranged=<:bow:800000000000000993>'});
 const preset=await presetQuestionModal338(env,page(organizer,btn(saved,'Questions & emoji…')),organizer);
 check('opening a saved organizer form fills its actual values and rejects an attendee',preset.data.components[0].components[0].value===questions&&preset.data.components[1].components[0].value.includes('shield')&&await refused(()=>presetQuestionModal338(env,page(member,btn(saved,'Questions & emoji…').replace(organizer.id,member.id)),member)));
 const scheduled=await submit(organizer,edit(organizer,btn(saved,'Schedule from template…')),{title:'Questions integration fixture',starts:new Date((at+4800)*1000).toISOString().replace('.000Z','Z'),details:'Meet at the entrance.'});
 const id=scheduled.content.split(' · ').at(-1),e=(await readCalendar219(env,member,id))[0];
 const menu=(a,act)=>['r222',a.id,a.deadline,act,id,e.revision,1].join(':');
 const card=await click(member,menu(member,'event')),select=controls(card).find(c=>c.placeholder==='Your signup preference');
 check('snapshot renders a verified Forever emoji and a Unicode emoji on the actual member RSVP options',select.options.find(v=>v.value==='tank').emoji.id==='800000000000000991'&&select.options.find(v=>v.value==='healer').emoji.name==='💚'&&select.options.find(v=>v.value==='ranged').emoji.name==='bow'&&e.signup_form.includes('consumable'));
 await submit(organizer,edit(organizer,btn(saved,'Questions & emoji…')),{questions:'Replacement question?',emoji:'melee=⚔️'});
 const signed=await finishApplication417(env,member,await click(member,select.custom_id,'healer'),'healer');
 const personal=await click(member,menu(member,'options')),current=await click(member,btn(personal,'Signup questions'));
 const open=page(member,btn(current,'Edit my answers…')),form=await questionModal338(env,open,member);
 check('changing the future template preserves the original event questions and modal is pre-bound to the signed attendee',form.data.components[0].components[0].label==='Can you stay until the end?'&&form.data.components.length===2&&signed.content.includes('saved')&&await refused(()=>questionModal338(env,open,organizer)));
 const blank=await submit(member,form.data.custom_id,{q0:'',q1:''});
 check('blank changes cannot erase a complete required questionnaire',blank.content.includes('changed')&&(await env.DB.prepare('SELECT answers_json FROM raid_signup_answers338 WHERE event_id=?').bind(id).first('answers_json')).includes('Complete response'));
 const store=await submit(member,form.data.custom_id,{q0:'Yes, until 9.',q1:'Elixir of the Mongoose'});
 const rows=await env.DB.prepare('SELECT answers_json FROM raid_signup_answers338 WHERE event_id=? AND discord_id=?').bind(id,member.id).first();
 const stale=await submit(member,form.data.custom_id,{q0:'stale',q1:''});
 check('required responses use a separate private row; stale modal cannot overwrite or alter RSVP',rows.answers_json.includes('Mongoose')&&stale.content.includes('changed')&&JSON.stringify(store).includes('until 9.'));
 const organizerView=await click(organizer,questionButton338(organizer,e,true).custom_id);
 check('only the current event organizer reads submitted answers; other attendee views, ordinary roster and exports of event cards contain no answers',
   JSON.stringify(organizerView).includes('Mongoose')&&await refused(()=>click(member,questionButton338(member,e,true).custom_id))&&
   !JSON.stringify(await click(member,menu(member,'roster'))).includes('Mongoose')&&!JSON.stringify(card).includes('Mongoose'));
 const removed=store;check('no clear control on live raid answers',!JSON.stringify(store).includes('Clear my answers'));
 const form2=await questionModal338(env,page(member,btn(removed,'Edit my answers…')),member);
 await submit(member,form2.data.custom_id,{q0:'Second response',q1:'New answer'});
 const replay=await submit(member,form.data.custom_id,{q0:'stale',q1:''});
 const counts=()=>env.DB.prepare('SELECT count(*) n FROM raid_signup_answers338 WHERE event_id=?').bind(id).first('n');
 check('editing a response does not revive an earlier modal or expose the prior response',replay.content.includes('changed')&&await counts()===1&&!JSON.stringify(replay).includes('Mongoose'));
 const copyForm=edit(organizer,btn(home,'Copy raid setup…')),preview=await submit(organizer,copyForm,{event:id});
 const copy=await submit(organizer,edit(organizer,btn(preview,'Schedule with this setup…')),{title:'Copied form fixture',starts:new Date((at+9000)*1000).toISOString().replace('.000Z','Z'),details:'Meet at the entrance.'},'800000000000000932');
 const copiedId=copy.content.split(' · ').at(-1),copied=(await readCalendar219(env,member,copiedId))[0];
 check('copying a raid keeps its original questionnaire and emojis with zero copied participant answers',
  copied.signup_form===e.signup_form&&await env.DB.prepare('SELECT COUNT(*) n FROM raid_signup_answers338 WHERE event_id=?').bind(copiedId).first('n')===0);
 await click(member,select.custom_id,'absent');
 check('native withdrawal removes every private response immediately while preserving the reusable form',await counts()===0&&(await readCalendar219(env,member,id))[0].signup_form.includes('consumable'));
 await finishApplication417(env,member,await click(member,select.custom_id,'tank'));
 const q=await click(member,questionButton338(member,e).custom_id);
 const final=await questionModal338(env,page(member,btn(q,'Edit my answers…')),member);
 await submit(member,final.data.custom_id,{q0:'Original occurrence only',q1:'New answer'});
 await env.DB.prepare('UPDATE community_events SET starts_at=starts_at+7200,ends_at=ends_at+7200,revision=revision+1,retain_until=retain_until+7200 WHERE id=?').bind(id).run();
 check('rescheduling the event deletes private answers, and an old form cannot submit against its new start',await counts()===0&&await refused(()=>submit(member,final.data.custom_id,{q0:'stale',q1:''})));
 const past='archive-questions-338'.padEnd(22,'x'),oldStart=at-7200;
 await env.DB.batch([env.DB.prepare("INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,'Past member signup',?2,60,?2+3600,?3,?2,?2,?2+86000)").bind(past,oldStart,organizer.id),
  env.DB.prepare("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at) VALUES(?1,?2,'yes',?3,?3)").bind(past,member.id,oldStart),
  env.DB.prepare("INSERT INTO community_event_changes(event_id,actor,action,fields,at) VALUES(?1,NULL,'updated',?2,unixepoch())").bind(past,JSON.stringify(['raidSignupForm338',JSON.parse(e.signup_form)])),
  env.DB.prepare("INSERT INTO raid_signup_answers338(event_id,discord_id,starts_at,answers_json,revision) VALUES(?,?,?,?,1)").bind(past,member.id,oldStart,JSON.stringify([['Can you stay until the end?','Finish time was fine']]))]);
 const nav=a=>['r222',a.id,a.deadline,'overview',past,1,1].join(':');
 const read=await click(organizer,nav(organizer)),memberArchive=await click(member,nav(member));
 const shared=await click(organizer,btn(read,'Private signup responses')),mine=await click(member,btn(memberArchive,'Optional signup questions'));
 const afterClear=await click(member,btn(mine,'Clear my answers'));
 check('a member can privately clear a retained answer after the event, with current organizer-only reads and the edit window closed',
  JSON.stringify(shared).includes('Finish time was fine')&&!controls(memberArchive).some(b=>b.label==='Private signup responses')&&
  !controls(mine).some(b=>b.label==='Edit my answers…')&&afterClear.content.includes('updated')&&
  !(await env.DB.prepare('SELECT 1 FROM raid_signup_answers338 WHERE event_id=?').bind(past).first()));
}
