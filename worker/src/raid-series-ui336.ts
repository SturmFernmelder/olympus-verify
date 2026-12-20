import {discordDate397} from './raid-server-time394';
import {cadenceLabel354,cadenceField354} from './raid-cadence354';
import type {Env} from './env';
import {now} from './db';
import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import type {HubAnswer222} from './raid-hub222';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {seriesRule336,configureSeries336,seriesView336,listSeries336} from './raid-series336';
import {plainDiscordLabel280} from './guild-utilities219';

const cid=(a:GuildActor219,action:string,id:string,rev:number,series:number,until=a.deadline)=>
 ['r222',a.id,until,'series',action,id,rev.toString(36),series.toString(36)].join(':');
export const isSeries336=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='series';
export const seriesButton336=(a:GuildActor219,id:string,rev:number)=>({type:2 as const,style:2,label:'Recurring series',custom_id:cid(a,'view',id,rev,0)});
export const seriesIndex336=(a:GuildActor219)=>({type:2 as const,style:2,label:'My recurring series',custom_id:cid(a,'list','all',1,0)});
function parse(a:GuildActor219,i:Interaction){
 const p=/^r222:(\d{17,20}):(\d{10}):series:(view|rule|update|stop|end|list|pick):(all|[A-Za-z0-9_-]{22}):([0-9a-z]{1,7}):([0-9a-z]{1,7})$/.exec(i.data?.custom_id??'');
 if(!p||p[1]!==a.id||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||+p[2]!<=now()||+p[2]!>a.deadline)throw Error('Open the current event in Olympus Forever.');
 return {action:p[3]!,id:p[4]!,rev:parseInt(p[5]!,36),series:parseInt(p[6]!,36),until:+p[2]!};
}
type Field=[string,string,number];
const rules:Field[]=[['zone','IANA time zone, e.g. America/Chicago',64],['next','Next local start (YYYY-MM-DDTHH:mm)',16],['weeks','Repeat · 1–3 weeks or 1d–24d',3]];
const stop:Field[]=[['confirm','Type STOP to end future scheduling',4]];
export function seriesModal336(i:Interaction,a:GuildActor219){
 const p=parse(a,i);if(i.type!==3||!['rule','stop'].includes(p.action))return null;
 return {type:9,data:{title:p.action==='stop'?'Stop recurring scheduling':'Recurring guild raid',
   custom_id:cid(a,p.action==='stop'?'end':'update',p.id,p.rev,p.series,p.until),components:(p.action==='stop'?stop:rules).map(([key,label,max_length])=>
    ({type:1,components:[{type:4,style:1,custom_id:key,label,max_length,required:true}]}))}};
}
function values(i:Interaction,fields:Field[]){
 const result:Record<string,string>={},rows=i.data?.components;
 if(i.type!==5||!rows||rows.length!==fields.length)throw Error('Open the current recurring raid form.');
 for(const r of rows){const f=r.components?.[0],def=fields.find(d=>d[0]===f?.custom_id);
   if(!def||r.type!==1||r.components?.length!==1||f?.type!==4||typeof f.value!=='string'||!f.value.trim()||f.value.length>def[2]||Object.hasOwn(result,def[0]))throw Error('Complete the current recurring raid form.');
   result[def[0]]=f.value.trim();
 }return result;
}
export async function seriesHub336(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 const p=parse(a,i);
 if(p.action==='list'||p.action==='pick'){
   const list=await listSeries336(env,a,p.rev);
   if(p.action==='list'){
     const options=list.slice(0,20).map(e=>({label:plainDiscordLabel280(e.title,80)||'Recurring raid',description:e.zone,value:e.id}));
     const components:NonNullable<HubAnswer222['components']>=[];
     if(options.length)components.push({type:1,components:[{type:3,custom_id:cid(a,'pick','all',p.rev,0,p.until),placeholder:'Choose an active guild raid series',min_values:1,max_values:1,options}]});
     const nav=[{type:2 as const,style:2,label:'Raid hub',custom_id:['r222',a.id,p.until,'hub','-',0,1].join(':')}];
     if(p.rev>1)nav.push({type:2,style:2,label:'Previous',custom_id:cid(a,'list','all',p.rev-1,0,p.until)});
     if(list.length>20)nav.push({type:2,style:2,label:'Next',custom_id:cid(a,'list','all',p.rev+1,0,p.until)});
     components.push({type:1,components:nav});
     return {content:options.length?'Choose a series to update or stop future scheduling.':'You have no recurring series here. Open a guild raid you organize and select Recurring series.',components};
   }
   const selected=i.type===3&&i.data?.component_type===3&&i.data?.values?.length===1&&list.slice(0,20).find(e=>e.id===i.data!.values![0]);
   if(!selected)throw Error('Choose a series from the current list.');
   p.id=selected.id;p.rev=selected.revision;p.action='view';
 }
 if(p.action==='end'||p.action==='update'){
   const f=values(i,p.action==='end'?stop:rules);
   if(p.action==='end'&&f.confirm!=='STOP')throw Error('Type STOP to confirm.');
   await configureSeries336(env,a,p.id,p.rev,p.series,p.action==='end'?null:{zone:f.zone!,wall:f.next!,weeks:cadenceField354(f.weeks!)});
 }
 const back={type:2 as const,style:2,label:'This occurrence',custom_id:['r222',a.id,p.until,'event',p.id,0,1].join(':')};
 if(p.action==='end')return {content:'Future scheduling has stopped. Existing calendar entries keep their own signups and can be edited or cancelled individually.',components:[{type:1,components:[back]}]};
 const {e,s}=await seriesView336(env,a,p.id);
 if(e.revision!==p.rev)throw Error('Open the current version of this event.');
 const btn=(label:string,action:string)=>({type:2 as const,style:2,label,custom_id:cid(a,action,p.id,e.revision,s?.revision??0,p.until)});
 const state=s?(s.status==='held'?'Waiting for the organizer’s current registration and raid permissions. ':'')+
   cadenceLabel354(s.weeks)+' in '+s.zone+'. Next local start: '+s.wall.replace('T',' ')+' · '+discordDate397(seriesRule336(s.zone,s.wall,s.weeks).first)+'.':'Create a recurring series from this event’s title, preparation, capacity and signup rules.';
 const buttons=[back];if(e.own)buttons.push(btn(s?'Change future schedule…':'Start recurring series…','rule'));if(s)buttons.push(btn('Stop future scheduling…','stop'));
 return {content:state+'\nOlympus creates new occurrences up to 21 days ahead. Returning to this occurrence lets you edit or cancel just that raid. Series edits only affect new dates. They stop automatic signup posts. Review Recurring signup posts to re-enable them. Local hours skipped or repeated at a daylight-saving change are omitted.',
   components:[{type:1,components:buttons}]};
}
