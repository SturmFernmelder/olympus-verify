import { captureGuildActor219 } from '../src/guild-command-authority219';
import { raidHub222, raidModal222 } from '../src/raid-hub222';
import { assertGuildAnswer219 } from '../src/guild-commands219';
import { teamHubButton } from '../src/raid-team-discord330';

export async function checkTeamDiscord330(env,check,team,event,member,leader){
  env={...env,ASSETS:{fetch:async()=>Response.json({schema:'olympus-guides-v1',classes:[],presets:[],
    tools:{consumables:Array.from({length:9},(_,index)=>({name:'Fixture item '+(index+1),grade:'B',effect:'Prep before raid'})),worldBuffs:[],whatChanged:[]}})}};
  const at=Math.floor(Date.now()/1000),outsider='800000000000000765';
  const actor=id=>captureGuildActor219(env,{guild_id:env.GUILD_ID,member:{user:{id}}},at,at);
  const [m,l,o]=await Promise.all([member,leader,outsider].map(actor));
  const answer=async (a,custom,values)=>{
    const data=values?{custom_id:custom,component_type:3,values}:{custom_id:custom,component_type:2};
    const reply=await raidHub222(env,a,{type:3,data});assertGuildAnswer219(reply);return reply;
  };
  const id=(view,value)=>view.components.flatMap(r=>r.components).find(c=>c.label===value||c.placeholder===value)?.custom_id;
  const teamPage=async a=>{
    const directory=await answer(a,teamHubButton(a).custom_id);
    return answer(a,id(directory,'Choose a raid team'),[team]);
  };
  const mc=await teamPage(m),lc=await teamPage(l),oc=await teamPage(o);
  const prep=await answer(m,['r222',m.id,m.deadline,'prep','-',0,1].join(':')),first=await answer(m,id(prep,'Consumables'));
  const second=await answer(m,id(first,'Next checklist page'));
  check('Discord preparation renders every checklist page natively and stops at the final item',
    first.embeds[0].fields.length===8&&second.embeds[0].fields[0].name.includes('Fixture item 9')&&!id(second,'Next checklist page')&&id(second,'Previous checklist page'));
  check('Discord directory opens the real charter and exposes team management only to its current manager',
    mc.embeds[0].title==='Calendar team'&&id(lc,'Schedule team raids…')&&!id(mc,'Schedule team raids…')&&!id(oc,'Team roster')&&id(oc,'Apply to team…'));
  const empty=await answer(o,id(oc,'Team calendar'));
  const privateCalendar=await answer(m,id(mc,'Team calendar'));
  const picker=id(privateCalendar,'Choose a private occurrence');
  check('Discord private calendar hides titles and selectable occurrences from a verified nonparticipant',
    !!picker&&!id(empty,'Choose a private occurrence')&&!JSON.stringify(empty).includes('flasks'));
  const detail=await answer(m,picker,[event]);
  const forged=picker.replace(m.id,o.id);
  let held=false;
  try{await answer(o,forged,[event]);}catch{held=true;}
  check('a guessed private event is refused and the actual invitee can see preparation and RSVP',
    held&&id(detail,'Your team raid RSVP')&&detail.embeds[0].fields.some(f=>f.name==='Preparation'&&f.value.includes('flasks')));
  const revision=await env.DB.prepare('SELECT COALESCE(MAX(revision),0) rev FROM community_event_signups WHERE event_id=?1 AND discord_id=?2').bind(event,member).first();
  const answerId=id(detail,'Your team raid RSVP');
  const confirmed=await answer(m,answerId,['late:'+revision.rev]);
  let replay=false;try{await answer(m,answerId,['unavailable:'+revision.rev]);}catch{replay=true;}
  check('a Discord team RSVP updates the website ledger once and a stale selection cannot replace it',
    confirmed.content==='Your RSVP was saved.'&&(await env.DB.prepare('SELECT answer FROM raid_team_invites316 WHERE event_id=?1 AND seat_id=?2').bind(event,'calendar-seat-member').first()).answer==='late'&&replay);
  // Restore this synthetic invite to its original unanswered state for the separate website checks.
  await env.DB.batch([env.DB.prepare('DELETE FROM community_event_signups WHERE event_id=?1 AND discord_id=?2').bind(event,member),
    env.DB.prepare('UPDATE raid_team_invites316 SET answer=NULL,answer_nonce=NULL WHERE event_id=?1 AND seat_id=?2').bind(event,'calendar-seat-member')]);
  const form=raidModal222({type:3,data:{custom_id:id(lc,'Schedule team raids…')}},l);
  const request={title:'Native organizer fixture',start:new Date((at+12*86400)*1000).toISOString().slice(0,16),duration:'90',repeat:'2',prep:'Bring food'};
  const post=(custom,who,values)=>raidHub222(env,who,{id:'800000000000000966',type:5,data:{custom_id:custom,
    components:Object.entries(values).map(([custom_id,value])=>({type:1,components:[{type:4,custom_id,value}]}))}});
  const applicantChar=await env.DB.prepare("SELECT name FROM characters WHERE discord_id=?1 AND status='member'").bind(outsider).first();
  const listings=await answer(o,teamHubButton(o).custom_id),mine=await answer(o,id(listings,'My raider profile'));
  const profile=raidModal222({type:3,data:{custom_id:id(mine,'Publish / edit my profile…')}},o);
  await post(profile.data.custom_id,o,{character:applicantChar.name,role:'healer',specialty:'Priest / Holy',availability:'Evenings',notes:'Listed fixture'});
  const players=await answer(l,id(listings,'Listed raiders').replace(o.id,l.id));
  const shown=await answer(l,id(players,'Read a listed raider profile'),[applicantChar.name]);
  const own=await answer(o,id(listings,'My raider profile'));await answer(o,id(own,'Hide my profile'));
  let hidden=false;try{await answer(l,id(players,'Read a listed raider profile'),[applicantChar.name]);}catch{hidden=true;}
  check('Discord raider directory respects opt-in publish, reads the exact listed character and refuses a stale lookup after hiding',
    shown.embeds[0].fields.some(f=>f.value==='Listed fixture')&&hidden);
  const apply=raidModal222({type:3,data:{custom_id:id(oc,'Apply to team…')}},o);
  const sent=await post(apply.data.custom_id,o,{character:applicantChar.name,role:'healer',note:'Thursday available'});
  const reviews=await answer(l,id(lc,'Read applications'));
  const offerMenu=await answer(l,id(lc,'Team roster actions'),['reserve']);
  const selectOffer=offerMenu.components.flatMap(r=>r.components).find(c=>c.placeholder==='Choose a character for reserve');
  await answer(l,selectOffer.custom_id,[selectOffer.options[0].value]);
  const offered=await teamPage(o),joined=await answer(o,id(offered,'Accept seat offer')),current=await env.DB.prepare('SELECT state,id FROM raid_team_seats316 WHERE team_id=?1 AND discord_id=?2').bind(team,outsider).first();
  check('a verified Discord applicant, team manager and member can complete the shared charter offer lifecycle',
    sent.content==='Your application was submitted.'&&reviews.embeds[0].fields.some(f=>f.value.includes('Thursday available'))&&id(joined,'Team roster')&&current.state==='reserve');
  const officers=await answer(l,id(lc,'Team roster actions'),['deputy']);
  const officerSelect=officers.components.flatMap(r=>r.components).find(c=>c.placeholder==='Choose a character for deputy');
  await answer(l,officerSelect.custom_id,[officerSelect.options.find(x=>x.label===applicantChar.name).value]);
  const leaving=await teamPage(o),confirmLeave=await answer(o,id(leaving,'Leave team…'));
  await answer(o,id(confirmLeave,'Confirm leave team'));
  check('team officer appointment stays charter-scoped and a member can confirm leaving only their own seat',
    id(leaving,'Read applications')&&(await env.DB.prepare('SELECT state FROM raid_team_seats316 WHERE id=?1').bind(current.id).first()).state==='withdrawn');
  await env.DB.prepare('DELETE FROM raid_team_seats316 WHERE id=?1').bind(current.id).run();
  let denied=false;try{await post(form.data.custom_id.replace(l.id,m.id),m,request);}catch{denied=true;}
  const scheduled=await post(form.data.custom_id,l,request);
  const generated=await env.DB.prepare('SELECT event_id FROM raid_team_events316 WHERE title=?1 ORDER BY occurrence').bind(request.title).all();
  check('a Discord manager can schedule weekly occurrences with the private team ledger and a regular member cannot',
    generated.results.length===2&&id(scheduled,'Team calendar')&&denied);
  const local=await answer(l,id(lc,'Team calendar')),one=generated.results[0].event_id;
  const eventCard=await answer(l,id(local,'Choose a private occurrence'),[one]);
  const cancel=raidModal222({type:3,data:{custom_id:id(eventCard,'Cancel this raid…')}},l);
  const cancelled=await post(cancel.data.custom_id,l,{confirm:'CANCEL'});
  check('Discord cancellation requires its original occurrence and keeps its recurring sibling scheduled',
    cancelled.content==='Occurrence cancelled.'&&(await env.DB.prepare('SELECT status FROM community_events WHERE id=?1').bind(generated.results[1].event_id).first()).status==='scheduled');
  // No per-user test schedule should affect later personal export checks on the same D1 fixture.
  for(const e of generated.results)await env.DB.prepare('DELETE FROM community_events WHERE id=?1').bind(e.event_id).run();
}
