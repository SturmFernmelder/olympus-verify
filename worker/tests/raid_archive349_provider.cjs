'use strict';
const assert=require('node:assert/strict');

// External Discord only. All timer storage, credentials checks, claims and
// provider requests originate in the real Worker running on local D1.
module.exports=()=>{
  const guild='1578862258392408185',forum='1578862259348832438',bot='1550176895671341076';
  const member='1552077551839617104',role='800000000000034901',id='800000000000034902';
  let mode='off',patches=0,unexpected=0,info,starter;
  const thread=()=>({...info,owner_id:mode==='foreign'?role:bot,
    thread_metadata:{locked:mode==='locked',archived:mode==='already'||info.thread_metadata.archived}});
  return async(request,u,p)=>{
    if(u.origin==='https://discord.com'&&p==='/__fixture/raid-archive349'){
      assert.equal(request.method,'POST');
      const b=await request.json();
      if(b.mode)mode=b.mode;
      if(b.name){
        info={id,type:11,parent_id:forum,guild_id:guild,name:b.name,applied_tags:[],thread_metadata:{archived:false,locked:false}};
        starter={id,channel_id:id,author:{id:bot,bot:true},type:0,embeds:[],attachments:[],content:b.content,
          components:b.components,mention_everyone:false,mention_roles:[],mentions:[]};
      }
      return Response.json({patches,unexpected});
    }
    if(mode==='off'||request.headers.get('Authorization')!=='Bot synthetic-signup-deadline')return null;
    assert.equal(u.origin,'https://discord.com');
    const rolePath='/guilds/'+guild,threadPath='/channels/'+id;
    if(request.method==='GET'){
      if(p===rolePath)return Response.json({id:guild,owner_id:'800000000000034999',
        roles:[{id:guild,permissions:'66560'},{id:member,permissions:'0'},{id:role,permissions:mode==='denied'?'0':String(1n<<34n)}]});
      if(p===rolePath+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[role,'1579159787281850475']:[role]});
      if(p==='/channels/'+forum)return Response.json({id:forum,guild_id:guild,type:15,permission_overwrites:[]});
      if(p===threadPath)return Response.json(thread());
      if(p===threadPath+'/messages/'+id)return Response.json(mode==='edited'?{...starter,content:'changed'}:starter);
      return null;
    }
    if(request.method!=='PATCH'||p!==threadPath){
      unexpected++;return Response.json({},{status:403});
    }
    const body=await request.json();
    assert.deepEqual(body,{archived:true});
    patches++;
    if(mode==='refusal')return Response.json({},{status:403});
    info.thread_metadata.archived=true;
    return Response.json(mode==='lost'?{}:thread());
  };
};
