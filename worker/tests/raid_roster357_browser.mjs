export async function checkRoster357(root, check) {
  const app=document.createElement('div');
  app.id='app';root.replaceChildren(app);
  const {default:{signupsPanel,eventCard}}=await import('/fixture-event-ui.js');
  const e={id:'R'.repeat(22),title:'Raid test',canManage:true,organizer:{displayName:'Fixture lead'},revision:2,signupGeneration:1,
    status:'scheduled',startsAt:new Date(Date.now()+86400000).toISOString(),signupClosesAt:new Date(Date.now()+7200000).toISOString(),
    capacity:10,durationMin:180,counts:{yes:7,no:1,tentative:2,accepted:4,confirmed:2,waitlisted:1,provisional:1,earlier:1,byRole:{tank:1,healer:2,damage:3}},
    details:'Leave <strong>text</strong> as text.',roleTargets:{tank:1,healer:2,damage:7}};
  const rows=[
    {displayName:'Zulu',character:'Ñò Spirit',raidRole:'healer',status:'yes',changedSinceRsvp:true,ref:'z'},
    {displayName:'Amber',character:'Meadow',raidRole:'damage',status:'tentative',decision:'bench',ref:'a'},
    {displayName:'Blue',status:'no',ref:'b'}
  ];
  const panel=signupsPanel(e.id,rows,'more',e);
  app.append(eventCard(e,false),panel);
  const visible=()=>[...panel.querySelectorAll('tbody tr')].filter(el=>!el.hidden);
  const controls=panel.querySelector('.rp-roster'),find=controls.querySelector('input');
  const [answer,role,decision,order]=controls.querySelectorAll('select');
  const type=(el,value)=>{el.value=value;el.dispatchEvent(new Event(el===find?'input':'change'));};
  check('event distinguishes signup space and organizer assignments',app.querySelector('.rp-overview').textContent.includes('3 signup places')&&app.textContent.includes('6 unassigned seats'));
  check('event keeps the organizer description plain',app.querySelector('.rp-overview .details').textContent===e.details&&!app.querySelector('.rp-overview .details strong'));
  check('officer decisions and firm seats stay distinct',app.querySelector('.rp-stats').textContent.includes('Confirmed2 / 10')&&app.querySelector('.rp-overview').textContent.includes('1 on officer waitlist'));
  check('roster controls and summary fit the viewport',app.scrollWidth<=innerWidth+1&&controls.scrollWidth<=controls.clientWidth+1);
  const draft=visible()[0].querySelector('select');
  draft.value='accepted';
  type(find,'no spirit');
  check('character matching folds accents and suggests only matching authorized names',visible().length===1&&panel.querySelector('datalist').children.length===1&&panel.querySelector('datalist option').value==='Ñò Spirit');
  type(role,'healer');type(answer,'earlier');type(decision,'undecided');
  check('combined roster filters keep changed-time healer with a draft',visible().length===1&&visible()[0].contains(draft));
  type(decision,'bench');
  check('zero matches warns when additional roster pages exist',visible().length===0&&panel.textContent.includes('Only loaded rows'));
  controls.querySelector('button').click();
  type(order,'displayName');
  check('roster sort retains unsaved controls and distinguishes standby from tentative',visible()[0].textContent.includes('Amber')&&visible()[2].contains(draft)&&draft.value==='accepted');
  type(decision,'bench');
  check('waitlist matches only the officer decision',visible().length===1&&visible()[0].textContent.includes('Amber'));
  controls.querySelector('button').click();
  check('reset restores source order and focus',visible().length===3&&visible()[0].contains(draft)&&document.activeElement===find);
  const reader=signupsPanel(e.id,rows,null,{...e,canManage:false});
  app.replaceChildren(reader);
  check('read-only roster search never offers a decision control',reader.querySelector('input[type=search]')&&!reader.querySelector('tbody select')&&!reader.querySelector('tbody button'));
  check('the saved state distinguishes a previous response, an officer waitlist and a withdrawal',
    [...reader.querySelectorAll('.rp-decision')].map(el=>el.textContent).join()==='Earlier reply,Waitlisted,Unavailable');
  type(reader.querySelector('[aria-label="Filter roster by officer decision"]'),'undecided');
  check('a withdrawal never looks like an outstanding assignment',reader.querySelectorAll('tbody tr:not([hidden])').length===1);
}
