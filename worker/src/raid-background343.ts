import {remindersDue355,advanceReminders355} from './raid-reminders355';
import {mirrorDue355,advanceMirror355} from './raid-board355';
import {nativeDue349,advanceNative349} from './raid-native349';
import {archiveDue349,advanceArchive349} from './raid-archive349';
import {webhooksDue348,advanceWebhooks348} from './raid-webhooks348';
import type {Env} from './env';
import {errorRef} from './log';

import {boardDue343,advanceBoard343} from './raid-board343';
import {resourcesDue343,advanceResources343} from './raid-resources343';
// Eligibility is evaluated inside the existing five-minute signed continuation.
const expired="key GLOB 'raid-tools343:*' AND CASE WHEN json_valid(value) THEN json_extract(value,'$.retain')<=unixepoch() END";
export const opsDue343='('+expired+') OR ('+boardDue343+') OR ('+resourcesDue343+') OR ('+webhooksDue348+') OR ('+nativeDue349+') OR ('+archiveDue349+') OR ('+mirrorDue355+') OR ('+remindersDue355+')';
export async function advanceOps343(env:Env){
 for(const task of [advanceBoard343,advanceResources343,advanceWebhooks348,advanceNative349,advanceArchive349,advanceMirror355,advanceReminders355]) {
   try{await task(env);}catch(error){console.warn('raid_ops_held',errorRef(error));}
 }
 await env.DB.prepare('DELETE FROM site_settings WHERE key IN (SELECT key FROM site_settings WHERE '+expired+' LIMIT 10)').run();
}
