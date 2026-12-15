'use strict';
const assert=require('node:assert/strict');

// Miniflare-only, deliberately does not implement webhook or DM endpoints.
module.exports=()=>{
 const guild='1578862258392408185',channel='1578863624179548270',bot='1550176895671341076';
 const accountRole='1552077551839617104',botRole='800000000000034301',messages='/channels/'+channel+'/messages';
 let original=null,mode='off',message=null,posts=0,edits=0,reads=0,unexpected=0;
 return async(request,u,p)=>{
  if(u.origin==='https://discord.com'&&p==='/__fixture/raid-board343'){
    const data=await request.json();
    if(data.mode)mode=data.mode;
    if(data.original){
      original=data.original;
      if(mode!=='refresh-starter'){message=null;posts=edits=reads=unexpected=0;}
    }
    if(mode==='off')original=null;
    return Response.json({posts,edits,reads,unexpected,message});
  }
  if(mode==='off'||request.headers.get('Authorization')!=='Bot synthetic-signup-deadline')return null;
  assert.equal(u.origin,'https://discord.com');
  if(original&&mode==='cleanup'&&request.method==='DELETE'&&message&&p===messages+'/'+message.id){
    message=null;return new Response(null,{status:204});
  }
  if(request.method==='GET'){
    if(original&&mode==='cleanup'&&p==='/users/@me')return Response.json({id:bot,bot:true});
    if(original&&p==='/channels/'+original.thread.id)return Response.json(original.thread);
    if(original&&p==='/channels/'+original.thread.id+'/messages/'+original.thread.id)return Response.json(
      mode==='starter-mismatch'?{...original.message,content:'Someone changed this'}:original.message);
    if(p==='/guilds/'+guild)return Response.json({id:guild,owner_id:'800000000000034399',
      roles:[{id:guild,permissions:'66560'},{id:accountRole,permissions:'0'},{id:botRole,permissions:'18432'}]});
    if(p==='/guilds/'+guild+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[botRole,'1579159787281850475']:[botRole]});
    if(p==='/channels/'+channel)return Response.json({id:channel,guild_id:guild,type:5,
      permission_overwrites:mode==='deny'?[{id:botRole,type:0,allow:'0',deny:'2048'}]:[]});
    if(p.startsWith(messages+'/')){
      reads++;
      if(!message||p!==messages+'/'+message.id)return Response.json({},{status:404});
      if(mode==='foreign')return Response.json({...message,author:{id:botRole,bot:true}});
      if(mode==='suppressed')return Response.json({...message,flags:message.flags|4});
      if(mode==='drift')return Response.json({...message,content:'Edited outside the planner'});
      if(mode==='asset-drift'||mode==='bad-byline'||mode==='proxy'){
        const m=structuredClone(message),card=m.embeds[0];
        if(mode==='asset-drift')card.thumbnail.url=card.thumbnail.url.replace('icon-spell_nature_forceofnature','icon-inv_misc_head_dragon_black');
        if(mode==='bad-byline')card.author.url='https://example.org/arbitrary';
        if(mode==='proxy'){
          card.author.proxy_icon_url='https://images-ext-1.discordapp.net/external/fixture/crest';
          Object.assign(card.thumbnail,{proxy_url:'https://images-ext-1.discordapp.net/external/fixture/icon',height:64,width:64,flags:0,content_type:'image/jpeg'});
        }
        return Response.json(m);
      }
      return Response.json(message);
    }
    return null;
  }
  const post=request.method==='POST'&&p===messages;
  if(!post&&!(request.method==='PATCH'&&message&&p===messages+'/'+message.id)){
    unexpected++;return Response.json({},{status:403});
  }
  const b=await request.json();
  assert.deepEqual(b.allowed_mentions,{parse:[]});
  assert.equal(b.flags,b.embeds?.length?0:original?4100:4);
  if(b.embeds?.length){assert.equal(b.embeds.length,1);assert(!JSON.stringify(b.embeds).includes('Secret'));}
  assert(b.content.length<=2000&&!b.content.includes('@')&&!b.content.includes('Secret'));
  if(post){assert.equal(b.enforce_nonce,true);assert.equal(b.nonce.length,22);posts++;}else edits++;
  if(!post&&mode==='lost-no-edit')return Response.json({});
  message={id:original?'800000000000035503':'800000000000034302',flags:b.flags,content:b.content,channel_id:channel,guild_id:guild,
    type:0,author:{id:bot,bot:true},embeds:b.embeds??[],attachments:[],components:b.components??[],mentions:[],mention_roles:[],mention_everyone:false};
  return Response.json(mode==='lost'?{}:message);
 };
};
