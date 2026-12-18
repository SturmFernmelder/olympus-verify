const assert=require('node:assert/strict');
module.exports=()=>{
 const guild='1578862258392408185',forum='1578862259348832438';
 let input=null;
 return async(request,u,p)=>{
   if(u.origin==='https://discord.com'&&p==='/__fixture/import343'){input=await request.json();return Response.json(true);}
   if(!input)return;
   const id=input.thread??'800000000000034315';
   if(input.second&&u.origin==='https://discord.com'&&[id,input.second].some(t=>p==='/channels/'+t)){
     assert.equal(request.method,'GET');
     const second=p==='/channels/'+input.second;
     return Response.json({type:11,id:second?input.second:id,parent_id:forum,guild_id:guild,
       thread_metadata:{locked:second&&input.mode==='locked',archived:!second&&input.mode==='archived'}});
   }
   if(u.origin==='https://raid-helper.xyz'){
     assert.equal(request.method,'GET');assert.equal(p,'/api/v4/events/'+id);
     assert.equal(u.search,'');assert(!request.headers.has('Authorization')&&!request.headers.has('Cookie'));
     const {startTime,mode,userId}=input;
     const s={userId,className:mode==='changed'?'Healer':'Ranged',status:'primary',name:'Name never disclosed'};
     if(mode==='failed')return new Response(null,{status:429});
     const other=n=>({...s,userId:String(812345678900000000n+BigInt(n))});
     if(input.thread){
       const signUps=[s,...Array.from({length:17},(_,j)=>({...other(j+1),className:j%2?'Healer':'Tank'})),other(14)];
       signUps[15].status='queued';
       if(mode==='changed')signUps[1].className='Melee';
       if(mode==='roles391'){
         signUps[1].className='Melee';
         signUps[2].className='Tentative';
         signUps[3].className='Bench';
         signUps[4].className='Absence';
       }
       return Response.json({id,serverId:guild,channelId:id,channelType:'post',startTime:mode==='moved'?startTime+60:startTime,
         endTime:startTime+(mode==='end391'?7200:14400),title:'Untrusted source @everyone',signUps});
     }
     const signUps=mode==='duplicate'?[s,s]:mode==='mixed'?[s,other(1),other(2),other(2),other(2),
       {...other(3),status:'alternate'},{...other(4),className:'Unknown'},{...s,userId:'bad'}]:
       mode==='full'?[s,...Array.from({length:499},(_,j)=>other(j))]:[s];
     return Response.json({id,serverId:mode==='wrong'?'236932545793490944':guild,channelId:id,channelType:'post',
       title:'A test event',startTime:mode==='moved'?startTime+60:startTime,signUps});
   }
   if(u.origin!=='https://discord.com')return;
   if(p==='/guilds/'+guild)return Response.json({id:guild,owner_id:'800000000000034199',roles:[{id:guild,permissions:'1024'},{id:'1552077551839617104',permissions:'1048576'}]});
   if(p==='/channels/'+id)return Response.json({type:11,id,parent_id:forum,guild_id:guild,thread_metadata:{locked:false,archived:false}});
   if(p==='/channels/'+forum)return Response.json({id:forum,type:15,guild_id:guild,
     permission_overwrites:input.mode==='denied'?[]:[{type:0,id:guild,allow:'66560',deny:'0'}]});
 };
};
