'use strict';
const assert=require('node:assert/strict');
const guild='1578862258392408185',channel='1578863624179548270',bot='1550176895671341076',member='1552077551839617104';
const room='/channels/'+channel,posts=room+'/messages',message='800000000000037501';
module.exports=()=>{
  let mode='ok',current=null,created=0,edited=0,unexpected=0,stale=null;
  return async(request,u,p)=>{
    if(request.headers.get('Authorization')!=='Bot synthetic-announcement-test')return null;
    assert.equal(u.origin,'https://discord.com');
    if(p==='/__fixture/raid-announcement375'){
      mode=request.headers.get('fixture-mode')||mode;
      return Response.json({current,created,edited,unexpected});
    }
    const read=request.method==='GET';
    if(read&&p==='/users/@me')return Response.json({id:bot,bot:true});
    if(read&&p==='/guilds/'+guild)return Response.json({id:guild,owner_id:'800000000000037502',roles:[
      {id:guild,permissions:mode==='noembed'?'68608':'84992'},{id:member,permissions:'0'},{id:'1579159787281850475',permissions:'0'}
    ]});
    if(read&&p===room)return Response.json({id:channel,type:5,guild_id:guild,permission_overwrites:[]});
    const matched=/^\/guilds\/(1578862258392408185|236932545793490944)\/members\/(\d+)$/.exec(p);
    if(read&&matched){
      const id=matched[2],isBot=id===bot;
      if(!isBot&&mode==='departed')return new Response(null,{status:404});
      const roles=isBot?(mode==='quarantine'?['1579159787281850475']:[]):[member];
      return Response.json({user:{id,username:'fixture',bot:isBot},roles,pending:false});
    }
    if(read&&p===posts+'/'+message&&current){
      if(mode==='limits')return new Response(null,{status:429});
      if(mode==='foreign')return Response.json({...current,author:{id:member,bot:true}});
      if(mode==='drift')return Response.json({...current,content:'Unexpected revision'});
      if(mode==='driftItinerary')return Response.json({...current,
        embeds:current.embeds.map(e=>({...e,description:'Other meeting place'}))});
      if(mode==='stringScan'||mode==='negativeScan')return Response.json({...current,
        embeds:current.embeds.map(e=>({...e,content_scan_version:mode==='stringScan'?'4':-1}))});
      if(mode==='extraFooter')return Response.json({...current,
        embeds:current.embeds.map(e=>({...e,footer:{...e.footer,extra:'unexpected'}}))});
      if(mode==='driftFields')return Response.json({...current,embeds:current.embeds.map(e=>({...e,
        fields:[{id:0,name:'Signups · 0',value:'Choose a signup option below. Seat offers are separate.',inline:false}]}))});
      if(stale){const earlier=stale;stale=null;return Response.json(earlier);}
      return Response.json(current);
    }
    if(request.method==='POST'&&p===posts&&!current||request.method==='PATCH'&&p===posts+'/'+message&&current){
      const b=await request.json();assert.deepEqual(b.allowed_mentions,{parse:[]});
      if(request.method==='PATCH'&&!Object.hasOwn(b,'content')){
        assert.deepEqual(b,{embeds:[],allowed_mentions:{parse:[]}});
        assert.equal(current.embeds.length,1);
        edited++;
        current={...current,embeds:[]};
        return mode==='lost'?new Response(null,{status:503}):Response.json(current);
      }
      assert.deepEqual(b.attachments,[]);assert(!b.content.includes('Private'));
      if(request.method==='POST'){created++;assert(b.nonce&&b.enforce_nonce);}
      else {edited++;if(mode==='staleRead')stale=current;}
      // Discord supplies this metadata on the direct announcement embed.
      // Keep the provider echo on GET too, including after a lost PATCH.
      const embeds=(b.embeds??current?.embeds??[]).map(e=>({...e,id:1,type:'rich',flags:0,
        content_scan_version:4,footer:{...e.footer,id:2},
        fields:e.fields.map((f,i)=>({id:i,name:f.name,value:f.value,...(f.inline?{inline:true}:{})}))}));
      current={id:message,channel_id:channel,author:{id:bot,bot:true},type:0,content:b.content,
        components:b.components,attachments:[],embeds,mentions:[],mention_roles:[],mention_everyone:false};
      return mode==='lost'?new Response(null,{status:503}):Response.json(current);
    }
    unexpected++;
    return new Response(null,{status:405});
  };
};
