/** Private, stateless Discord raid application. No partial RSVP is ever written.
 * Each step is signed for this account, raid, offer and current answer revisions. */
import type {Env} from './env';
import type {Interaction} from './discord';
import {now} from './db';
import {sign,verify} from './site-core';
import {APPLICATION_SPECS_219 as specs} from './application-specs219';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import {guildActorBatch219,type GuildActor219} from './guild-command-authority219';
import {readCalendar219,rsvpCalendar219,type CalendarEvent219} from './guild-calendar219';
import {ownSignup330} from './raid-event-tools330';
import {safeDiscordText219} from './guild-utilities219';
import type {HubAnswer222} from './raid-hub222';
import {questions417,values417,readApplication417} from './raid-application417';
import {confirmSeat374} from './raid-offers374';
import {offerControl374} from './raid-confirmation374';
import {seatOutcome335} from './raid-seat-policy335';

const purpose='raid-application417';
const roles=['tank','healer','melee','ranged'],classes=Object.keys(specs);
const role=(n:number)=>n<2?roles[n]:'damage';
type Step={phase:string;mode:string;preference:number;cls:number;spec:number;until:number;character:number};
type Mine={revision:number;dr:number;cls?:string|null;spec?:string|null;role:string|null;name:string|null;answers:string|null;decision:number};
const stale=()=>Error('The raid, answers or offer changed. Open /raid hub and choose the date again.');
export const isApplication417=(i:Interaction)=>i.data?.custom_id?.startsWith('r222:a417:')===true;
async function mine(env:Env,a:GuildActor219,e:CalendarEvent219){
 if(!validForeverInstall(env)||a.guild!==OLYMPUS_FOREVER_ID||!e.guild_raid||e.status!=='scheduled'||e.starts_at<=now())throw stale();
 const [row]=await guildActorBatch219(env,a,[env.DB.prepare(`SELECT s.revision,coalesce(d.revision,0) dr,s.raid_role role,
  s.character_name name,d.class_name cls,d.spec spec,q.answers_json answers,s.decision_revision decision
  FROM community_event_signups s LEFT JOIN raid_signup_details333 d ON d.event_id=s.event_id AND d.discord_id=s.discord_id
  LEFT JOIN raid_signup_answers338 q ON q.event_id=s.event_id AND q.discord_id=s.discord_id AND q.starts_at=?3
  WHERE s.event_id=?1 AND s.discord_id=?2`).bind(e.id,a.id,e.starts_at)]);
 return (row?.results[0] as Mine|undefined)??{revision:0,dr:0,role:null,name:null,answers:null,decision:0};
}
const stamp=(body:string,a:GuildActor219,e:CalendarEvent219,s:Mine)=>JSON.stringify(
 [body,a.guild,a.id,a.birth,a.version,a.generation,e.revision,e.starts_at,e.signup_form??null,s.revision,s.dr,s.decision,s.name]);
async function cid(env:Env,a:GuildActor219,e:CalendarEvent219,s:Mine,p:Step){
 const body=['r222','a417',e.id,p.phase+p.mode+p.preference+p.cls+p.spec,p.character.toString(36),p.until.toString(36)].join(':');
 return body+':'+await sign(env.COOKIE_SECRET,purpose,stamp(body,a,e,s));
}
async function parse(env:Env,a:GuildActor219,i:Interaction){
 const m=/^(r222:a417:([-\w]{22}):([rcsm])([ytbo])([0-3])(\d)(\d):([a-z0-9]{1,3}):([a-z0-9]{1,7})):([-\w]{42}[AEIMQUYcgkosw048])$/.exec(i.data?.custom_id??'');
 if(!m||i.guild_id!==a.guild||a.guild!==OLYMPUS_FOREVER_ID)throw stale();
 const p={phase:m[3]!,mode:m[4]!,preference:Number(m[5]),cls:Number(m[6]),spec:Number(m[7]),character:parseInt(m[8]!,36),until:parseInt(m[9]!,36)};
 if(p.until<=now()||p.until>a.deadline)throw stale();
 const [e]=await readCalendar219(env,a,m[2]!);
 if(!e||p.mode!=='o'&&e.signup_cutoff<=now())throw stale();
 const s=await mine(env,a,e);
 if(p.character){
   const {characters}=await ownSignup330(env,a,e,Math.ceil(p.character/25));
   const selected=characters[(p.character-1)%25];
   if(!selected)throw stale();
   s.name=selected.name;
 }
 if(!await verify(env.COOKIE_SECRET,purpose,stamp(m[1]!,a,e,s),m[10]!))throw stale();
 return {p,e,s};
}
const menu=async(env:Env,a:GuildActor219,e:CalendarEvent219,s:Mine,p:Step):Promise<HubAnswer222>=>{
 const list=p.phase==='r'?roles.map((value,n)=>({value,label:['Tank','Healer','Melee DPS','Ranged DPS'][n]!})).filter((_,n)=>p.mode!=='o'||!s.role||role(n)===s.role):
   p.phase==='c'?classes.filter(c=>p.mode!=='o'||!s.cls||s.cls===c).map(value=>({value,label:value[0]!.toUpperCase()+value.slice(1)})):
   specs[classes[p.cls]!]!.filter(v=>p.mode!=='o'||!s.spec||s.spec===v.key).map(v=>({label:v.label,value:v.key}));
 const placeholder=p.phase==='r'?'Choose your role':p.phase==='c'?'Choose your class':'Choose your specialization';
 const context=p.mode==='o'?'Complete the form to confirm your seat. Keep your approved character, role, class and specialization.':
   'An application is not a seat. After approval, confirm your RSVP in Discord or on Olympus.';
 return {content:'**'+safeDiscordText219(e.title,80)+'** · <t:'+e.starts_at+':f>\n'+context+
   '\nYour name, role, class and group appear on the signup card by default. Approval mentions you in the raid thread unless hidden. Custom answers are for organizers only.\n'+
   'Enter your in-game first and last name and answer every question on the final screen.',
   components:[{type:1,components:[{type:3,custom_id:await cid(env,a,e,s,p),placeholder,min_values:1,max_values:1,options:list}]}]};
};
export async function startApplication417(env:Env,a:GuildActor219,e:CalendarEvent219,choice:string,confirm?:{offer:number;until:number},character?:{page:number;guid:string;revision:number}):Promise<HubAnswer222>{
 const preference=roles.indexOf(choice);
 if(!confirm){
   const offered=await offerControl374(env,a,e);
   if(offered)return {content:offered.text,components:offered.control?[{type:1,components:[offered.control]}]:[]};
   if(e.signup_cutoff<=now()||preference<0&&choice!=='yes'&&choice!=='bench'&&choice!=='tentative')throw stale();
 }
 const s=await mine(env,a,e);
 if(confirm&&s.decision!==confirm.offer)throw stale();
 let position=0;
 if(character){
   const {characters}=await ownSignup330(env,a,e,character.page);
   const n=characters.findIndex(c=>c.guid===character.guid);
   if(n<0||n>=25||character.revision!==s.revision||e.my_earlier||!['yes','tentative'].includes(e.my_answer??''))throw stale();
   position=(character.page-1)*25+n+1;
   s.name=characters[n]!.name;
 }
 return menu(env,a,e,s,{phase:preference<0?'r':'c',mode:confirm?'o':choice==='bench'?'b':choice==='tentative'?'t':'y',
   character:position,preference:Math.max(0,preference),cls:0,spec:0,until:Math.min(a.deadline,confirm?.until??e.signup_cutoff)});
}
function selected(i:Interaction){
 if(i.type!==3||i.data?.component_type!==3||i.data.values?.length!==1)throw stale();
 return i.data.values[0]!;
}
export async function applicationModal417(env:Env,i:Interaction,a:GuildActor219){
 if(i.type!==3||!i.data?.custom_id?.split(':')[3]?.startsWith('s'))return null;
 const {p,e,s}=await parse(env,a,i),value=selected(i);
 const spec=specs[classes[p.cls]!]!.findIndex(v=>v.key===value);
 if(spec<0)throw stale();
 const answers=values417(e.signup_form,s.answers);
 const components=['In-game first and last name',...questions417(e.signup_form)].map((label,n)=>{
   const prior=n?answers[n-1]:s.name;
   return {type:1,components:[{type:4,custom_id:'answer'+n,label,style:1,required:true,max_length:n?160:40,...(prior?{value:prior}:{})}]};
 });
 return {type:9,data:{custom_id:await cid(env,a,e,s,{...p,phase:'m',spec}),title:p.mode==='o'?'Confirm my seat':'Raid application',components}};
}
export async function applicationHub417(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const {p,e,s}=await parse(env,a,i);
 if(p.phase==='r'){
   const preference=roles.indexOf(selected(i));
   if(preference<0||p.mode==='o'&&s.role&&role(preference)!==s.role)throw stale();
   return menu(env,a,e,s,{...p,phase:'c',preference});
 }
 if(p.phase==='c'){
   const cls=classes.indexOf(selected(i));
   if(cls<0)throw stale();
   return menu(env,a,e,s,{...p,phase:'s',cls});
 }
 const rows=i.data?.components;
 if(p.phase!=='m'||i.type!==5||!rows||rows.length!==1+questions417(e.signup_form).length)throw stale();
 const fields=rows.map((r,n)=>{
   const input=r.components?.[0];
   if(r.type!==1||r.components?.length!==1||input?.type!==4||input.custom_id!=='answer'+n||typeof input.value!=='string')throw stale();
   return input.value;
 });
 const cls=classes[p.cls]!,preference=roles[p.preference]!;
 const app=readApplication417({signupRevision:s.revision,signupDetailsRevision:s.dr,character:fields[0],raidRole:role(p.preference),
   signupClass:cls,signupSpec:specs[cls]![p.spec]!.key,signupPreference:preference,signupAnswers:fields.slice(1)},e.signup_form);
 if(!app)return {content:'Nothing saved. Use your in-game first and last name and answer each question. Open /raid hub to try again.'};
 const confirm=p.mode==='o';
 const ok=confirm?await confirmSeat374(env,a,e,s.decision,p.until,app):
   await rsvpCalendar219(env,a,e.id,e.revision,p.mode==='b'?'bench':p.mode==='t'?'tentative':preference,undefined,app);
 const content=!ok?'Nothing changed. Check the date, signup deadline and any current offer.':
   confirm?'Your seat is confirmed for this raid.':(await seatOutcome335(env,a,e.id))??'Your application was saved. After approval, confirm your seat in Discord or on Olympus.';
 return {content,components:[{type:1,components:[{type:2,style:2,label:'View raid and card visibility',
   custom_id:['r222',a.id,a.deadline,'event',e.id,e.revision,1].join(':')}]}]};
}
