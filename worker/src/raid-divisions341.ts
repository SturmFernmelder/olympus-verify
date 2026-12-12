/** These are views of one charter. User-entered names never establish PRIME identity.
 * Masks describe the existing eight five-player groups, not Discord entitlements. */
export const PRIME_CHARTER341='b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5';
const layouts=[
  ['main','',255],['a','A',15],['b','B',240],
  ['a1','A1',3],['a2','A2',12],['b1','B1',48],['b2','B2',192],
] as const;

export function divisions341(teamId:string) {
  const prime=teamId===PRIME_CHARTER341;
  return layouts.map(([key,suffix,mask])=>{
    const groups=Array.from({length:8},(_,i)=>i+1).filter(n=>mask & (1<<(n-1)));
    const size=groups.length*5;
    const name=suffix?'Raid '+suffix:'Main Raid';
    const label=prime?'OLYMPUS PRIME '+name+' ('+size+')':name+' · '+size+' players';
    return {key,mask,groups,size,label};
  });
}

export interface DivisionSeat341 {
  id:string;character:string;state:string;groupNumber:number|null;isOfficer:number;isLeader:number;
}
/** Called only with the privacy-filtered, active seats returned to a current team member.
 * Leads are existing charter leadership seated in the group. This projection cannot
 * appoint anyone or authorize an operation, and an unassigned primary remains visible
 * in the full team roster until a manager chooses their group. */
export function divisionRosters341(teamId:string,members:DivisionSeat341[],voice=new Map<string,string>()) {
  const founder=members.find(s=>s.isLeader===1);
  return divisions341(teamId).map(d=>{
    const seats=members.filter(s=>s.state==='primary'&&s.groupNumber!==null&&d.groups.includes(s.groupNumber));
    const leads=d.key==='main'?(founder?[founder]:[]):seats.filter(s=>s.isLeader===1||s.isOfficer===1);
    return {...d,seatIds:seats.map(s=>s.id),leads:leads.map(s=>s.character),
      ...(teamId===PRIME_CHARTER341&&voice.has(d.key)?{voiceUrl:voice.get(d.key)}:{})};
  });
}
export type DivisionRoster341=ReturnType<typeof divisionRosters341>[number];
