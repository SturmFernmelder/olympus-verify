// Isolated signed-in site with production metadata and real rendering. No guild or provider writes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
import {browserRun,readBrowserScenario} from './raid_browser_process.mjs';

async function scenario(width,token) {
  const send=async(kind,obj)=>{
    const res=await fetch('/fixture/'+token+'/'+kind,{method:'POST',body:JSON.stringify(obj)});
    if(!res.ok)throw Error('Fixture callback rejected '+kind+' for '+innerWidth+'px');
  };
  const checks=[],find=q=>document.querySelector(q),all=q=>[...document.querySelectorAll(q)];
  function check(name,pass){if(!pass)throw Error(name);checks.push(name);}
  async function wait(name,condition){
    const start=performance.now();
    while(!condition()) {
      if(performance.now()-start>6000)throw Error(name+' — '+document.body.innerText.slice(0,300));
      await new Promise(r=>setTimeout(r,35));
    }
  }
  const errors=[];
  window.addEventListener('error',e=>errors.push(e.message));
  window.addEventListener('unhandledrejection',e=>errors.push(String(e.reason)));
  await send('ready',{width});
  try {
    check('Requested viewport is rendered at '+width+'px, observed '+innerWidth,innerWidth===width);
    await import('/static/app.js');
    await wait('Home announcements',()=>find('.homeGuildNews372 summary'));
    await wait('Upcoming raids',()=>all('.homeRaid370').length===3);
    const headings=all('main h2').filter(el=>!el.closest('.inv395')).map(el=>el.textContent.trim());
    check('Home order '+headings.join(' / '),['Application','Contribute to the guild bank','Olympus in game','Raid planner','Guild news','World of Warcraft news'].every((t,i)=>headings[i]===t));
    const cards=all('.homePriorities372 > section');
    check('Top actions fit the viewport',cards.length===2 && cards.every(c=>c.getBoundingClientRect().right<=innerWidth+1));
    check('Desktop side by side and mobile stacked',width>1000?cards[0].offsetTop===cards[1].offsetTop:cards[1].offsetTop>cards[0].offsetTop);
    check('Expired and scheduled notices excluded',all('.homeGuildNews372 summary').length===1 && find('.homeGuildNews372').textContent.includes('Signup news'));
    await wait('Personal raid invitations and approved seat',()=>all('.inv395 article').length===3);
    const [seat,yes,no]=all('.inv395 article');
    check('A seat offer requires a separate dated RSVP and only the unexpired offer is shown',
      all('.inv395 .inv417-offer').length===1&&seat.querySelector('.btn').hash==='#/community/calendar/'+'E'.repeat(22)&&
      seat.querySelector('strong')&&seat.querySelectorAll('time[datetime]').length===2&&
      find('#seat-offers417')&&!find('#seat-offers417').hidden);
    const inviteButton=(label,box=document)=>[...box.querySelectorAll('button')].find(b=>b.textContent===label);
    check('Home shows personal, unexpired invitations with local and server time, deadline and separate seat decision',
      yes.querySelector('a').hash==='#/community/calendar/'+'A'.repeat(22)&&
      yes.textContent.includes('Server · ')&&yes.textContent.includes('Reply by')&&
      yes.querySelector('a.btn').hash===yes.querySelector('a').hash&&document.documentElement.scrollWidth<=innerWidth+1);
    check('A suggested role directs the member to the application without a one-click RSVP',
      yes.textContent.includes('Healer')&&yes.querySelectorAll('button').length===1&&!!inviteButton('Decline',yes));
    const decline=inviteButton('Decline',no);decline.click();decline.click();
    await wait('Decline without choosing a role',()=>no.textContent.includes('Invitation declined'));
    const nav=find('#nav-menu-resources');
    check('Resources retains useful links',!!nav?.querySelector('a[href="#/addons"]'));
    for(const link of ['guide/member','guide/officer','roles','governance','organization','treasury-plan'])
      check('Hidden in Resources '+link,!nav.querySelector('a[href="#/'+link+'"]'));
    find('.week394-invite').click();
    await wait('Weekly poll',()=>all('.week394 .wa-grid button').length===168);
    const weekly=label=>all('.week394 button').find(b=>b.textContent.startsWith(label));
    const myZone=find('select[aria-label="My time zone"]');
    check('All time zones',myZone.options.length>400);
    myZone.value='America/Chicago';myZone.dispatchEvent(new Event('change'));
    find('.wa-sizes input').click();
    weekly('Add hours').click();
    check('Weekend range adds eight hours',all('.wa-grid button[aria-pressed="true"]').length===8);
    weekly('Undo').click();
    check('Undo local edit',all('.wa-grid button[aria-pressed="true"]').length===0);
    weekly('Add hours').click();
    const fits=()=>document.documentElement.scrollWidth<=innerWidth+1;
    check('Availability editor fits',fits());
    weekly('Save my hours').click();
    await wait('Weekly save',()=>weekly('Update my hours'));
    check('Saved zone and hours',find('select[aria-label="My time zone"]').value==='America/Chicago'&&all('.wa-grid button[aria-pressed="true"]').length===8);
    weekly('Organizer results').click();
    await wait('Raid size cards',()=>all('.wa-summaries button').length===3);
    check('Most popular four-hour window',find('.wa-summaries strong').textContent==='2 / 40');
    check('Same size prior attendance first',find('.wa-list li strong').textContent==='Test returning');
    const displayZone=find('select[aria-label="Display time zone"]');
    displayZone.value='UTC';displayZone.dispatchEvent(new Event('change'));
    all('.wa-summaries button')[2].click();
    check('Quarter-hour evening remains selectable from UTC',find('.wa-list li strong').textContent==='Test Nepal'&&find('.wa-list h3').textContent.includes('12:15'));
    all('.wa-summaries button')[1].click();
    check('One-hour response does not inflate four-hour count',!find('.wa-list li'));
    const length=find('select[aria-label="Full raid length"]');
    length.value='1';length.dispatchEvent(new Event('change'));
    check('One-hour window includes one eligible response',find('.wa-list li strong').textContent==='Test brief');
    check('Results fit',fits());
    weekly('My hours').click();
    weekly('Withdraw answer').click();
    all('.week394 button').find(b=>b.textContent==='Withdraw').click();
    await wait('Withdrawal',()=>find('.week394').textContent.includes('Answer withdrawn'));
    check('Ordinary response clears privileged data',!weekly('Organizer results')&&!find('.wa-list'));
    location.hash='#/community/raid-division';
    const division=label=>all('.division394 button').find(b=>b.textContent===label);
    const message=()=>find('.dv-status')?.textContent||'';
    await wait('Division claim',()=>division('Review claim'));
    const team=find('.division394 input');
    team.value='@everyone';division('Review claim').click();
    check('Invalid division names stay local',!division('Claim division')&&message().includes('valid'));
    team.value='Silver Oak';division('Review claim').click();
    check('The claim describes its Discord changes before confirmation',find('.dv-confirm').textContent.includes('seven roles')&&fits());
    division('Cancel').click();division('Review claim').click();
    const claim=division('Claim division');claim.click();claim.click();
    await wait('Uncertain setup stops',()=>message().includes('could not be confirmed'));
    check('A lost setup answer leaves only a readback',!!division('Check current division')&&!division('Resume setup'));
    division('Check current division').click();
    await wait('Readback requires explicit resume',()=>division('Resume setup'));
    check('Reading an unfinished division does not advance it',find('.division394 progress').value===13);
    division('Resume setup').click();
    await wait('Setup finishes',()=>division('Review assignment'));
    check('All seven Discord rooms fit with their names and links',all('.dv-rooms a').length===7&&fits());
    const member=()=>{
      find('.dv-fields input[type=text]').value='<@!100000000000000002>';
      const group=find('.dv-fields select');
      group.value='B1';group.dispatchEvent(new Event('change'));
    };
    member();find('.dv-fields input[type=checkbox]').click();
    check('Assistants can only receive permission in a matching room',
      [...find('[aria-label="Assistant room"]').options].map(o=>o.value).join()==='B,B1');
    division('Review assignment').click();
    check('Confirmation identifies all three roles and the mute permission',find('.dv-confirm p').textContent.includes('20-player B and 10-player B1')&&
      find('.dv-confirm p').textContent.includes('mute members')&&fits());
    division('Confirm assignment').click();
    await wait('Assignment',()=>message()==='Assignment confirmed.');
    member();division('Review removal').click();
    check('Removal explicitly includes assistant access',find('.dv-confirm p').textContent.includes('delegated assistant'));
    division('Confirm removal').click();
    await wait('Removal',()=>message()==='Removal confirmed.');
    division('Check current division').click();
    await wait('Lost leadership',()=>message().includes('Access requires'));
    check('A role refusal clears existing rooms and controls',!find('.dv-rooms')&&!division('Review assignment'));
    location.hash='#/community/calendar/'+'A'.repeat(22)+'/roster';
    await wait('Raid invitation controls',()=>find('.inv395-management summary')&&find('.rg-board .rg-party'));
    check('No stray null in the empty group board',!find('.rg-board').textContent.includes('null'));
    const manage=()=>find('.inv395-management'),action=label=>inviteButton(label,manage());
    manage().querySelector('summary').click();
    await wait('Checked manager access',()=>action('Preview invitation'));
    const person=manage().querySelector('input[type=text]');
    person.value='100000000000000001';
    action('Preview invitation').click();
    check('Ordinary raids still block self-invitations',manage().textContent.includes('Select another player'));
    person.value='<@!100000000000000002>';
    manage().querySelector('select').value='healer';
    action('Preview invitation').click();
    await wait('Review named invite',()=>action('Send invitation'));
    check('Review shows one member, the destination and no HTML interpretation',
      manage().textContent.includes('<strong>Fixture</strong>')&&!manage().querySelector('strong strong')&&
      manage().textContent.includes('#raid-announcements')&&fits());
    action('Cancel').click();
    check('Cancelling keeps the form and sends nothing',person.value==='<@!100000000000000002>'&&!!action('Preview invitation')&&!action('Send invitation'));
    const search=manage().querySelector('input[type=search]');
    search.value='Test';search.dispatchEvent(new Event('input'));
    await wait('Discord lookup',()=>manage().querySelector('[role=option]'));
    search.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));
    check('Discord lookup selects one ID',person.value==='100000000000000003');
    action('Preview invitation').click();
    await wait('Review selected user',()=>action('Send invitation'));
    const sendInvite=action('Send invitation');sendInvite.click();sendInvite.click();
    await wait('Held Discord delivery',()=>manage().textContent.includes('Don’t send it again')&&manage().querySelector('.inv395-list li'));
    check('One pending website invite shown, no second Discord attempt',manage().textContent.includes('Discord delivery unconfirmed')&&fits());
    manage().querySelector('input[type=text]').value='100000000000000004';
    action('Preview invitation').click();
    await wait('Prepare uncertain send',()=>action('Send invitation'));
    action('Send invitation').click();
    await wait('Lost invitation answer',()=>manage().textContent.includes('Delivery is uncertain'));
    check('An unknown send result permits readback only',!!action('Check current invitations')&&!action('Send invitation')&&!action('Preview invitation'));
    action('Check current invitations').click();
    await wait('Stale account refused',()=>manage().textContent.includes('unavailable'));
    check('An account change drops all names and invitation controls',!manage().querySelector('.inv395-list')&&!action('Preview invitation'));
    for(const [letter,mode] of [['C','silent'],['D','mention']]){
      const previous=manage();
      location.hash='#/community/calendar/'+letter.repeat(22)+'/roster';
      await wait('Open an isolated raid',()=>manage()&&manage()!==previous);
      manage().querySelector('summary').click();
      await wait('Owner mode',()=>action('Preview invitation'));
      const delivery=manage().querySelector('[aria-label="Test delivery"]');
      check('Owner self-test defaults to website only and has no recipient input',delivery?.value==='silent'&&!manage().querySelector('input')&&fits());
      delivery.value=mode;
      action('Preview invitation').click();
      await wait('Self-test review',()=>action('Send invitation'));
      check('Self-test review discloses delivery '+mode,manage().textContent.includes('100000000000000001')&&
        manage().textContent.includes(mode==='silent'?'No Discord message will be sent':'#raid-announcements, mentions only you')&&fits());
      action('Cancel').click();
      check('Cancel preserves selected delivery',delivery.isConnected&&delivery.value===mode);
      action('Preview invitation').click();
      await wait('Repeat self-test review',()=>action('Send invitation'));
      const submit=action('Send invitation');submit.click();submit.click();
      await wait('Self-test receipt',()=>manage().querySelector('.inv395-list li'));
      check('Completed test has no invitation controls '+mode,!action('Preview invitation')&&!manage().querySelector('input')&&
        manage().textContent.includes(mode==='silent'?'No Discord message sent':'Discord mention sent'));
    }
    location.hash='#/community';
    const cardsFor=['guild-rosters','community/directory','community/raid-teams'];
    const images=()=>cardsFor.map(h=>find('main a.card[href="#/'+h+'"] img'));
    await wait('Load all three Community images',()=>images().every(i=>i?.naturalWidth>0));
    check('Unique Community art',new Set(images().map(i=>i.src)).size===3);
    location.hash='#/vote';
    await wait('Officer review',()=>all('.reviewRow370').length===2);
    const filter=find('[aria-label="Application type"]');
    filter.value=[...filter.options].find(o=>/leading/i.test(o.textContent)).value;
    filter.dispatchEvent(new Event('change'));
    check('The leading filter identifies only the interested applicant',all('.reviewRow370').length===1 && find('.reviewRow370').textContent.includes('Fixture Leader'));
    find('.reviewRow370').click();
    await wait('Officer detail',()=>find('.availability372'));
    const week=find('select[aria-label="Availability week"]'),panel=find('.availability372');
    // A midnight in the viewer's zone may split the applicant's single morning into two lines.
    const original=all('.availability-pair372 > div:nth-child(2) b').map(el=>el.textContent);
    check('Original local hours beside viewer time',panel.textContent.includes('Your time')&&panel.textContent.includes('Asia/Kathmandu')&&
      original.some(x=>x.startsWith('06:00–'))&&original.some(x=>x.includes('–09:00')));
    const firstWeek=panel.textContent;
    week.value='1';week.dispatchEvent(new Event('change'));
    check('Next week has a different date',panel.textContent!==firstWeek);
    check('Officer schedule fits the viewport',document.documentElement.scrollWidth<=innerWidth+1);
    location.hash='#/apply';
    await wait('Application form',()=>find('#application-choices'));
    const options=all('input[name=membership]');
    check('Three regular membership choices',options.length===3 && ['Guild membership only','Guild membership and raiding','Guild membership and raid leading'].every(t=>find('#application-choices').textContent.includes(t)));
    const zone=find('#f-availTz');
    check('Time zone in the about section',!!zone && !!(zone.compareDocumentPosition(find('#application-availability'))&Node.DOCUMENT_POSITION_FOLLOWING));
    const region=find('#f-region');
    check('Required zone follows region',zone.required && region && (width<1000||Math.abs(region.getBoundingClientRect().top-zone.getBoundingClientRect().top)<4));
    check('User can choose a fractional time zone',Array.from(zone.options).some(o=>o.value==='Asia/Kolkata'||o.value==='Asia/Calcutta'));
    const consent=find('#application-choices input[type=checkbox]');
    for(const i of [2,1,0]){
      options[i].click();
      check('Choice '+i+' respects optional alerts',options[i].checked && !consent.checked && consent.disabled===(i===0));
      if(i===1)consent.click();
    }
    check('No horizontal page scroll',document.documentElement.scrollWidth<=innerWidth+1);
    check('No browser exceptions '+errors.join(', '),!errors.length);
    await send('result',{width:innerWidth,checks});
  }catch(error){await send('result',{error:String(error.stack||error)+' '+errors.join(', ')});}
}

const source=await build({entryPoints:['src/site-data.ts'],bundle:true,platform:'node',write:false,format:'esm'});
const {meta}=await import('data:text/javascript;base64,'+Buffer.from(source.outputFiles[0].contents).toString('base64'));
const now=Math.floor(Date.now()/1000);
const boot={signedIn:true,inServer:true,now,user:{id:'100000000000000001',username:'Fixture',canVote:true},settings:{applicationsOpen:true,newsOn:true},
  applicationEditorProof:'test-only',meta:meta(),votes:[],friends:[],reserved:[],nominatedFor:[],application:null,
  community:{subject:{discordId:'100000000000000001'},capabilities:{applicantWrite:true,armyRead:true,confirmedGuildData:true,communityRead:true},features:{events:true,directory:true,profiles:true}}};
const raids=[1,2,3].map(i=>({id:'raid'+i,title:'Practice '+i,openPlaces:i,startsAt:new Date((now+86400*i)*1000),signupClosesAt:new Date((now+3600*i)*1000)}));
const inviteRaid={...raids[0],id:'A'.repeat(22),isRaid:true,status:'scheduled',capacity:10,durationMin:180,openInterest:true,
  details:'Fixture',canManage:true,organizer:{displayName:'Test'},revision:2,signupGeneration:1,
  counts:{yes:0,no:0,tentative:0,accepted:0,byRole:{tank:0,healer:0,damage:0}}};
const ownerTests=['C','D'].map(c=>({...inviteRaid,id:c.repeat(22),title:'TEST ONLY '+c}));
const notices=[{title:'Expired',postedAt:now-100,until:now-1},{title:'Upcoming',postedAt:now+10000,until:now+50000},{title:'Signup news',postedAt:now-10,until:now+3600}].map(x=>({...x,body:'Test notice'}));
const items=['Fixture Leader','Fixture Member'].map((character,i)=>({character,id:'10000000000000000'+(i+2),lane:'member',status:'submitted',level:57,raiding:i===0,raidLeading:i===0}));
const review={...items[0],fields:[],avail:'e'+'0'.repeat(41),availTz:'Asia/Kathmandu',tally:{support:0,oppose:0,mine:0},votingOpen:true};
const candidates=[process.env.OLYMPUS_CHROMIUM,process.env.CHROME_BIN,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
let executable,active;
for(const f of candidates)try{await fs.access(f);executable=f;break;}catch{}
assert.ok(executable,'Set OLYMPUS_CHROMIUM to an installed Chromium browser');
const profiles=await fs.mkdtemp(path.join(os.tmpdir(),'olympus-member-browser-'));
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1'),route=url.pathname;
  if(!active || req.headers.host!=='127.0.0.1:'+server.address().port){res.writeHead(403).end();return;}
  if(route==='/fixture/'+active.token && req.method==='GET'){
    // Full Chromium can clamp the outer window to a desktop minimum. Give the
    // actual site the specified viewport, just like the raid-team browser fixture.
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
    res.end('<!doctype html><iframe title="Member site" style="border:0" width="'+active.width+'" height="900" src="'+route+'/page#/"></iframe>');
    return;
  }
  if(route==='/fixture/'+active.token+'/page' && req.method==='GET'){
    const data=JSON.stringify(boot).replaceAll('<','\\u003c');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"});
    res.end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/static/app.css"><body><div id="app"></div><script type="application/json" id="boot">'+data+'</script><script type="module">('+scenario.toString()+')('+active.width+',"'+active.token+'")</script>');return;
  }
  if(route.startsWith('/fixture/'+active.token+'/')&&req.method==='POST'){
    let body='';for await(const part of req){body+=part;if(body.length>24000){res.writeHead(413).end();return;}}
    try{const ok=active?.receive(route.split('/')[2],route.split('/')[3],JSON.parse(body));res.writeHead(ok?200:400).end();}
    catch{res.writeHead(400).end();}return;
  }
  if(route==='/api/community/raid-planning'&&req.method==='POST'){
    let raw='';for await(const chunk of req)raw+=chunk;
    const body=JSON.parse(raw),scope='fixture-weekly-394',saved=body.mode==='save';
    if(body.action==='invite395'){
      const viewer='fixture-viewer',event=inviteRaid.id;
      const ok=fields=>res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,account:boot.user.id,viewer,...fields}));
      const reject=()=>res.writeHead(409).end('{}');
      const test=ownerTests.find(t=>t.id===body.event);
      if(test){
        const mode=test===ownerTests[0]?'silent':'mention',delivery=mode==='silent'?'private':'sent';
        if(body.op==='list')return ok({canInvite:true,selfTestOnly:true,canSelfTest:!active[mode],revision:2,
          pending:active[mode]?[{name:'Fixture',delivery}]:[]});
        if(body.user!==boot.user.id||body.selfTest!==mode||body.viewer!==viewer||body.revision!==2)return reject();
        if(body.op==='preview')return ok({name:'Fixture',selfTest:mode,channel:mode==='silent'?null:'#raid-announcements',
          title:test.title,startsAt:test.startsAt,token:'test-'+mode});
        if(body.op!=='send'||body.token!=='test-'+mode)return reject();
        active[mode]=(active[mode]||0)+1;
        return ok({delivery});
      }
      if(body.op==='inbox')return ok({offers:['E','F'].map((c,i)=>({id:c.repeat(22),title:'Offered seat '+c,
        startsAt:raids[0].startsAt,deadline:i?now-100:now+600,durationMin:180})),invitations:raids.map((row,i)=>({
        id:'ABC'[i].repeat(22),title:row.title,startsAt:row.startsAt,durationMin:180,suggestedRole:i?'':'healer',key:'fixture-'+i,
        expiresAt:i===2?new Date((now-1)*1000):row.signupClosesAt
      }))});
      if(body.op==='list'&&body.event===event){
        active.inviteLists=(active.inviteLists||0)+1;
        return ok({canInvite:true,revision:2,pending:active.inviteSends?[{name:'Test raider',delivery:'held'}]:[],
          ...(active.inviteLists>2?{account:'100000000000000009'}:{})});
      }
      if(body.viewer!==viewer)return reject();
      if(body.op==='reply'){
        const index=active.answers??0;
        if(index!==0||body.key!=='fixture-1'||body.choice!=='absent'||body.event!=='B'.repeat(22))return reject();
        active.answers=index+1;
        return ok({choice:body.choice});
      }
      if(body.event!==event||body.revision!==2)return reject();
      if(body.op==='preview')return ok({name:'<strong>Fixture</strong>',channel:'#raid-announcements',title:inviteRaid.title,
        startsAt:inviteRaid.startsAt,token:'preview-'+body.user});
      if(body.op==='send'&&body.token==='preview-'+body.user){
        active.inviteSends=(active.inviteSends||0)+1;
        if(body.user==='100000000000000003'&&body.role==='healer'&&active.inviteSends===1)return ok({delivery:'held'});
        if(body.user==='100000000000000004'&&active.inviteSends===2){res.writeHead(200).end('{');return;}
      }
      return reject();
    }
    if(body.action==='division394'){
      // Another tab completed 13 steps when the user explicitly checks after
      // the first lost response. Any replay or stale revision is refused.
      const i=active.division??0,op=['read','claim','advance','read','advance','advance','assign','remove','read'][i];
      const viewer='fixture-division',roles=['40','20 A','20 B','10 A1','10 A2','10 B1','10 B2'];
      const expected=op===body.op&&(op==='read'? Object.keys(body).length===2 :
        body.viewer===viewer&&body.revision==='v'+(i-1));
      if(!expected||!op||(op==='claim'&&body.name!=='Silver Oak')||
          (['assign','remove'].includes(op)&&(body.user!=='100000000000000002'||body.group!=='B1'||
            body.assistant!==(op==='assign'?'B':undefined)))){res.writeHead(409).end('{}');return;}
      active.division=i+1;
      if(i===2){res.writeHead(200).end('{');return;}
      if(i===8){res.writeHead(403).end('{}');return;}
      const steps=[0,0,0,13,14,15,15,15][i],name=i?'Silver Oak':'';
      const rooms=roles.slice(0,Math.max(0,steps-8)).map((role,n)=>({label:name+' · '+role,
        link:'https://discord.com/channels/1578862258392408185/10000000000000001'+n}));
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({viewer,ok:true,account:boot.user.id,
        revision:'v'+i,name,steps,total:15,rooms,phase:i===0?'new':steps===15?'ready':'building'}));return;
    }
    const ok=body.action==='weekly394' && (body.mode==='read'||(body.viewer===scope&&
      (saved?body.revision===0&&body.hours.length===168&&body.sizes.join()==='40':body.revision===1&&body.mode==='withdraw')));
    const voter={sizes:[40],zone:'America/Chicago',hours:body.hours,updated:now};
    const answer={ok,viewer:scope,account:boot.user.id,revision:saved?1:0,mine:saved?voter:null,
      zones:['UTC',...Intl.supportedValuesOf('timeZone')],organizer:body.mode!=='withdraw',
      responses:saved?[{...voter,name:'Fixture',history:[]},{...voter,name:'Test returning',history:[40]},
        {...voter,name:'Test brief',sizes:[20],hours:'1'+'0'.repeat(167),history:[]},
        {...voter,name:'Test Nepal',zone:'Asia/Kathmandu',sizes:[10],hours:'0'.repeat(18)+'1111'+'0'.repeat(146),history:[]}]:[]};
    res.writeHead(ok?200:409,{'Content-Type':'application/json'}).end(JSON.stringify(answer));return;
  }
  if(req.method==='GET'&&route.startsWith('/api/')){
    const json=route==='/api/community/raid-schedule'?{raids}:route==='/api/news'&&url.searchParams.get('view')==='announcements'?{notices}:
      route==='/api/raider-applications'?(url.searchParams.has('applicant')?review:{items,next:null}):
      route==='/api/community/event'?{event:ownerTests.find(t=>t.id===url.searchParams.get('id'))??inviteRaid,groupSeats:[],signups:[],nextCursor:null}:
      route==='/api/search'?{results:[{id:'100000000000000003',label:'Test raider'}]}:
      route==='/api/resource-updates'?{sources:[]}:route==='/api/me'?boot:null;
    res.writeHead(json?200:404,{'Content-Type':'application/json'}).end(JSON.stringify(json??{}));return;
  }
  const ext=path.extname(route),mime={'.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'}[ext];
  if(mime&&/^\/static\/(?:[\w-]+\/)*[\w-]+\.[a-z0-9]+$/i.test(route)){
    try{const file=await fs.readFile(new URL('../public'+route,import.meta.url));res.writeHead(200,{'Content-Type':mime}).end(file);return;}catch{}
  }
  res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
  for(const width of [1440,390]){
    active=browserRun(width,randomUUID());
    // Keep the isolated Edge instance attached until the fixture finishes.
    const edgeFlags=process.platform==='win32' && /msedge\.exe$/i.test(executable)?['--edge-skip-compat-layer-relaunch']:[];
    const child=spawn(executable,[...edgeFlags,'--headless=new','--no-first-run','--disable-background-networking','--disable-extensions','--disable-sync','--hide-scrollbars',
      '--window-size='+Math.max(width+32,800)+',980','--user-data-dir='+path.join(profiles,String(width)),
      'http://127.0.0.1:'+server.address().port+'/fixture/'+active.token+'#/'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
    const result=await readBrowserScenario(child,active);
    assert.equal(result.error,undefined,result.error);
    assert.equal(active.answers,1);
    assert.equal(active.inviteSends,2);
    assert.equal(active.silent,1);
    assert.equal(active.mention,1);
    assert.ok(Math.abs(width-result.width)<=2);
    console.log(JSON.stringify({width,checks:result.checks.length}));
  }
}finally{
  server.closeAllConnections();await new Promise(r=>server.close(r));
  if(path.dirname(profiles)===path.resolve(os.tmpdir())&&path.basename(profiles).startsWith('olympus-member-browser-'))
    await fs.rm(profiles,{recursive:true,force:true,maxRetries:5,retryDelay:175}).catch(()=>{});
}
