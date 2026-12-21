'use strict';
const assert=require('node:assert/strict');

// Only Miniflare's outbound service sees this synthetic control surface.
module.exports=()=>{
  const g='1578862258392408185',bot='1550176895671341076',botRole='800000000000034301',quarantine='1579159787281850475';
  const user='800000000000000762',owner='800000000000000761',memberRole='1552077551839617104';
  const path='/guilds/'+g,appRole=path+'/roles',channels=path+'/channels';
  let starter348=null;
  let role,room,seat,mode='off',writes=[],counter=0,timeouts={};
  // The initial room is pristine. Wick can add a deny after the creation receipt.
  const roomView=()=>{
    if(!room||!mode.startsWith('wick'))return room;
    const deny={id:quarantine,type:0,allow:'0',deny:'377957125121'};
    if(mode==='wickBit')deny.deny='377957125120';
    if(mode==='wickAllow')deny.allow='1024';
    if(mode==='wickRole')deny.id=memberRole;
    if(mode==='wickType')deny.type=1;
    return {...room,permission_overwrites:[deny,...room.permission_overwrites,...(mode==='wickDuplicate'?[deny]:[])]};
  };
  const forbidden=()=>Response.json({},{status:403});
  const absent=()=>Response.json({},{status:404});
  const empty=()=>new Response(null,{status:204});
  return async(request,u,p)=>{
    if(u.origin==='https://discord.com'&&p==='/__fixture/resources343'){
      const input=await request.json();
      if(input.mode==='reactionFixture')starter348=input.timeouts;
      if(input.mode==='reset'){starter348=null;role=null;room=null;seat=false;mode='ok';writes=[];timeouts={};}
      else if(input.mode==='timeouts'){mode='timeouts';timeouts=input.timeouts;}
      else if(input.mode)mode=input.mode;
      return Response.json({role,room:roomView(),seat,writes,lapseObserved:mode==='voiceRechecked'});
    }
    if(mode==='audience403'&&request.headers.get('Authorization')==='Bot synthetic-signup-deadline'&&request.method==='GET'){
      const role403='800000000000403001';
      if(p===appRole)return Response.json([{id:role403,name:'Practice team',managed:false}]);
      if(p===path+'/members'&&u.search==='?limit=1000&after=0'){
        const list=Array.from({length:32},(_,i)=>({user:{id:'8000000003440000'+String(i+1).padStart(2,'0'),bot:i===3},
          roles:[role403],pending:i===4,communication_disabled_until:i===5?'2999-01-01T00:00:00Z':null}));
        return Response.json(list);
      }
      return null;
    }
    if(mode==='off'||request.headers.get('Authorization')!=='Bot synthetic-signup-deadline')return null;
    assert.equal(u.origin,'https://discord.com');
    const method=request.method;
    if(starter348&&method==='DELETE'&&p==='/channels/'+starter348.id+'/messages/'+starter348.id+'/reactions/%E2%9C%85/'+user){
      writes.push([method,p]);
      if(mode==='clear403')return forbidden();
      mode='noEmoji';
      return empty();
    }
    if(method==='GET'){
      if(p==='/guilds/236932545793490944/members/'+owner&&['voiceAuthorized','voiceLapsed','voiceRechecked'].includes(mode)){
        if(mode==='voiceLapsed')mode='voiceRechecked';
        return Response.json({user:{id:owner,username:'fixture'},roles:mode==='voiceAuthorized'?[memberRole,'800000000000000889']:[memberRole]});
      }
      if(p===path+'/voice-states/'+owner||p===path+'/voice-states/'+user){
        const id=p.split('/').at(-1);
        if(id===user&&mode==='voiceAuthorized')mode='voiceLapsed';
        if(id===user&&mode==='absentVoice')return Response.json({code:10065},{status:404});
        if(id===user&&mode==='badVoice')return absent();
        if(id===user&&mode==='voiceRate')return Response.json({},{status:429});
        return Response.json({guild_id:g,user_id:id,channel_id:id===user&&mode==='movedVoice'?'800000000000000890':'800000000000000891'});
      }
      if(starter348){
        const {id,name,content,components}=starter348,base='/channels/'+id,msg=base+'/messages/'+id;
        if(p===base)return Response.json({id,name,guild_id:g,type:11,parent_id:'1578862259348832438',owner_id:bot,thread_metadata:{archived:false,locked:false}});
        if(p===msg)return Response.json({id,channel_id:id,author:{id:bot,bot:true},type:0,embeds:[],attachments:[],
           reactions:[{emoji:{name:'✅'},count_details:{normal:mode==='noEmoji'?1:mode==='badCount'?3:2}}],
           content:mode==='changedStarter'?'edited':content,components,mention_everyone:false,mention_roles:[],mentions:[]});
        if(p===msg+'/reactions/%E2%9C%85'){
          if(mode==='reaction429')return Response.json({},{status:429});
          if(mode.startsWith('reactionPartial'))return Response.json([{id:user},{id:user}]);
          return Response.json(mode==='noEmoji'?[{id:owner}]:[{id:owner},{id:user}]);
        }
      }
      if(p===path){
        const roles=[{id:g,position:0,permissions:'1024'},{id:botRole,position:10,permissions:mode==='low'?'1024':'8'},
          {id:quarantine,position:4,permissions:'0'},{id:memberRole,position:2,permissions:'0'}];
        if(role)roles.push(mode==='edited'?{...role,permissions:'8'}:role);
        return Response.json({id:g,roles});
      }
      if(p===path+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:mode==='quarantine'?[botRole,quarantine]:[botRole]});
      // Only the accepted synthetic raider varies. The creator and bot retain
      // their usual permissions, including on the role assignment readback.
      if(mode==='timeouts'&&(p===path+'/members/'+user||p==='/guilds/236932545793490944/members/'+user)){
        const forever=p===path+'/members/'+user;
        const roles=[memberRole];
        if(forever&&seat)roles.push(role.id);
        if(forever&&timeouts.quarantined)roles.push(quarantine);
        if(!forever&&timeouts.blocked)roles.push('800000000000000011');
        return Response.json({user:{id:user,bot:false},pending:false,roles,
          communication_disabled_until:forever?timeouts.forever:timeouts.source});
      }
      if(p===path+'/members/'+user||p===path+'/members/'+owner){
        if(p===path+'/members/'+owner&&mode==='limitedOwner')return Response.json({},{status:503});
        if(p===path+'/members/'+user&&mode==='limited')return Response.json({},{status:429});
        const id=p.split('/').at(-1);
        if(id===user&&room&&mode==='brokenBody')return new Response('{"user":',{status:200});
        if(id===user&&mode==='reactionPartialQuarantine')
          return Response.json({user:{id},roles:[memberRole,quarantine,...(seat?[role.id]:[])]});
        if(id===user&&mode==='wickRecipient')return Response.json({user:{id},roles:[memberRole,quarantine]});
        return Response.json({user:{id,username:'fixture'},roles:id===user&&seat?[memberRole,role.id]:[memberRole]});
      }
      if(p==='/guilds/236932545793490944/members/'+user&&(mode==='left'||mode==='reactionPartialLeft'))return absent();
      if(p===channels){
        const other={id:'800000000000034305',guild_id:g,name:'Permanent room',type:2,permission_overwrites:[]};
        if(role&&mode==='reused')other.permission_overwrites.push({id:role.id,allow:'1024',type:0,deny:'0'});
        const list=[other];
        if(room)list.push(mode==='bitrate'?{...room,bitrate:128000}:mode==='discussion'?{...room,last_message_id:user}:mode==='opened'?{...room,permission_overwrites:[]}:roomView());
        return Response.json(list);
      }
      if(p===appRole+'/member-counts'&&role)return Response.json({[role.id]:Number(seat)+Number(mode==='extra')});
      if(room&&p==='/channels/'+room.id+'/messages'&&mode==='limitedHistory')return Response.json({},{status:429});
      if(room&&p==='/channels/'+room.id+'/messages')return Response.json(mode==='hiddenChat'?[{id:user}]:[]);
      if(p.startsWith('/channels/'))return room&&p==='/channels/'+room.id?Response.json(roomView()):absent();
      if(p.startsWith(appRole+'/'))return role&&p===appRole+'/'+role.id?Response.json(role):absent();
      return null;
    }
    writes.push([method,p]);
    if(p===appRole&&method==='POST'&&!role){
      const body=await request.json();
      role={...body,id:String(800000000000034350n+BigInt(counter++)),position:1,managed:false};
      return mode==='unknown'?Response.json({}, {status:503}):Response.json(role);
    }
    if(p===channels&&method==='POST'&&role&&!room){
      const body=await request.json();
      room={...body,id:String(800000000000034450n+BigInt(counter++)),guild_id:g,parent_id:null,last_message_id:null,bitrate:64000};
      return Response.json(room,{status:201});
    }
    if(role&&p===path+'/members/'+user+'/roles/'+role.id&&(method==='PUT'||method==='DELETE')){
      seat=method==='PUT';return empty();
    }
    if(room&&p==='/channels/'+room.id&&method==='DELETE'){
      const old=roomView();room=null;return Response.json(old);
    }
    if(role&&!room&&p===appRole+'/'+role.id&&method==='DELETE'){
      role=null;seat=false;return empty();
    }
    return forbidden();
  };
};
