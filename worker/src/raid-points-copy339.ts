/** A malformed historical record must not cross the D1 export boundary. Only
 * the fixed amount, lot, receipt and event accounting fields are projected. */
export const pointsToken339=(column:string)=>`typeof(${column})='text' AND length(CAST(${column} AS BLOB))=22 AND instr(${column},char(0))=0 AND ${column} NOT GLOB '*[^A-Za-z0-9_-]*'`;
const instant339=(name:string)=>`typeof(${name})='integer' AND ${name} BETWEEN 1 AND 253402300799`;
export const validPointsSql339=`(${pointsToken339('receipt')} AND ${pointsToken339('event_id')} AND ${instant339('starts_at')} AND ${instant339('at')}
 AND typeof(lot)='integer' AND lot BETWEEN 0 AND 99 AND typeof(amount)='integer' AND abs(amount) BETWEEN 1 AND 10000
 AND ((kind='award' AND lot=0 AND amount>0 AND reversed_receipt IS NULL) OR (kind='spend' AND lot>0 AND amount<0 AND reversed_receipt IS NULL)
 OR (kind='reverse' AND reversed_receipt IS NOT NULL AND ${pointsToken339('reversed_receipt')} AND ((lot=0 AND amount<0) OR (lot>0 AND amount>0)))))`;
