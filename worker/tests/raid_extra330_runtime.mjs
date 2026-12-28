import {captureGuildActor219} from '../src/guild-command-authority219';
import {extraRaidButton330,extraRaidModal330,extraRaidHub330} from '../src/raid-extra330';
import {assertGuildAnswer219} from '../src/guild-commands219';

// The team member is the server organizer. The team leader is an ordinary guild attendee.
export async function checkExtraRaid330(env,check,organizer,member){
 const at=Math.floor(Date.now()/1000),actor=id=>captureGuildActor219(env,{guild_id:env.GUILD_ID,member:{user:{id}}},at,at);
 const [m,l]=await Promise.all([actor(member),actor(organizer)]);
 const id=(view,label)=>view.components.flatMap(r=>r.components).find(c=>c.label===label)?.custom_id;
 const click=async(a,custom_id)=>{const v=await extraRaidHub330(env,a,{type:3,data:{custom_id,component_type:2}});assertGuildAnswer219(v);return v;};
 const modal=(a,custom_id)=>extraRaidModal330({type:3,data:{custom_id,component_type:2}},a).data.custom_id;
 const submit=async(a,custom_id,fields,interaction='800000000000000985')=>{
  const result=await extraRaidHub330(env,a,{id:interaction,type:5,data:{custom_id,
   components:Object.entries(fields).map(([name,value])=>({type:1,components:[{type:4,custom_id:name,value}]}))}});
  assertGuildAnswer219(result);return result;
 };
 const refuses=async(fn)=>{try{await fn();return false;}catch{return true;}};
 check('ordinary verified participants cannot open or save organizer templates',await refuses(()=>click(m,extraRaidButton330(m).custom_id)));
 const home=await click(l,extraRaidButton330(l).custom_id),slot=await click(l,id(home,'Progression'));
 const edit=modal(l,id(slot,'Configure template…')),settings={minutes:'130',capacity:'12',tank:'2',healer:'3',damage:'7'};
 check('sum of native signup role targets cannot exceed signup capacity',await refuses(()=>submit(l,edit,{...settings,capacity:'1'})));
 const saved=await submit(l,edit,settings);
 check('only one organizer can overwrite a reviewed template revision',await refuses(()=>submit(l,edit,{...settings,minutes:'200'})));
 const schedule=modal(l,id(saved,'Schedule from template…')),fields={title:'Organized from template',starts:new Date((at+86000)*1000).toISOString().replace('.000Z','Z'),details:'Meet outside.'};
 const first=await submit(l,schedule,fields),replay=await submit(l,schedule,fields);
 const event=first.content.split(' · ').at(-1);
 const record=await env.DB.prepare('SELECT capacity,duration_min,role_targets FROM community_events WHERE id=?').bind(event).first();
 check('native signup template schedules exactly once, persists composition in the original event ledger and replays the same native submission',
  replay.content===first.content&&record?.capacity===12&&record.duration_min===130&&JSON.parse(record.role_targets).damage===7);
 const copy=modal(l,id(home,'Copy raid setup…')),preview=await submit(l,copy,{event});
 const created=await submit(l,modal(l,id(preview,'Schedule with this setup…')),{...fields,title:'Copied guild setup'},'800000000000000986');
 const other=created.content.split(' · ').at(-1),counts=await env.DB.prepare(`SELECT COUNT(*) n FROM community_event_signups WHERE event_id=?`).bind(other).first();
 check('guild event copy previews current settings and creates a fresh empty roster',preview.content.includes('2 tanks')&&counts?.n===0&&other!==event);
 const stale=await click(l,id(home,'Farm')),form=modal(l,id(stale,'Configure template…'));
 check('native controls are bound to the original actor',await refuses(()=>submit(m,form,settings)));
 const stats=await click(l,id(home,'Attendance totals'));
 check('organizer statistics are aggregated without member IDs or names',stats.content.includes('retained guild events')&&!stats.content.includes(member)&&!stats.content.includes(organizer));
 const raw=await env.DB.prepare("SELECT value FROM site_settings WHERE key LIKE 'raid-signup-template330:%'").first();
 check('persistent guild templates contain only numeric signup settings and revision',!raw.value.includes(member)&&!raw.value.includes(organizer)&&!raw.value.includes(fields.title));
 await env.DB.batch([event,other].map(key=>env.DB.prepare("DELETE FROM site_settings WHERE key='raid-forum342:'||?").bind(key)));
}
