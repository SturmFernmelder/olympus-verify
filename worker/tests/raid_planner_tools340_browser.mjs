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
