'use strict';
const assert=require('node:assert/strict');

// Miniflare intercepts all requests. No user, RSVP, role or message API.
module.exports=()=>{
  const guild='1578862258392408185',bot='1550176895671341076',role='800000000000034910';
  const base='/guilds/'+guild,path=base+'/scheduled-events';
  let mode='off',writes=0,posts=0,unexpected=0,events=[],other=null;
  return async(request,u,p)=>{
    if(u.origin==='https://discord.com'&&p==='/__fixture/raid-native349'){
      const input=await request.json();
      if(input.mode)mode=input.mode;
      other=input.other??null;
      return Response.json({writes,posts,unexpected,last:events.at(-1)});
    }
    if(mode==='off'||request.headers.get('Authorization')!=='Bot synthetic-signup-deadline')return null;
    assert.equal(u.origin,'https://discord.com');
    if(request.method==='GET'){
      if(mode==='unavailable'&&p.startsWith(base+'/members/')&&p!==base+'/members/'+bot)return Response.json({},{status:503});
      if(mode==='timed-out'&&p.startsWith(base+'/members/')&&p!==base+'/members/'+bot)
        return Response.json({user:{id:p.split('/').at(-1),username:'fixture'},roles:[],communication_disabled_until:'2099-01-01T00:00:00Z'});
      if(p===base)return Response.json({id:guild,owner_id:'800000000000034999',roles:[
        {id:guild,permissions:'0'},{id:role,permissions:mode==='deny'?'0':String(1n<<44n)}]});
      if(p===base+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[role,'1579159787281850475']:[role]});
      if(p===path)return Response.json([...events.filter(e=>e.status<=2),...(other?[other]:[])]);
      if(!p.startsWith(path+'/'))return null;
      const e=events.find(x=>p===path+'/'+x.id);
      if(!e||mode==='missing')return Response.json({},{status:404});
      if(mode==='foreign')return Response.json({...e,creator_id:role});
      if(mode==='drift')return Response.json({...e,name:'Changed elsewhere'});
      if(mode==='repeating')return Response.json({...e,recurrence_rule:{}});
      return Response.json(e);
    }
    const create=request.method==='POST'&&p===path,event=events.find(e=>p===path+'/'+e.id);
    if(!create&&!(request.method==='PATCH'&&event&&event.status===1)){
      unexpected++;
      return Response.json({},{status:403});
    }
    const data=await request.json();
    assert(!JSON.stringify(data).match(/private|@|[0-9]{17,20}/i));
    writes++;
    if(create){
      posts++;
      assert.equal(data.channel_id,null);
      assert.equal(data.privacy_level,2);
      assert.equal(data.entity_type,3);
      assert(data.entity_metadata.location.length<=100&&data.description.includes('/raid hub'));
      assert(Date.parse(data.scheduled_start_time)<Date.parse(data.scheduled_end_time));
      events.push({...data,id:String(800000000000034910n+BigInt(posts)),guild_id:guild,creator_id:bot,status:1,
        recurrence_rule:null,image:null});
    }else{
      if(data.status!==undefined)assert.deepEqual(data,{status:4});
      else assert.deepEqual(Object.keys(data).sort(),['name','scheduled_end_time','scheduled_start_time']);
      Object.assign(event,data);
    }
    return Response.json(mode==='lost'?{}:create?events.at(-1):event);
  };
};
