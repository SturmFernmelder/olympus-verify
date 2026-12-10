// Observe startup and exit before waiting for the page callback. Chromium can
// fail with a signal, in which case Node never sets an integer exitCode.
export async function readBrowserScenario(child,result,timeoutMs=20000){
  let diagnostic='',timer;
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
  try{
    return await Promise.race([result,exited.then(reason=>{throw Error('Chromium exited before returning the fixture result ('+reason+'). '+diagnostic);}),
      new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Browser workflow timeout. '+diagnostic)),timeoutMs);})]);
  }finally{
    clearTimeout(timer);
    if(child.pid&&child.exitCode===null&&child.signalCode===null){
      child.kill();
      if(!await stoppedWithin(1500)){
        child.kill('SIGKILL');
        if(!await stoppedWithin(1500)){child.unref();child.stderr?.destroy();throw Error('Chromium did not exit after forced cleanup. '+diagnostic);}
      }
    }
  }
}
