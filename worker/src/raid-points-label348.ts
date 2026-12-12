// A distinct ledger group keeps an adjustment out of a raid's attendance
// credit and all 99 lots. The wallet can still explain it after event expiry.
// Append only. The operation and reason slots are part of the ledger format.
export const operations348=['set','multiply','split','add','subtract'] as const;
export const reasons348=['correction','bonus','decay','share','season'] as const;
export const group348=/^DKP([0-4])([0-4])[A-Za-z0-9_-]{17}$/;
export function adjustmentLabel348(group:string){
  const match=group348.exec(group);
  return match?operations348[Number(match[1])]+' · '+reasons348[Number(match[2])]:null;
}
