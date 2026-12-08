// The session cookie is HttpOnly, so the app can't see it. This flag remembers whether
// a login succeeded, so the app can open on Login (not Home) when there is no session,
// while still starting offline on Home after a login. Any 401 clears it.
const KEY = 'darts.loggedIn';

export function isLoggedIn(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function setLoggedIn(v: boolean): void {
  try {
    if (v) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // storage unavailable: worst case the app opens on Login
  }
}
