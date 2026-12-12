import type {Interaction} from './discord';
import type {GuildActor219} from './guild-command-authority219';
import type {HubAnswer222, HubRow222} from './raid-hub222';
import {now} from './db';
import {OLYMPUS_FOREVER_ID} from './forever-discord';
import {raidTools341,calculateRaidTool341,type Tool341} from '../public/static/raid-utilities341.js';

const tools: Tool341[]=['stamp','timer','dice'];
export function raidTimeTools341(a:GuildActor219):HubRow222 {
  return {type:1,components:tools.map(tool=>({
    type:2,style:2,label:raidTools341[tool].button+'…',
    custom_id:['r222',a.id,a.deadline,'u337','tool',tool].join(':')
  }))};
}
export const isPrivateTool341=(i:Interaction)=>i.data?.custom_id?.split(':')[4]==='tool';

function toolKey(i:Interaction,a:GuildActor219,submit:boolean) {
  const m=/^r222:(\d{17,20}):(\d{10}):u337:tool:(stamp|timer|dice)(:run)?$/.exec(i.data?.custom_id??'');
  if(!m||m[1]!==a.id||a.guild!==OLYMPUS_FOREVER_ID||i.guild_id!==a.guild||
    Number(m[2])<=now()||Number(m[2])>a.deadline||!!m[4]!==submit||
    (submit?i.type!==5:i.type!==3||i.data?.component_type!==2)) {
    throw Error('Open a fresh private tool from /raid hub in Olympus Forever.');
  }
  return m[3] as Tool341;
}

export function privateToolModal341(i:Interaction,a:GuildActor219) {
  const form=raidTools341[toolKey(i,a,false)];
  return {type:9,data:{custom_id:i.data!.custom_id+':run',title:form.button,
    components:form.fields.map(f=>({type:1,components:[{
      type:4,style:1,custom_id:f.key,label:f.label,placeholder:f.example,max_length:f.max,required:true
    }]}))}};
}

export function privateToolResult341(i:Interaction,a:GuildActor219):HubAnswer222 {
  const tool=toolKey(i,a,true),fields=raidTools341[tool].fields,rows=i.data?.components;
  const values:Record<string,string>={};
  if(!Array.isArray(rows)||rows.length!==fields.length)throw Error('Open the tool again and complete every field.');
  for(const row of rows) {
    const part=row?.components?.[0], field=fields.find(f=>f.key===part?.custom_id);
    if(row?.type!==1||!Array.isArray(row.components)||row.components.length!==1||part?.type!==4||
      !field||Object.hasOwn(values,field.key)||typeof part.value!=='string'||!part.value.trim()||part.value.length>field.max) {
      throw Error('Open the tool again and complete each field once.');
    }
    values[field.key]=part.value.trim();
  }
  const result=calculateRaidTool341(tool,values,now());
  const content='values' in result
    ? '**'+result.values.length+'d'+result.sides+' · '+result.total+' total**\n'+result.values.join(' + ')+'\nPrivate roll. This does not count toward an event round.'
    : (tool==='timer'?'**Countdown ends** ':'**Your local time** ')+result.absolute+' · '+result.relative
      +'\nCopy for Discord → `'+result.absolute+' '+result.relative+'`'
      +(tool==='timer'?'\nOnly you see this countdown. No message will be sent when it ends.':'');
  return {content,components:[raidTimeTools341(a),{type:1,components:[{
    type:2,style:2,label:'Raid hub',custom_id:['r222',a.id,a.deadline,'hub','-',0,1].join(':')
  }]}]};
}
