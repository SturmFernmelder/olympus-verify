import type {Env} from './env';
import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import {communityFeatures} from './community-context';
import {now} from './db';
import {readCalendar219,type CalendarEvent219} from './guild-calendar219';
import {safeDiscordText219} from './guild-utilities219';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {seatOutcome335} from './raid-seat-policy335';
import {change333,own333,officer333,saveTargets333,targets333,classes333,specs333,assignedClasses333,type Target333} from './raid-signup-details333';

import {questionButton338} from './raid-signup-questions338';
import {eventForm338} from './raid-signup-answers338';

type EventRef=Pick<CalendarEvent219,'id'|'revision'>;
type Button=Extract<HubRow222['components'][number],{type:2}>;
const row=(...components:HubRow222['components']):HubRow222=>({type:1,components});
const btn=(label:string,custom_id:string):Button=>({type:2,style:2,label,custom_id});
const cap=(s:string)=>s.charAt(0).toUpperCase()+s.slice(1);
const describe=(cls:string,spec:string)=>cap(cls)+(spec?' / '+(specs333(cls)?.find(s=>s.key===spec)?.label??'Undeclared'):'');
const summary=(t:Target333[])=>t.map(x=>describe(x.cls,x.spec)+' × '+x.seats).join(' · ')||'The organizer has set no class or specialization targets.';
function cid(a:GuildActor219,e:EventRef,act:string,sr=0,dr=0,choice='0',until=a.deadline){
 return ['r222',a.id,until,'d333',act,e.id,e.revision.toString(36),sr.toString(36),dr.toString(36),choice].join(':');
}
export function signupButton333(a:GuildActor219,e:EventRef,officer=false){
 return btn(officer?'Signup details & targets':'Class, spec & organizer note',cid(a,e,officer?'off':'me'));
}
export const isSignupDetail333=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='d333';
function control(i:Interaction,a:GuildActor219){
 const p=/^r222:(\d{17,20}):(\d{10}):d333:(me|off|class|pick|notef|putnote|clear|unclass|targetf|puttarget):([A-Za-z0-9_-]{22}):([0-9a-z]{1,6}):([0-9a-z]{1,6}):([0-9a-z]{1,6}):([0-9a-z]{1,3})$/.exec(i.data?.custom_id??'');
 if(!p||p[1]!==a.id||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||Number(p[2])<=now()||Number(p[2])>a.deadline)throw Error('Open the current raid for a fresh control.');
 return {act:p[3]!,id:p[4]!,revision:parseInt(p[5]!,36),sr:parseInt(p[6]!,36),dr:parseInt(p[7]!,36),choice:parseInt(p[8]!,36),until:Number(p[2])};
}
export function signupModal333(i:Interaction,a:GuildActor219){
 if(i.type!==3||i.data?.component_type!==2)return null;
 const c=control(i,a),note=c.act==='notef';
 if(!note&&c.act!=='targetf')return null;
 return {type:9,data:{title:note?'Share a note with raid organizers':'Class and spec targets',custom_id:cid(a,c,note?'putnote':'puttarget',c.sr,c.dr,'0',c.until),
 components:[{type:1,components:[{type:4,custom_id:'value',label:note?'Note visible to this event’s organizers':'Targets, one per line; or CLEAR',style:note?1:2,required:true,max_length:note?180:500,
 placeholder:note?'Example: I can stay until 9 p.m.':'priest/holy=2\nwarrior=3'}]}]}};
}
function entry(i:Interaction,max:number){
 const rows=i.data?.components,value=rows?.[0]?.components?.[0];
 if(i.type!==5||rows?.length!==1||rows[0]?.type!==1||rows[0].components?.length!==1||value?.type!==4||value.custom_id!=='value'||typeof value.value!=='string'||value.value.length>max||!value.value.trim())throw Error('Complete the current form.');
 return value.value.trim();
}
function selected(i:Interaction){if(i.type!==3||i.data?.component_type!==3||i.data?.values?.length!==1)throw Error('Choose one current option.');return i.data.values[0]!;}
const select=(id:string,placeholder:string,options:{label:string;value:string}[])=>row({type:3,custom_id:id,placeholder,min_values:1,max_values:1,options});
export async function signupUi333(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const c=control(i,a);
 if(!validForeverInstall(env)||!communityFeatures(env).has('events'))throw Error('The Forever raid calendar is unavailable.');
 const e=(await readCalendar219(env,a,c.id))[0];
 if(!e||e.revision!==c.revision||e.status!=='scheduled'||e.starts_at<=now())throw Error('This event changed or started. Reopen the current raid.');
 const id=(act:string,sr=0,dr=0,choice=0)=>cid(a,e,act,sr,dr,choice.toString(36),c.until);
 const back=btn('Event details',['r222',a.id,c.until,'roster',e.id,e.revision,1].join(':'));
 let message='';
 if(['off','puttarget'].includes(c.act)){
  if(c.act==='puttarget'){
   if(!await saveTargets333(env,a,e,c.until,entry(i,500)))throw Error('Only the current event organizer can change these targets.');
   const updated=(await readCalendar219(env,a,e.id))[0];if(!updated)throw Error('Reopen the event.');
   const t=await targets333(env,a,updated);
   return {content:'Composition targets saved. Existing signups and seats are preserved.',embeds:[{title:'Requested classes and specs',description:summary(t)}],components:[row(signupButton333(a,updated,true))]};
  }
  const pg=Math.max(1,c.choice);
  const people=await officer333(env,a,e,c.until,pg);
  if(!people)throw Error('Current organizer access is required for this event.');
  const t=await targets333(env,a,e);
  const counts=t.length?await assignedClasses333(env,a,e):[];
  const filled=t.map(k=>describe(k.cls,k.spec)+' · '+counts.filter(x=>x.cls===k.cls&&(!k.spec||x.spec===k.spec)).reduce((n,x)=>n+x.n,0)+' / '+k.seats+' assigned');
  const nav=[btn('Edit targets…',id('targetf')),back];
  if(pg>1)nav.push(btn('Previous signups',id('off',0,0,pg-1)));
  if(people.length>5&&pg<100)nav.push(btn('Next signups',id('off',0,0,pg+1)));
  return {embeds:[{title:'Organizer signup details',description:filled.length?filled.join('\n'):summary(t),fields:people.slice(0,5).map(r=>({name:safeDiscordText219(r.name,65)||'Member',
   value:(r.class_name?describe(r.class_name,r.spec??''):'Class undeclared')+' · '+(r.decision??'Awaiting assignment')+(r.note?'\n'+safeDiscordText219(r.note,180):'')}))}],components:[row(...nav),...(eventForm338(e)?.questions.length?[row(questionButton338(a,e,true))]:[])]};
 }
 if(['pick','putnote','clear','unclass'].includes(c.act)){
  let update;
  if(c.act==='pick'){
   const key=classes333[c.choice-1],which=selected(i);if(!key||!specs333(key)?.some(s=>s.key===which)&&which!=='any')throw Error('Choose a listed spec.');
   update={cls:key,spec:which==='any'?'':which};
  }else if(c.act==='putnote')update={note:entry(i,180)};
  else {if(i.type!==3||i.data?.component_type!==2)throw Error('Use a current removal button.');update=c.act==='unclass'?{cls:'',spec:''}:{note:''};}
  message=await change333(env,a,e,c.until,c.sr,c.dr,update)?'Your signup details were saved.':'Your details changed or signups closed. Review the latest state.';
 }
 const mine=await own333(env,a,e),t=await targets333(env,a,e);
 if(!mine||mine.status==='no')return {content:'Choose an attending or tentative RSVP on this event before adding signup details.',embeds:[{title:'Requested composition',description:summary(t)}],components:[row(back)]};
 const privateId=(act:string,v=0)=>id(act,mine.signup_revision,mine.details_revision,v);
 const rows:HubRow222[]=[],open=e.signup_cutoff>now();
 if(open){
  rows.push(select(privateId('class'),'Choose the class you plan to play',classes333.map((value,n)=>({label:cap(value),value:String(n+1)}))));
  if(c.act==='class'){
   const n=Number(selected(i)),key=classes333[n-1];if(!Number.isInteger(n)||!key)throw Error('Choose a listed class.');
   if(c.sr!==mine.signup_revision||c.dr!==mine.details_revision)throw Error('Your signup changed. Reopen the current class picker.');
   rows.push(select(privateId('pick',n),'Choose your '+cap(key)+' specialization',[...(e.guild_raid?[]:[{label:'Class only',value:'any'}]),...specs333(key)!.map(v=>({label:v.label,value:v.key}))]));
  }
 }
 const buttons:Button[]=[];if(open)buttons.push(btn(mine.note?'Replace organizer note…':'Add organizer note…',privateId('notef')));
 if(mine.note)buttons.push(btn('Clear my note',privateId('clear')));
 if(mine.class_name&&!e.guild_raid)buttons.push(btn('Clear my class',privateId('unclass')));
 rows.push(row(...buttons,back));
 if(e.seat_policy&&message){const result=await seatOutcome335(env,a,e.id);if(result)message+=' '+result;}
 return {content:message||undefined,embeds:[{title:'Your raid signup details',description:summary(t),fields:[
  {name:'Your declared class and spec',value:(mine.class_name?describe(mine.class_name,mine.spec??''):'Undeclared')+'\nForever raid cards show your declared class or your selected verified character’s class. Hiding your name hides the class icon too. Your spec stays off the cards.'},
  {name:'Your optional note to organizers',value:mine.note?safeDiscordText219(mine.note,180):'Only you and this event’s authorized organizers can read a note you enter.'}]}],components:rows};
}

