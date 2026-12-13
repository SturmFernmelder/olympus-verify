/** Owner-only review. A transfer can change display, mention policy and forum
 * idle time. Reuse the existing preview signature and stale-write checks. */
import type {Env} from './env';
import type {CalendarEvent219} from './guild-calendar219';
import type {GuildActor219} from './guild-command-authority219';
import {defaults348,serverView354} from './raid-preferences348';
import {notifications354} from './raid-notify354';
import {OpsInput343,type OpsForm343,type OpsView343} from './raid-ops-types343';
export const settingsForm354:OpsForm343={title:'Review saved defaults',fields:[
 ['file','Forever defaults JSON · version 1',850,true]
]};
const keys=['zone','lang','date','clock','mentions','idle'];
export async function settingsFile354(env:Env,a:GuildActor219,e:CalendarEvent219,value:string,f:Record<string,string>):Promise<OpsView343>{
 const view=await defaults348(env,a,e,'view',{});
 if(value==='view'){
   const status=await notifications354(env,a,e,'view',{});
   const p=await serverView354(env,a);
   const exported=Object.fromEntries(keys.map(k=>[k,p[k as keyof typeof p]]));
   return {title:'Forever raid settings',form:true,lines:[
    'Shared display, reminders and signup threads',...view.lines.slice(0,2),...status.lines.slice(0,3),
    'Signups · #raid-signups · Notices · #raid-announcements',
    'The file covers the six keys shown below. Import opens a review. Reset and review role prompts, alerts and archive timing separately under Raid notification defaults.',
    'Event seating, templates, personal preferences and existing threads stay unchanged.'],
    copy:JSON.stringify({version:1,...exported}),actions:view.actions?.slice(0,1)};
 }
 if(value!=='form')return defaults348(env,a,e,value,{});
 let data:Record<string,unknown>;
 try{data=JSON.parse(f.file??'');}catch{throw new OpsInput343('Paste a complete Forever defaults JSON file.');}
 if(!data||data.version!==1||Object.keys(data).length!==keys.length+1||
   keys.some(k=>typeof data[k]!=='string'||!(data[k] as string).trim()||(data[k] as string).length>64))
   throw new OpsInput343('Use a version 1 file containing only zone, lang, date, clock, mentions and idle.');
 return defaults348(env,a,e,'form',Object.fromEntries(keys.map(k=>[k,String(data[k])])));
}
