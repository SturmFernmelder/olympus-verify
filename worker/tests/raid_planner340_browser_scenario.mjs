import {renderRaidPlanner} from '/static/raid-planner.js';

export async function checkPlannerLanding340(h,root,check){
  const RealDate=Date, fixed=new RealDate(2026,6,15,12).getTime();
  const local=(month,day,hour)=>new RealDate(2026,month-1,day,hour).toISOString();
  const event=(id,month,day,hour,minutes,extra={})=>({id:id.replace(/ /g,'').padEnd(22,'x'),title:id,startsAt:local(month,day,hour),signupClosesAt:local(month,day,hour),
    durationMin:minutes,status:'scheduled',capacity:10,counts:{accepted:3},mine:null,...extra});
  const past=event('Morning raid',7,2,12,60),overnight=event('Overnight raid',7,16,23,150,{mine:{status:'yes'}}),
    full=event('Full raid',7,18,10,120,{counts:{accepted:10}}),withdrawn=event('Withdrawn signup',7,21,19,50,{mine:{status:'no'},capacity:null}),
    august=event('August raid',8,1,12,60);
  let active=true,requests=[],scenario='normal',release=null,organizer=false,authorityReads=0,releaseAuthority=null;
  window.Date=class extends RealDate {
    constructor(...args){super(...(args.length?args:[fixed]));}
    static now(){return fixed;}
  };
  const wait=async read=>{for(let i=0;i<100;i++){if(read())return;await new Promise(resolve=>setTimeout(resolve,10));}throw Error('Planner view did not settle');};
  const by=(tag,label)=>[...root.querySelectorAll(tag)].find(e=>e.textContent.trim()===label);
  const cards=()=>[...root.querySelectorAll('.fixture-card')].map(el=>el.textContent);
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
      eventCard:(e)=>h('a',{class:'fixture-card',href:'#/community/calendar/'+encodeURIComponent(e.id),text:e.title}),
      readFailureLine:(el,_err,label,retry)=>el.replaceChildren(label+' ',h('button',{text:'Retry month',onclick:retry}))});
  };
  try{
    scenario='await_authority';organizer=true;await mount();await wait(()=>releaseAuthority);
    check('a legacy Calendar scheduling hint cannot reveal the Forever organizer button before its own permission read',schedule().hidden&&!root.querySelector('[data-create-raid]'));
    releaseAuthority();await wait(()=>!schedule().hidden);scenario='normal';
    check('planner requests the month and then its isolated cursor, preserving all four unique events',requests.length===2&&requests[0].params==='from,to'&&requests[1].params==='cursor'&&cards().length===4);
    check('Forever Discord, Raid-Helper and teams link to their actual destinations',
      link('Forever #raid-signups').href==='https://discord.com/channels/1578862258392408185/1578862259348832438'&&
      link('Forever Raid-Helper calendar').href==='https://raid-helper.dev/calendar/1578862258392408185'&&link('Raid teams').hash==='#/community/raid-teams'&&
      link('Mount Olympus rosters').hash==='#/community/raid-teams/b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5'&&
      link('Forever #raid-announcements').href==='https://discord.com/channels/1578862258392408185/1578863624179548270');
    const route=location.hash;schedule().click();await wait(()=>root.querySelector('details[data-create-raid]')?.open);
    check('a current Forever organizer opens the inline basic form with zero saved templates',location.hash===route&&!!by('button','Create raid')&&!!root.querySelector('input[type=datetime-local]'));
    check('the planner grid and navigation fit the tested viewport',root.scrollWidth<=innerWidth+1&&root.querySelector('.planner-days').getBoundingClientRect().right<=innerWidth+1);
    const day=date=>root.querySelector('[data-date="2026-07-'+date+'"]');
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
    scenario='suspended';release=null;const before=mount();await wait(()=>release);
    by('button','Next month').click();await wait(()=>cards().includes('August raid'));release();await before;
    check('a late request from the previous month leaves the selected month intact',cards().join()==='August raid'&&schedule().hidden);
    scenario='suspended';release=null;const stale=mount();await wait(()=>release);
    active=false;root.replaceChildren(h('p',{text:'Another route'}));release();await stale;
    check('navigating away during a calendar read prevents the old response from rendering',root.textContent==='Another route');
  }finally{window.Date=RealDate;}
}
