// Real page, private synthetic raid data and GET-only fixtures. The D1 suite owns server authorization.
export async function checkAttendance399(root,check,until) {
  const {default:{S,community,signupsPanel}} = await import('/fixture-event-ui.js');
  const app = document.createElement('div'), original = location.href, before = window.fetch;
  app.id='app';
  root.replaceChildren(app);
  const initial = {user:S.user, signedIn:S.signedIn, community:S.community, denied:S.denied};
  const user = {id:'fixture-lead'};
  const context = {subject:{discordId:user.id},features:{events:true,attendance:true},
    capabilities:{applicantWrite:true,armyRead:true,confirmedGuildData:true}};
  const overview = '#/community/raid-attendance', api = '/api/community/attendance/overview';
  const links = () => app.querySelectorAll('a[href="'+overview+'"]');
  const control = label => app.querySelector('[aria-label="'+label+'"]');
  const type = (el,value) => {el.value=value;el.dispatchEvent(new Event(el.type==='search'?'input':'change'));};
  const go = sub => {
    app.replaceChildren();
    history.replaceState(null,'','#/community/'+sub);
    return community(app,[sub]);
  };
  const raids = ['A','B','C'].map((c,i)=>({id:c.repeat(22),title:['Hyjal','Onyxia','Barrow'][i]+' <em>raid</em>',
    startsAt:'2026-12-1'+i+'T02:00:00Z'}));
  const row = (i,ref,displayName,state,noShow=false) => ({eventId:raids[i].id,ref,displayName,state,noShow});
  const name = 'Ñò <b>player</b>';
  const first = {raids:raids.slice(0,2),entries:[row(0,'private-ref1',name,'absent',true),row(0,'private-ref2',name,'absent'),
    row(1,'private-ref2',name,'excused')],nextCursor:'page+2'};
  const last = {raids,entries:[row(1,'private-ref1',name,'absent',true),row(2,'private-ref1',name,'present'),
    row(2,'private-ref3','Y'.repeat(80),null),row(2,'private-ref4','Archer','unknown')],nextCursor:null};
  let authorized = true, next = ()=>Response.json(last), writes = 0;
  const requests=[];
  try {
    Object.assign(S,{signedIn:true,user,community:context,denied:false});
    window.fetch = async(url,init)=>{
      if (!String(url).startsWith('/api/')) return before(url,init);
      if (init?.method!=='GET') {writes++;throw Error('Unexpected write');}
      if (url==='/api/community/context') return Response.json(context);
      if (url==='/api/community/raid-schedule?access=1') return Response.json({canReviewAttendance:authorized});
      if (url.startsWith('/api/community/events?')) return Response.json({events:[],nextCursor:null});
      if (url==='/api/community/attendance/me') return Response.json({entries:[],nextCursor:null});
      if (url===api || url===api+'?cursor=page%2B2') {
        requests.push(url);
        if (!authorized) return Response.json({error:'not_organizer'},{status:403});
        return url===api ? Response.json(first) : next();
      }
      return Response.json({error:'not_organizer'},{status:403});
    };
    for (const sub of ['calendar','raid-planner']) {
      await go(sub);
      await until(()=>links().length===1);
      check(sub+' links leaders directly to attendance',links()[0].getBoundingClientRect().width>0);
    }
    await go('raid-attendance');
    const records = () => [...app.querySelectorAll('.history399-list details')];
    const fits = () => [...app.querySelectorAll('.history399, .history399-list, .history399 details, .history399 summary')].every(el=>el.scrollWidth<=el.clientWidth+1);
    check('complete leader overview separates equal names, excused and ordinary absences from explicit no-shows',
      requests.length===2 && [...app.querySelectorAll('.history399 .rp-stats strong')].map(s=>s.textContent).join()==='3,4,1,2,1' &&
      records().length===4 && records()[0].textContent.includes('2 no-shows') && !app.innerHTML.includes('private-ref') && fits());
    type(control('Filter raid history'),'repeat');
    records()[0].querySelector('summary').click();
    await until(()=>records()[0].querySelector('ul'));
    check('repeat record opens both dates plus presence, with safe names and dated correction links',
      records().length===1 && records()[0].querySelectorAll('li').length===3 &&
      records()[0].textContent.includes('CST') && !records()[0].querySelector('em,b') &&
      records()[0].querySelector('a').hash==='#/community/calendar/'+raids[2].id+'/attendance' && fits());
    type(control('Filter raid history'),'all');
    type(control('Search raid history'),'no');
    check('local search folds accents without sending names',records().length===2 && requests.length===2);
    type(control('Search raid history'),'');
    type(control('Sort raid history'),'name');
    check('sorting by player and unrecorded names fit on screen',records()[0].textContent.includes('Archer') && fits());
    type(control('Group attendance by'),'raid');
    type(control('Filter raid history'),'open');
    records()[0].querySelector('summary').click();
    await until(()=>records()[0].querySelector('ul'));
    check('a date with unrecorded attendance shows named records and a route to the recorder',
      records().length===1 && records()[0].textContent.includes('Barrow') && records()[0].textContent.includes('Unrecorded') &&
      records()[0].textContent.includes('Repeat no-show') && records()[0].querySelector('a').hash.endsWith('/attendance') && fits());
    const practice = () => [...app.querySelectorAll('button')].find(el=>el.textContent==='Practice repeat no-show warning');
    check('ordinary leaders do not see a practice raid',!practice());
    context.capabilities.communityStaff=true;
    first.practice={displayName:'Fernmelder',character:'Fern Melder',raidRole:'healer',repeatNoShows:2};
    await go('raid-attendance');
    check('a partial response cannot enable practice',!practice());
    next=()=>Response.json({...last,practice:first.practice});
    await go('raid-attendance');
    const count=requests.length;
    practice().click();
    const privateTable=app.querySelector('.rp-signups'), sample=privateTable.querySelector('.repeat399');
    const select=privateTable.querySelector('[aria-label="Roster decision"]'), save=privateTable.querySelector('.rp-decide button');
    check('the owner sees a labeled practice signup with the real, disabled review controls',
      privateTable.textContent.includes('PRACTICE') && privateTable.textContent.includes('Fernmelder') &&
      sample.textContent==='Repeat no-show · 2 prior raids · Review history' && select.disabled && save.disabled &&
      select.getAttribute('aria-describedby')===sample.id && !privateTable.querySelector('a') && fits());
    sample.click();
    save.dispatchEvent(new Event('click'));
    check('reviewing two sample misses never requests a decision or changes real attendance totals',
      sample.getAttribute('aria-expanded')==='true' && !writes && requests.length===count &&
      [...app.querySelectorAll('.history399 .rp-stats strong')].map(el=>el.textContent).join()==='3,4,1,2,1');
    [...app.querySelectorAll('button')].find(el=>el.textContent==='Close practice raid').click();
    check('closing practice removes all sample rows',!app.textContent.includes('Fernmelder') && !!practice());
    delete first.practice;
    delete context.capabilities.communityStaff;
    next = ()=>Response.json(first);
    const refresh = [...app.querySelectorAll('button')].find(b=>b.textContent==='Refresh');
    refresh.click();
    await until(()=>app.querySelector('.read-retry'));
    check('repeated cursor fails closed even after a successful read',!app.textContent.includes(name) && !records().length);
    let resolve;
    next=()=>new Promise(done=>{resolve=done;});
    const slow=go('raid-attendance');
    await until(()=>resolve);
    S.user={id:'changed'};
    resolve(Response.json(last));
    await slow;
    check('late attendance response never appears after a change of viewer',!records().length && !app.textContent.includes(name));
    S.user=user;
    authorized=false;
    for (const sub of ['calendar','raid-planner','raid-attendance']) {
      await go(sub);
      await Promise.resolve();
      check(sub+' keeps leadership history private on refusal',!links().length && !records().length && !app.textContent.includes(name));
    }
    const future = {id:raids[0].id,canManage:true,isRaid:true,status:'scheduled',startsAt:new Date(Date.now()+86400000).toISOString(),
      counts:{yes:2,tentative:1,no:1},capacity:20};
    const replies = ['yes','yes','no','tentative'].map((status,i)=>({ref:'r'+i,displayName:'Player '+i,status,repeatNoShows:[2,1,3,4][i]}));
    const show = changes => app.replaceChildren(signupsPanel(future.id,replies,null,{...future,...changes}));
    show({});
    const warnings=app.querySelectorAll('.repeat399');
    check('future private decisions include an accessible warning before an offer, without selecting a decision',
      warnings.length===2 && [...warnings].every(el=>{
        const pick=el.parentNode.querySelector('[aria-label="Roster decision"]');
        return pick && !pick.value && pick.getAttribute('aria-describedby')===el.id && el.hash===overview && el.scrollWidth<=el.clientWidth+1;
      }));
    type(control('Filter roster by officer decision'),'repeat');
    check('leaders can isolate repeat no-shows without changing a seat',
      [...app.querySelectorAll('tbody tr')].filter(tr=>!tr.hidden).length===2 && !writes);
    for(const overrides of [{canManage:false},{isRaid:false},{status:'cancelled'},{startsAt:new Date(Date.now()-86400000).toISOString()}]) {
      show(overrides);
      check('withhold flags on ineligible view '+Object.keys(overrides)[0],!app.querySelector('.repeat399,option[value=repeat]') && !links().length);
    }
    app.replaceChildren();
  } finally {
    Object.assign(S,initial);
    history.replaceState(null,'',original);
    window.fetch=before;
  }
}
