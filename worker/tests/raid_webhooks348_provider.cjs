'use strict';
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');

// Synthetic Miniflare receiver. Verify independently of the worker's HMAC helpers.
module.exports=()=>{
  const root=Buffer.from('0123456789abcdef'.repeat(4),'hex');
  let mode='off',posts=[],redirects=0;
  return async(request,u)=>{
    if(u.origin!=='https://hooks.olympus.example')return null;
    if(u.pathname==='/__fixture'){
      const next=await request.text();
      if(next==='reset'){posts=[];redirects=0;mode='ok';}
      else if(next)mode=next;
      return Response.json({posts,redirects});
    }
    if(u.pathname!=='/raid'){redirects++;return new Response(null,{status:204});}
    const header=k=>request.headers.get(k),time=header('x-olympus-timestamp'),kid=header('x-olympus-key-id');
    const body=await request.text(),id=header('idempotency-key'),event=JSON.parse(body);
    assert.equal(request.method,'POST');
    assert.equal(u.search,'');
    assert.equal(header('authorization'),null);
    assert.equal(header('cookie'),null);
    assert.equal(header('content-type'),'application/json');
    assert.match(id,/^[\w-]{22}$/);
    assert.match(kid,/^[\w-]{22}$/);
    assert.match(time,/^\d{10}$/);
    assert.ok(Math.abs(Number(time)-Math.floor(Date.now()/1000))<60);
    const subkey=createHmac('sha256',root).update('olympus.raid.v1.'+event.eventId+'.'+kid).digest();
    const sig=createHmac('sha256',subkey).update(time+'.'+id+'.'+body).digest('base64url');
    assert.equal(header('x-olympus-signature'),'v1='+sig);
    posts.push({id,kid,event});
    if(mode==='redirect')return Response.redirect(u.origin+'/unexpected',307);
    return new Response('private receiver body',{status:mode==='error'?503:200});
  };
};
