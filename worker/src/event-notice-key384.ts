// Shared by the manual publisher, mirror and automatic scheduler. The same
// creation guard must be evaluated inside each writer's claim transaction.
export const eventNoticeKey384='event-announce384:';
export const eventNoticeFree384=(id:'e.id'|'community_events.id'|'?1')=>`(NOT EXISTS(SELECT 1 FROM site_settings n384
   WHERE n384.key='${eventNoticeKey384}'||${id})
 AND NOT EXISTS(SELECT 1 FROM privacy_provider_messages c384
   WHERE c384.operation_id='${eventNoticeKey384}'||${id}))`;
