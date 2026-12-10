import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readBrowserScenario} from './raid_browser_process.mjs';

const pending=new Promise(()=>{});
const start=script=>spawn(process.execPath,['-e',script],{stdio:['ignore','ignore','pipe'],windowsHide:true});

test('a signalled child is reported whether it exits before or after observation', {timeout:5000},async()=>{
  for(const alreadyExited of [false,true]){
    const child=start('setInterval(()=>{},1000)');
    const observedExit=once(child,'exit');
    await once(child,'spawn');
    if(alreadyExited){child.kill('SIGTERM');await observedExit;}
    const result=readBrowserScenario(child,pending);
    if(!alreadyExited)child.kill('SIGTERM');
    await assert.rejects(result,/exited before returning the fixture result \(SIGTERM\)/);
    assert.equal(child.exitCode,null);assert.equal(child.signalCode,'SIGTERM');
  }
});
test('a startup failure includes its exit code and a bounded diagnostic',{timeout:5000},async()=>{
  const child=start("process.stderr.write('x'.repeat(6000)+'startup diagnostic');process.exitCode=7");
  await assert.rejects(readBrowserScenario(child,pending),e=>e.message.includes('(7)')&&e.message.includes('startup diagnostic')&&e.message.length<2300);
});
