import type { GamePayload } from '../domain/types';
import { AuthError } from '../api/client';

const KEY = 'darts.outbox';

export function pending(): GamePayload[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(v)) return [];
    // drop junk entries so later x.id access can never throw
    return v.filter((x): x is GamePayload => !!x && typeof x === 'object' && typeof x.id === 'string');
  } catch {
    return [];
  }
}

function write(list: GamePayload[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false; // quota / security error
  }
}

/** Adds a payload; an existing entry with the same id is replaced in place. Returns false if persisting failed (never throws). */
export function enqueue(p: GamePayload): boolean {
  const list = pending();
  const i = list.findIndex((x) => x.id === p.id);
  if (i >= 0) list[i] = p;
  else list.push(p);
  return write(list);
}

let running: Promise<'ok' | 'auth' | 'offline'> | null = null;

/**
 * Sends queued payloads in order, removing each on success.
 * AuthError -> stop, 'auth'. Network TypeError -> stop, 'offline'.
 * Any other Error (e.g. 400) -> keep the item, continue with the rest, and
 * report 'offline' at the end (something is still pending).
 * A call while a flush is running returns the running promise.
 */
export function flush(send: (p: GamePayload) => Promise<void>): Promise<'ok' | 'auth' | 'offline'> {
  if (running) return running;
  running = run(send).finally(() => {
    running = null;
  });
  return running;
}

async function run(send: (p: GamePayload) => Promise<void>): Promise<'ok' | 'auth' | 'offline'> {
  let failed = false;
  for (const item of pending()) {
    try {
      await send(item);
      // re-read; keep the entry if a newer version of the same id was enqueued during the await
      const sent = JSON.stringify(item);
      write(pending().filter((x) => JSON.stringify(x) !== sent));
    } catch (e) {
      if (e instanceof AuthError) return 'auth';
      if (e instanceof TypeError) return 'offline';
      failed = true;
    }
  }
  return failed ? 'offline' : 'ok';
}
