import { beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueue, flush, pending } from '../../src/storage/outbox';
import { AuthError } from '../../src/api/client';
import type { GamePayload } from '../../src/domain/types';

const p = (id: string, extra = {}) => ({ id, ...extra }) as unknown as GamePayload;
const ids = () => pending().map((x) => x.id);

beforeEach(() => localStorage.clear());

describe('outbox', () => {
  it('replaces same id', () => {
    enqueue(p('a', { v: 1 }));
    enqueue(p('a', { v: 2 }));
    expect(pending()).toHaveLength(1);
    expect((pending()[0] as unknown as { v: number }).v).toBe(2);
  });
  it('corrupt storage yields empty list', () => {
    localStorage.setItem('darts.outbox', 'nope');
    expect(pending()).toEqual([]);
    enqueue(p('a'));
    expect(ids()).toEqual(['a']);
  });
  it('ok empties', async () => {
    enqueue(p('a')); enqueue(p('b'));
    expect(await flush(async () => {})).toBe('ok');
    expect(pending()).toEqual([]);
  });
  it('auth stops, keeps all', async () => {
    enqueue(p('a')); enqueue(p('b'));
    expect(await flush(async () => { throw new AuthError(); })).toBe('auth');
    expect(ids()).toEqual(['a', 'b']);
  });
  it('network error stops, keeps all', async () => {
    enqueue(p('a')); enqueue(p('b'));
    let calls = 0;
    expect(await flush(async () => { calls++; throw new TypeError('fail'); })).toBe('offline');
    expect(calls).toBe(1);
    expect(ids()).toEqual(['a', 'b']);
  });
  it('partial: first ok, second fails', async () => {
    enqueue(p('a')); enqueue(p('b'));
    const r = await flush(async (x) => { if (x.id === 'b') throw new TypeError('x'); });
    expect(r).toBe('offline');
    expect(ids()).toEqual(['b']);
  });
  it('other error keeps item, continues, returns offline', async () => {
    enqueue(p('a')); enqueue(p('b'));
    const r = await flush(async (x) => { if (x.id === 'a') throw new Error('400'); });
    expect(r).toBe('offline');
    expect(ids()).toEqual(['a']);
  });
  it('concurrent flush shares promise', async () => {
    enqueue(p('a'));
    let calls = 0;
    const send = async () => { calls++; };
    const f1 = flush(send), f2 = flush(send);
    expect(f2).toBe(f1);
    await f1;
    expect(calls).toBe(1);
  });
  it('keeps a newer same-id payload enqueued during send', async () => {
    enqueue(p('a', { v: 1 }));
    await flush(async () => { enqueue(p('a', { v: 2 })); });
    expect(pending()).toHaveLength(1);
    expect((pending()[0] as unknown as { v: number }).v).toBe(2);
  });
  it('enqueue returns false instead of throwing when storage fails', () => {
    expect(enqueue(p('a'))).toBe(true);
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
    expect(enqueue(p('b'))).toBe(false);
    spy.mockRestore();
  });
  it('filters junk entries', async () => {
    localStorage.setItem('darts.outbox', JSON.stringify([null, 5, {}, { id: 'a' }]));
    expect(ids()).toEqual(['a']);
    expect(await flush(async () => {})).toBe('ok');
  });
});
