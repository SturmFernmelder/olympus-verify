import type {Env} from './env';
import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import {readCalendar219,type CalendarEvent219} from './guild-calendar219';
import {communityFeatures} from './community-context';
import {now} from './db';
import {OLYMPUS_FOREVER_ID,validForeverInstall} from './forever-discord';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {eventForm338,ownAnswers338,writeAnswers338,organizerAnswers338,answersForForm338,privateFormEvent338} from './raid-signup-answers338';
import type {Answer338,Form338} from './raid-signup-form-data338';
import {safeDiscordText219} from './guild-utilities219';

const row=(...components:HubRow222['components']):HubRow222=>({type:1,components});
const button=(label:string,custom_id:string)=>({type:2 as const,style:2,label,custom_id});
type EventRef=Pick<CalendarEvent219,'id'|'revision'|'guild_raid'>&{starts_at?:number;team?:true};
function cid(a:GuildActor219,e:EventRef,act:string,sr=0,ar=0,page=1,until=a.deadline){
 return ['r222',a.id,until,e.team?'ft338':'f338',act,e.id,e.revision.toString(36),sr.toString(36),ar.toString(36),page].join(':');
}
export const questionButton338=(a:GuildActor219,e:EventRef,organizer=false)=>button(organizer?'Private signup responses':e.guild_raid&&(e.starts_at??0)>now()?'Signup questions':'Optional signup questions',cid(a,e,organizer?'staff':'me'));
export const isQuestion338=(i:Interaction)=>['f338','ft338'].includes(i.data?.custom_id?.split(':')[3]??'');
function control(env:Env,i:Interaction,a:GuildActor219){
 const m=/^r222:(\d{17,20}):(\d{10}):f(?:t)?338:(me|staff|edit|save|clear):([A-Za-z0-9_-]{22}):([0-9a-z]{1,7}):([0-9a-z]{1,7}):([0-9a-z]{1,7}):([1-9]\d{0,1})$/.exec(i.data?.custom_id??'');
 if(!m||m[1]!==a.id||Number(m[2])<=now()||Number(m[2])>a.deadline||i.guild_id!==OLYMPUS_FOREVER_ID||a.guild!==i.guild_id||!validForeverInstall(env)||!communityFeatures(env).has('events'))throw Error('Open the current event in Olympus Forever.');
 return {team:i.data!.custom_id!.split(':')[3]==='ft338',act:m[3]!,id:m[4]!,until:Number(m[2]),rev:parseInt(m[5]!,36),sr:parseInt(m[6]!,36),ar:parseInt(m[7]!,36),page:Number(m[8])};
}
export function questionModalBody338(title:string,custom_id:string,form:Form338,answers:Answer338[],required=false){
 return {type:9,data:{title,custom_id,components:form.questions.map((label,n)=>({type:1,components:[{type:4,style:1,required,max_length:160,custom_id:'q'+n,label,
   ...(answers.find(r=>r.question===label)?{value:answers.find(r=>r.question===label)!.answer}:{})}]}))}};
}
export function submitted338(i:Interaction,form:Form338):Answer338[]{
 const fields=i.data?.components;
 if(i.type!==5||fields?.length!==form.questions.length)throw Error('Complete the current signup form.');
 return form.questions.flatMap((question,n)=>{
   const r=fields[n],v=r?.components?.[0];
   if(r?.type!==1||r.components?.length!==1||v?.type!==4||v.custom_id!=='q'+n||typeof v.value!=='string'||v.value.length>160)throw Error('Complete the current signup form.');
   const answer=v.value.trim();return answer?[{question,answer}]:[];
 });
}
async function context(env:Env,a:GuildActor219,i:Interaction){
 const c=control(env,i,a),e=c.team?await privateFormEvent338(env,a,c.id):(await readCalendar219(env,a,c.id))[0];
 if(!e||e.revision!==c.rev||e.status!=='scheduled')throw Error('This event changed. Open the latest raid.');
 const form=eventForm338(e);if(!form?.questions.length)throw Error('This event has no signup questions.');
 return {c,e,form};
}
export async function questionModal338(env:Env,i:Interaction,a:GuildActor219){
 if(i.type!==3||i.data?.component_type!==2||i.data?.custom_id?.split(':')[4]!=='edit')return null;
 const {c,e,form}=await context(env,a,i),mine=await ownAnswers338(env,a,e);
 if(!mine||mine.signup_revision!==c.sr||mine.answer_revision!==c.ar||e.signup_cutoff<=now())throw Error('Open your current signup before editing answers.');
 return questionModalBody338('Private answers for raid organizers',cid(a,e,'save',c.sr,c.ar,1,c.until),form,answersForForm338(form,mine.answers_json),'guild_raid' in e&&!!e.guild_raid);
}
export async function questionHub338(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const {c,e,form}=await context(env,a,i);
 const back=button('Event details',['r222',a.id,c.until,...(c.team?['t330','event',e.id,e.revision.toString(36),1]:['roster',e.id,e.revision,1])].join(':'));
 const render=(ans:Answer338[])=>ans.map(v=>'**'+safeDiscordText219(v.question,45)+'**\n'+safeDiscordText219(v.answer,160)).join('\n')||'No answers shared.';
 if(c.act==='staff'){
   const people=await organizerAnswers338(env,a,e,c.until,c.page);
   if(!people)throw Error('Current organizer access to this event is required.');
   const nav=[back];
   if(c.page>1)nav.push(button('Previous responses',cid(a,e,'staff',0,0,c.page-1,c.until)));
   if(people.length>3&&c.page<99)nav.push(button('More responses',cid(a,e,'staff',0,0,c.page+1,c.until)));
   return {embeds:[{title:'Private signup responses',description:people.length?'Voluntary answers shared for this occurrence.':'No current signups have shared answers.',
     fields:people.slice(0,3).map(p=>({name:safeDiscordText219(p.name,65)||'Member',value:render(answersForForm338(form,p.answers_json))}))}],components:[row(...nav)]};
 }
 let note='';
 if(c.act==='save'||c.act==='clear'){
   if(c.act==='clear'&&(i.type!==3||i.data?.component_type!==2))throw Error('Use your current clear button.');
   const ok=await writeAnswers338(env,a,e,c.until,c.sr,c.ar,c.act==='clear'?[]:submitted338(i,form));
   note=ok?'Your private responses were updated.':'Your signup changed. Review the current responses before editing.';
 }else if(c.act!=='me')throw Error('Open your current signup questions.');
 const mine=await ownAnswers338(env,a,e);
 if(!mine)return {content:'Choose an attending or tentative RSVP for this occurrence before sharing answers.',components:[row(back)]};
 const answers=answersForForm338(form,mine.answers_json),nav=[back];
 if(e.signup_cutoff>now())nav.unshift(button('Edit my answers…',cid(a,e,'edit',mine.signup_revision,mine.answer_revision,1,c.until)));
 const required='guild_raid' in e&&e.guild_raid&&e.status==='scheduled'&&e.starts_at>now();
 if(answers.length&&!required)nav.push(button('Clear my answers',cid(a,e,'clear',mine.signup_revision,mine.answer_revision,1,c.until)));
 return {content:note||undefined,embeds:[{title:'Your signup questions',description:(required?'Please answer every question. ':'You may leave every question blank. ')+'Only you and authorized organizers of this event can read your answers.',
   fields:form.questions.map(q=>({name:safeDiscordText219(q,45),value:safeDiscordText219(answers.find(r=>r.question===q)?.answer??'No answer shared.',160)}))}],components:[row(...nav)]};
}
