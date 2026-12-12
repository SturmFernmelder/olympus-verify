import type { Env } from './env';
import { guildStaffNow219, type GuildActor219 } from './guild-command-authority219';
import { readRaidTemplate340,commitRaidTemplate340,type RaidTemplateSlot340 } from './raid-extra330';
import { currentEmoji338,parseForm338 } from './raid-signup-form-data338';
import { parseSeatLimits335 } from './raid-seat-policy335';
import { createCalendar219 } from './guild-calendar219';
import { eventSettings } from './raid-extra330';

export const presetSlots340=['progression','farm','pickup'] as const;
export class PlannerInput340 extends Error {}
export type PlannerBody340=Record<string,unknown>;
export function string340(value:unknown,max:number){
 if(typeof value!=='string'||value.length>max)throw new PlannerInput340('Check the text and length for this field.');
 return value;
}
export function integer340(v:unknown,min:number,max=2147483647){
 if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new PlannerInput340('Enter a whole number within the displayed range.');
 return v;
}
function slot340(v:unknown):RaidTemplateSlot340{
 if(!presetSlots340.some(k=>k===v))throw new PlannerInput340('Choose a signup template.');
 return v as RaidTemplateSlot340;
}
export async function websitePresets340(env:Env,a:GuildActor219){
 if(!await guildStaffNow219(env,a))return {organizer:false,slots:[]};
 const slots=[];
 for(const slot of presetSlots340){
   const {revision,settings}=await readRaidTemplate340(env,a,slot);
   slots.push({slot,revision,settings});
 }
 return {organizer:true,slots};
}
export async function changePreset340(env:Env,a:GuildActor219,b:PlannerBody340){
 if(!await guildStaffNow219(env,a))return null;
 if(b.action==='copySetup'){
   const source=string340(b.event,22),revision=integer340(b.revision,1);
   if(!/^[A-Za-z0-9_-]{22}$/.test(source))throw new PlannerInput340('Choose a guild raid to copy.');
   const saved=await eventSettings(env,a,source);
   if(saved.revision!==revision)return null;
   const result=await createCalendar219(env,a,{...saved.settings,title:string340(b.title,80),details:string340(b.details,500),starts:string340(b.starts,38)},
     {webOperation:string340(b.operation,36),source:{event:source,revision}});
   return {eventId:result.id,revision:result.revision};
 }
 if(b.action==='scheduleBasic'){
   const minutes=integer340(b.minutes,15,720),capacity=b.capacity===null?null:integer340(b.capacity,1,100);
   const event=await createCalendar219(env,a,{minutes,capacity,title:string340(b.title,80),details:string340(b.details,500),starts:string340(b.starts,38)},
    {webOperation:string340(b.operation,36),source:{basic:true}});
   return {eventId:event.id,revision:event.revision};
 }
 const slot=slot340(b.slot),saved=await readRaidTemplate340(env,a,slot);
 if(saved.revision!==integer340(b.revision,0))return null;
 if(b.action==='schedule'){
   if(!saved.settings||!saved.raw)return null;
   const result=await createCalendar219(env,a,{...saved.settings,title:string340(b.title,80),details:string340(b.details,500),starts:string340(b.starts,38)},
     {webOperation:string340(b.operation,36),source:{slot,value:saved.raw}});
   return {eventId:result.id,revision:result.revision};
 }
 const minutes=integer340(b.minutes,15,720),capacity=b.capacity===null?null:integer340(b.capacity,1,100);
 const tank=integer340(b.tank,0,100),healer=integer340(b.healer,0,100),damage=integer340(b.damage,0,100);
 if(capacity!==null&&tank+healer+damage>capacity)throw new PlannerInput340('Tank, healer and damage places must fit the total capacity.');
 const rules=string340(b.rules,500).trim();
 let form,limits;
 try{form=parseForm338(string340(b.questions,137),string340(b.emoji,500));limits=rules.toLowerCase()==='off'?null:parseSeatLimits335(rules);}
 catch(e){throw new PlannerInput340((e as Error).message);}
 try{await currentEmoji338(env,form,true);}catch{throw new PlannerInput340('Choose Unicode emoji or an unrestricted emoji available in Olympus Forever.');}
 await commitRaidTemplate340(env,a,slot,saved,{minutes,capacity,roleTargets:(tank||healer||damage)?{tank,healer,damage}:null,
  ...(limits?{seatPolicy:{slot,version:saved.revision+1,limits}}:{}),
  ...(form.questions.length||Object.keys(form.emoji).length?{signupForm:form}:{})});
 return {slot,revision:saved.revision+1};
}
