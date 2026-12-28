'use strict';
module.exports=()=>{
 const raidMove=require('./raid_move416_provider.cjs')();
 const bot='1550176895671341076',guild='1578862258392408185',channel='1578863624179548270';
 const regular='800000000000000762',officer='800000000000000761';
 const sends=[],titan=[],past=[];
 return async(request,u,p)=>{
   if(u.origin!=='https://discord.com')return null;
   if(p==='/__fixture/invite395')return Response.json(sends);
   if(p==='/__fixture/titan414')return Response.json(titan);
   if(p==='/__fixture/past421')return Response.json(past);
   const token=request.headers.get('Authorization');
   if(p==='/__fixture/moves416'||token==='Bot moves416')return raidMove(request,p);
   const batch=token==='Bot i414';
   const alumni=['Bot p421','Bot p421held','Bot p421skip'].includes(token);
   if(!batch&&!alumni&&!['Bot i395','Bot i395held','Bot i395wrong','Bot i396former'].includes(token))return null;
   if(request.method==='GET'){
     if(p==='/users/@me')return Response.json({id:bot,bot:true});
     if(p==='/guilds/'+guild)return Response.json({id:guild,owner_id:token==='Bot i396former'?regular:officer,roles:[{id:guild,permissions:'84992'}]});
     if(p==='/channels/'+channel)return Response.json({id:channel,guild_id:guild,type:0,name:'raid-announcements',permission_overwrites:[]});
     const m=/^\/guilds\/(\d+)\/members\/(\d+)$/.exec(p);
     if(m&&token==='Bot p421skip'&&m[2]===regular)return Response.json({},{status:404});
     if(m&&([regular,officer,bot].includes(m[2])||batch&&m[2]==='472099715253796864'||alumni&&/^80000000000420\d{4}$/.test(m[2])))return Response.json({user:{id:m[2],bot:m[2]===bot,username:'Fixture'},
       roles:m[1]===guild?[]:['1552077551839617104'],pending:false});
   }
   if(request.method==='POST'&&p==='/channels/'+channel+'/messages'){
     const payload=await request.json();
     if(alumni) {
       past.push(payload);
       if(token==='Bot p421held')return Response.json({},{status:503});
       return Response.json({...payload,channel_id:channel,author:{id:bot,bot:true},id:'800000000000042001',type:0,
        attachments:[],mention_everyone:false,mention_roles:[],mentions:payload.allowed_mentions.users.map(id=>({id}))});
     }
     (batch?titan:sends).push(payload);
     if(token==='Bot i395held')return Response.json({},{status:503});
     const self=payload.content.includes('<@'+officer+'>');
     return Response.json({...payload,content:token==='Bot i395wrong'?'Unrelated notice':payload.content,channel_id:channel,author:{id:bot,bot:true},id:batch?'800000000000041401':self?'800000000000039601':'800000000000039501',type:0,
       attachments:[],mention_everyone:false,mention_roles:[],mentions:[{id:self?officer:regular}]});
   }
   return Response.json({},{status:404});
 };
};
