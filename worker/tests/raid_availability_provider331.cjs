'use strict';
const assert=require('node:assert/strict');
const venue='1578862258392408185',channel='1578863624179548270',source='236932545793490944',app='1550176895671341076';
module.exports=()=>{
 let sequence=0,mode='normal',last=null,final=false,roomPolicy='open',roomReads=0;
 const result=new Map(),votes=new Map();
 return async(r,path)=>{
  if(r.headers.get('Authorization')!=='Bot local-poll-fixture')return null;
  if(path==='/__fixture/availability'){
   const action=r.headers.get('action');
   if(['open','private','revoked','unavailable','roleGrant','userDeny'].includes(action)){roomPolicy=action;roomReads=0;}
   else if(['normal','lost','spoof','noresults','mismatch','novotes','ended'].includes(action))mode=action;
   else if(action==='final')final=true;
   else if(action==='vote'||action==='withdraw'){
    if(!final){const voter=r.headers.get('fixture-voter');
    if(action==='vote')votes.set(voter,JSON.parse(r.headers.get('fixture-choices')));else votes.delete(voter);}
   }else assert.equal(action,'stats');
   return Response.json({sequence,last});
  }
  assert(r.url.startsWith('https://discord.com/api/v10/'));
  const fixtureRole='1552077551839617104';
  if(path==='/guilds/'+venue&&r.method==='GET')return Response.json({id:venue,owner_id:'800000000000019999',roles:[{id:venue,permissions:'66560'},{id:fixtureRole,permissions:'0'},
    ...Array.from({length:140},(_,i)=>({id:String(800000000000290000n+BigInt(i)),name:'Other role',permissions:'0',description:'A'.repeat(200)}))]});
  if(path==='/users/@me')return Response.json({id:app,bot:true});
  const member=/^\/guilds\/(\d+)\/members\/(\d+)$/.exec(path);
  if(member){assert([source,venue].includes(member[1]));return Response.json({user:{id:member[2],username:'fixture',bot:false},pending:false,roles:['1552077551839617104']});}
  if(path==='/channels/'+channel){
   assert.equal(r.method,'GET');roomReads++;
   if(roomPolicy==='unavailable')return new Response(null,{status:503});
   const hidden=roomPolicy==='private'||roomPolicy==='revoked'&&roomReads>1||roomPolicy==='roleGrant';
   const entries=hidden?[{id:venue,type:0,allow:'0',deny:'65536'}]:[];
   if(roomPolicy==='roleGrant')entries.push({id:fixtureRole,type:0,allow:'65536',deny:'0'});
   if(roomPolicy==='userDeny')entries.push({id:'800000000000000761',type:1,allow:'0',deny:'1024'});
   return Response.json({id:channel,guild_id:venue,type:5,permission_overwrites:entries});
  }
  if(path==='/channels/'+channel+'/messages'&&r.method==='POST'){
   const body=await r.json();assert.deepEqual(body.allowed_mentions,{parse:[]});assert.equal(body.enforce_nonce,true);assert(body.content.endsWith(body.nonce));
   assert.equal(body.poll.allow_multiselect,true);assert(body.poll.answers.length>=2&&body.poll.answers.length<=10);
   last=String(800000000000019700n+BigInt(++sequence));const poll={...body.poll,expiry:new Date(Date.now()+body.poll.duration*3600_000).toISOString(),answers:body.poll.answers.map((v,j)=>({...v,answer_id:2+j*7})),results:{is_finalized:false,answer_counts:[]}};
   delete poll.duration; const message={id:last,channel_id:channel,author:{id:app,bot:true},type:0,content:body.content,poll};result.set(last,message);
   return mode==='lost'?new Response(null,{status:503}):Response.json(message);
  }
  const m=/^\/channels\/(\d+)\/messages\/(\d+)$/.exec(path);assert(m&&m[1]===channel&&r.method==='GET');
  const original=result.get(m[2]);if(!original)return new Response(null,{status:404});
  const copy=structuredClone(original);
  if(mode==='spoof')copy.author.id='800000000000019999';
  if(mode==='mismatch')copy.poll.answers[0].poll_media.text='unrelated raid';
  if(mode==='ended')copy.poll.expiry=new Date(Date.now()-60000).toISOString();
  if(mode==='noresults'||mode==='ended')delete copy.poll.results;
  else copy.poll.results={is_finalized:final,answer_counts:copy.poll.answers.map(answer=>({id:answer.answer_id,count:mode==='novotes'?0:[...votes.values()].filter(selected=>selected.includes(answer.answer_id)).length}))};
  return Response.json(copy);
 };
};
