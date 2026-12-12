import {raidHub222,raidModal222} from '../src/raid-hub222.ts';
import {assertGuildAnswer219} from '../src/guild-commands219.ts';
import {ASMONGOLD_ID,OLYMPUS_FOREVER_ID} from '../src/forever-discord.ts';
import {calculateRaidTool341} from '../public/static/raid-utilities341.js';

export async function checkPrivateTools341(env,check,officer,member,empty) {
  const now=()=>Math.floor(Date.now()/1000);
  const home=await raidHub222(env,member,{type:2,guild_id:OLYMPUS_FOREVER_ID,data:{name:'raid',options:[{type:1,name:'hub'}]}});
  assertGuildAnswer219(home);
  const tools=answer=>answer.components.flatMap(row=>row.components).filter(b=>b.custom_id?.includes(':u337:tool:'));
  check('Forever private hub has timestamp, countdown and free dice tools for organizers and members',tools(empty).length===3&&tools(home).length===3);
  const click=id=>({type:3,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:id,component_type:2}});
  const open=key=>raidModal222(click(tools(home).find(c=>c.custom_id.endsWith(':'+key)).custom_id),member);
  const modal=key=>{
    const v=open(key);
    if(v.type!==9||v.data.custom_id.length>100||v.data.title.length>45||v.data.components.some(r=>r.components[0].label.length>45))throw Error('Invalid tool modal.');
    return v.data;
  };
  const data=(form,inputs)=>({type:5,guild_id:OLYMPUS_FOREVER_ID,data:{custom_id:form.custom_id,
    components:form.components.map(row=>({type:1,components:row.components.map(f=>({type:4,custom_id:f.custom_id,value:inputs[f.custom_id]}))}))}});
  const submit=async(key,inputs)=>{
    const result=await raidHub222(env,member,data(modal(key),inputs));
    assertGuildAnswer219(result);
    return result.content;
  };
  const denied=async f=>{try{await f();return false;}catch{return true;}};
  const input={date:'2028-02-29',time:'00:15',offset:'+05:45'};
  const stamp=await submit('stamp',input),expected=Date.UTC(2028,1,28,18,30)/1000;
  check('Leap day with quarter-hour offset converts across midnight to shareable absolute and relative times',
    stamp.includes('<t:'+expected+':F>')&&stamp.includes('<t:'+expected+':R>')&&stamp.includes('`<t:'));
  check('Impossible dates, ambiguous offsets, invalid minutes and rollover midnight are refused',
    await denied(()=>submit('stamp',{...input,date:'2027-02-29'}))&&await denied(()=>submit('stamp',{...input,offset:'CST'}))
    &&await denied(()=>submit('stamp',{...input,offset:'+14:01'}))&&await denied(()=>submit('stamp',{...input,time:'24:00'})));
  const before=now(),timer=await submit('timer',{duration:'1h 15m 30s'}),end=Number(/<t:(\d+):R>/.exec(timer)?.[1]);
  check('Private timer resolves once to Discord time, with a one-second minimum and a seven-day maximum',
    end>=before+4530&&end<=now()+4530&&timer.includes('No message will be sent')&&
    (await submit('timer',{duration:'1s'})).includes(':R>')&&(await submit('timer',{duration:'168h'})).includes(':R>')&&
    await denied(()=>submit('timer',{duration:'168h1s'}))&&await denied(()=>submit('timer',{duration:'0m'}))&&await denied(()=>submit('timer',{duration:'-5s'})));
  const free=await submit('dice',{count:'20',sides:'1000000'});
  const values=free.split('\n')[1].split(' + ').map(Number);
  check('Private dice are bounded independent draws, separate from recorded event rolls',values.length===20&&values.every(v=>v>=1&&v<=1000000)&&
    free.includes('· '+values.reduce((a,b)=>a+b,0)+' total')&&await denied(()=>submit('dice',{count:'21',sides:'6'}))&&
    await denied(()=>submit('dice',{count:'2',sides:'1'}))&&await denied(()=>submit('dice',{count:'1',sides:'1000001'})));
  const draw=random=>calculateRaidTool341('dice',{count:'2',sides:'6'},now(),random);
  check('Incomplete random buckets are redrawn and exhausted randomness fails closed',
    draw({getRandomValues:words=>words.set([4294967295,4294967292,5,0])}).values.join(',')==='6,1'&&
    await denied(()=>draw({getRandomValues:words=>words.fill(4294967295)})));
  const manual=data(modal('dice'),{count:'1',sides:'6'}),key=tools(home)[0].custom_id;
  const altered=custom_id=>({...manual,data:{...manual.data,custom_id}});
  check('Private controls cannot be replayed by another member, on another server or after expiry',
    await denied(()=>raidModal222(click(key),officer))&&await denied(()=>raidHub222(env,officer,manual))&&
    await denied(()=>raidHub222(env,member,{...manual,guild_id:ASMONGOLD_ID}))&&
    await denied(()=>raidHub222(env,member,altered(manual.data.custom_id.replace(String(member.deadline),String(now()-1)))))&&
    await denied(()=>raidHub222(env,member,altered(key))));
  manual.data.components[1]=manual.data.components[0];
  check('Duplicate form fields cannot trigger a roll',await denied(()=>raidHub222(env,member,manual)));
}
