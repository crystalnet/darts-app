import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, AuthError } from '../../src/api/client';
import { isLoggedIn } from '../../src/storage/session';

const mock = (status: number, body?: unknown) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })));
afterEach(() => vi.unstubAllGlobals());

describe('api client', () => {
  it('login success sets the logged-in flag, any 401 clears it', async () => {
    localStorage.clear();
    mock(204);
    await api.login('pw');
    expect(isLoggedIn()).toBe(true);
    mock(401);
    await expect(api.players()).rejects.toBeInstanceOf(AuthError);
    expect(isLoggedIn()).toBe(false);
  });
  it('401 -> AuthError', async () => {
    mock(401);
    await expect(api.players()).rejects.toBeInstanceOf(AuthError);
  });
  it('500 -> Error with status', async () => {
    mock(500);
    await expect(api.games()).rejects.toThrow(/500/);
    await expect(api.games()).rejects.toMatchObject({ status: 500 });
    await expect(api.games()).rejects.toBeInstanceOf(ApiError);
  });
  it('parses json and sends credentials', async () => {
    mock(200, [{ id: 'a' }]);
    expect(await api.players()).toEqual([{ id: 'a' }]);
    const [url, init] = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/api/players');
    expect(init.credentials).toBe('same-origin');
  });
  it('204 login resolves', async () => {
    mock(204);
    await expect(api.login('pw')).resolves.toBeUndefined();
  });
  it('network failure surfaces TypeError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(api.players()).rejects.toBeInstanceOf(TypeError);
  });
});
