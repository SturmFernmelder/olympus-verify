import {mountRaidPlannerTools340} from '/static/raid-planner-tools340.js';

export async function checkPlannerTools340(root,check){
  let live=true,fail=true,release,hold=false;
  const requests=[];
  const api=async(method,path,body)=>{
    if(method!=='GET'||body!==undefined)throw Error('Unexpected planner write');
    const view=new URL(path,location.origin).searchParams.get('view');
    requests.push(view);
    if(view==='polls')return {polls:[{name:'Progression',status:'closed',options:[{startsAt:1900000000,votes:null}]},{name:'Farm',status:'none'}]};
    if(view==='conflicts'){
      if(hold)await new Promise(resolve=>release=resolve);
      if(fail)throw Object.assign(Error('read held'),{data:{message:'Schedule currently held'}});
      return {total:1,checked:2,days:30,truncated:false,conflicts:[{begins:1900000100,first:'Learning raid',second:'Hall raid'}]};
    }
    if(view==='preparation')return {items:[{name:'Flask of Fire',effect:'Spell damage',grade:'C'},{name:'Potion of Protection',effect:'Physical defense',grade:'E'}]};
    throw Error('Unexpected view');
  };
  const find=(sel,txt)=>[...root.querySelectorAll(sel)].find(n=>n.textContent===txt);
  const wait=async test=>{for(let i=0;i<100;i++){if(test())return;await new Promise(r=>setTimeout(r,5));}throw Error('Planner tools did not settle');};
  root.replaceChildren();
  mountRaidPlannerTools340(root,{api,live:()=>live});
  check('member tools open without automatically requesting Discord or copying a calendar',
    requests.length===0&&!!root.querySelector('a[download][href*="view=calendar"]'));
  const alertChoice=root.querySelector('option[value="hour"]').parentElement;
  alertChoice.value="both";alertChoice.dispatchEvent(new Event('change'));
  check('calendar alerts are optional and selecting all three changes only the download URL',
    requests.length===0&&!!root.querySelector('a[download][href*="view=calendar&alerts=both"]'));
  const tool=title=>{const item=find('summary',title).parentElement;item.open=true;return item;};
  const stamp=tool('Discord timestamp');
  const set=(item,key,value)=>{const input=item.querySelector('[name="'+key+'"]');input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));};
  set(stamp,'date','2028-02-29');set(stamp,'time','00:15');set(stamp,'offset','+05:45');
  find('button','Make timestamp').click();
  const epoch=Date.UTC(2028,1,28,18,30)/1000;
  check('planner shares a Discord time from a chosen day and UTC offset without a server request',
    stamp.querySelector('input[readonly]').value==='<t:'+epoch+':F> <t:'+epoch+':R>'&&!requests.length);
  set(stamp,'offset','+18:00');find('button','Make timestamp').click();
  check('a changed, invalid offset clears stale copy text and explains the allowed range',!stamp.querySelector('input[readonly]')&&stamp.textContent.includes('+14:00'));
  const timer=tool('Countdown');
  set(timer,'duration','1m 10s');find('button','Start countdown').click();
  check('a private ticking countdown has shareable Discord text',timer.textContent.includes('remaining')&&timer.querySelector('input[readonly]').value.includes(':R>'));
  find('button','Clear countdown').click();
  check('clearing a timer removes share text locally',!timer.querySelector('input[readonly]')&&!requests.length);
  const dice=tool('Roll dice');
  set(dice,'count','3');set(dice,'sides','6');find('button','Roll now').click();
  check('private dice show each die and the total with no raid write',/3d6 · [1-6] \+ [1-6] \+ [1-6] = \d+/.test(dice.textContent)&&!requests.length);
  set(dice,'count','21');find('button','Roll now').click();
  check('excessive dice are refused and the tools fit the viewport',dice.textContent.includes('Choose 1–20')&&root.scrollWidth<=root.clientWidth+1&&!requests.length);
  find('button','Show poll results').click();await wait(()=>root.textContent.includes('Vote count unavailable'));
  check('closed polls with unknown totals and empty tracks are explained separately',
    root.textContent.includes('Voting has closed. Final results are pending.')&&root.textContent.includes('No current poll.'));
  find('button','Browse preparation items').click();await wait(()=>root.querySelector('input[type=search]'));
  const input=root.querySelector('input[type=search]');
  input.value='physical';input.dispatchEvent(new Event('input'));
  check('preparation items filter locally by effect without another request',
    root.textContent.includes('1 of 2')&&root.textContent.includes('Potion of Protection')&&!root.textContent.includes('Flask of Fire')&&requests.join(',')==='polls,preparation');
  find('button','Check for overlaps').click();await wait(()=>find('button','Try again'));
  fail=false;find('button','Try again').click();await wait(()=>root.textContent.includes('Hall raid'));
  check('retrying a refused conflict read displays the member’s two overlapping raid titles',
    root.textContent.includes('Learning raid / Hall raid')&&!root.textContent.includes('Schedule currently held'));
  hold=true;
  const old=root.querySelector('section:nth-child(2)');
  old.querySelector('button').click();await wait(()=>release);
  live=false;root.replaceChildren();release();await new Promise(r=>setTimeout(r,10));
  check('navigating away discards a pending personal conflict response',!old.textContent.includes('Hall raid')&&!root.textContent);
}
