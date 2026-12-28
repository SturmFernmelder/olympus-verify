'use strict';
const assert=require('node:assert/strict');

// Isolated Miniflare outbound fixture. No provider write ever leaves the test runner.
module.exports=()=>{
  const g='1578862258392408185',bot='1550176895671341076',role='800000000000034201',forum='1578862259348832438';
  let mode='off',posts=0,reads=0,unexpected=0,thread=null,message=null,edits=0,renames=0;
  let pending;
  const offers=[];
  return async(request,u,p)=>{
    if(u.origin==='https://discord.com'&&p==='/__fixture/raid-forum342'){
      assert.equal(request.method,'POST');
      const input=await request.json();
      if(input.mode==='manualTitle'){
        thread.name='Updated time, please see the pinned link';
        // Simulate the actual four-button .380 starter now in circulation.
        const controls=message.components.flatMap(r=>r.components).filter(c=>c.custom_id.startsWith('raid:'));
        assert.equal(controls.length,4);
        message.components=[{type:1,components:controls}];
        mode='ok';
      }else if(input.mode==='renameOnly'){
        thread.name='Meet in the officer lobby';
      }else if(input.mode==='priorUtc'){
        const lines=message.embeds[0].description.split('\n');
        const start=Number(lines[1].match(/^<t:(\d+):F>/)[1]);
        thread.name=new Date(start*1000).toISOString().slice(0,10)+' UTC · '+lines[0].slice(2,-2);
        // Reconstruct the old card before the additional server time line.
        message.embeds[0].description=lines.filter(line=>!line.startsWith('Server ')).slice(0,3).join('\n');
        mode='theme';
      }else if(input.mode==='pauseEdit'){
        pending={started:Promise.withResolvers(),resume:Promise.withResolvers()};
      }else if(input.mode==='observeEdit'){
        // Release the Worker only when its real outbound write is in flight.
        let timer;
        try{
          await Promise.race([pending.started.promise,new Promise((_,reject)=>{
            timer=setTimeout(()=>reject(Error('Expected a forum edit')),5000);
          })]);
        }finally{clearTimeout(timer);}
      }else if(input.mode==='finishEdit'){
        pending.resume.resolve();
        pending=undefined;
      }else if(input.mode!==undefined){
        assert(['off','ok','theme','wrong','denied','tags','quarantine','unknown','refused','malformed',
          'wrongParent','wrongOwner','wrongAuthor','wrongButton','locked','loseResponse'].includes(input.mode));
        mode=input.mode;
      }
      return Response.json({posts,reads,unexpected,thread,message,edits,renames,offers});
    }
    if(mode==='off'||request.headers.get('Authorization')!=='Bot synthetic-signup-deadline')return null;
    assert.equal(u.origin,'https://discord.com');
    if(request.method==='GET'){
      if(p==='/guilds/'+g)return Response.json({id:g,owner_id:'800000000000034199',
        roles:[{id:g,permissions:mode==='theme'?'66560':'1024'},{id:'1552077551839617104',permissions:'0'},{id:role,permissions:mode==='quarantine'?'8':
          mode==='theme'||mode==='loseResponse'&&message?.embeds.length?'274877990912':'67584'}]});
      if(p==='/guilds/'+g+'/members/'+bot)return Response.json({user:{id:bot,bot:true},pending:false,roles:mode==='quarantine'?[role,'1579159787281850475']:[role]});
      if(p==='/channels/'+forum)return Response.json({id:forum,guild_id:g,type:mode==='wrong'?0:15,
        flags:mode==='tags'?16:0,available_tags:[],permission_overwrites:mode==='denied'?[{type:0,id:role,allow:'0',deny:'2048'}]:[]});
      if(thread&&p==='/channels/'+thread.id){
        reads++;
        if(mode==='wrongParent')return Response.json({...thread,parent_id:role});
        if(mode==='wrongOwner')return Response.json({...thread,owner_id:role});
        if(mode==='locked')return Response.json({...thread,thread_metadata:{...thread.thread_metadata,locked:true}});
        return Response.json(thread);
      }
      if(thread&&p==='/channels/'+thread.id+'/messages/'+thread.id){
        reads++;
        if(mode==='wrongAuthor')return Response.json({...message,author:{id:role,bot:true}});
        if(mode==='wrongButton')return Response.json({...message,components:[]});
        return Response.json(mode==='unknown'?{...message,content:'Unexpected readback'}:message);
      }
      return null; // Existing current-member and bot identity fixtures.
    }
    if(thread&&request.method==='POST'&&p==='/channels/'+thread.id+'/messages'){
      const body=await request.json(),mentions=body.allowed_mentions.users.map(id=>({id}));
      const post={...body,channel_id:thread.id,author:{id:bot,bot:true},guild_id:g,type:0,
        id:'800000000000417'+String(offers.length+1).padStart(3,'0'),
        attachments:[],mention_everyone:false,mention_roles:[],mentions};
      offers.push(post);
      return Response.json(post);
    }
    if(thread&&request.method==='PATCH'&&p==='/channels/'+thread.id){
      renames++;
      const body=await request.json();
      assert.deepEqual(Object.keys(body),['name']);
      assert.equal(typeof body.name,'string');
      thread.name=body.name;
      return Response.json(thread);
    }
    if(thread&&request.method==='PATCH'&&p==='/channels/'+thread.id+'/messages/'+thread.id){
      edits++;
      const body=await request.json();
      assert.deepEqual(Object.keys(body).sort(),['allowed_mentions','components','content',...(
        mode==='theme'||message.embeds.length?['embeds']:[])]);
      assert.deepEqual(body.allowed_mentions,{parse:[]});
      if(pending){
        pending.started.resolve();
        await pending.resume.promise;
      }
      message={...message,...body};
      if(mode==='loseResponse'){
        mode='unknown'; // Discord committed the PATCH, but its next read also fails validation.
        return Response.json({},{status:503});
      }
      return Response.json(message);
    }
    if(request.method!=='POST'||p!=='/channels/'+forum+'/threads'){
      unexpected++;return Response.json({}, {status:400});
    }
    posts++;
    if(mode==='refused')return Response.json({}, {status:403});
    if(mode==='malformed')return Response.json({}, {status:201});
    const body=await request.json(),id=String(800000000000034250n+BigInt(posts));
    thread={id,type:11,name:body.name,parent_id:forum,guild_id:g,owner_id:bot,applied_tags:[],thread_metadata:{archived:false,locked:false,auto_archive_duration:body.auto_archive_duration??1440}};
    const embeds=mode==='theme'?body.message.embeds.map(e=>({...e,type:'rich',flags:0,
      thumbnail:{...e.thumbnail,proxy_url:'https://images.discordapp.net/asset',width:64,height:64},
      author:{...e.author,proxy_icon_url:'https://images.discordapp.net/crest'}})):[];
    message={...body.message,id,channel_id:id,author:{id:bot,bot:true},type:0,embeds,attachments:[],
      mention_everyone:false,mention_roles:[],mentions:[]};
    return Response.json({...thread,message},{status:201});
  };
};
