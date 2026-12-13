// Keep the original weekly representation in the signed series. Round to
// whole wall days before advancing, including across local time transitions.
// 24 days leaves room to skip one DST gap inside the 30+21 day anchor window.
export function cadenceDays354(weeks:unknown):number{
  if(typeof weeks!=='number')return 0;
  const days=Math.round(weeks*7);
  return days>=1&&days<=24&&days/7===weeks?days:0;
}
export function cadenceLabel354(weeks:number){
  const d=cadenceDays354(weeks);
  return d===7?'Every week':d===14?'Every two weeks':d===1?'Every day':'Every '+d+' days';
}
export function cadenceField354(v:string){
  if(!/^(?:[1-3]w?|(?:[1-9]|1\d|2[0-4])d)$/.test(v))throw Error('Enter 1–3 weeks, or use the day suffix, e.g. 10d for ten days.');
  return v.endsWith('d')?parseInt(v,10)/7:parseInt(v,10);
}
