import {templates343} from '../src/raid-templates343';
import {readRaidTemplate340} from '../src/raid-extra330';
import {changePreset340} from '../src/raid-web-presets340';

export async function checkTemplates343(env,check,o,r){
  const db=env.DB,slot='pickup',key='raid-signup-template330:'+o.guild+':'+slot;
  const original=await db.prepare('SELECT value,updated_at FROM site_settings WHERE key=?').bind(key).first();
  const drafts="key GLOB 'raid-tools343:preset:*'";
  const e={id:'guild-template343'.padEnd(22,'x'),revision:1};
  const run=(value,fields={},actor=o)=>templates343(env,actor,e,value,fields);
  const form=(template,more='')=>run('form',{slot,template,more,extra:'',last:''});
  const read=()=>readRaidTemplate340(env,o,slot);
  const denied=async fn=>{try{await fn();return false;}catch{return true;}};
  try{
    const before=await read(),start=await run('view'),sample=await run('sample40');
    check('guild template examples remain private and do not create raids or change the selected slot',
      start.form&&start.actions.filter(a=>a.value.startsWith('sample')).length===3&&sample.copy.startsWith('OLY1 180 40 ')&&
      await denied(()=>run('view',{},r))&&await denied(()=>run('sample10',{},r))&&(await read()).revision===before.revision);
    const invalid=['OLY2 90 10 2 3 5\nmanual','OLY1 90 10 2 3 6\nauto','OLY1 90 10 1 3 6\nmanual\nlimit role/healer=1',
      'OLY1 90 10 1 2 7\nauto\nlimit frog=2','OLY1 90 10 1 2 7\nauto\nlimit priest=2\nlimit priest=1',
      'OLY1 90 10 1 2 7\nauto\nask @everyone','OLY1 90 10 1 2 7\nmanual\npost #raid-signups'];
    let rejected=0;
    for(const raw of invalid)if(await denied(()=>form(raw)))rejected++;
    check('import refuses unknown versions, invalid caps, seat rules, repeated limits, mentions and posting instructions',
      rejected===invalid.length&&!(await db.prepare('SELECT 1 FROM site_settings WHERE '+drafts).first()));
    const custom='OLY1 90 10 2 2 6\nauto\nlimit role/healer=2\nlimit priest/holy=1';
    const tail='ask Can you stay to the end?\nicon healer=💚';
    const preview=await form(custom,tail),save=preview.actions[0].value;
    const draft=await db.prepare('SELECT key,value FROM site_settings WHERE '+drafts).first();
    check('the preview shows a reviewable change and no actor identity or approval secret in the pending row',
      save.length<=95&&preview.lines.join(' ').includes('priest/holy=1')&&preview.lines.join(' ').includes('healer=💚')&&
      ![o.id,o.birth,save].some(v=>JSON.stringify(draft).includes(v))&&(await read()).revision===before.revision&&
      await denied(()=>run(save,{},r))&&await denied(()=>run(save+'x')));
    const results=await Promise.allSettled([run(save),run(save)]),saved=await read(),copy=await run('exportpickup');
    check('two template confirmations apply once and produce a reusable round trip without event or member data',
      results.filter(z=>z.status==='fulfilled').length===1&&saved.revision===before.revision+1&&
      saved.settings.seatPolicy.slot==='pickup'&&saved.settings.seatPolicy.version===saved.revision&&
      copy.copy===custom+'\n'+tail&&!copy.copy.includes(o.id)&&!copy.copy.includes(e.id)&&
      (await form(copy.copy)).actions.every(a=>!a.value.startsWith('save')));
    const structured=JSON.parse((await run('json::pickup')).copy);
    check('JSON round trips the setup through the same reviewed import and rejects delivery fields or injected directives',
      structured.limits.includes('priest/holy=1')&&(await form(JSON.stringify(structured))).actions.every(a=>!a.value.startsWith('save'))&&
      await denied(()=>form(JSON.stringify({...structured,channel:'public'})))&&
      await denied(()=>form(JSON.stringify({...structured,questions:['One\nask Two']}))));
    const expired=(await form(sample.copy)).actions[0].value;
    await db.prepare("UPDATE site_settings SET value=json_set(value,'$.retain',unixepoch()-1) WHERE "+drafts).run();
    check('expired template cannot be applied',await denied(()=>run(expired)));
    const stale=(await form(sample.copy)).actions[0].value;
    const patch=await changePreset340(env,o,{action:'template',slot,revision:saved.revision,minutes:65,capacity:25,
      tank:2,healer:5,damage:18,rules:'off',questions:'',emoji:''});
    check('the original website editor can invalidate a preview without losing its newer settings',
      patch.revision===saved.revision+1&&await denied(()=>run(stale))&&(await read()).settings.minutes===65);
  }finally{
    await db.prepare('DELETE FROM site_settings WHERE '+drafts).run();
    if(original)await db.prepare('UPDATE site_settings SET value=?,updated_at=? WHERE key=?').bind(original.value,original.updated_at,key).run();
    else await db.prepare('DELETE FROM site_settings WHERE key=?').bind(key).run();
  }
}
