import type { Env } from './env';
import type { Interaction } from './discord';
import type { GuildActor219 } from './guild-command-authority219';
import { discordRaidContext } from './raid-team-authority330';
import { destination,eventDeliveryPreview,eventDeliveryPublish,eventDeliveryReconcile,eventDeliveryRemove } from './community-event-delivery';
import type { CalendarEvent219 } from './guild-calendar219';
import type { HubAnswer222,HubRow222 } from './raid-hub222';

interface Publication {state:string;operationId:string|null;messageUrl:string|null;stale:boolean;removalPending:boolean}
interface Preview {revision:number;enabled:boolean;canPublish:boolean;previousVenueHeld:boolean;payloadHash:string|null;payload:{content:string}|null;delivery:Publication|null}
const route='https://guild.invalid/raid-announcement';
async function extract<T>(r:Response){
  const b=await r.json() as T&{error?:string;message?:string};
  if(!r.ok)throw Error(b.message||'Announcement status: '+String(b.error||'unavailable').replace(/_/g,' ')+'. Reopen Announcement to review the current receipt.');
  return b;
}
export async function guildRaidNotice330(env:Env,a:GuildActor219,i:Interaction,e:CalendarEvent219,action:string,until:number):Promise<HubAnswer222>{
  const ctx=discordRaidContext(env,a,until);
  const d=destination(env);if(!d||d.guild!==a.guild)throw Error('The raid publication channel is unavailable in this server.');
  const preview=()=>eventDeliveryPreview(new Request(route+'?eventId='+e.id),env,ctx).then(extract<Preview>);
  let notice=await preview();
  if(notice.revision!==e.revision)throw Error('The announcement changed. Open a fresh preview.');
  const id=(cmd:string)=>['r222',a.id,until,cmd,e.id,e.revision,1].join(':');
  let result='';
  const request=(body:Record<string,unknown>)=>new Request(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(action==='pubsend'||action==='pubremove'){
    const values=i.data?.values,value=values?.[0];
    if(i.type!==3||i.data?.component_type!==3||values?.length!==1||typeof value!=='string'||!/^\d{17,20}$/.test(i.id||''))throw Error('Use the named confirmation on the latest preview.');
    const opId=i.id!.padStart(22,'p');
    if(action==='pubsend'){
      if(!notice.canPublish||!notice.payloadHash||value!==notice.payloadHash||['claimed','unknown'].includes(notice.delivery?.state??''))throw Error('The preview changed, or its result is uncertain. Reopen Announcement.');
      await extract(await eventDeliveryPublish(request({eventId:e.id,revision:e.revision,opId,payloadHash:value}),env,ctx));
    }else{
      const [op,messageId]=value.split(':');
      if(!op||!messageId||op!==notice.delivery?.operationId||!notice.delivery.messageUrl?.endsWith('/'+messageId))throw Error('The receipt changed. Review the current announcement before removal.');
      await extract(await eventDeliveryRemove(request({eventId:e.id,opId}),env,ctx,{op,messageId}));
    }
    notice=await preview();result='Current delivery: '+(notice.delivery?.state||'unavailable')+'.';
  }
  if(action==='pubcheck'){
    const rows=i.data?.components;
    if(i.type!==5||!rows||rows.length!==2)throw Error('Enter the original operation and Discord message IDs.');
    const get=(k:string)=>rows.find(r=>r.components?.length===1&&r.components[0]?.type===4&&r.components[0].custom_id===k)?.components?.[0]?.value?.trim();
    const operation=get('op'),message=get('message');
    if(!operation||operation!==notice.delivery?.operationId||!message||!/^\d{17,20}$/.test(message))throw Error('Use the original operation ID and Discord message ID for this held announcement.');
    await extract(await eventDeliveryReconcile(request({eventId:e.id,opId:operation,messageId:message}),env,ctx));
    notice=await preview();result='Current delivery: '+(notice.delivery?.state||'unavailable')+'.';
  }
  const rows:HubRow222[]=[],receipt=notice.delivery;
  const picker=(cmd:string,placeholder:string,label:string,value:string):HubRow222=>({type:1,components:[{type:3,custom_id:id(cmd),placeholder,min_values:1,max_values:1,options:[{label,value}]}]});
  if(notice.canPublish&&notice.payloadHash&&!['claimed','unknown'].includes(receipt?.state??'')&&(receipt?.state!=='posted'||receipt.stale)){
    const label=receipt?.state==='posted'?'Update this published announcement':'Publish this event to the raid channel';
    rows.push(picker('pubsend','Confirm channel publication',label,notice.payloadHash));
  }
  const messageId=receipt?.messageUrl?.split('/').pop();
  if(receipt?.operationId&&messageId&&/^\d{17,20}$/.test(messageId)&&receipt.state!=='removed')rows.push(picker('pubremove','Confirm removal from the channel','Remove this bot announcement',receipt.operationId+':'+messageId));
  const buttons:HubRow222['components']=[{type:2,style:2,label:'Event details',custom_id:id('roster')}];
  if(receipt?.state==='claimed'||receipt?.state==='unknown')buttons.push({type:2,style:2,label:'Check held message…',custom_id:id('pubmatch')});
  rows.push({type:1,components:buttons});
  return {content:result||undefined,embeds:[{title:'Raid announcement',description:notice.payload?.content??'No publication destination is configured.',
    fields:[{name:'Destination',value:'<#'+d.channel+'>'},{name:'Delivery',value:(receipt?.state??'Unpublished')+(receipt?.stale?' · event changed':'')+
      (notice.previousVenueHeld?' · the earlier venue still has a receipt. Check the original message and remove it before publishing here.':'')+
      (receipt?.operationId?'\nOperation: '+receipt.operationId:'')},...(receipt?.messageUrl?[{name:'Posted message',value:receipt.messageUrl}]:[])]}],components:rows};
}
