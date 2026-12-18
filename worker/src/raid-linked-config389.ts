/** Owner-approved exceptions, by calendar occurrence. The two signup IDs are
 * references in the original descriptions, never Scheduled Event IDs. No
 * inference from a similar name, shared start or membership of a series. */
type Original={starts:number;ends:number;signup?:string;notice?:string;native?:string;voice?:string};
export const links389:Record<string,Original>={
  rW5OoYQFUuI77e8u_TOOFQ:{starts:1797645600,ends:1797660000,signup:'1580752485042233465',notice:'1580752332336136255',voice:'1578862260984614933',native:'1580756953989255299'},
  'wgDtefn8l4WV1-sFnCa7fA':{starts:1797732000,ends:1797746400,signup:'1580752989419864275',notice:'1580753084014010443',voice:'1580699393932132363',native:'1580756617824174210'},
  rjSAl4fmrP4BzfrBgCzvwi:{starts:1798855200,ends:1798869600,native:'1583208789274927256'}
};
export const isLinked389=(id:string)=>Object.hasOwn(links389,id);
export const linkedDates389=Object.keys(links389).map(id=>"'"+id+"'").join(',');
