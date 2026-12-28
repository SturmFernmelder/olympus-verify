import {readCalendar219,rsvpCalendar219} from '../src/guild-calendar219';
import {readApplication417,questions417,storedApplication417} from '../src/raid-application417';

export function applicationFixture417(choice='tank',changes={}){
 const preference=['tank','healer','melee','ranged'].includes(choice)?choice:'tank';
 const [signupClass,signupSpec]={tank:['warrior','protection'],healer:['priest','holy'],melee:['rogue','combat'],ranged:['mage','fire']}[preference];
 return {character:'Demo Hero',signupClass,signupSpec,signupDetailsRevision:0,signupAnswers:[],raidRole:
   ['tank','healer'].includes(preference)?preference:'damage',signupPreference:preference,...changes};
}
export async function rsvpFixture417(env,a,id,revision,choice,changes={}){
 const [e]=await readCalendar219(env,a,id);
 if(choice==='absent'||!e?.guild_raid)return rsvpCalendar219(env,a,id,revision,choice);
 const current=await env.DB.prepare('SELECT s.revision,coalesce(d.revision,0) signupDetailsRevision FROM community_event_signups s LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id WHERE s.event_id=? AND s.discord_id=?').bind(id,a.id).first();
 const app=readApplication417(applicationFixture417(choice,{revision:0,...current,signupAnswers:questions417(e.signup_form).map(()=> 'Answer'),...changes}),e.signup_form);
 if(!app)throw Error('Invalid application fixture');
 return rsvpCalendar219(env,a,id,revision,choice,undefined,app);
}

import {changeOwnSignup330} from '../src/raid-event-tools330';
import {applicationModal417} from '../src/raid-application-ui417';
import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';

const select417=(a,view,choice)=>({type:3,guild_id:a.guild,data:{component_type:3,
 custom_id:view.components[0].components[0].custom_id,values:[choice]}});
export async function applicationForm417(env,a,initial,choice='tank',changes={}){
 const fixture=applicationFixture417(choice,changes);
 const cls=initial.components[0].components[0].placeholder==='Choose your role'?
   await raidHub222(env,a,select417(a,initial,fixture.signupPreference)):initial;
 assertGuildAnswer219(cls);
 const spec=await raidHub222(env,a,select417(a,cls,fixture.signupClass));
 assertGuildAnswer219(spec);
 const modal=await applicationModal417(env,select417(a,spec,fixture.signupSpec),a);
 if(modal.type!==9||modal.data.custom_id.length>100||!modal.data.components.every(row=>row.components[0].required))throw Error('Expected a mandatory application form');
 return {type:5,guild_id:a.guild,data:{custom_id:modal.data.custom_id,components:modal.data.components.map((row,n)=>({type:1,
   components:[{type:4,custom_id:row.components[0].custom_id,value:n?fixture.signupAnswers[n-1]??'Complete response':fixture.character}]}))}};
}
export async function finishApplication417(env,a,initial,choice='tank',changes={}){
 const result=await raidHub222(env,a,await applicationForm417(env,a,initial,choice,changes));
 assertGuildAnswer219(result);
 return result;
}

export async function checkApplications417({env,check,api,officerCookie,regularCookie,o,r}){
 const db=env.DB,at=Math.floor(Date.now()/1000),id='application417'.padEnd(22,'f'),start=at+86400;
 const questions=['Can you stay until the end?','Preferred off-spec?','Ready for progression?'],form={questions,emoji:{}};
 const header={eventId:id,eventRevision:1,revision:0,status:'yes'};
 const body={...header,...applicationFixture417('ranged',{character:'Ñò Example',signupAnswers:['Yes','None','Yes']})};
 const put=data=>api(regularCookie,'/events/rsvp',data,'PUT',env);
 const held=async action=>{try{await action();return false;}catch{return true;}};
 const count=()=>db.prepare('SELECT count(*) AS n FROM community_event_signups WHERE event_id=?1').bind(id).first('n');
 await db.batch([
  db.prepare(`INSERT INTO community_events(id,op_id,title,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until)
  VALUES(?1,?1,'Application form fixture',?2,60,?2+3600,?3,?4,?4,?2+86400)`).bind(id,start,o.id,at),
  db.prepare("INSERT INTO community_event_changes(event_id,actor,action,at,fields) VALUES(?1,NULL,'updated',?2,?3)")
    .bind(id,at,JSON.stringify(['raidSignupForm338',form]))
 ]);
 try{
   const source=JSON.stringify(form);
   check('417 rejects missing character parts, roles, classes, specs and any unanswered organizer question',
     [{character:'Single'},{character:'Too Many Words'},{character:null},{signupClass:''},{signupSpec:'arms'},
      {raidRole:null},{signupPreference:undefined},{signupPreference:'healer'},{signupAnswers:['yes','no']},
      {signupAnswers:['yes','   ','yes']},{signupAnswers:['yes','yes','a'.repeat(161)]}]
      .every(change=>!readApplication417({...body,...change},source)));
   check('417 legacy attending or tentative replies cannot silently bypass questions on either surface',
     (await put(header)).data.error==='raid_application_required'&&
     !await rsvpCalendar219(env,r,id,1,'tentative')&&await count()===0);
   const card=await raidHub222(env,r,{type:3,guild_id:r.guild,data:{custom_id:['r222',r.id,r.deadline,'rsvp',id,1,1].join(':'),component_type:3,values:['tentative']}});
   const modal=await applicationForm417(env,r,card,'ranged',{character:'Ñò Example',signupAnswers:['Yes','Private answer','Yes']});
   const blank=JSON.parse(JSON.stringify(modal));blank.data.components[2].components[0].value='  ';
   check('417 Discord application UI is signed, account-bound and writes nothing if incomplete',
      modal.data.components.length===4&&await held(()=>raidHub222(env,o,modal))&&
      (await raidHub222(env,r,blank)).content.includes('Nothing saved')&&await count()===0);
   const saved=await raidHub222(env,r,modal);
   const mine=await api(regularCookie,'/event?id='+id,null,'GET',env);
   const other=await api(officerCookie,'/event?id='+id,null,'GET',env);
   const detail=mine.data.event?.mine;
   check('417 same member sees the complete Discord application on the web, with no public custom answers',
     saved.content.includes('saved')&&await count()===1&&await held(()=>raidHub222(env,r,modal))&&
     detail?.character==='Ñò Example'&&detail.status==='tentative'&&detail.signupClass==='mage'&&detail.signupSpec==='fire'&&
     detail.signupPreference==='ranged'&&detail.signupAnswers[1]==='Private answer'&&
     mine.data.event.signupQuestions.length===3&&!JSON.stringify(other.data).includes('Private answer'));
   const update={...body,revision:detail.revision,signupDetailsRevision:detail.signupDetailsRevision};
   const web=await put(update),stored=await storedApplication417(env,id,r.id);
   check('417 same-date web change writes a complete answer and stale retries cannot replace it',
     web.status===200&&stored?.preference==='ranged'&&stored.answers.includes('None')&&
     !stored.answers.includes('Private answer')&&(await put(update)).status===409&&await count()===1);
   const [raid]=await readCalendar219(env,r,id);
   check('417 changing reminders retains a complete application and the selected DPS role',
     await changeOwnSignup330(env,r,raid,stored.signupRevision,{mention:true})&&
     (await storedApplication417(env,id,r.id))?.preference==='ranged');
   const removed=await put({...header,status:'no',revision:stored.signupRevision+1});
   check('417 a withdrawal needs no extra questions and erases form details',removed.status===200&&
     removed.data.event.mine.status==='no'&&!await storedApplication417(env,id,r.id));
 }finally{
   await db.batch(['community_event_signups','community_event_changes','community_events'].map(t=>
     db.prepare('DELETE FROM '+t+' WHERE '+(t==='community_events'?'id':'event_id')+'=?').bind(id)));
 }
}
