import type {Env} from './env';
import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import {now} from './db';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {guideLookup219,safeDiscordText219} from './guild-utilities219';
import type {HubAnswer222,HubRow222} from './raid-hub222';
import {eventRolls337,type RollAction337} from './raid-rolls337';
import {isPrivateTool341,privateToolModal341,privateToolResult341} from './raid-private-utilities341';
export {raidTimeTools341} from './raid-private-utilities341';

type Button=Extract<HubRow222['components'][number],{type:2}>;
type Action='item'|'search'|RollAction337;
const code=(a:GuildActor219,k:Action,event='-',rev=0,round=0,page=1)=>['r222',a.id,a.deadline,'u337',k,event,rev,round,page].join(':');
const button=(label:string,custom_id:string,style=2):Button=>({type:2,style,label,custom_id});
const row=(...components:Button[]):HubRow222=>({type:1,components});
export const preparationItemButton337=(a:GuildActor219)=>button('Find preparation item…',code(a,'item'));
export const roundButton337=(a:GuildActor219,event:string,rev:number)=>button('Raid rolls',code(a,'view',event,rev));
export const isRaidUtility337=(i:Interaction)=>i.data?.custom_id?.split(':')[3]==='u337';
function control(i:Interaction,a:GuildActor219){
 const m=/^r222:(\d{17,20}):(\d{10}):u337:(item|search|view|open|close|draw|results):(-|[A-Za-z0-9_-]{22}):(0|[1-9]\d{0,8}):(0|[1-9]\d?):([1-9]\d?|100)$/.exec(i.data?.custom_id??'');
 if(!m||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||m[1]!==a.id||Number(m[2])<=now()||Number(m[2])>a.deadline||
   Number(m[6])>20||(m[4]==='-')!==(m[3]==='item'||m[3]==='search')||(m[4]==='-')!==(m[5]==='0'))throw Error('Open a fresh private control in the Forever raid hub.');
 return {action:m[3] as Action,until:Number(m[2]),event:m[4]!,rev:Number(m[5]),round:Number(m[6]),page:Number(m[7])};
}
export function utilityModal337(i:Interaction,a:GuildActor219){
 if(isPrivateTool341(i))return privateToolModal341(i,a);
 const p=control(i,a);
 if(p.action!=='item'||i.type!==3||i.data?.component_type!==2)return null;
 return {type:9,data:{custom_id:code(a,'search'),title:'Find a preparation item',components:[{type:1,components:[
   {type:4,style:1,custom_id:'query',label:'Item name or part of its name',min_length:2,max_length:60,required:true}]}]}};
}
export async function utility337(env:Env,a:GuildActor219,i:Interaction):Promise<HubAnswer222>{
 if(isPrivateTool341(i))return privateToolResult341(i,a);
 const p=control(i,a),home=button('Raid hub',['r222',a.id,a.deadline,'hub','-',0,1].join(':'));
 if(p.action==='search'){
   const rows=i.data?.components,field=rows?.[0]?.components?.[0];
   if(i.type!==5||rows?.length!==1||rows[0]?.type!==1||rows[0].components?.length!==1||field?.type!==4||field.custom_id!=='query')throw Error('Open the preparation item search again.');
   return {embeds:[await guideLookup219(env,a,'preparation-item',{query:field.value})],components:[row(preparationItemButton337(a),home)]};
 }
 if(p.action==='item'||i.type!==3||i.data?.component_type!==2||p.event==='-')throw Error('Open the raid event to view its rounds.');
 const v=await eventRolls337(env,a,p.event,p.rev,p.until,p.round,p.action,p.page),nr=p.round||v.opened;
 const next=(label:string,k:RollAction337,r:number=nr,pg=1)=>button(label,code(a,k,p.event,p.rev,r,pg));
 const content=[nr?'Round '+nr+' · '+(nr<=v.closed||!v.live?'closed':'open'):'No round has opened for this raid.'];
 if(v.own)content.push('Your roll is **'+v.own.result+' / 100**. Sample '+v.own.sample+'. The result is 1 + (sample mod 100). Receipt `'+v.own.receipt+'`.');
 if(p.action==='results'){
   content.push(...(v.results.length?v.results.slice(0,10).map(r=>safeDiscordText219(r.label,44)+' · '+r.result+' / 100 · sample '+r.sample+' · `'+r.receipt+'`'):['No participant results on this page.']));
 }else if(!v.seated&&v.live&&v.opened>v.closed)content.push('An accepted seat in this raid is required to roll.');
 const items:Button[]=[];
 if(v.live&&nr===v.opened&&nr>v.closed&&v.seated&&!v.own)items.push(next('Roll d100','draw'));
 if(v.organizer&&v.live){
   if(v.opened===v.closed&&v.opened<20)items.push(next('Open round '+(v.opened+1),'open',v.opened+1));
   if(nr===v.opened&&nr>v.closed)items.push(next('Close round','close'));
 }
 if(v.organizer&&nr>0)items.push(next('Read round results','results'));
 const nav:Button[]=[];
 if(nr>1)nav.push(next('Previous round','view',nr-1));
 if(nr<v.opened)nav.push(next('Next round','view',nr+1));
 if(p.action==='results'&&p.page>1)nav.push(next('Previous results','results',nr,p.page-1));
 if(p.action==='results'&&v.results.length>10&&p.page<100)nav.push(next('More results','results',nr,p.page+1));
 nav.push(home);
 return {content:content.join('\n'),components:[...(items.length?[row(...items)]:[]),row(...nav)]};
}
