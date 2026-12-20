'use strict';
// State belongs to one synthetic bot inside the outboundService fixture.
// Never let another test acquire this bot's roles or rooms.
const assert = require('node:assert/strict');
module.exports = () => {
  const guild = '1578862258392408185', source = '236932545793490944', root = '/guilds/' + guild;
  const leader = '800000000000000762', player = '800000000000000761';
  const raider = '800000000000039499', other = '800000000000039498';
  const leadRole = '1578862258501460034', existingRole = '800000000000039400';
  const role = (id,name,position) => ({id,name,position,permissions:'0',managed:false,mentionable:false,hoist:false,color:0});
  const roles = [role(guild,'@everyone',0),role(leadRole,'Raid Leader',20),role(existingRole,'Unrelated',1)];
  const channels = [], held = new Set([existingRole]), writes = [];
  const extra = new Set();
  let ownerReads = 0;
  let next = 800000000000039401n;
  const empty = () => new Response(null,{status:204});
  return async (request,u,p) => {
    if (u.origin === 'https://discord.com' && p === '/__fixture/division394')
      return Response.json({roles:roles.slice(3),channels,held:[...held],extra:[...extra],writes});
    const mode = /^Bot d394-(lead|member|prime|timeout|bot|owner|moved|wrong|absent|unavailable|ownerTimeout)$/.exec(request.headers.get('Authorization') || '')?.[1];
    if (!mode) return null;
    assert.equal(u.origin,'https://discord.com');
    const method = request.method;
    if (method === 'GET') {
      const bot='1550176895671341076', botRole='800000000000039390';
      if (p==='/users/@me')return Response.json({id:bot,bot:true});
      if (p===root+'/members/'+bot)return Response.json({user:{id:bot,bot:true},roles:[botRole]});
      if (p===root){
        if(mode==='unavailable')return Response.json({},{status:503});
        const owner_id=mode==='absent'?undefined:
          ['owner','ownerTimeout','wrong'].includes(mode)||mode==='moved'&&ownerReads++===0?player:other;
        return Response.json({id:mode==='wrong'?source:guild,owner_id,roles:[...roles,{...role(botRole,'Olympus Verify',30),permissions:'8'}]});
      }
      if (p === root + '/channels') return Response.json(channels);
      if (p === root + '/scheduled-events') return Response.json([]);
      if(p===root+'/roles/member-counts')return Response.json(Object.fromEntries(roles.map(r=>[r.id,Number(held.has(r.id)||extra.has(r.id))])));
      if(/^\/channels\/\d+\/messages$/.test(p))return Response.json([]);
      if(p.startsWith('/channels/')||p.startsWith(root+'/roles/')){
        const obj=[...roles,...channels].find(x=>x.id===p.split('/').pop());
        return obj?Response.json(obj):Response.json({},{status:404});
      }
      const match = /^\/guilds\/(\d+)\/members\/(\d+)$/.exec(p);
      if (match && [guild,source].includes(match[1])) {
        const id = match[2];
        if (![leader,player,raider].includes(id)) return Response.json({},{status:404});
        const grants = match[1] === source ? ['1552077551839617104'] : id === player ? [...held] : id===raider?[...extra]:
          mode === 'member' ? [] : [mode === 'prime' ? '1579626637950062642' : leadRole];
        return Response.json({user:{id,username:'fixture',bot:id === player && mode === 'bot'},roles:grants,pending:false,
          communication_disabled_until:(mode === 'timeout' && id === leader || mode==='ownerTimeout'&&id===player) ? new Date(Date.now()+60000).toISOString() : null});
      }
    }
    writes.push({method,path:p});
    assert.ok(['lead','owner'].includes(mode));
    if (method === 'POST' && p === root + '/roles') {
      const payload = await request.json(), id = String(next++);
      const created = {...role(id,payload.name,roles.length+1),...payload,id,guild_id:guild};
      assert.equal(created.permissions,'0');
      assert.equal(created.mentionable,false);
      roles.push(created);
      return Response.json(created);
    }
    if (method === 'POST' && p === root + '/channels') {
      const payload = await request.json();
      assert.equal(payload.type,channels.length%8 ? 2 : 4);
      if (channels.length%8) assert.equal(payload.parent_id,channels.at(-(channels.length%8)).id);
      const created = {permission_overwrites:[],...payload,id:String(next++),guild_id:guild};
      created.permission_overwrites.push({type:0,id:'1579159787281850475',allow:'0',deny:'377957125121'});
      channels.push(created);
      return Response.json(created);
    }
    if (['PUT','DELETE'].includes(method)) {
      if(method==='DELETE'&&(p.startsWith(root+'/roles/')||/^\/channels\/\d+$/.test(p))){
        const set=p.startsWith('/channels/')?channels:roles;
        const id=p.split('/').pop();
        assert.equal(mode,'owner');
        assert.equal(id,set.at(-1).id);
        assert.ok(set.at(-1).name.includes('Owner Test '));
        const gone=set.pop();
        return set===roles?empty():Response.json(gone);
      }
      const target=mode==='owner'?raider:player, assigned=target===raider?extra:held;
      const prefix = root + '/members/' + target + '/roles/';
      if (p.startsWith(prefix)) {
        const id = p.slice(prefix.length);
        assert.ok(roles.slice(3).some(role => role.id === id));
        if (method === 'PUT') assigned.add(id);
        else assigned.delete(id);
        return empty();
      }
      const room = channels.find(c => c.type === 2 && p === '/channels/' + c.id + '/permissions/' + target);
      if (room) {
        room.permission_overwrites = room.permission_overwrites.filter(o => o.id !== target);
        if (method === 'PUT') {
          const overwrite = await request.json();
          assert.equal(overwrite.type,1);
          assert.ok((BigInt(overwrite.allow) & 4194304n) !== 0n);
          room.permission_overwrites.push({deny:'0',...overwrite,id:target});
        }
        return empty();
      }
    }
    assert.fail('Unexpected synthetic division request: ' + method + ' ' + p);
  };
};
