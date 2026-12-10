'use strict';
const assert=require('node:assert/strict');
const channel='800000000000000764',message='800000000000000970',guild='800000000000000001',bot='800000000000000002';
module.exports=function raidNoticeFixture(){
  let saved=null,creates=0,edits=0,deletes=0;
  return async function route(request,p){
    if(!p.startsWith('/channels/'+channel)&&p!=='/__fixture/raid-notice330')return null;
    if(p==='/__fixture/raid-notice330'){assert.equal(request.method,'GET');return Response.json({creates,edits,deletes});}
    assert.equal(request.headers.get('Authorization'),'Bot qualification-discord-only');
    if(p==='/channels/'+channel&&request.method==='GET')return Response.json({id:channel,guild_id:guild,type:0});
    const collection='/channels/'+channel+'/messages',one=collection+'/'+message;
    if((request.method==='POST'&&p===collection)||(request.method==='PATCH'&&p===one)){
      const body=await request.json();assert.deepEqual(body.allowed_mentions,{parse:[]});assert(!body.content.includes('@everyone'));
      if(request.method==='POST'){assert.equal(saved,null);assert(body.nonce&&body.enforce_nonce);creates++;}else{assert(saved);edits++;}
      saved={id:message,channel_id:channel,author:{id:bot,bot:true},type:0,nonce:body.nonce??saved?.nonce,content:body.content,components:body.components,embeds:[],attachments:[],mentions:[],mention_roles:[]};
      if(creates===2&&request.method==='POST')return new Response(null,{status:503});
      return Response.json(saved);
    }
    if(request.method==='GET'&&p===one)return saved?Response.json(saved):new Response(null,{status:404});
    if(request.method==='DELETE'&&p===one){assert(saved);deletes++;saved=null;return new Response(null,{status:204});}
    throw Error('Unexpected raid-notice fixture method or pointer');
  };
};
