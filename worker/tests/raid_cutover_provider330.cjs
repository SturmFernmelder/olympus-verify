'use strict';
const assert=require('node:assert/strict');
const source='236932545793490944',forever='1578862258392408185',old='800000000000000977',current='1578863624179548270',bot='1550176895671341076';
module.exports=()=>{
 let cutover=false,spoof=false,sequence=0;const messages=new Map(),writes=[];
 return async (r,p)=>{
  if(r.headers.get('Authorization')!=='Bot local-raid-cutover-only')return null;
  if(p==='/__fixture/raid-cutover'){
   const action=r.headers.get('fixture-action');
   if(action==='cutover')cutover=true;else if(action==='spoof')spoof=true;else if(action==='restore')spoof=false;else assert.equal(action,'read');
   return Response.json({writes,ids:[...messages.keys()]});
  }
  if(r.method==='GET'&&p==='/users/@me')return Response.json({id:bot,bot:true});
  const member=/^\/guilds\/(\d+)\/members\/(\d+)$/.exec(p);
  if(member){assert([source,forever].includes(member[1]));assert.equal(r.method,'GET');return Response.json({user:{id:member[2],username:'fixture',bot:false},pending:false,roles:['1554261979684933742']});}
  const channel=/^\/channels\/(\d+)(?:\/messages(?:\/(\d+))?)?$/.exec(p);assert(channel);
  assert([old,current].includes(channel[1]));const place=channel[1],id=channel[2];
  if(!p.includes('/messages')){assert.equal(r.method,'GET');return Response.json({id:place,guild_id:place===old?source:forever,type:place===old?0:5});}
  if(r.method==='POST') {
   assert.equal(id,undefined);assert(!cutover||place===current,'post in former venue');const b=await r.json();assert(b.enforce_nonce&&b.nonce);
   const key=String(800000000000000980n+BigInt(++sequence));
   const message={id:key,channel_id:place,author:{id:bot,bot:true},type:0,nonce:b.nonce,content:b.content,components:b.components||[],embeds:[],attachments:[],mentions:[],mention_roles:[]};
   messages.set(key,message);writes.push(['POST',place,key]);
   if(sequence===2||bodyIsHeldReminder(message))return new Response(null,{status:503});
   return Response.json(message);
  }
  const item=messages.get(id);if(!item||item.channel_id!==place)return new Response(null,{status:404});
  if(r.method==='GET')return Response.json(spoof?{...item,author:{id:'800000000000000979',bot:true}}:item);
  assert.equal(r.method,'DELETE');assert(!spoof,'must preserve third-party authors');writes.push(['DELETE',place,id]);messages.delete(id);return new Response(null,{status:204});
 };
};
function bodyIsHeldReminder(m){return m.content.includes('Held reminder fixture');}
