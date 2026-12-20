// No network, D1, participant or live event data.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const source=require('esbuild').buildSync({
  entryPoints:[join(__dirname,'../src/event-description387.ts')],
  platform:'node',target:'es2022',bundle:true,format:'cjs',write:false
}).outputFiles[0].text;
const mod={exports:{}};
new Function('module','exports',source)(mod,mod.exports);
const {describe387,externalDescription387}=mod.exports;
const event={id:'x'.repeat(22),mark:'e384_'+'m'.repeat(12),creator:'Calendar Host',
  duration:90,capacity:null,community:true,
  details:'- Transmog competition\r\n- PvP event\n- Simon says event\n- Then we try to kill Anacronos'};
const url='https://olympus.roachcouncil.com/#/community/calendar/'+event.id;
const copy=describe387(event);
assert.ok(describe387({...event,creator:'name.invalid',handle:'host.name'}).includes('**Created by** \x60host.name\x60'));
assert.ok(copy.includes('👤 **Created by** Calendar Host\n🎉 **Guild event**  ·  ⏱️ 1h 30m'));
assert.ok(copy.includes('🎭 Transmog competition\n⚔️ PvP event\n🎮 Simon says event\n🐉 Then we try to kill Anacronos'));
assert.ok(copy.endsWith('\nInterested in Discord does not reserve a seat.\n'+url+'\nOlympus '+event.mark));
assert.ok(!copy.includes('/raid hub'));

const raid={...event,community:false,capacity:20,duration:240,creator:'Host (\x60raid.lead\x60)',
  mark:'r384_'+'r'.repeat(12),details:'Hyjal Summit\n\n⚔️ Optional flasks. Bring 2 if you use them.'};
const text=describe387(raid);
for(const [month,zone] of [[0,'CST'],[6,'CDT']]){
  const starts=Date.UTC(2027,month,2,2)/1000;
  for(const value of [describe387({...event,starts}),describe387({...raid,starts}),externalDescription387({...raid,starts})]){
    assert.ok(value.includes('Server ')&&value.includes(zone)&&value.length<1000);
  }
}
assert.ok(text.includes('**Created by** Host (\x60raid.lead\x60)\n⚔️ **Raid**  ·  👥 20 places  ·  ⏱️ 4h'));
assert.ok(text.includes('🏔️ '+raid.details));
assert.ok(text.includes('/raid hub')&&text.endsWith('\nOlympus '+raid.mark));
assert.ok(!describe387({...raid,creator:''}).includes('Created by'));
const legacy='L'.repeat(12);
for(const details of ['x\n'.repeat(249)+'ok','a'.repeat(500),'⏳'.repeat(500)]){
  const full=describe387({...raid,mark:legacy,details});
  assert.ok(full.length<1000&&full.includes(details)&&full.endsWith('\nOlympus '+legacy));
}
const unsafe=describe387({...event,creator:'Player#12345',
  details:'Meet at the gate @everyone ＠here <@123456789012345678> <#123456789012345678>\n'+
    'https://bad.example/key BattleTag#12345 discord.gg/abc\n!verify sample\nBearer hide_this\nAPI key: private'});
assert.ok(unsafe.includes('Meet at the gate'));
assert.doesNotMatch(unsafe,/Created by|[@＠<>]|12345|discord\.gg|bad\.example|BattleTag|sample|hide_this|private/);
for(const host of ['raid-helper.xyz','raid-helper.dev']){
  const signupUrl='https://'+host+'/event/800000000000000123';
  const other=externalDescription387({...raid,signupUrl});
  assert.ok(other.includes('\n'+signupUrl+'\n')&&other.includes(url)&&!other.includes('\nOlympus '));
  assert.throws(()=>externalDescription387({...raid,signupUrl:signupUrl+'?token=private'}),/invalid_signup_url/);
}
assert.throws(()=>describe387({...event,mark:'@everyone'}),/invalid_native_mark/);
console.log('PASS: native community, raid, privacy, long details, legacy marker and external signup links.');
