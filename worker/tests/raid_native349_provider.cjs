'use strict';
const assert=require('node:assert/strict');

// Miniflare intercepts all requests. No user, RSVP, role or message API.
module.exports=()=>{
  const guild='1578862258392408185',bot='1550176895671341076',role='800000000000034910';
  const base='/guilds/'+guild,path=base+'/scheduled-events';
  let mode='off',writes=0,posts=0,unexpected=0,events=[],other=null,trace=[],patch=[];
  function description(text){
    assert.equal(typeof text,'string');
    assert(text.length<=1000&&!/[@<>]|private|[0-9]{17,}/i.test(text));
    assert(text.includes('Interested in Discord does not reserve a seat.'));
    assert(text.includes('/raid hub')||text.includes('RSVP on Olympus.')||
      text.startsWith('Open the guild calendar for event details.'));
    if(text.includes('\nOlympus '))assert.match(text,
      /\nhttps:\/\/olympus\.roachcouncil\.com\/#\/community\/calendar\/[\w-]{22}\nOlympus (?:[er]384_)?[\w-]{12}$/);
    else assert.match(text,/^Sign up in \/raid hub → Open event by ID → [\w-]{22}\. Interested in Discord does not reserve a seat\. · Olympus [\w-]{12}$/);
  }
  return async(request,u,p)=>{
    if(u.origin==='https://discord.com'&&p==='/__fixture/raid-native349'){
      const input=await request.json();
      if(input.mode){mode=input.mode;trace=[];patch=[];}
      // Restore only an intercepted fixture, using its own occurrence and mark.
      if(mode==='legacy384'){
        const event=events.at(-1),tail=event.description.match(/\nhttps:\/\/olympus\.roachcouncil\.com\/#\/community\/calendar\/[\w-]{22}\nOlympus e384_[\w-]{12}$/);
        assert.equal(event.status,1);
        assert(tail);
        event.description='Open the guild calendar for event details. Interested in Discord does not reserve a seat.'+tail[0];
        mode='ok';
      }
      other=input.other??null;
      return Response.json({writes,posts,unexpected,last:events.at(-1),trace,patch});
    }
    if(mode==='off'||request.headers.get('Authorization')!=='Bot synthetic-signup-deadline')return null;
    assert.equal(u.origin,'https://discord.com');
    if(request.method==='GET'){
      if(p===base+'/members/800000000000038401')
        return Response.json({user:{id:'800000000000038401',username:'council',bot:false},
          roles:mode==='member384'?[]:[mode==='sub384'?'1579150288793636955':'1578862258501460035'],pending:false});
      if(mode==='unavailable'&&p.startsWith(base+'/members/')&&p!==base+'/members/'+bot)return Response.json({},{status:503});
      if(mode==='organizer-left'&&p.startsWith(base+'/members/')&&p!==base+'/members/'+bot)return Response.json({},{status:404});
      if(mode==='timed-out'&&p.startsWith(base+'/members/')&&p!==base+'/members/'+bot)
        return Response.json({user:{id:p.split('/').at(-1),username:'fixture'},roles:[],communication_disabled_until:'2099-01-01T00:00:00Z'});
      if(p===base)return Response.json({id:guild,owner_id:'800000000000034999',roles:[
        {id:guild,permissions:'0'},{id:role,permissions:mode==='deny'?'0':String(1n<<44n)}]});
      if(p===base+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[role,'1579159787281850475']:[role]});
      if(p===path){
        trace.push('inventory');
        // Simulate a change between the initial detail GET and the claimed
        // delivery. The detail endpoint continues to show the approved copy.
        const active=events.filter(e=>e.status<=2&&mode!=='inventory-missing').map(e=>{
          if(mode==='inventory-foreign')return {...e,creator_id:role};
          if(mode==='inventory-edited')return {...e,name:'Edited after review'};
          if(mode==='inventory-started')return {...e,status:2};
          if(mode==='inventory-replaced')return {...e,id:'800000000000034915'};
          return e;
        });
        return Response.json([...active,...(other?[other]:[])]);
      }
      if(!p.startsWith(path+'/'))return null;
      const duplicate=trace.includes('detail')&&!trace.includes('patch');
      trace.push('detail');
      if(mode==='limited-detail')return Response.json({},{status:429});
      if(mode==='single-read'&&duplicate)return Response.json({},{status:429});
      if(mode==='lost-readback'&&trace.includes('patch'))return Response.json({},{status:503});
      if(mode==='limited-readback'&&(trace.includes('post')||trace.includes('patch')))return Response.json({},{status:429});
      const e=events.find(x=>p===path+'/'+x.id);
      if(!e||mode==='missing')return Response.json({},{status:404});
      if(mode==='stale-cancel'&&e.status===4)return Response.json({...e,status:1});
      if(mode==='foreign')return Response.json({...e,creator_id:role});
      if(mode==='wrong-id')return Response.json({...e,id:'800000000000034915'});
      if(mode==='started')return Response.json({...e,status:2});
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
      trace.push('post');
      posts++;
      assert.equal(data.channel_id,null);
      assert.equal(data.privacy_level,2);
      assert.equal(data.entity_type,3);
      assert(data.entity_metadata.location.length<=100);
      description(data.description);
      assert(Date.parse(data.scheduled_start_time)<Date.parse(data.scheduled_end_time));
      events.push({...data,id:String(800000000000034910n+BigInt(posts)),guild_id:guild,creator_id:bot,status:1,
        recurrence_rule:null,image:null});
    }else{
      trace.push('patch');
      patch=Object.keys(data).sort();
      if(data.status!==undefined)assert.deepEqual(data,{status:4});
      else{
        if(data.description!==undefined){
          description(data.description);
          assert.notEqual(data.description,event.description);
        }
        const clock=['name','scheduled_end_time','scheduled_start_time'];
        assert.deepEqual(patch,data.description===undefined?clock:data.name===undefined?['description']:['description',...clock]);
      }
      Object.assign(event,data);
    }
    return Response.json(mode==='lost'?{}:create?events.at(-1):event);
  };
};
