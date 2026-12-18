import {raidHub222} from '../src/raid-hub222';
import {assertGuildAnswer219} from '../src/guild-commands219';
import {links389} from '../src/raid-linked-config389';
import {DISCORD_BOT_OWNER_225 as owner} from '../src/discord-command-owner225';
import {legacyPrefix392} from '../src/raid-legacy392';
import {privacySubjectKey} from '../src/privacy-serving-authority';

// Real signed browser sessions and Discord actor witnesses from the planner fixture.
export async function checkPending392(env,check,api,officerCookie,regularCookie,o,r){
 const db=env.DB,sql=(q,...args)=>db.prepare(q).bind(...args);
 const ids=['rW5OoYQFUuI77e8u_TOOFQ','wgDtefn8l4WV1-sFnCa7fA'];
 const [first,second]=ids.map(id=>links389[id]),previous=[{...first},{...second}];
 const at=Math.floor(Date.now()/1000),subject=await privacySubjectKey(env,r.id);
 const transfer=id=>'raid-tools343:transfer:'+id,key=id=>legacyPrefix392+id+':'+subject;
 const fixture=mode=>fetch('https://discord.com/__fixture/import343',{method:'POST',
   body:JSON.stringify(mode?{mode,thread:first.signup,second:second.signup,startTime:first.starts,userId:r.id}:null)});
 const read=(cookie=regularCookie,suffix='')=>api(cookie,'/raid-planner/tools?view=pending'+suffix,null,'GET',env);
 const hub=async(a,custom_id)=>{
   const answer=await raidHub222(env,a,{guild_id:a.guild,member:{user:{id:a.id}},
     ...custom_id?{type:3,data:{custom_id,component_type:2}}:{type:2,data:{name:'raid',options:[{type:1,name:'hub'}]}}});
   assertGuildAnswer219(answer);return answer;
 };
 const actions=v=>v.components.flatMap(row=>row.components).filter(c=>c.label?.startsWith('Review RSVP '));
 const replies=async()=>JSON.stringify((await sql('SELECT * FROM community_event_signups WHERE event_id IN (?,?)',...ids).all()).results);
 try{
   for(const [n,id] of ids.entries()){
     const pair=links389[id],starts=at+(n+1)*86400,ends=starts+14400,retain=ends+86400,nonce='z'.repeat(22);
     Object.assign(pair,{starts,ends});
     const choice=n?'healer':'ranged';
     await db.batch([
       sql("INSERT INTO community_events(id,op_id,title,details,starts_at,duration_min,ends_at,created_by,created_at,updated_at,retain_until) VALUES(?1,?1,?2,'',?3,240,?4,?5,unixepoch(),unixepoch(),?6)",
         id,n?'Second test raid':'First test raid',starts,ends,owner,retain),
       sql('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())',transfer(id),JSON.stringify({data:pair.signup,starts,nonce,retain})),
       sql('INSERT INTO site_settings(key,value,updated_at) VALUES(?,?,unixepoch())',key(id),JSON.stringify({latest:choice,origin:choice,
         nonce,source:pair.signup,starts,position:1,entered:at,retain,plan:'protected',version:'a'.repeat(16)}))
     ]);
   }
   await fixture('ok');
   const empty=await replies(),personal=await read(),other=await read(officerCookie);
   const view=personal.data,expected=['ranged','healer'];
   check('Home and planner receive only the current viewer’s two open replies, with no roster or transfer tokens',
     personal.status===200&&view.account===r.id&&view.viewer&&view.pending.length===2&&view.pending.every((x,i)=>
       x.id===ids[i]&&x.choice===expected[i]&&x.revision===1&&x.startsAt===links389[x.id].starts&&
       Object.keys(x).sort().join(',')==='choice,id,revision,startsAt,title')&&
     other.status===200&&!other.data.pending.length&&other.data.viewer!==view.viewer&&
     (await read(regularCookie,'&account='+o.id)).status===400&&!(await read('')).data.pending,personal.status);
   const home=await hub(r),controls=actions(home);
   check('Both private reviews fit beside calendar tools, and the organizer sees no member prompt',
     controls.length===2&&home.content.includes('First test raid · ranged')&&home.content.includes('Second test raid · healer')&&
     home.components.flatMap(row=>row.components).some(c=>c.label==='Set my character name')&&!actions(await hub(o)).length);
   const firstButton=controls[0].custom_id,review=await hub(r,firstButton);
   let held=false;
   try{await hub(o,firstButton);}catch{held=true;}
   const body={event:ids[0],revision:1,action:'operation343',tool:'transfer',value:'view',fields:{},viewer:view.viewer};
   const preview=await api(regularCookie,'/raid-planning',body,'POST',env);
   check('The existing private review prompts for confirmation without adding an RSVP or permitting another actor',
     held&&JSON.stringify(review).includes('Confirm my ranged RSVP')&&preview.status===200&&
     preview.data.actions.some(b=>b.label==='Confirm my ranged RSVP')&&
     (await api(officerCookie,'/raid-planning',body,'POST',env)).status===403&&await replies()===empty);
   for(const [mode,want] of [['denied',[]],['locked',[ids[0]]],['archived',[ids[1]]]]){
     await fixture(mode);
     const received=(await read()).data.pending;
     check('Forum access and exact thread state apply independently to both private surfaces · '+mode,
       received.map(x=>x.id).join()===want.join()&&actions(await hub(r)).length===want.length);
   }
   await fixture('ok');
   await sql("INSERT INTO community_event_signups(event_id,discord_id,status,rsvp_starts_at,updated_at,write_nonce) VALUES(?,?,'no',?,unixepoch(),?)",
     ids[0],r.id,first.starts,'w'.repeat(22)).run();
   const withdrawn=await replies();
   await sql('UPDATE site_settings SET updated_at=unixepoch()-1201 WHERE key=?',key(ids[1])).run();
   check('A withdrawal and an expired source snapshot suppress both reminders without changing the withdrawal',
     !(await read()).data.pending.length&&!actions(await hub(r)).length&&await replies()===withdrawn);
 }finally{
   await fixture(null);
   for(const [i,id] of ids.entries()){
     Object.assign(links389[id],previous[i]);
     await db.batch([sql('DELETE FROM site_settings WHERE key IN (?,?)',key(id),transfer(id)),
       sql('DELETE FROM community_events WHERE id=?',id)]);
   }
 }
}
