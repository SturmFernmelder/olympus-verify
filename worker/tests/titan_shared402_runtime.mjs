// Exercise the actual site route and D1 revision check with two simultaneous
// clients. The test leaves the parent's participant and attendance unchanged.
export async function checkLineups402({poll,check,sql,current,memberCookie,officerCookie,verify,owner}) {
  const {viewer,shared:{roster,lineups},responses:[person]}=current;
  const read={mode:'listLineups',viewer};
  const list=async()=> (await poll(read)).data;
  const find=async()=> (await list()).lineups.find(d=>d.key===key);
  check('invited planner starts with no drafts',lineups.length===0&&roster.length===64&&(await list()).roster===roster);
  const clock=new Intl.DateTimeFormat('en-US',{hourCycle:'h23',hour:'2-digit',weekday:'short',timeZone:person.zone});
  let start=Math.ceil(Date.now()/900000)*900;
  for(let k=0;k<672;k++,start+=900){
    const parts=clock.formatToParts(start*1000),part=t=>parts.find(v=>v.type===t)?.value;
    const i=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].indexOf(part('weekday'))*24+Number(part('hour'));
    if(person.hours[i]==='1'&&person.hours[(i+1)%168]==='1')break;
  }
  const key='20/'+start+'/1',pid=person.sharedId;
  const doc=(place=0)=>({targets:{tank:2,healer:4,melee:7,ranged:7},slots:Array.from({length:20},(_,i)=>i===place?[pid,'healer']:null),replacements:[]});
  const save={mode:'saveLineup',viewer,key,roster,revision:null,draft:doc()};
  for(const cookie of [officerCookie,memberCookie]){
    check('a non-invited site account cannot list or change shared lineups',
      (await poll(read,cookie)).status===403&&(await poll(save,cookie)).status===403);
  }
  check('each save requires current identity, invited account and a matching poll',
    (await poll({...save,viewer:'wrong'})).status===403 && (await poll({...save,roster:'stale'})).status===409 &&
    (await poll({...save,key:'40/'+start+'/2',draft:null})).status===400);
  for(const [label,delta] of [
    ['unknown role',{slots:[[pid,'admin'],...doc().slots.slice(1)]}],
    ['unavailable role',{slots:[[pid,'ranged'],...doc().slots.slice(1)]}],
    ['wrong size',{slots:[]}],['other identity',{slots:[[person.id,'healer'],...doc().slots.slice(1)]}],
    ['duplicate member',{slots:[[pid,'tank'],...doc(1).slots.slice(1)]}],
    ['private field',{name:person.name}],['combined keys',{targets:{'healer,melee,ranged,tank':20}}],['wrong totals',{targets:{...doc().targets,melee:12}}],
    ['unknown replacement',{replacements:[[pid,'unknown',1]]}]
  ])check('draft rejects '+label,(await poll({...save,draft:{...doc(),...delta}})).status===400);
  const full='raid-tools343:titan402:'+key;
  try{
    const [a,b]=await Promise.all([poll(save),poll({...save,draft:doc(1)})]);
    const winner=a.status===200?a:b,first=await find();
    check('competing creates have exactly one winner and a durable seat',
      [a.status,b.status].sort().join()==='200,409'&&first?.revision===winner.data.revision&&
      first.draft.slots[a.status===200?0:1][0]===pid,[a.status,b.status]);
    const row=await sql('SELECT * FROM site_settings WHERE key=?',full).first();
    check('shared document contains no names, Discord IDs, notes or private account reference',
      row.updated_by===null&&JSON.parse(row.value).retain-row.updated_at===35*86400&&
      [person.id,person.name,person.zone,person.notes,owner].every(v=>!row.value.includes(v)));
    const edit={...save,revision:first.revision,draft:doc(5)};
    await verify(false);
    check('a changed character link invalidates the open planning snapshot',(await poll(edit)).status===409);
    await verify(true);
    const ok=await poll(edit),next=await find();
    check('fresh revision updates the original lineup and is returned across page sessions',
      ok.status===200&&next.revision!==first.revision&&next.draft.slots[5][0]===pid&&
      (await poll()).data.shared.lineups[0].revision===next.revision);
    check('stale overwrites and deletes fail without losing the newer seat',
      (await poll(edit)).status===409&&(await poll({...edit,draft:null})).status===409&&(await find()).revision===next.revision);
    const removed=await poll({...edit,revision:next.revision,draft:null});
    check('forget leaves only an expiring guard against stale clients',
      removed.status===200&&(await find()).draft===null&&(await poll(save)).status===409&&
      (await poll({...edit,revision:next.revision})).status===409);
    const recreated=await poll({...save,revision:removed.data.revision});
    await sql("UPDATE site_settings SET value=json_set(value,'$.retain',unixepoch()) WHERE key=?",full).run();
    check('an expired lineup is unavailable and stale revisions never create it again',recreated.status===200&&
      !(await find())&&(await poll({...edit,revision:recreated.data.revision})).status===409);
  }finally{
    await sql("DELETE FROM site_settings WHERE key=?",full).run();
    await verify(true);
  }
}
