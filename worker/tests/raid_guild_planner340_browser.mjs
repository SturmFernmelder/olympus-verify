export async function checkGuildPlanner340(root,check){
 const {mountGuildPlanning340}=await import('/static/raid-planning340.js');
 let viewer='example-account-A',saved=null,last=null,postCount=0,getCount=0,drop=true,stalePage=false,declared='Old note';
 let organizer=false,paused=false,revision=1,expired=false;
 let recurring={wall:'2033-05-22T19:30',zone:'America/Chicago',weeks:2,revision:27,status:'active'};
 let forumOwner=false,posting=null,uncertain=false;
 const assistant={id:'810000000000003731',name:'Assistant <img src=x>'};
 let delegates=[],version=0,creator=false,loseGrant=true;
 let transferred=false,linked=false,operations=[];
 const transfer='Bring my Raid-Helper RSVP',forumField='Event ID in the Forever signup forum';
 const testForum='800000000000000343',preset='OLY1 90 10 2 2 6\nauto\nlimit priest/holy=1';
 const forumStart=new Date(2033,4,22,20).getTime()/1000;
 const slot={slot:'farm',revision:1,settings:{minutes:90,capacity:10,roleTargets:{tank:1,healer:2,damage:7}}};
 const read=(name,base=root)=>[...base.querySelectorAll('button,a')].find(c=>c.textContent===name);
 const input=(name,base=root)=>[...base.querySelectorAll('label')].find(c=>c.querySelector('span')?.textContent===name)?.querySelector('input,textarea,select');
 const until=async f=>{for(let i=0;i<100;i++){if(f())return;await new Promise(r=>setTimeout(r,12));}throw Error('guild planner browser condition timed out');};
 const id='ExamplePlanner340'.padEnd(22,'x');
 const api=async(method,url,data)=>{
  if(method==='GET'){
    getCount++;const view=new URL(url,location.href).searchParams.get('view');
    if(view==='series')return {viewer,revision,series:recurring};
    if(view==='templates')return {viewer,organizer:true,slots:[slot]};
    if(view==='operation')return {viewer,event:saved};
    if(view==='signup')return {viewer,eventId:id,revision,tools:operations,starts:forumOwner?forumStart:2000000000,signupCutoff:forumOwner?forumStart:paused?1900000000:1999998200,closed:false,manager:organizer,canForum:forumOwner,
      copy:organizer?{title:'Original raid',minutes:120,capacity:20}:null,
      signupPaused:paused,signupDeadline:1999998200,signupOpen:!paused&&!expired,canChangeWindow:organizer&&!expired,
      classes:{priest:[{key:'holy',label:'Holy'}]},targets:[],assigned:[],policy:null,questions:[],labels:null,
      own:creator?null:{signupRevision:4,detailRevision:1,answerRevision:0,cls:'priest',spec:'holy',note:declared,answers:[]}};
    throw Error('unrecognized browser read');
  }
  postCount++;last=data;
  if(stalePage)throw Object.assign(Error('updated'),{status:409,data:{error:'reload'}});
  if(data.viewer!==viewer)throw Object.assign(Error('changed'),{status:403});
  if(data.action==='assistants373'&&creator&&data.event===id&&data.revision===revision){
   if(data.operation==='list')return {assistants:delegates,version};
   if(data.target!==assistant.id||data.version!==version)throw Error('wrong person or stale assistant version');
   if(data.operation==='review')return {candidate:assistant,assistants:delegates,version};
   if(data.operation==='grant')delegates=[assistant];
   else if(data.operation==='revoke')delegates=[];
   else throw Error('unknown delegation operation');
   version++;
   if(loseGrant){loseGrant=false;throw Error('access saved but response interrupted');}
   return {assistants:delegates,version};
  }
  if(data.action==='stopSeries'&&data.seriesRevision===recurring?.revision){recurring=null;return {saved:true};}
  if(data.action==='operation343'&&data.event===id&&data.revision===revision&&operations.some(t=>t.key===data.tool)){
   const {value,tool,fields}=data;
   if(tool==='desks')return {title:'Raid workspaces',lines:['Private view'],links:[
      {label:'Open Forever room',url:'https://discord.com/channels/1578862258392408185/800000000000035601'},
      {label:'Wrong guild',url:'https://discord.com/channels/999999999999999999/800000000000035601'}],
     shortcuts:[{key:'groups',label:'Untrusted copy'},{key:'secret',label:'Missing tool'}]};
   if(tool==='groups')return {title:'My raid permissions & prep',lines:['Shared checklist']};
   if(tool==='reference')return {title:'Raid links & my lists',lines:['This date'],links:[
     {label:'Open original raid',url:location.origin+'/?to=community%2Fcalendar%2F'+'x'.repeat(22)},
     {label:'Wrong route',url:location.origin+'/?to=admin'}]};
   if(tool==='inbox')return {title:'My raid inbox',lines:['No notes'],links:[
     {label:'Open raid planner',url:location.origin+'/?to=community%2Fraid-planner'},
     {label:'Wrong origin',url:'https://other.invalid/?to=community%2Fraid-planner'}]};
   if(tool==='clients')return {title:'Check client files',lines:['Calendar'],copy:'BEGIN:VCALENDAR\r\nEND:VCALENDAR',definition:{title:'Preview file',fields:[['file','Client file',4000,true]]}};
   if(tool==='profilefile')return {title:'Raid profile',lines:['Private'],copy:'{"version":1}',definition:{title:'Preview profile',fields:[['file','Profile file',3900,true]]}};
   if(tool==='review')return {title:'RSVP & attendance review',lines:['Totals'],copy:'Yes,No\r\n2,3'};
   if(tool==='timers')return {title:'Raid timers',lines:['Raid starts · <t:1797107400:F> · <t:1797107400:R>'],copy:'<t:1797107400:F>'};
   if(tool==='history'&&organizer)return {title:'Raid history',lines:['One guild raid'],copy:'UTC,Yes\r\n2026-12-12,1'};
   if(tool==='bosses')return {title:'Boss progression',lines:['2 / 5 defeated','1. First · Defeated · <t:1797645600:f>','2. Second · Defeated','3. Third · In progress','4. Fourth · Planned','5. Fifth · Skipped','Check your actual instance save in WoW.']};
   if((tool==='layout'||tool==='mirror')&&organizer)return {title:'Raid card designer',lines:['Private preview'],card:{title:'Roster <test>',color:0x116633,lines:['Countdown <t:1797107400:R>'],thumbnail:{url:'https://example.invalid/a'},author:{name:'Olympus Forever'}}};
   if(tool==='brand'&&organizer)return {title:'Server image',lines:['Review'],definition:{title:'Review',fields:[]},
     ...(value==='form'&&fields.choice==='avatar'?{copy:'avatar:1797107400:'+'z'.repeat(43)}:{})};
   if(tool==='softres')return {title:'SoftRes bridge',lines:['Review your own reserve.'],definition:{title:'Preview',fields:[['data','Enter CSV',4000,true]]},copy:'ItemId,Name,Class,Note,Plus'};
   if(tool==='feeds'||tool==='serverapi')return {title:'My feeds',lines:['Do not share'],copy:'test-only'};
   if(tool==='native'&&organizer)return {title:'Discord Scheduled Event',lines:['Native event linked'],links:[
    {label:'Open Discord event',url:'https://discord.com/events/1578862258392408185/123456789012345678'},
    {label:'Other guild',url:'https://discord.com/events/999999999999999999/123456789012345678'}]};
   if(tool==='archive'&&organizer)return {title:'Archive signup thread',lines:['Review the delay'],links:[
    {label:'Original thread',url:'https://discord.com/channels/1578862258392408185/123456789012345678/123456789012345678'},
    {label:'Unrelated message',url:'https://discord.com/channels/1578862258392408185/123456789012345678/123456789012345679'}]};
   if(tool==='exchange')return value==='view'?{title:'My file',lines:['Fill in your choice.'],copy:'{"choice":""}',
    definition:{title:'Preview my RSVP file',fields:[['file','Olympus RSVP JSON',500,true]]}}:
    {title:'Your proposal',lines:['Confirm the choice first.'],actions:[{label:'Confirm my tank reply',value:'fake'}]};
   if(tool==='draw')return {title:'Dice & seat draw',lines:['Private dice only']};
   if(tool==='readiness'&&organizer&&value==='view')return {title:'Forever raid readiness',lines:['Signup forum · Ready to post.'],actions:[{label:'Check again',value:'view'}]};
   if(tool==='unsigned'&&organizer)return value==='view'?{title:'Missing replies',lines:['Choose your earlier date.'],
      definition:{title:'Compare another raid',fields:[['source','Other Olympus calendar event ID',22,true]]}}:
      {title:'Missing replies',lines:['One reply missing.','Example <img src=x>']};
   if(tool==='transfer'){
    const title='Raid-Helper · Private RSVP transfer';
    if(value==='view'&&organizer)return {title,lines:['Connect a matching guild event.'],
      definition:{title:'Preview Raid-Helper connection',fields:[['id',forumField,20,true]]}};
    if(value==='form'&&organizer&&fields.id===testForum)return {title,lines:['Sample <img src=x> → Current event'],
      actions:[{label:'Connect this event for private confirmation',value:'connect-reviewed'}]};
    if(value==='connect-reviewed'&&organizer){linked=true;return {title,lines:['No signups were written.']};}
    if(value==='view'&&linked&&!organizer&&transferred)return {title,lines:['You already responded in Olympus. Your current response takes priority.']};
    if(value==='view'&&linked&&!organizer)return {title,lines:['Your response is healer.'],
      actions:[{label:'Confirm my healer RSVP',value:'self-reviewed'}]};
    if(value==='self-reviewed'&&linked&&!organizer&&!transferred){
      transferred=true;throw Error('Lost transfer response');
    }
   }
   if(tool==='posts'&&organizer){
    const title='Recurring signup posts';
    if(value==='view')return {title,lines:['Automatic publication is off.'],definition:{
      title:'Preview recurring signup posts',fields:[['days','Days before each raid (1–14)',2,true],['time','Chicago time (HH:mm, 24-hour clock)',5,true]]}};
    if(value==='form'&&fields.days==='2'&&fields.time==='12:30')return {title,lines:['Preview · 2 days before in Chicago'],
      actions:[{label:'Confirm posts for new dates',value:'approve-rule'}]};
   }
   if(tool==='presets'&&organizer){
    const title='Guild signup templates';
    if(value==='view')return {title,lines:['Export this preset.'],copy:preset,definition:{
      title:'Preview a guild template',fields:[['slot','Slot (progression, farm or pickup)',11,true],['template','OLY1 template · first 500 characters',500,true],
        ['more','More complete lines (optional)',500,false],['extra','More complete lines (optional)',500,false],['last','Final lines (optional)',500,false]]}};
    if(value==='form'&&fields.template===preset&&fields.slot==='farm'&&fields.more===''&&fields.extra===''&&fields.last==='')
      return {title,lines:['Preview only.'],actions:[{label:'Save shared farm template',value:'replace-preview'}]};
   }
   throw Error('Unreviewed raid tool mutation');
  }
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
 async function mount(eventId){root.replaceChildren();const d=mountGuildPlanning340(root,{api,eventId,canDelegate:creator,live:()=>true});d.open=true;
  await until(()=>creator?!!read('Raid assistants'):eventId?!!input('Private note for this raid’s organizers'):!!input('Raid title'));return d;}
 await mount(null);
 const named=name=>[...root.querySelectorAll('details')].find(d=>d.querySelector(':scope > summary')?.textContent===name);
 let originalSlot=named('Farm');originalSlot.open=true;
 input('Raid title',originalSlot).value='Original event';input('Start in your local time',originalSlot).value='2031-04-07T19:00';
 input('Preparation notes',originalSlot).value='Meet outside.';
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
 input('Preparation notes',originalSlot).value='Meet in town.';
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
 input('Preparation notes',copy).value='Fresh instructions.';
 const beforeCopy=postCount;read('Schedule raid',copy).click();await until(()=>!!read('My new run'));
 check('a copied guild event opens its own saved link after one revision-bound request',
   postCount===beforeCopy+1&&last.action==='copySetup'&&last.revision===revision&&last.event===id&&
   read('My new run').getAttribute('href')==='#/community/calendar/'+saved.id&&saved.id!==id&&last.details==='Fresh instructions.');
 read('Back to source raid').click();await until(()=>!!named('Copy raid setup'));
 check('a manager without original ownership cannot see the signup post tool',!read('Signup post'));
 check('ordinary managers cannot delegate raid access',!read('Raid assistants'));
 creator=true;await mount(id);
 read('Raid assistants').click();await until(()=>input('Discord user ID'));
 check('a creator with no signup can inspect assistants even after signups close',
   last.operation==='list'&&!delegates.length&&root.textContent.includes('future repeats'));
 const who=input('Discord user ID'),beforeReview=postCount;
 who.value='wrong';read('Review assistant').click();
 check('invalid IDs never reach the planner',postCount===beforeReview);
 who.value=assistant.id;read('Review assistant').click();await until(()=>read('Grant access'));
 check('the server-resolved account and full Discord ID are reviewed literally without granting access',
   !delegates.length&&last.operation==='review'&&root.querySelector('dialog').textContent.includes(assistant.name+' ('+assistant.id+')')&&!root.querySelector('img'));
 read('Go back').click();await until(()=>!root.querySelector('dialog'));
 check('cancelling the assistant review does not change permissions',postCount===beforeReview+1&&!delegates.length);
 read('Review assistant').click();await until(()=>read('Grant access'));
 const grant=read('Grant access');grant.click();grant.click();await until(()=>read('Check current assistants'));
 check('a lost delegation answer holds and checks instead of granting twice',version===1&&postCount===beforeReview+3&&!read('Grant access'));
 read('Check current assistants').click();await until(()=>read('Remove access'));
 check('the lost answer is recovered by reading the current list',last.operation==='list'&&version===1&&
   read('Remove access').getAttribute('aria-label').includes(assistant.id)&&!root.querySelector('img'));
 read('Remove access').click();
 check('revocation has its own named confirmation',root.querySelector('dialog').textContent.includes(assistant.id)&&delegates.length===1);
 read('Confirm removal').click();await until(()=>root.textContent.includes('Assistant removed.'));
 check('only the reviewed assistant is removed using the newly read list version',
   last.operation==='revoke'&&last.version===1&&version===2&&!delegates.length&&!read('Remove access'));
 input('Discord user ID').value=assistant.id;read('Review assistant').click();await until(()=>read('Grant access'));
 read('Grant access').click();await until(()=>root.textContent.includes('Assistant added.'));
 check('an acknowledged grant shows the returned account and its own removal control',
   last.version===2&&version===3&&root.textContent.includes(assistant.name)&&!!read('Remove access'));
 creator=false;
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
 const beforeCancel=postCount;
 read('Cancel scheduled post').click();
 check('signup cancellation review is in-page and defaults to keeping the post',root.querySelector('dialog[open]')&&document.activeElement===read('Go back'));
 read('Go back').click();await until(()=>!root.querySelector('dialog'));
 check('declining cancellation leaves the schedule intact',!!posting&&last.action==='forumPreview'&&beforeCancel===postCount);
 read('Cancel scheduled post').click();read('Confirm post cancellation').click();await until(()=>read('Use previous Sunday at noon'));
 check('only the fresh cancellation token is submitted',!posting&&last.action==='forumCancel'&&last.token==='q'.repeat(43)&&last.due===undefined);
 read('Recurring series').click();await until(()=>read('Stop future dates'));
 check('daily through 24-day cadence choices preserve a two-week series',input('Repeat').value==='14'&&input('Repeat').options.length===24);
 const beforeStop=postCount;
 read('Stop future dates').click();
 const stopDialog=root.querySelector('dialog[open]');
 check('stop identifies the saved cadence and time zone before any change',stopDialog?.textContent.includes('Every two weeks · 2033-05-22 19:30 · America/Chicago')&&beforeStop===postCount);
 const discarded=read('Confirm stop');
 stopDialog.close();await until(()=>!root.querySelector('dialog'));discarded.click();
 check('a closed confirmation cannot stop the series',beforeStop===postCount&&!!recurring);
 read('Stop future dates').click();const confirmStop=read('Confirm stop');confirmStop.click();confirmStop.click();
 await until(()=>root.textContent.includes('No recurring schedule is active'));
 check('one in-page confirmation stops only the reviewed revision',last.action==='stopSeries'&&last.seriesRevision===27&&last.event===id&&last.revision===revision&&postCount===beforeStop+1);
 operations=[{key:'transfer',label:transfer},{key:'posts',label:'Recurring signup posts'},{key:'presets',label:'Advanced templates'},
   {key:'readiness',label:'Check raid readiness'},{key:'unsigned',label:'Missing replies'},
   {key:'feeds',label:'Calendar & API keys'},{key:'layout',label:'Raid card designer'},
   {key:'explorer',label:'Roster explorer'},{key:'prefs',label:'My raid preferences'},{key:'dkp',label:'DKP adjustments'},
   {key:'webhook',label:'Signed raid webhook'},{key:'brand',label:'Forever bot appearance'},{key:'settings',label:'Forever raid defaults'},
   {key:'native',label:'Discord Scheduled Event'},{key:'archive',label:'Archive signup thread'},
   {key:'clients',label:'Check client files'},{key:'review',label:'RSVP & attendance review'},{key:'profilefile',label:'Import or export a raid profile'},
   {key:'profiles',label:'Creation profiles'},{key:'rollover',label:'Series and signup status'},{key:'exchange',label:'Import or export my RSVP'},
   {key:'advanced',label:'Advanced raid settings'},{key:'mirror',label:'Live raid card'},{key:'serverapi',label:'Forever calendar API'},
   {key:'serverhooks',label:'Forever webhooks'},{key:'softres',label:'SoftRes bridge'},{key:'reminders',label:'Raid reminders'},
   {key:'desks',label:'Raid workspaces'},{key:'desksadmin',label:'Forever workspace rooms'},{key:'transition',label:'Raid-Helper transition'},
   {key:'groups',label:'My raid permissions & prep'},{key:'grouproles',label:'Forever permission groups'},
   {key:'inbox',label:'My raid inbox'},{key:'notes',label:'Welcome & RSVP notes'},{key:'access',label:'My raid access'},{key:'reference',label:'Raid links & my lists'},
   {key:'bosses',label:'Boss progression'},{key:'timers',label:'Raid timers',commands:['timer overview']},{key:'history',label:'Raid history & CSV'},{key:'draw',label:'Dice & seat draw'}];
 await mount(id);
 const beforeOperations=postCount;
 read('Raid operations').click();
 check('the operations menu is local and displays organizer controls without a write',
   postCount===beforeOperations&&!!read('Advanced templates')&&!!read(transfer));
 check('raid tools group participant and organizer controls without horizontal overflow',
   root.textContent.includes('Your raid')&&root.textContent.includes('Roster and attendance')&&root.textContent.includes('Planning and publication')&&
   ['Raid timers','Raid history & CSV','Dice & seat draw'].every(s=>read(s).getBoundingClientRect().right<=innerWidth+1));
 check('new tools fit and keep owner controls separate',root.textContent.includes('Server settings')&&operations.every(t=>read(t.label).getBoundingClientRect().right<=innerWidth+1));
 const finder=input('Find a raid tool'),category=input('Category'),beforeReads=getCount;
 const matches=document.getElementById(finder.getAttribute('aria-controls'));
 const searchTools=(q,field=finder)=>{field.focus();field.value=q;field.dispatchEvent(new Event('input'));};
 const toolKey=key=>finder.dispatchEvent(new KeyboardEvent('keydown',{key,cancelable:true}));
 check('the local finder is labelled, keyboard ready and starts with all authorized tools',
   finder===document.activeElement&&matches.hidden&&finder.getAttribute('role')==='combobox'&&category.value==='');
 searchTools('/timer overview');
 check('a server-provided command name finds the matching authorized action without fetching a roster',!!read('Raid timers')&&!read(transfer)&&getCount===beforeReads);
 searchTools('');
 const oldOrganizerLink=read('Raid workspaces');
 searchTools('/raid waitlist');
 check('waitlist finds roster and review tools, including keyboard choices that fit this viewport',
   !!read('Roster explorer')&&!!read('RSVP & attendance review')&&!read(transfer)&&!matches.hidden&&
   matches.children.length===2&&matches.getBoundingClientRect().right<=innerWidth+1);
 toolKey('ArrowDown');
 check('active suggestion is announced while input keeps focus',finder===document.activeElement&&
   matches.querySelector('[aria-selected="true"]')?.id===finder.getAttribute('aria-activedescendant'));
 toolKey('Escape');
 check('escape dismisses the list and leaves the filtered results',matches.hidden&&
   !finder.hasAttribute('aria-activedescendant')&&finder.value==='/raid waitlist'&&!!read('Roster explorer'));
 toolKey('ArrowUp');const completion=matches.querySelector('[aria-selected="true"]').textContent;
 toolKey('Enter');
 check('a keyboard completion only narrows the results',finder.value===completion&&matches.hidden&&
   !!read(completion)&&postCount===beforeOperations&&getCount===beforeReads);
 searchTools('RéCuRRing pósts');
 matches.firstElementChild.click();
 check('choosing a suggestion supports accents and opens no tool',finder.value==='Recurring signup posts'&&
   !!read('Recurring signup posts')&&postCount===beforeOperations);
 category.value='Your raid';category.dispatchEvent(new Event('change'));
 check('category and query combine with a recovery hint',!read('Recurring signup posts')&&root.textContent.includes('No matching tools'));
 searchTools('raidhelper');
 check('the category also limits autocomplete',!!read(transfer)&&!read('Raid-Helper transition')&&matches.children.length===1);
 read('Reset filters').click();oldOrganizerLink.click();
 check('reset restores every tool, and a displaced button cannot open a tool',
   !finder.value&&!category.value&&finder===document.activeElement&&operations.every(t=>read(t.label))&&
   postCount===beforeOperations&&getCount===beforeReads);
 searchTools('channel shortcuts');
 read('Raid workspaces').click();await until(()=>read('Open Forever room'));
 check('the filtered result opens only the selected tool on the original date',last.action==='operation343'&&
   last.tool==='desks'&&last.value==='view'&&last.event===id&&postCount===beforeOperations+1);
 check('workspaces filter unexpected rooms and shortcut keys',!read('Wrong guild')&&!read('Untrusted copy')&&!read('Missing tool'));
 read('My raid permissions & prep').click();await until(()=>root.textContent.includes('Shared checklist'));
 check('a shortcut loads a fresh operation for this event',last.tool==='groups'&&last.value==='view'&&last.event===id);
 read('All raid operations').click();read('My raid inbox').click();await until(()=>read('Open raid planner'));
 check('signed-in guidance keeps the original origin',!read('Wrong origin'));
 read('All raid operations').click();read('Raid links & my lists').click();await until(()=>read('Open original raid'));
 check('saved dates link to the reviewed calendar route only',!read('Wrong route'));
 read('All raid operations').click();read('Forever bot appearance').click();await until(()=>read('Review image'));
 const img=document.createElement('canvas');img.width=200;img.height=100;
 img.getContext('2d').fillRect(0,0,200,100);
 const files=new DataTransfer(),artPicker=root.querySelector('input[type=file]');
 files.items.add(new File([await new Promise(r=>img.toBlob(r))],'test.png',{type:'image/png'}));
 const beforeImage=postCount;
 artPicker.files=files.files;artPicker.dispatchEvent(new Event('change'));await until(()=>!read('Review image').disabled);
 check('the crop preview stays local and waits for review',root.querySelector('canvas').height===256&&postCount===beforeImage);
 read('Review image').click();await until(()=>read('Confirm new Forever avatar'));
 const firstFrame=last.fields.webp,frame=atob(firstFrame);
 check('the review receives an opaque VP8 frame and no original filename',frame.slice(12,16)==='VP8 '&&!JSON.stringify(last).includes('test.png'));
 read('Confirm new Forever avatar').click();await until(()=>read('Review image'));
 check('confirmation submits the same frame and scoped proof',last.fields.webp===firstFrame&&last.fields.choice==='avatar:1797107400:'+'z'.repeat(43));
 read('All raid operations').click();
 read('Calendar & API keys').click();await until(()=>read('Select private key'));
 const secret=input('Private key · shown once');
 check('feed is read-only without autocomplete and never offers a CSV download',secret.value==='test-only'&&secret.readOnly&&secret.autocomplete==='off'&&!read('Download this page (.csv)'));
 read('Hide now').click();
 check('immediate hide clears the private value',secret.disabled&&secret.value==='');
 read('Raid operations').click();await until(()=>read('Calendar & API keys'));
 read('Calendar & API keys').click();await until(()=>read('Select private key'));
 const cached=input('Private key · shown once');
 window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
 check('the browser cannot restore an issued key from a cached page',cached.disabled&&cached.value==='');
 read('All raid operations').click();read('Forever calendar API').click();await until(()=>read('Select private key'));
 const organizerFeed=input('Private key · shown once');
 read('Hide now').click();
 check('organizer feed shares the private key controls and cannot export',organizerFeed.disabled&&!organizerFeed.value&&!read('Select export'));
 read('All raid operations').click();read('SoftRes bridge').click();await until(()=>read('Download reserves (.csv)'));
 check('the SoftRes bridge accepts CSV and Gargul text with the existing review limit',['.csv','.txt'].every(ext=>input('Load SoftRes or Gargul (.csv or .txt)').accept.split(',').includes(ext))&&input('Enter CSV').maxLength===4000);
 read('All raid operations').click();read('Live raid card').click();await until(()=>root.querySelector('[aria-label="Raid card preview"]'));
 check('an editable mirror has a safe preview',root.querySelector('[aria-label="Raid card preview"]').textContent.includes('Roster <test>')&&!root.querySelector('test'));
 read('All raid operations').click();read('Raid card designer').click();await until(()=>root.querySelector('[aria-label="Raid card preview"]'));
 const card=root.querySelector('[aria-label="Raid card preview"]');
 check('raid card shows literal text, color and local date',card.textContent.includes('Roster <test>')&&card.style.borderLeftColor==='rgb(17, 102, 51)'&&card.querySelector('time')?.textContent.length>0&&!card.querySelector('test'));
 check('preview ignores arbitrary thumbnail URLs and uses the fixed local art',card.querySelector('img')?.getAttribute('src')==='/static/wow/pos-raid_leader.png');
 read('All raid operations').click();read('Boss progression').click();await until(()=>root.querySelector('.rp-boss-meter'));
 check('organizer results show the recorded encounter total',root.querySelector('.rp-boss-meter').value===2&&root.querySelector('.rp-boss-meter').max===5);
 check('bosses keep named statuses and local timestamps separate from the actual lockout',root.querySelectorAll('.rp-encounter').length===5&&
   root.querySelector('.rp-encounter[data-result=down] time')?.dateTime===new Date(1797645600000).toISOString()&&
   root.querySelector('.rp-encounter[data-result=active]')?.textContent.includes('In progress')&&root.textContent.includes('Check your actual instance save in WoW.'));
 read('All raid operations').click();read('Raid timers').click();await until(()=>read('Select export'));
 const stamps=root.querySelectorAll('time');
 check('timer shows local and relative times while preserving Discord syntax for export',
   stamps.length>=2&&stamps[stamps.length-1].textContent!==stamps[stamps.length-2].textContent&&input('Export').value==='<t:1797107400:F>');
 read('All raid operations').click();read('Raid history & CSV').click();await until(()=>read('Download this page (.csv)'));
 check('only a history export offers CSV and displays the returned data',input('Export').readOnly&&input('Export').value.endsWith('2026-12-12,1'));
 const anchorClick=HTMLAnchorElement.prototype.click,makeURL=URL.createObjectURL;
 let downloaded,blob;
 try{
   URL.createObjectURL=file=>{blob=file;return makeURL.call(URL,file);};
   HTMLAnchorElement.prototype.click=function(){downloaded={url:this.href,name:this.download};};
   read('Download this page (.csv)').click();
   const file=blob;
   check('a local CSV download carries just the current page of counts',
     downloaded.name==='olympus-raid-history.csv'&&downloaded.url.startsWith('blob:')&&file.type.startsWith('text/csv')&&
     await file.text()==='UTC,Yes\r\n2026-12-12,1');
 }finally{
   URL.createObjectURL=makeURL;
   HTMLAnchorElement.prototype.click=anchorClick;
   if(downloaded)URL.revokeObjectURL(downloaded.url);
 }
 read('All raid operations').click();read('RSVP & attendance review').click();await until(()=>read('Download review totals (.csv)'));
 check('review export is clearly identified as totals',input('Export').readOnly&&input('Export').value.includes('Yes,No'));
 read('All raid operations').click();read('Check client files').click();await until(()=>read('Download this date (.ics)'));
 check('client files use a bounded preview and support calendar imports',input('Client file').maxLength===4000&&input('Load SoftRes, Gargul, Warcraft Logs or calendar file').accept.includes('.ics'));
 read('All raid operations').click();read('Import or export a raid profile').click();await until(()=>read('Download raid profile (.json)'));
 check('profile file has its own preview field and picker',input('Profile file').maxLength===3900&&input('Load raid profile (.json)').accept==='.json');
 read('All raid operations').click();read('Discord Scheduled Event').click();await until(()=>read('Open Discord event'));
 check('native listing opens exactly the Forever event',!read('Other guild')&&read('Open Discord event').rel.includes('noreferrer'));
 read('All raid operations').click();read('Archive signup thread').click();await until(()=>read('Original thread'));
 check('archive points only to the original signup starter',!read('Unrelated message')&&read('Original thread').href.endsWith('/123456789012345678/123456789012345678'));
 read('All raid operations').click();read('Import or export my RSVP').click();await until(()=>read('Download RSVP (.json)'));
 const picker=input('Load my RSVP (.json)'),proposed=input('Olympus RSVP JSON'),beforeFile=postCount;
 const loadLocal=async content=>{
    const dt=new DataTransfer();
    dt.items.add(new File([content],'reply.json',{type:'application/json'}));
    picker.files=dt.files;picker.dispatchEvent(new Event('change',{bubbles:true}));
 };
 await loadLocal('x'.repeat(502));await until(()=>root.textContent.includes('did not fit'));
 check('oversize input is refused as a whole',proposed.value===''&&postCount===beforeFile);
 await loadLocal('{"choice":"tank"}');await until(()=>proposed.value.includes('tank'));
 check('offline client input awaits a signed preview and fits on narrow screens',postCount===beforeFile&&
   proposed.value==='{"choice":"tank"}'&&picker.getBoundingClientRect().right<=innerWidth+1);
 read('Preview my RSVP file').click();await until(()=>read('Confirm my tank reply'));
 check('preview never submits confirmation',postCount===beforeFile+1&&last.value==='form'&&last.fields.file==='{"choice":"tank"}');
 read('All raid operations').click();read('Dice & seat draw').click();await until(()=>root.textContent.includes('Private dice only'));
 check('draw tool opens without submitting a roll',last.value==='view'&&!read('Download this page (.csv)'));
 read('All raid operations').click();
 read('Check raid readiness').click();await until(()=>read('Check again'));
 check('raid readiness looks up this event without provisioning',last.value==='view'&&last.event===id&&root.textContent.includes('Ready to post.'));
 read('All raid operations').click();read('Missing replies').click();await until(()=>input('Other Olympus calendar event ID'));
 const otherId=input('Other Olympus calendar event ID');
 check('missing replies can be opened and fits the viewport',otherId.maxLength===22&&otherId.getBoundingClientRect().right<=innerWidth+1);
 otherId.value='EarlierExample'.padEnd(22,'x');
 read('Compare another raid').click();await until(()=>root.textContent.includes('One reply missing.'));
 check('compare submits the selected date and renders names literally',last.fields.source===otherId.value&&root.textContent.includes('Example <img src=x>')&&!root.querySelector('img'));
 read('All raid operations').click();
 read(transfer).click();await until(()=>input(forumField));
 const forum=input(forumField);
 check('the private transfer requires the reviewed event ID and has a bounded field',forum.required&&forum.maxLength===20&&!linked&&!transferred);
 forum.value=testForum;read('Preview Raid-Helper connection').click();
 await until(()=>read('Connect this event for private confirmation'));
 check('connection preview is event and revision bound, renders untrusted markup literally and transfers nobody',
   last.value==='form'&&last.fields.id===testForum&&last.viewer===viewer&&!linked&&!transferred&&
   !root.querySelector('img')&&root.textContent.includes('Sample <img src=x>'));
 read('Connect this event for private confirmation').click();await until(()=>root.textContent.includes('No signups were written.'));
 check('connecting the organizer preview leaves the RSVP empty',linked&&!transferred&&last.value==='connect-reviewed');
 read('All raid operations').click();read('Recurring signup posts').click();
 await until(()=>input('Days before each raid (1–14)'));
 input('Days before each raid (1–14)').value='2';input('Chicago time (HH:mm, 24-hour clock)').value='12:30';
 read('Preview recurring signup posts').click();await until(()=>read('Confirm posts for new dates'));
 check('custom Chicago timing produces a second confirmation step without enrolling',
   last.value==='form'&&last.fields.days==='2'&&last.fields.time==='12:30'&&root.textContent.includes('2 days before'));
 read('All raid operations').click();read('Advanced templates').click();await until(()=>read('Select export'));
 const exported=input('Export'),imported=input('OLY1 template · first 500 characters');
 read('Select export').click();
 check('export is selectable and read-only, and the multiline import fits the viewport',
   exported.readOnly&&exported.selectionEnd===preset.length&&exported.selectionStart===0&&imported.tagName==='TEXTAREA'&&
   imported.maxLength===500&&imported.getBoundingClientRect().right<=innerWidth+1);
 input('Slot (progression, farm or pickup)').value='farm';imported.value=exported.value;
 read('Preview a guild template').click();await until(()=>read('Save shared farm template'));
 check('all five fields reach the review without changing the shared template',last.value==='form'&&
   last.fields.template===preset&&Object.keys(last.fields).length===5&&!Object.keys(sessionStorage).some(k=>sessionStorage[k].includes('priest/holy=1')));
 organizer=false;forumOwner=false;viewer='example-account-C';operations=operations.slice(0,1);
 await mount(id);read('Raid operations').click();
 check('ordinary attendees cannot open organizer tools from the operations menu',!!read(transfer)&&!read('Advanced templates')&&!read('Recurring signup posts'));
 const attendeeFinder=input('Find a raid tool');
 searchTools('weekly',attendeeFinder);
 check('new viewers get only their own authorized categories and suggestions',input('Category').options.length===2&&
   !root.querySelector('[role="option"]')&&root.textContent.includes('No matching tools'));
 read('Reset filters').click();
 read(transfer).click();await until(()=>read('Confirm my healer RSVP'));
 check('a member sees their own transfer confirmation without the organizer connection form',!input(forumField)&&!transferred);
 const mine=read('Confirm my healer RSVP'),beforeTransfer=postCount;
 mine.click();mine.click();await until(()=>read('Check this tool again'));
 check('a lost RSVP reply offers a status check and repeated clicks never replay it',
   transferred&&postCount===beforeTransfer+1&&!read('Confirm my healer RSVP')&&last.value==='self-reviewed');
 read('Check this tool again').click();await until(()=>root.textContent.includes('You already responded in Olympus.'));
 check('the current RSVP readback does not offer a second transfer',postCount===beforeTransfer+2&&
   last.value==='view'&&last.tool==='transfer'&&!read('Confirm my healer RSVP'));

 // Two historical threads have an automatic organizer-only comparison.
 // Opening, paging and refreshing it must never submit a provider or RSVP action.
 {
   const friday='rW5OoYQFUuI77e8u_TOOFQ',saturday='wgDtefn8l4WV1-sFnCa7fA';
   const post=id=>'https://discord.com/channels/1578862258392408185/'+id+'/'+id;
   const original=post('1580752485042233465'),other=post('1580752989419864275');
   let count=0,attempts=0,reviewer=true,paired=true,answer='ok',release,signupOpen=true;
   function mountPair(eventId){
     root.replaceChildren();
     const panel=mountGuildPlanning340(root,{eventId,api:async(method,url,data)=>{
       const q=new URL(url,location.href).searchParams;
       if(method==='GET'&&q.get('view')==='signup')return {viewer,eventId,revision:6,manager:reviewer,handoff:paired,handoffManager:reviewer&&paired,
         tools:[{key:'transfer',label:transfer}],signupOpen,signupCutoff:forumStart,targets:[],questions:[],assigned:[],starts:forumStart};
       if(method==='GET'&&q.get('view')==='roster')return {viewer,rows:[]};
       if(method==='GET'&&q.get('view')==='handoff'){
         count++;
         if(q.get('event')!==eventId||q.get('revision')!=='6'||answer==='down')throw Error('held');
         const page=Number(q.get('page'));
         const data={viewer:answer==='switched'?'other':viewer,eventId,revision:answer==='stale'?4:6,page,next:page===1?2:null,
           original:answer==='wrong'?other:eventId===friday?original:other,
           lines:['Private handoff · '+page+'/2','Healer · Example '+page+' <img src=x> · Awaiting confirmation'],
           actions:[{label:'Unexpected action',value:'unauthorized'}]};
         if(answer==='delay')await new Promise(done=>{release=done;});
         return data;
       }
       attempts++;
       if(method!=='POST'||data.tool!=='transfer'||data.value!=='view')throw Error('unexpected write');
       return {title:transfer,lines:['Your response is healer.'],actions:[{label:'Confirm my healer RSVP',value:'confirm'}],
         links:[original,other,'https://softres.it/raid/example'].map(url=>({url,label:'External link'}))};
     }});
     panel.open=true;return panel;
   }
   const panel=mountPair(friday);
   await until(()=>read('Next 10'));
   check('the paired date reads a separate named list without creating a signup or rendering markup',
     count===1&&attempts===0&&!!read('Raid-Helper roster')&&!!read('Save targets')&&
     root.querySelector('li')?.textContent.includes('Example 1 <img src=x>')&&!root.querySelector('img')&&
     read('Original signup post')?.href===original&&!read('Unexpected action'));
   read('Next 10').click();await until(()=>read('Previous 10'));
   check('organizer pagination performs a fresh read with the original revision',count===2&&!attempts&&
     root.textContent.includes('Example 2')&&!root.textContent.includes('Example 1'));
   panel.open=false;await until(()=>!root.textContent.includes('Example 2'));
   answer='down';panel.open=true;await until(()=>read('Retry comparison'));
   check('a provider failure leaves hold review, editing and signup controls usable',count===3&&!attempts&&!read('Save targets').disabled&&!!read('My signup')&&!!read('Review existing holds'));
   for(const reason of ['wrong','stale']){
     answer=reason;read('Retry comparison').click();await until(()=>read('Retry comparison'));
     check('rejects a '+reason+' roster comparison without retaining a previous roster',!read('Original signup post')&&!root.querySelector('li'));
   }
   answer='delay';read('Retry comparison').click();await until(()=>!!release);
   answer='ok';read('Raid-Helper roster').click();await until(()=>read('Confirm my healer RSVP'));
   release();await new Promise(r=>setTimeout(r,15));
   check('a delayed read cannot replace the selected tool or allow arbitrary transfer links',attempts===1&&!root.textContent.includes('Example 1')&&
     read('Original signup post')?.href===original&&root.querySelectorAll('a').length===1);
   read('Roster notes').click();await until(()=>read('Next 10'));
   check('private notes and the organizer handoff are visibly separate',!!root.querySelector('[data-handoff="preview"] li')&&
     root.textContent.includes('No current signups on this page.'));
   answer='switched';read('Refresh comparison').click();await until(()=>read('Check current access'));
   check('a viewer change clears the comparison and previous organizer controls',!root.querySelector('li')&&!read('Roster notes')&&!read('Raid-Helper roster'));
   answer='ok';mountPair(saturday);await until(()=>read('Original signup post'));
   check('Saturday links only its own original',read('Original signup post').href===other);
   signupOpen=false;mountPair(friday);await until(()=>read('Original signup post'));
   check('paused signups keep the organizer comparison and release shortcut',!!read('Raid-Helper roster')&&read('Original signup post').href===original);
   signupOpen=true;
   const before=count;
   reviewer=false;mountPair(friday);await until(()=>read('My Raid-Helper RSVP'));
   check('a member sees their own shortcut without prefetching the organizer list',count===before&&attempts===1&&!read('Raid-Helper roster'));
   read('My Raid-Helper RSVP').click();await until(()=>read('Confirm my healer RSVP'));
   check('the personal shortcut reads only and awaits the player’s own confirmation',attempts===2&&!root.querySelector('a'));
   reviewer=true;mountPair(id);await until(()=>read('Save targets'));
   check('a third date cannot opt into the two-date handoff',!read('Raid-Helper roster')&&count===before);
   paired=false;mountPair(friday);await until(()=>read('Save targets'));
   check('a disconnected date stays on the normal signup path',!read('Raid-Helper roster')&&count===before&&attempts===2);
 }
}
