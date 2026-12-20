// A client chooses the calendar create ID. A permanent, non-personal receipt
// prevents a late replay even after the administrative audit has aged out.
export const deletionPrefix398 = "event-deleted398:";
export const availableEventId398 = (id: string) =>
  `NOT EXISTS(SELECT 1 FROM site_settings WHERE key='${deletionPrefix398}'||${id})`;
