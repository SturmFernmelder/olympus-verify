/** A fixed, no-ping announcement. No calendar details, roster names, external
 * links, embeds supplied by clients or arbitrary destinations enter the card. */
import {exactPayload,ownMessage,type ActionRow} from './community-event-delivery';
import {FOREVER_RAID_CHANNEL,OLYMPUS_FOREVER_ID,VERIFY_APP_ID} from './forever-discord';
import {b64u} from './site-core';

export const plain354='p0';
export const boardStyle354=(s:unknown):s is string=>typeof s==='string'&&/^[pgbv][0-9c-f][1-7]?$/.test(s);
export function boardFeatures354(style:string){
 const mask=parseInt(style[1]!,16),color=style[0]==='g'?0xd9a84c:style[0]==='b'?0x7389e6:style[0]==='v'?0x24a38a:null;
 return {color,launchers:Number(style[2]??'0'),creator:!!(mask&1),order:(mask&2?1:0)+(mask&8?2:0),seats:!!(mask&4)};
}
const heading='Olympus Forever · Upcoming guild raids';
export const creatorSlots403=['progression','farm','pickup'] as const;
export function creatorButtons403(mark:string,style:string){
 const {creator,launchers}=boardFeatures354(style);
 const make=(label:string,suffix='')=>({type:2 as const,label,style:2 as const,custom_id:'r222:creator354:'+mark+suffix});
 return [...(creator?[make('Organizer templates')]:[]),...creatorSlots403.flatMap((slot,n)=>
   launchers&(1<<n)?[make('Create · '+slot,':'+slot)]:[])];
}
function launcher(mark:string,style:string):ActionRow[]{
 const components=creatorButtons403(mark,style);
 return components.length?[{type:1,components}]:[];
}
export function boardBody354(text:string,style:string,mark:string){
 const {color}=boardFeatures354(style),rich=color!==null;
 return {
   content:rich?'':text,components:launcher(mark,style),
   embeds:rich?[{title:heading,description:text.split('\n').slice(1).join('\n'),color}]:[],
   allowed_mentions:{parse:[]},flags:rich?0:4
 };
}
export async function boardDigest354(b:ReturnType<typeof boardBody354>){
 // Existing plain-text receipts are stable. Rich boards additionally bind the
 // entire authored embed and launcher. Discord's optional auto IDs are ignored.
 const data=b.embeds.length||b.components.length?JSON.stringify([b.content,b.embeds,b.components]):b.content;
 return b64u(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data))));
}
const venue={guild:OLYMPUS_FOREVER_ID,channel:FOREVER_RAID_CHANNEL,host:''};
const empty=(v:unknown)=>Array.isArray(v)&&!v.length;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export async function readBoardDigest354(m:unknown,id:string){
 if(!record(m)||m.id!==id||!ownMessage(m,venue,VERIFY_APP_ID)||
   m.guild_id!==undefined&&m.guild_id!==venue.guild||m.application_id!=null&&m.application_id!==VERIFY_APP_ID||
   typeof m.content!=='string'||m.content.length>2000||m.mention_everyone!==false||!empty(m.mentions)||!empty(m.mention_roles)||
   m.components!==undefined&&!Array.isArray(m.components)||m.mention_channels!==undefined&&!empty(m.mention_channels)||
   m.sticker_items!==undefined&&!empty(m.sticker_items)||m.message_reference!=null||m.poll!=null||!Array.isArray(m.embeds))return null;
 const [embed]=m.embeds;
 let text=m.content,style='p';
 if(m.embeds.length){
   // A rich board has no text fallback. A suppressed embed can match the
   // receipt byte for byte while hiding the whole schedule from members.
   if(m.flags!==undefined&&(typeof m.flags!=='number'||!Number.isInteger(m.flags)||m.flags<0||m.flags>0xffffffff||(m.flags&4)!==0))return null;
   if(m.embeds.length!==1||m.content||!record(embed)||embed.title!==heading||
      typeof embed.description!=='string'||!embed.description||embed.description.length>2000||
      embed.type!==undefined&&embed.type!=='rich'||embed.flags!==undefined&&embed.flags!==0||
      Object.keys(embed).some(k=>!['type','title','color','description','flags','id'].includes(k)))return null;
   style=embed.color===0xd9a84c?'g':embed.color===0x7389e6?'b':embed.color===0x24a38a?'v':'';
   if(!style)return null;
   text='**'+heading+'**\n'+embed.description;
 }
 const mark=/Board ([\w-]{10})$/.exec(text)?.[1];
 const creation=!!m.components?.length;
 if(creation&&!mark)return null;
 // Rebuild from the bounded set of allowed launcher combinations. Never
 // accept a label, destination or custom ID supplied by a fetched message.
 for(let n=creation?1:0;n<=(creation?15:0);n++){
   const body=boardBody354(text,style+(n&1)+((n>>1)||''),mark??'');
   if(exactPayload({...m,embeds:[]},body.content,body.components))return boardDigest354(body);
 }
 return null;
}
