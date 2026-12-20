/** A Forever scheduling role permits editing the same kind of date, never
 * managing its roster. The committing statement must also bind created_by. */
type Roles = { scheduleRaid?: boolean; scheduleEvent?: boolean };
export function creatorKind394(roles: Roles, raid: number | undefined, community: number | undefined) {
  return (raid === 1 && roles.scheduleRaid === true) || (community === 1 && roles.scheduleEvent === true);
}

export function creatorKindSql394(roles: Roles, alias: "e" | "community_events") {
  const raid = roles.scheduleRaid ? `(${alias}.op_id=${alias}.id OR ${alias}.op_id GLOB 'series336:*')` : "0";
  const event = roles.scheduleEvent ? `${alias}.op_id='community370:'||${alias}.id` : "0";
  return `(${raid} OR ${event})`;
}
