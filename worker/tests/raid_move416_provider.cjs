'use strict';
// Only the outbound Discord transport is synthetic. Capture every POST,
// including wrong destinations and cases where Discord lost the receipt.
module.exports=()=>{
 const bot='1550176895671341076',guild='1578862258392408185',channel='1578863624179548270';
 const officer='800000000000000761',role='1578862258501460035',messages=[];
 let mode='ok';
 return async(request,p)=>{
   if(p==='/__fixture/moves416'){
     mode=request.headers.get('fixture-mode')||mode;
     return Response.json(messages);
   }
   if(request.method==='GET'){
     if(mode==='offline'&&p==='/channels/'+channel)return Response.json({},{status:503});
     if(p==='/users/@me')return Response.json({id:bot,bot:true});
     if(p==='/guilds/'+guild)return Response.json({id:guild,owner_id:mode==='owner'?'472099715253796864':officer,
       roles:[{id:guild,permissions:'84992'},{id:role,permissions:'0'}]});
     if(p==='/channels/'+channel)return Response.json({id:channel,guild_id:guild,type:0,
       name:'raid-announcements',permission_overwrites:[]});
     const match=/^\/guilds\/(1578862258392408185|236932545793490944)\/members\/(\d+)$/.exec(p);
     if(match){
       const id=match[2],roles=match[1]===guild?(id===officer?[role]:[]):['1552077551839617104'];
       return Response.json({user:{id,bot:id===bot,username:'Fixture'},roles,pending:false});
     }
   }
   if(request.method==='POST'){
     const body=await request.json();
     messages.push({path:p,body});
     if(p==='/channels/'+channel+'/messages'){
       if(mode==='lost')return Response.json({},{status:503});
       const mentions=(body.allowed_mentions?.users??[]).map(id=>({id}));
       if(mode==='wrong')mentions.push({id:bot});
       return Response.json({...body,channel_id:channel,author:{id:bot,bot:true},guild_id:guild,type:0,
         id:'800000000000416'+String(messages.length).padStart(3,'0'),
         attachments:[],mention_everyone:false,mention_roles:[],mentions});
     }
   }
   return Response.json({},{status:404});
 };
};
