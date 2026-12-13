'use strict';
const assert=require('node:assert/strict');
// Only Miniflare sees these modes. Vary the live evidence independently
// of the authenticated actor, the event and the saved policy.
module.exports=()=>{
  const guild='1578862258392408185',source='236932545793490944',owner='472099715253796864';
  const raider='800000000000035611',assistant='800000000000035612',manager='800000000000035613';
  const quarantine='1579159787281850475',regular='800000000000000762';
  const text='800000000000035601',voice='800000000000035602';
  return async(request,u,path)=>{
    const t=/^Bot synthetic-groups356(?:-([a-z]+))?$/.exec(request.headers.get('Authorization'));
    if(!t)return null;
    assert.equal(u.origin,'https://discord.com');
    assert.equal(request.method,'GET');
    const mode=t[1],role=(id,name,position,managed=false,permissions='0')=>({id,name,position,managed,permissions});
    if(path==='/guilds/'+guild){
      if(mode==='outage')return Response.json({},{status:503});
      const roles=[role(guild,'@everyone',0,false,'66560'),role(assistant,'Assistants',2),role(manager,'Managers',3),
        role('800000000000035614','Integration',4,true),role(quarantine,'Quarantine',5)];
      if(mode!=='missing')roles.push(role(raider,mode==='rename'?'Another role':'Supply crew',1,mode==='managed'));
      if(mode==='duplicate')roles.push(roles[1]);
      return Response.json({id:guild,owner_id:owner,roles});
    }
    if(path==='/channels/'+text||path==='/channels/'+voice)
      return Response.json({id:path.split('/').at(-1),guild_id:guild,type:path.endsWith(text)?0:2,name:'test-room',permission_overwrites:[]});
    const [,kind,room,route,id]=path.split('/');
    assert(kind==='guilds'&&[source,guild].includes(room)&&route==='members'&&[owner,regular,'800000000000000761'].includes(id));
    const roles=room===source?['1552077551839617104']:id!==regular?[]:
      mode==='assistant'?[assistant]:mode==='manager'?[manager]:mode==='lost'?[]:
      mode==='quarantine'?[quarantine,raider]:mode==='both'?[raider,assistant]:[raider];
    return Response.json({user:{id,username:'fixture',bot:false},pending:false,roles});
  };
};
