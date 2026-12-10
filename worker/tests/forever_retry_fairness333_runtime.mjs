import {
  completeRange333, deferRange333, expireCursor333, freshProgress333, readProgress333,
  recoveringRetry333, retryCursor333, retrySkip333, saveRetryCursor333, visitRetryRow333
} from '../src/forever-role-census333';

export async function checkRetryFairness333(){
  const check=(value,message)=>{if(!value)throw Error(message);};
  const key='local fairness fixture',day=86401,range=74,cell=57;
  const base=(BigInt(range)<<54n)+(BigInt(cell)<<44n),id=n=>String(base+BigInt(n));
  const state=freshProgress333(10);
  deferRange333(state,id(12),10);
  await retryCursor333(state,key,10);
  for(let i=1;i<=4;i++)visitRetryRow333(state,id(i));
  await saveRetryCursor333(state,key,id(4),10);
  expireCursor333(state,10+day);
  check(!JSON.stringify(state).includes(id(4))&&!state.active,'the expired cursor leaves only a coarse floor');
  check(recoveringRetry333(state),'a stale metadata tick can warm the incomplete cell');
  check(await retryCursor333(state,key,10+day,true)===id(-1),'new cursor starts at the broad cell boundary');
  const ids=Array.from({length:12},(_,i)=>id(i+1));
  check(retrySkip333(state,ids)===4,'four previously consumed rows are skipped after expiry');
  await saveRetryCursor333(state,key,id(4),10+day);
  check(!recoveringRetry333(state),'a warmed cursor waits for an actual fresh roster');
  check(await retryCursor333(state,key,11+day)===id(4),'fresh window starts at the first unfinished candidate');
  for(let i=5;i<=8;i++)visitRetryRow333(state,id(i));
  await saveRetryCursor333(state,key,id(8),11+day);
  expireCursor333(state,11+2*day);
  await retryCursor333(state,key,11+2*day);
  check(retrySkip333(state,ids)===8,'successive scarce windows advance within the same dense cell');
  for(let i=9;i<=750;i++)visitRetryRow333(state,id(i));
  await saveRetryCursor333(state,key,id(750),12+2*day);
  expireCursor333(state,12+3*day);
  check(await retryCursor333(state,key,12+3*day,true)===id(-1),'expired dense recovery starts at its coarse floor');
  for(let page=0;page<3;page++){
    const start=page*250+1,rows=Array.from({length:250},(_,i)=>id(start+i));
    check(retrySkip333(state,rows)===rows.length,'each stale tick advances through its 250 metadata rows');
    await saveRetryCursor333(state,key,rows.at(-1),13+3*day+page);
    check(state.floors[range].seen===750,'replayed metadata never increments the durable ordinal');
  }
  check(!recoveringRetry333(state),'no more metadata is needed after a full three-page replay');
  check(await retryCursor333(state,key,20+3*day)===id(750),'the next fresh proof can inspect row 751');
  const later=String(base+(1n<<44n)+77n);
  visitRetryRow333(state,later);
  check(state.floors[range].cell===cell+1&&state.floors[range].seen===1,'changing cells discards the earlier ordinal');
  check(readProgress333(JSON.stringify(state),20+3*day).floors[range].seen===1,'valid progress round-trips');
  completeRange333(state,20+3*day);
  check(Object.keys(state.floors).length===0&&state.retryReceipt.scope==='retry-range-visits','completed range drops its floor and reports visits');
  return true;
}
