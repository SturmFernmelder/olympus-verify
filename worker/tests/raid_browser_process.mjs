// Each Chromium launch has a separate route and unguessable token. Late HTTP
// callbacks from a closing profile cannot finish the next viewport.
export function browserRun(width,token){
  let stage='startup',count=0,last='',markReady,finish;
  const ready=new Promise(resolve=>{markReady=resolve;});
  const result=new Promise(resolve=>{finish=resolve;});
  return {
    width,token,ready,result,
    describe:()=>width+'px, '+count+' checks passed'+(last?' (last: '+last+')':''),
    receive(key,kind,value){
      if(key!==token||!value||typeof value!=='object')return false;
      if(kind==='ready'){
        if(stage!=='startup'||value.width!==width)return false;
        stage='scenario';markReady();return true;
      }
      if(stage!=='scenario')return false;
      if(kind==='progress'){
        if(!Number.isSafeInteger(value.count)||value.count<=count||typeof value.name!=='string'||!value.name||value.name.length>300)return false;
        count=value.count;last=value.name;return true;
      }
      if(kind!=='result')return false;
      if(typeof value.error!=='string'&&(!Array.isArray(value.checks)||!value.checks.length||value.checks.length<count||!Number.isInteger(value.width)||Math.abs(value.width-width)>2))return false;
      stage='finished';finish(value);return true;
    },
  };
}

// Observe startup and exit before waiting for the page callback. Chromium can
// fail with a signal, in which case Node never sets an integer exitCode.
export async function readBrowserScenario(child,run,{startupMs=45000,scenarioMs=60000}={}){
  let diagnostic='';
  child.stderr?.on('data',chunk=>{diagnostic=(diagnostic+chunk.toString()).slice(-2048);});
  const exited=new Promise(resolve=>{
    if(child.exitCode!==null||child.signalCode!==null){resolve(child.signalCode??child.exitCode);return;}
    child.once('exit',(code,signal)=>resolve(signal??code));
    child.once('error',e=>resolve(e.message));
  });
  async function stoppedWithin(ms){
    let stopTimer;
    try{return await Promise.race([exited.then(()=>true),new Promise(resolve=>{stopTimer=setTimeout(()=>resolve(false),ms);})]);}
    finally{clearTimeout(stopTimer);}
  }
  const early=exited.then(reason=>{throw Error('Chromium exited before returning the fixture result ('+reason+'). '+run.describe()+'. '+diagnostic);});
  async function within(promise,ms,stage){
    let timer;
    try{
      return await Promise.race([promise,early,new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Browser '+stage+' timeout after '+ms+' ms. '+run.describe()+'. '+diagnostic)),ms);
      })]);
    }finally{clearTimeout(timer);}
  }
  try{
    const started=performance.now();
    await within(run.ready,startupMs,'startup');
    const readyAt=performance.now();
    console.log('Chromium page ready after '+Math.round(readyAt-started)+' ms ('+run.width+'px).');
    const result=await within(run.result,scenarioMs,'scenario');
    console.log('Browser scenario returned after '+Math.round(performance.now()-readyAt)+' ms ('+run.width+'px).');
    return result;
  }finally{
    if(child.pid&&child.exitCode===null&&child.signalCode===null){
      child.kill();
      if(!await stoppedWithin(1500)){
        child.kill('SIGKILL');
        if(!await stoppedWithin(1500)){child.unref();child.stderr?.destroy();throw Error('Chromium did not exit after forced cleanup. '+diagnostic);}
      }
    }
  }
}
