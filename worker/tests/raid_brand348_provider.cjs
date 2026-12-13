'use strict';
const assert=require('node:assert/strict');
module.exports=()=>{
  const g='1578862258392408185',owner='472099715253796864',bot='1550176895671341076';
  let self={user:{id:bot,bot:true},roles:[],avatar:null,banner:null};
  return async (request,u,path)=>{
    if(request.headers.get('Authorization')!=='Bot synthetic-brand348')return null;
    assert.equal(u.origin,'https://discord.com');
    if(request.method==='GET'&&path==='/guilds/'+g+'/members/'+bot)return Response.json(self);
    if(request.method==='GET'&&[g,'236932545793490944'].some(s=>path==='/guilds/'+s+'/members/'+owner))
      return Response.json({user:{id:owner,username:'private-test'},roles:[]});
    assert.equal(request.method,'PATCH');
    assert.equal(path,'/guilds/'+g+'/members/@me');
    const body=await request.json(),fields=Object.keys(body);
    assert.equal(fields.length,1);
    const kind=fields[0];assert.ok(['avatar','banner'].includes(kind));
    if(body[kind]!==null)assert.ok(body[kind].startsWith('data:image/webp;base64,')||kind==='avatar'&&body[kind].startsWith('data:image/png;base64,'));
    self={...self,[kind]:body[kind]===null?null:'a'.repeat(32)};
    return Response.json(self);
  };
};
