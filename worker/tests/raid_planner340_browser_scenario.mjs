import {renderRaidPlanner} from '/static/raid-planner.js';

export async function checkPlannerLanding340(h,root,check){
  const RealDate=Date, fixed=new RealDate(2026,6,15,12).getTime();
  const local=(month,day,hour)=>new RealDate(2026,month-1,day,hour).toISOString();
  const event=(id,month,day,hour,minutes,extra={})=>({id:id.replace(/ /g,'').padEnd(22,'x'),title:id,startsAt:local(month,day,hour),signupClosesAt:local(month,day,hour),
    durationMin:minutes,status:'scheduled',capacity:10,organizer:{displayName:'Leader'},counts:{accepted:3,yes:4,no:1,tentative:2},mine:null,...extra});
  const past=event('Morning raid',7,2,12,60),overnight=event('Overnight raid',7,16,23,150,{mine:{status:'yes',decision:'accepted',changedSinceRsvp:true},
    organizer:{displayName:'Ñò Life'},raidMeta:{leader:'Twilight scout',channel:'Summit hall',source:'Discord'},roleTargets:{healer:2,tank:1,damage:7},counts:{accepted:3,yes:4,no:1,tentative:2,byRole:{healer:2,tank:1,damage:1},confirmedByRole:{healer:1,tank:1,damage:1}}}),
    full=event('Full raid',7,18,10,120,{openInterest:true,isRaid:true,roleTargets:{healer:2},counts:{accepted:10,yes:29,no:0,tentative:1,confirmedByRole:{healer:1,tank:2,damage:7}}}),withdrawn=event('Withdrawn signup',7,21,19,50,{mine:{status:'no'},capacity:null}),
    august=event('August raid',8,1,12,60);
  let active=true,requests=[],scenario='normal',release=null,organizer=false,authorityReads=0,releaseAuthority=null;
  window.Date=class extends RealDate {
    constructor(...args){super(...(args.length?args:[fixed]));}
    static now(){return fixed;}
  };
  const wait=async read=>{for(let i=0;i<100;i++){if(read())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Planner view did not settle');};
  const by=(tag,label)=>[...root.querySelectorAll(tag)].find(e=>e.textContent.trim()===label);
  const cards=()=>[...root.querySelectorAll('.rp-event h3 a')].map(el=>el.textContent);
  const selected=()=>root.querySelector('button[aria-pressed=true]');
  const link=label=>by('a',label);
  const schedule=()=>by('button','Schedule a raid');
  const applyFilter=value=>{const select=root.querySelector('[aria-label="Filter raid agenda"]');select.value=value;select.dispatchEvent(new Event('change'));};
  const row=(events,nextCursor=null,canCreate=true)=>({events,nextCursor,canCreate});
  function base(query){
    const c=query.get('cursor');
    if(c)return row([full,withdrawn],null,scenario!=='reader');
    const date=new RealDate(query.get('from'));
    if(date.getMonth()===7)return row([august],null,false);
    if(date.getMonth()!==6)return row([],null,false);
    return row([past,overnight],'continue',scenario!=='reader');
  }
  async function api(method,url,body,options){
    const parsed=new URL(url,location.href),query=parsed.searchParams;
    if(method!=='GET'||body!==undefined||parsed.origin!==location.origin)throw Error('Unexpected planner request');
    if(parsed.pathname==='/api/community/raid-schedule'&&query.get('access')==='1')return {canScheduleEvent:false,canScheduleRaid:false};
    if(parsed.pathname==='/api/community/raid-planning'&&query.get('view')==='templates'){
      authorityReads++;
      if(scenario==='authority_failure')throw Error('Fixture role read unavailable');
      if(scenario==='await_authority')await new Promise(resolve=>{releaseAuthority=resolve;});
      return {organizer,viewer:'private-viewer-scope',slots:[],calendarMode:scenario==='local'?'local':'open'};
    }
    if(parsed.pathname!=='/api/community/events')throw Error('Unexpected planner request');
    requests.push({params:[...query.keys()].sort().join(','),c:query.get('cursor')});
    if(scenario==='suspended'&&!release)return new Promise(resolve=>{release=()=>resolve(row([past],null,true));});
    if(scenario==='failure'&&query.has('cursor'))throw Error('Synthetic page failure');
    if(scenario==='repeat'&&query.has('cursor'))return row([full],'continue');
    if(scenario==='badtype')return row([past],{page:2});
    if(scenario==='empty')return row([past],'');
    if(scenario==='overlap'&&query.has('cursor'))return row([overnight],null);
    return base(query);
  }
  const mount=async(tools=true)=>{
    root.replaceChildren();
    return renderRaidPlanner(root,{h,api,canUseTools:tools,live:()=>active,
      readFailureLine:(el,_err,label,retry)=>el.replaceChildren(label+' ',h('button',{text:'Retry month',onclick:retry}))});
  };
  try{
    scenario='await_authority';organizer=true;await mount();await wait(()=>releaseAuthority);
    check('a legacy Calendar scheduling hint cannot reveal the Forever organizer button before its own permission read',schedule().hidden&&!root.querySelector('[data-create-raid]'));
    releaseAuthority();await wait(()=>!schedule().hidden);scenario='normal';
    check('planner requests the month and then its isolated cursor, preserving all four unique events',requests.length===2&&requests[0].params==='from,to'&&requests[1].params==='cursor'&&cards().length===4);
    check('Forever Discord, Raid-Helper and teams link to their actual destinations',
      link('Forever #raid-signups').href==='https://discord.com/channels/1578862258392408185/1578862259348832438'&&
      link('Forever Raid-Helper calendar').href==='https://raid-helper.xyz/calendar/1578862258392408185'&&link('Raid teams').hash==='#/community/raid-teams'&&
      link('Mount Olympus rosters').hash==='#/community/raid-teams/b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5'&&
      link('Forever #raid-announcements').href==='https://discord.com/channels/1578862258392408185/1578863624179548270');
    check('upcoming first exposes the next active raid ahead of expired dates',cards()[0]==='Overnight raid'&&cards().at(-1)==='Morning raid');
    const toggleFilters=root.querySelector('[aria-controls="rp-choices"]'),toggleLinks=root.querySelector('[aria-controls="rp-links"]');
    const visible=id=>!!root.querySelector('#'+id).getClientRects().length;
    const phone=matchMedia('(max-width:860px)').matches;
    check('the desktop shows all controls while mobile initially prioritizes the agenda',visible('rp-links')===!phone&&visible('rp-choices')===!phone);
    if(phone){toggleFilters.click();toggleLinks.click();}
    check('raid destinations and advanced filters are reachable',visible('rp-links')&&visible('rp-choices'));
    if(phone)toggleLinks.click();
    const search=root.querySelector('.rp-find input'),reset=root.querySelector('.rp-filters .rp-btn');
    const query=s=>{search.value=s;search.dispatchEvent(new Event('input'));};
    const filterBy=(label,value)=>{const c=root.querySelector('[aria-label="'+label+'"]');c.value=value;c.dispatchEvent(new Event('change'));};
    const keyIn=key=>search.dispatchEvent(new KeyboardEvent('keydown',{key,cancelable:true}));
    const initialReads=requests.length;
    const builder=by("summary","Raid composition builder");
    builder.click();await wait(()=>root.querySelector(".comp394"));
    filterBy("Draft size","10");
    filterBy("Damage target","5");
    check("standalone composition builder supports editable ten-player targets without agenda or roster changes",
      root.querySelectorAll(".comp394 .cp-party").length===2&&root.querySelector(".cp-rating b").textContent==="0 / 100"&&
      root.querySelector(".cp-hint").textContent.includes("1 flexible")&&requests.length===initialReads&&root.scrollWidth<=innerWidth+1);
    const divisionLink = [...root.querySelectorAll("a")].find(a=>a.hash==="#/community/raid-division");
    check("the Discord division link explains both ways to manage rooms",
      !!divisionLink && /40-player raid leader/i.test(divisionLink.textContent) && /server owner/i.test(divisionLink.textContent));
    builder.click();
    search.focus();query('scout summit');
    check('a scoped planner search can find the leader and meeting room on one raid',cards().join()==='Overnight raid');
    search.focus();query('07/10');
    check('a numeric day cannot match a 10-player cap or a start hour',cards().length===0);
    query('07/16 no life');
    check('local numeric date combines with organizer terms',cards().join()==='Overnight raid');
    query('2026-07-18');
    check('a complete ISO date selects a single start day',cards().join()==='Full raid');
    query('11pm');
    check('short time matches local raid start',cards().join()==='Overnight raid');
    query('no life 16');
    check('name accents, dates and month-scoped suggestions match without another fetch',cards().join()==='Overnight raid'&&search.getAttribute('aria-expanded')==='true'&&requests.length===initialReads);
    keyIn('ArrowDown');check('suggestion is announced and keeps keyboard focus',document.activeElement===search&&document.getElementById(search.getAttribute('aria-activedescendant')).textContent.includes('Overnight raid'));
    keyIn('Escape');check('Escape closes suggestions without losing the typed query',search.value==='no life 16'&&search.getAttribute('aria-expanded')==='false');
    filterBy('Raid size','20');check('a contradictory size gives a recoverable empty result',!cards().length&&!!root.querySelector('.rp-empty'));
    reset.click();filterBy('Role still needed','healer');
    check('unconfirmed requests do not fill a target and a full group can still be short of healers',cards().join()==='Overnight raid,Full raid'&&root.textContent.includes('1 Healer'));
    check('a seat accepted at an earlier start never displays a current confirmation badge',
      root.querySelector('.rp-revisit')?.textContent.includes('Start changed')&&!root.querySelector('.rp-revisit .rp-response'));
    applyFilter('signup');check('open interest survives a full roster with more replies than seats',cards().join()==='Overnight raid,Full raid'&&
      root.textContent.includes('Leader selects seats')&&!!link('Groups & signups')&&!root.textContent.includes("Signups full"));
    if(phone)toggleFilters.click();
    check('the mobile filter label keeps every applied constraint',toggleFilters.textContent.includes("Open signups")&&toggleFilters.textContent.includes("Needs healers"));
    if(phone)toggleFilters.click();
    applyFilter('all');
    filterBy('Role still needed','tank');check('a filled tank target is excluded',!cards().length);
    reset.click();applyFilter('due');check('changed time and missing replies, excluding a withdrawal',cards().join()==='Overnight raid,Full raid');
    reset.click();filterBy('Sort events','space');check('unlimited capacity sorts first by open space',cards()[0]==='Withdrawn signup');
    reset.click();check('filter reset restores all events and their direct roster links',cards().length===4&&link('Roster & waitlist').hash.endsWith('/roster')&&requests.length===initialReads);
    const route=location.hash;schedule().click();await wait(()=>root.querySelector('details[data-create-raid]')?.open);
    check('a current Forever organizer opens the inline basic form with zero saved templates',location.hash===route&&!!by('button','Create raid')&&!!root.querySelector('input[type=datetime-local]'));
    check('the planner grid and navigation fit the tested viewport',root.scrollWidth<=innerWidth+1&&root.querySelector('.planner-days').getBoundingClientRect().right<=innerWidth+1);
    const showCalendar=by('button','Show calendar');
    if(showCalendar)showCalendar.click();
    const day=date=>root.querySelector('[data-date="2026-07-'+date+'"]');
    const {raidThemes357,raidArt357}=await import('/static/raid-art357.js');
    check('54 registered WoW themes are distinct, including both PRIME dates and ambiguous wings',
      raidThemes357.length===54&&new Set(raidThemes357.map(t=>raidArt357(t.label).icon)).size===54&&
      raidArt357('B/1 Barrows Deep (10)').key==='BD'&&raidArt357('B Hyjal Summit (20)').key==='HYJAL'&&
      raidArt357('Dire Maul East').key==='DME'&&raidArt357('Unknown dragon').key==='raid');
    check('the planner shows confirmed role progress and icon calendar without a provider read',
      !!day(16).querySelector('.rp-day-icon')&&root.querySelector('.rp-slot-healer progress')?.max===2);
    by('button','Show event titles').click();
    check('expanded calendar shows the date titles and stays in bounds',day(16).querySelector('.rp-day-titles')?.getBoundingClientRect().height>0&&root.scrollWidth<=innerWidth+1);
    by('button','Compact calendar').click();
    if(phone&&toggleFilters.getAttribute('aria-expanded')==='false')toggleFilters.click();
    const picker=root.querySelector('.rp-checks');picker.querySelector('summary').click();
    const searchInstances=picker.querySelector('input[type=search]');searchInstances.value='hyjal';searchInstances.dispatchEvent(new Event('input'));
    check('the instance picker searches its local icon list',picker.querySelectorAll('label:not([hidden])').length===1);
    picker.querySelector('input[value=HYJAL]').click();
    check('checking an absent instance yields a clear empty result',cards().length===0);
    picker.querySelector('.btn').click();reset.click();
    const compact=root.querySelector('.rp-density');compact.click();
    check('compact presentation keeps every date and roster link',cards().length===4&&!!link('Roster & waitlist')&&root.querySelector('.rp-compact'));
    compact.click();
    day(17).click();
    check('a raid crossing local midnight appears on the following day with day selection and keyboard focus retained',
      cards().join()==='Overnight raid'&&selected()?.dataset.date==='2026-07-17'&&document.activeElement===selected());
    by('button','Show full month').click();applyFilter('mine');
    check('My signups shows a positive response and excludes a withdrawal',cards().join()==='Overnight raid');
    applyFilter('open');
    check('Open places excludes full and past events while admitting an unlimited future raid',cards().join()==='Overnight raid,Withdrawn signup');
    applyFilter('past');
    check('Past events filter returns the completed raid',cards().join()==='Morning raid');
    applyFilter('all');by('button','Next month').click();await wait(()=>cards().includes('August raid'));
    check('moving to a new month resets the selected day while a false Calendar hint cannot revoke Forever authority',cards().length===1&&!selected()&&!schedule().hidden);
    by('button','Previous month').click();await wait(()=>cards().length===4);
    organizer=false;
    for(const mode of ['repeat','overlap','badtype','empty','failure']){
      scenario=mode;requests=[];await mount();
      check('planner holds partial events and schedule permission on '+mode,!!by('button','Retry month')&&cards().length===0&&schedule().hidden&&requests.length<=2);
      scenario='normal';by('button','Retry month').click();await wait(()=>cards().length===4);
    }
    scenario='local';organizer=true;await mount();await wait(()=>!schedule().hidden);
    check('Olympus-only mode retains scheduling and Forever destinations without a vendor link',!!link('Forever #raid-signups')&&!link('Forever Raid-Helper calendar'));
    scenario='authority_failure';organizer=false;const beforeFailure=authorityReads;await mount();await wait(()=>authorityReads>beforeFailure);
    by('summary','Guild raid templates and points').click();await wait(()=>by('button','Check current access'));
    check('failed Forever authority leaves scheduling hidden while calendar browsing works',cards().length===4&&schedule().hidden);
    scenario='normal';const priorReads=authorityReads;await mount(false);
    check('a read-only member sees calendar and Forever links with protected schedule and charter tools unavailable',schedule().hidden&&!link('Raid teams')&&!link('Mount Olympus rosters')&&!root.querySelector('details.planner-tools')&&cards().length===4&&authorityReads===priorReads);
    root.replaceChildren();
    const sharedCalls=[];
    await renderRaidPlanner(root,{h,canUseTools:false,scheduleOnly:true,focusRaid:august.id,live:()=>active,
      readFailureLine:(_el,err)=>{throw err;},
      api:async(method,url)=>{
        const route=new URL(url,location.href),q=route.searchParams;
        if(method!=='GET'||route.pathname!=='/api/community/raid-schedule')throw Error('Private planner request');
        if(q.get('access')==='1')return {canScheduleEvent:true,canScheduleRaid:true};
        sharedCalls.push(q.get('id')||new RealDate(q.get('from')).getMonth());
        return {raids:[{id:august.id,title:august.title,startsAt:august.startsAt,capacity:20,openPlaces:4,
          organizer:{displayName:'Hidden creator'},raidMeta:{leader:'Hidden leader',channel:'Hidden meeting room',source:'Private source'},
          endsAt:local(8,1,13),signupClosesAt:august.signupClosesAt}],next:null};
      }});
    check('a homepage raid opens its actual month and date with open places and no roster or organizer disclosure',
      sharedCalls.join()===august.id+',7' && selected()?.dataset.date==='2026-08-01' && root.querySelector('.rp-event h3')?.textContent===august.title &&
      root.textContent.includes('4 signups left') && !link('Roster & waitlist') && !root.querySelector('[aria-label="Role still needed"]') &&
      !root.textContent.includes('Organizer ·') && !root.querySelector('details.planner-tools') && root.scrollWidth<=innerWidth+1);
    check('fresh scheduling authority surfaces both forms without granting roster access',
      !schedule().hidden && !link('Schedule an event').hidden && link('Schedule an event').hash==='#/community/calendar/new');
    const sharedSearch=root.querySelector('.rp-find input');
    sharedSearch.value='hidden';sharedSearch.dispatchEvent(new Event('input'));
    check('a schedule-only view does not render, suggest or search guild-only details',
      !root.querySelector('.rp-event') && !root.textContent.includes('Hidden') && !root.textContent.includes('Private source') &&
      !root.querySelector('#rp-suggestions [role=option]') && sharedCalls.length===2);
    scenario='suspended';release=null;const before=mount();await wait(()=>release);
    by('button','Next month').click();await wait(()=>cards().includes('August raid'));release();await before;
    check('a late request from the previous month leaves the selected month intact',cards().join()==='August raid'&&schedule().hidden);
    scenario='suspended';release=null;const stale=mount();await wait(()=>release);
    active=false;root.replaceChildren(h('p',{text:'Another route'}));release();await stale;
    check('navigating away during a calendar read prevents the old response from rendering',root.textContent==='Another route');
  }finally{window.Date=RealDate;}
}
