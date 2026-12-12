export async function checkGuildPlanner340(root,check){
 const {mountGuildPlanning340}=await import('/static/raid-planning340.js');
 let viewer='example-account-A',saved=null,last=null,postCount=0,getCount=0,drop=true,stalePage=false,declared='Old note';
 let organizer=false,paused=false,revision=1,expired=false;
 let forumOwner=false,posting=null,uncertain=false;
 const forumStart=new Date(2033,4,22,20).getTime()/1000;
 const slot={slot:'farm',revision:1,settings:{minutes:90,capacity:10,roleTargets:{tank:1,healer:2,damage:7}}};
 const read=(name,base=root)=>[...base.querySelectorAll('button,a')].find(c=>c.textContent===name);
 const input=(name,base=root)=>[...base.querySelectorAll('label')].find(c=>c.querySelector('span')?.textContent===name)?.querySelector('input,textarea,select');
 const until=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,12));}throw Error('guild planner browser condition timed out');};
 const id='ExamplePlanner340'.padEnd(22,'x');
 const api=async(method,url,data)=>{
  if(method==='GET'){
    getCount++;const view=new URL(url,location.href).searchParams.get('view');
    if(view==='templates')return {viewer,organizer:true,slots:[slot]};
    if(view==='operation')return {viewer,event:saved};
    if(view==='signup')return {viewer,eventId:id,revision,starts:forumOwner?forumStart:2000000000,signupCutoff:forumOwner?forumStart:paused?1900000000:1999998200,closed:false,manager:organizer,canForum:forumOwner,
      copy:organizer?{title:'Original raid',minutes:120,capacity:20}:null,
      signupPaused:paused,signupDeadline:1999998200,signupOpen:!paused&&!expired,canChangeWindow:organizer&&!expired,
      classes:{priest:[{key:'holy',label:'Holy'}]},targets:[],assigned:[],policy:null,questions:[],labels:null,
      own:{signupRevision:4,detailRevision:1,answerRevision:0,cls:'priest',spec:'holy',note:declared,answers:[]}};
    throw Error('unrecognized browser read');
  }
  postCount++;last=data;
  if(stalePage)throw Object.assign(Error('updated'),{status:409,data:{error:'reload'}});
  if(data.viewer!==viewer)throw Object.assign(Error('changed'),{status:403});
  if(forumOwner&&data.event===id&&data.revision===revision&&data.action.startsWith('forum')){
   if(data.action==='forumSchedule'&&data.token==='r'.repeat(43)&&data.due===new Date(2033,4,15,12).getTime()/1000){
    posting=data.due;
    if(uncertain){uncertain=false;throw Error('Interrupted after commit');}
   }else if(data.action==='forumCancel'&&data.token==='q'.repeat(43))posting=null;
   else if(data.action!=='forumPreview')throw Error('Invalid forum submission');
   return {name:'Sunday raid',content:'Literal <img src=x> content',state:posting?'queued':'none',due:posting||data.due,
    token:(posting?'q':data.due?'r':'i').repeat(43)};
  }
  if(data.action==='copySetup'&&organizer&&data.event===id&&data.revision===revision){
    saved={id:'NewGuildRaid'.padEnd(22,'y'),title:data.title,revision:1};return {eventId:saved.id,revision:1};
  }
  if(data.action==='schedule'){if(drop){drop=false;throw Error('response interrupted');}saved={id,title:data.title,revision:1};return {eventId:id,revision:1};}
  if(data.action==='note'){if(drop){drop=false;throw Error('response interrupted');}declared=data.note;return {saved:true};}
  if(organizer&&!expired&&data.event===id&&data.revision===revision&&data.action===(paused?'reopenSignup':'closeSignup')){
   revision++;paused=!paused;return {saved:true};
  }
  throw Error('unrecognized browser form');
 };
 async function mount(eventId){root.replaceChildren();const d=mountGuildPlanning340(root,{api,eventId,live:()=>true});d.open=true;
  await until(()=>eventId?!!input('Private note for this raid’s organizers'):!!input('Raid title'));return d;}
 await mount(null);
 const named=name=>[...root.querySelectorAll('details')].find(d=>d.querySelector(':scope > summary')?.textContent===name);
 let originalSlot=named('Farm');originalSlot.open=true;
 input('Raid title',originalSlot).value='Original event';input('Start in your local time',originalSlot).value='2031-04-07T19:00';
 const hash=crypto.subtle.digest.bind(crypto.subtle);let allow;
 Object.defineProperty(crypto.subtle,'digest',{configurable:true,value:(...args)=>new Promise(resolve=>{allow=()=>resolve(hash(...args));})});
 try{
   const launch=read('Schedule raid');launch.click();
   const reserved=JSON.parse(sessionStorage.getItem('olympus.raidPlanner.pendingSchedule.'+viewer)).operation;
   launch.click();
   check('overlapping schedule clicks reserve exactly one original UUID before the first hash finishes and before any POST',
     !!reserved&&postCount===0&&JSON.parse(sessionStorage.getItem('olympus.raidPlanner.pendingSchedule.'+viewer)).operation===reserved);
   allow();await until(()=>!!read('Check original request'));
   check('a lost overlapping submission keeps the UUID that was actually sent',last.operation===reserved&&postCount===1);
 }finally{delete crypto.subtle.digest;}
 const originalOp=last.operation;
 check('the real planner keeps an uncertain scheduling operation under the original viewer without storing the title or note',
   postCount===1&&typeof originalOp==='string'&&Object.keys(sessionStorage).some(k=>k.endsWith(viewer)&&sessionStorage[k].includes(originalOp)&&!sessionStorage[k].includes('Original event')));
 read('Check original request').click();await until(()=>!!read('Return to the templates'));read('Return to the templates').click();await until(()=>!!input('Raid title'));
 originalSlot=named('Farm');originalSlot.open=true;
 input('Raid title',originalSlot).value='Reviewed changed event';input('Start in your local time',originalSlot).value='2031-04-08T20:00';read('Schedule raid').click();await until(()=>!!read('Check original before changing details'));
 check('editing an uncertain draft opens original readback before a second write',postCount===1);
 read('Check original before changing details').click();await until(()=>!!read('Use my revised details for this request'));read('Use my revised details for this request').click();await until(()=>!!read('Reviewed changed event'));
 check('explicit revised scheduling keeps the original UUID, confirms the named event, and clears the original pending request',
   last.operation===originalOp&&postCount===2&&read('Reviewed changed event').getAttribute('href')==='#/community/calendar/'+id&&
   !Object.keys(sessionStorage).some(k=>k.endsWith(viewer)&&sessionStorage[k].includes(originalOp)));
 await mount(id);const section=root.querySelector('details details');section.open=true;drop=true;
 const note='Private in-memory draft';input('Private note for this raid’s organizers').value=note;read('Save organizer note').click();await until(()=>!!read('Check the saved result'));
 read('Check the saved result').click();await until(()=>!!read('Restore my unsent form values'));
 const n=postCount;read('Restore my unsent form values').click();
 check('the verified member can restore their unsent private note after a readback without issuing another mutation or persisting it in session storage',
   input('Private note for this raid’s organizers').value===note&&postCount===n&&!Object.keys(sessionStorage).some(k=>sessionStorage[k].includes(note))&&!read('Organizer ledger'));
 drop=true;input('Private note for this raid’s organizers').value='Old viewer';read('Save organizer note').click();await until(()=>!!read('Check the saved result'));
 viewer='example-account-B';read('Check the saved result').click();await until(()=>!!input('Private note for this raid’s organizers'));
 check('a switched account cannot restore a previous attendee’s private pending note',!read('Restore my unsent form values')&&input('Private note for this raid’s organizers').value===declared&&getCount>=8);
 stalePage=true;
 input('Private note for this raid’s organizers').value='Still on this page';read('Save organizer note').click();await until(()=>!!read('Refresh page'));
 check('a stale page retains current form text and offers a refresh without reporting revoked permissions',input('Private note for this raid’s organizers').value==='Still on this page'&&!input('Private note for this raid’s organizers').disabled);
 check('a member has no pause or reopen buttons',!read('Close signups now')&&!read('Reopen signups'));
 stalePage=false;organizer=true;
 await mount(id);
 const close=read('Close signups now'),initial=postCount;
 close.click();close.click();await until(()=>!!read('Reopen signups'));
 check('closing the current signup once preserves the 30-minute deadline in the organizer form',
   postCount===initial+1&&last.action==='closeSignup'&&input('Close signups this many minutes before the raid').value==='30');
 read('Reopen signups').click();await until(()=>!!read('Close signups now'));
 check('reopen uses the new event revision and restores the open state',last.action==='reopenSignup'&&last.revision===2&&!paused);
 expired=true;paused=true;await mount(id);
 check('the elapsed deadline hides both organizer controls',!read('Close signups now')&&!read('Reopen signups'));
 const copy=named('Copy raid setup');copy.open=true;
 check('the copy draft starts with the source title and empty time and notes',
    input('Raid title',copy).value==='Original raid'&&!input('Preparation notes',copy).value&&!input('Start in your local time',copy).value);
 input('Raid title',copy).value='My new run';input('Start in your local time',copy).value='2031-04-14T19:00';
 const beforeCopy=postCount;read('Schedule raid',copy).click();await until(()=>!!read('My new run'));
 check('a copied guild event opens its own saved link after one revision-bound request',
   postCount===beforeCopy+1&&last.action==='copySetup'&&last.revision===revision&&last.event===id&&
   read('My new run').getAttribute('href')==='#/community/calendar/'+saved.id&&saved.id!==id&&!last.details);
 read('Back to source raid').click();await until(()=>!!named('Copy raid setup'));
 check('a manager without original ownership cannot see the signup post tool',!read('Signup post'));
 forumOwner=true;expired=false;paused=false;await mount(id);
 read('Signup post').click();await until(()=>read('Use previous Sunday at noon'));
 const local=root.querySelector('input[type=datetime-local]'),beforePreview=postCount;
 check('the initial forum read only previews, displaying markup as text',last.action==='forumPreview'&&!posting&&
    !root.querySelector('img')&&root.textContent.includes('Literal <img src=x> content')&&!read('Confirm one signup post'));
 local.value='2033-05-22T19:58';read('Preview signup post').click();
 check('posting in the final five minutes before the event stays local',postCount===beforePreview&&!posting);
 read('Use previous Sunday at noon').click();
 check('Sunday events use the strictly preceding Sunday at noon in the browser time zone',local.value==='2033-05-15T12:00');
 read('Preview signup post').click();await until(()=>read('Confirm one signup post'));
 check('preview sends only a date, then freezes the exact local and UTC time for confirmation',
   last.action==='forumPreview'&&last.due===new Date(2033,4,15,12).getTime()/1000&&!last.token&&!posting&&
   !root.querySelector('input[type=datetime-local]')&&root.textContent.includes('UTC'));
 uncertain=true;
 const schedule=read('Confirm one signup post'),beforePost=postCount;schedule.click();schedule.click();await until(()=>read('Check signup post status'));
 check('double-clicking issues only one signed scheduling request even after an uncertain response',
    postCount===beforePost+1&&last.token==='r'.repeat(43)&&posting===last.due&&!read('Confirm one signup post'));
 read('Check signup post status').click();await until(()=>read('Cancel scheduled post'));
 check('a lost response is recovered with a preview only',last.action==='forumPreview'&&!last.token&&!last.due&&!read('Confirm one signup post'));
 const originalConfirm=window.confirm;
 try{
   window.confirm=()=>false;read('Cancel scheduled post').click();
   check('declining cancellation leaves the schedule intact',!!posting&&last.action==='forumPreview');
   window.confirm=()=>true;read('Cancel scheduled post').click();await until(()=>read('Use previous Sunday at noon'));
   check('only the fresh cancellation token is submitted',!posting&&last.action==='forumCancel'&&last.token==='q'.repeat(43)&&last.due===undefined);
 }finally{window.confirm=originalConfirm;}
}
