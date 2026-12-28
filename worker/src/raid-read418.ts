import { errorRef, heldCause } from './log';

// The planner confirmation and its calendar readback are separate HTTP
// requests. Bind recovery to these routes, never a user-supplied body or query.
export function raidSessionScope418(path: string): 'planner' | 'calendar' | undefined {
  if (path === '/api/community/raid-planning') return 'planner';
  if (path === '/api/community/event' || path === '/api/community/events' ||
      path === '/api/community/events/rsvp' || path === '/api/community/events/decide') return 'calendar';
  return undefined;
}

type Phase = 'schema' | 'session' | 'privacy';
type Pressure = 'resource_window' | 'queue_timeout' | 'queue_full' | 'storage_overloaded';

// The .417 logs collapsed queue pressure and the 10 s resource window into
// storage_overloaded. Keep this finer classification local and never log
// provider text. Treat only the original D1 overload family as recoverable.
function pressure(error: unknown): Pressure | undefined {
  if (heldCause(error) !== 'storage_overloaded') return;
  try {
    let e = error;
    for (let depth = 0; depth < 2 && e instanceof Error; depth++, e = e.cause) {
      const text = e.message.slice(0, 2048).replace(/^D1_ERROR:\s*/, '');
      if (text.startsWith('D1 DB is overloaded. Too many resources consumed within a 10 second window')) return 'resource_window';
      if (text.startsWith('D1 DB is overloaded. Requests queued for too long')) return 'queue_timeout';
      if (text.startsWith('D1 DB is overloaded. Too many requests queued')) return 'queue_full';
    }
    return 'storage_overloaded';
  } catch { return; }
}

function pause(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal?.addEventListener('abort', finish, { once: true });
  });
}

// .418: only the named, stand-alone SELECT proofs before dispatch may use
// this. Never wrap a handler, a membership refresh, a claim or a write.
// Space attempts over the whole D1 window, with jitter to avoid a stampede.
const WINDOW_MS = [1200, 3000, 6300] as const;
export async function raidRead418<T>(read: () => Promise<T>, phase: Phase, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    if (signal?.aborted) throw new DOMException('Request cancelled', 'AbortError');
    try { return await read(); }
    catch (error) {
      const cause = pressure(error);
      if (!cause || signal?.aborted) throw error;
      const delay = cause === 'resource_window' ? WINDOW_MS[attempt] : attempt === 0 ? 1000 : undefined;
      try { console.warn('raid proof overload', phase, errorRef(error), cause, delay ? 'retry' : 'held'); } catch {}
      if (!delay) throw error;
      await pause(delay + Math.floor(Math.random() * 250), signal);
    }
  }
}
