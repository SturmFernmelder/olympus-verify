import {spawn} from 'node:child_process';
import {EventEmitter,once} from 'node:events';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {browserRun,readBrowserScenario} from './raid_browser_process.mjs';

const width=390;
const token='a'.repeat(32);
const nextTurn=()=>new Promise(resolve=>setImmediate(resolve));
const virtualChild=()=>Object.assign(new EventEmitter(),{exitCode:null,signalCode:null});
const start=script=>spawn(process.execPath,['-e',script],{stdio:['ignore','ignore','pipe'],windowsHide:true});

test('a signalled child is reported whether it exits before or after observation', {timeout:5000},async()=>{
  for(const alreadyExited of [false,true]){
    const child=start('setInterval(()=>{},1000)');
    const observedExit=once(child,'exit');
    await once(child,'spawn');
    if(alreadyExited){child.kill('SIGTERM');await observedExit;}
    const result=readBrowserScenario(child,browserRun(width,token));
    if(!alreadyExited)child.kill('SIGTERM');
    await assert.rejects(result,/exited before returning the fixture result \(SIGTERM\)/);
    assert.equal(child.exitCode,null);assert.equal(child.signalCode,'SIGTERM');
  }
});
test('a startup failure includes its exit code and a bounded diagnostic',{timeout:5000},async()=>{
  const child=start("process.stderr.write('x'.repeat(6000)+'startup diagnostic');process.exitCode=7");
  await assert.rejects(readBrowserScenario(child,browserRun(width,token)),e=>e.message.includes('(7)')&&e.message.includes('startup diagnostic')&&e.message.length<2300);
});

test('a clean child exit already observed by Node rejects immediately',async()=>{
  const child=virtualChild();
  child.exitCode=0;
  await assert.rejects(readBrowserScenario(child,browserRun(width,token)),/exited.*\(0\)/i);
});

test('cold startup leaves the whole scenario budget available',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const run=browserRun(width,token);
  const observed=readBrowserScenario(virtualChild(),run,{startupMs:100,scenarioMs:25});
  await nextTurn();
  t.mock.timers.tick(99);
  assert.equal(run.receive(token,'ready',{width}),true);
  await nextTurn();
  t.mock.timers.tick(24);
  const body={width,checks:['fixture complete']};
  assert.equal(run.receive(token,'result',body),true);
  assert.deepEqual(await observed,body);
});

test('startup timeout identifies a browser which never became ready',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const run=browserRun(width,token);
  const failed=assert.rejects(readBrowserScenario(virtualChild(),run,{startupMs:10,scenarioMs:50}),error=>
    /startup/i.test(error.message)&&/timeout|timed out/i.test(error.message));
  await nextTurn();
  t.mock.timers.tick(10);
  await failed;
});

test('scenario timeout identifies the newest completed assertion after stale or foreign progress',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const run=browserRun(width,token);
  const failed=assert.rejects(readBrowserScenario(virtualChild(),run,{startupMs:30,scenarioMs:15}),error=>
    /scenario|workflow/i.test(error.message)&&/timeout|timed out/i.test(error.message)
      &&error.message.includes('11')&&error.message.includes('Roster selected')&&!error.message.includes('Old callback'));
  assert.equal(run.receive(token,'ready',{width}),true);
  await nextTurn();
  assert.equal(run.receive(token,'progress',{count:11,name:'Roster selected'}),true);
  for(const [callbackToken,count] of [[token,10],[token,11],['b'.repeat(32),12]]){
    assert.equal(run.receive(callbackToken,'progress',{count,name:'Old callback'}),false);
  }
  t.mock.timers.tick(15);
  await failed;
});

test('callbacks belong to one run and viewport; settled results reject late delivery',async()=>{
  const run=browserRun(width,token);
  const prior='b'.repeat(32);
  assert.equal(run.receive(prior,'ready',{width}),false);
  assert.equal(run.receive(token,'ready',{width:1440}),false);
  assert.equal(run.receive(token,'ready',{width}),true);
  await run.ready;
  assert.equal(run.receive(prior,'result',{width,checks:['Other run']}),false);
  assert.equal(run.receive(token,'result',{width:1440,checks:['Other viewport']}),false);
  const body={width,checks:['Current viewport complete']};
  assert.equal(run.receive(token,'result',body),true);
  assert.deepEqual(await run.result,body);
  assert.equal(run.receive(token,'result',{width,error:'late callback'}),false);
  assert.equal(run.receive(token,'progress',{count:99,name:'late callback'}),false);
});
