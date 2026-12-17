'use strict';
// Pure presentation and provider readback. The application signs the exact
// fields separately, so a syntactically valid name still needs a digest match.
const assert=require('node:assert/strict');
const {rosterFields382:render,readRosterFields382:read}=require('../src/raid-roster-view382.ts');
const size=fields=>fields.reduce((n,f)=>n+f.name.length+f.value.length,0);
const lines=fields=>fields.slice(1).flatMap(f=>f.value.split('\n')).filter(s=>!/^\d+ private$/.test(s));
const seat=(name,role='tank',state='confirmed',cls='warrior',party=null)=>({name,role,cls,party,state});
const icons={mage:'<:Mage_Icon:123456789012345678>',warrior:'<a:Warrior_Icon:123456789012345679>'};
let checks=0;
function card(rows,budget=5200,map={}){
  const fields=render(rows,budget,map);
  assert.ok(size(fields)<=Math.min(budget,6000)&&fields.length<=25);
  assert.ok(fields.every((f,i)=>f.inline===(i>0)&&f.name.length>0&&f.name.length<=256&&
    f.value.length>0&&f.value.length<=1024&&!/\p{Surrogate}/u.test(f.value)));
  if(fields.length){
    assert.deepEqual(read(fields,budget),fields);
    assert.equal(read(fields,size(fields)-1),null);
    const provider=fields.map((f,i)=>({id:i,value:f.value,...(i?{inline:true}:{}),name:f.name}));
    assert.equal(JSON.stringify(read(provider)),JSON.stringify(fields));
  }
  checks++;
  return fields;
}

const empty=card([]);
assert.match(empty[0].name,/0$/);
assert.match(empty[0].value,/Choose a signup option.*Seat offers are separate/);
const invisible=seat(null,'ranged','confirmed','mage',20);
assert.deepEqual(card([invisible],5200,icons),card([seat(null,'ranged','waitlist','priest',7)]));
assert.deepEqual(card([invisible,invisible]),[
  {name:'Signups · 2',value:'2 private\n/raid hub → choose this date → Hide me from card',inline:false},
  {name:'🏹 Ranged · 2',value:'2 private',inline:true}
]);
const legacy=card([invisible,invisible]);
legacy[0].value='2 private\n/raid hub → choose this date → Show me on card';
assert.deepEqual(read(legacy),legacy);
assert.equal(read([{...legacy[0],value:legacy[0].value+'!'},legacy[1]]),null);
assert.deepEqual(card([invisible,seat(null,'tank')]).slice(1),[
  {name:'🛡️ Tank · 1',value:'1 private',inline:true},
  {name:'🏹 Ranged · 1',value:'1 private',inline:true}
]);
const mixed=[seat('Frost Flower','ranged','tentative','mage'),seat('Ñò Life','tank','confirmed','warrior',20),
  seat('Kerrie','melee','available','rogue',2),invisible,seat('Taika','healer','offered','priest',1),
  seat('枝葉','damage','waitlist','druid',3)];
const result=card(mixed,5200,icons);
assert.deepEqual(result[4],{name:'🏹 Ranged · 2',value:'? '+icons.mage+' Frost Flower · Mage\n1 private',inline:true});
assert.deepEqual(result.slice(1).map(f=>f.name.split(' · ')[0]),['🛡️ Tank','💚 Healer','🗡️ Melee','🏹 Ranged','⚔️ Flexible / Damage']);
assert.match(result[0].value,/✓ Confirmed.*◇ Offered.*○ Available.*\? Tentative.*◷ Waitlist\n1 private/);
assert.deepEqual(lines(result),[
  '✓ '+icons.warrior+' Ñò Life · War · G20','◇ ✨ Taika · Priest','○ 🥷 Kerrie · Rogue','? '+icons.mage+' Frost Flower · Mage','◷ 🐾 枝葉 · Druid'
]);
const dirty=[seat('https://evil.example'),seat('<@123456789012345678>'),seat('discord.gg/test'),seat('123456789012345678'),
  seat('~~<@&123456789012345678>~~'),seat('@everyone'),seat('**Name**\n\u202e~~Here~~'),seat('💠'),seat('Test@here')];
const safe=card(dirty,5200,{warrior:'<:x:123456789012345678>\n@here'});
assert.deepEqual(lines(safe),['✓ 🪓 Name Here · War']);
assert.match(safe[0].value,/8 private/);
assert.deepEqual(lines(card([
  {...seat('Ñò Life <OLYMPUS PRIME>'),globalName:'Unused Backup',username:'unused.name'},
  {...seat('<@123456789012345678>'),globalName:'Second <MY GUILD>',username:'unused.name'},
  {...seat('@everyone'),globalName:'💠',username:'third.name'},
  {...seat(null),globalName:'Hidden',username:'hidden'},
  {...seat('https://example.test'),globalName:'@here',username:'123456789012345678'},
])),['✓ 🪓 Ñò Life · War','✓ 🪓 Second · War','✓ 🪓 third name · War']);
assert.deepEqual(lines(card([seat('Góld',null,'confirmed','unknown',21),seat('Sílver',null,'confirmed',null,-1)])),
  ['✓ Góld','✓ Sílver']);
for(const role of ['bench','tentative',null]){
  const choice=card([seat('Undecided',role,'tentative',null),seat(null,role,'waitlist','mage',3),seat('Bow','damage','available',null)]);
  assert.deepEqual(choice.slice(1),[
    {name:'⚔️ Flexible / Damage · 1',value:'○ Bow',inline:true},
    {name:'◌ Other / Undecided · 2',value:'? Undecided\n1 private',inline:true}
  ]);
}

// A 40-player raid preserves the complete label, class and party even with
// custom glyphs and a single heavily populated role spanning multiple fields.
const full=Array.from({length:40},(_,i)=>seat(('Player '+i).padEnd(32,'á'),'ranged','confirmed','mage',Math.floor(i/5)+1));
const names=card(full,5000,icons);
assert.deepEqual(lines(names),full.map(p=>'✓ '+icons.mage+' '+p.name+' · Mage · G'+p.party));
assert.ok(names.some(f=>f.name.endsWith('continued')));
assert.deepEqual(lines(card(full,2350,icons)),full.map(p=>'✓ ❄️ '+p.name+' · Mage · G'+p.party));
assert.deepEqual(card(full,size(names),icons),names);
const large=Array.from({length:500},(_,i)=>i%10===0?invisible:seat('Name '+i+'𠀀'.repeat(35),['tank','healer','ranged'][i%3],'confirmed','warrior',1));
for(const budget of [128,180,256,384,512,768,1000,1536,2500,4000,6000,100000]){
  const fields=card(large,budget,icons);
  assert.equal(fields[0].name,'Signups · 500');
  assert.match(fields[0].value,/50 private/);
  assert.equal(Number(/(\d+) more/.exec(fields[0].value)[1])+50+lines(fields).length,500);
  if(budget>=384)assert.ok(['Tank','Healer','Ranged'].every(role=>fields.some(f=>f.name.includes(role))));
}
const tiny=card(Array.from({length:700},()=>seat('A','melee','available',null)),6000);
assert.equal(tiny.length,25);
assert.equal(Number(/(\d+) more/.exec(tiny[0].value)[1])+lines(tiny).length,700);
for(const budget of [0,1,-4,NaN,Infinity])assert.deepEqual(render(mixed,budget),[]);
for(const raw of [undefined,null,{},[],[{}],['bad'],Array(26).fill(result[0]),result.slice(0,-1)])assert.equal(read(raw),null);
for(const edit of [
  f=>f[0].inline=true,f=>delete f[1].inline,f=>f[1].inline=1,f=>f[1].id='1',f=>f[1].extra='private',
  f=>f[1].name='Unknown',f=>f[1].name='🛡️ Tank · 2',f=>f[1].value='x'.repeat(1025),f=>f[0].name='Signups · 5',
  f=>f[0].value+=' extra',f=>f[0].value=f[0].value.replace('1 private','9 private'),f=>f.reverse(),
  f=>f[1].value='✓ [Bad](https://evil.example)',f=>f[1].value='✓ @everyone',f=>f[1].value='✓ <:x:0> Evil',
  f=>f[1].value='✓ <@123456789012345678>',f=>f[1].value='✓ Name\n',f=>f[1].value='? Mage · G1',
  f=>f[1].value='✓ Name · G21',f=>f[1].value='✓ Name · G0',f=>f[1].value='✓ 🔨 Name\n@here',
  f=>f[1].value='✓ 🪓 Name · Mage',f=>f[1].value='✓ 🪓 Name',f=>f[1].value='✓ Name · War',
  f=>f[4].value='2 private',f=>f[4].value+=' · G2',f=>f[4].value+='\n1 private'
]){
  const malformed=structuredClone(result);
  edit(malformed);
  assert.equal(read(malformed),null,String(edit));
  checks++;
}
console.log('Public raid roster presentation and readback passed ('+checks+' cases).');
