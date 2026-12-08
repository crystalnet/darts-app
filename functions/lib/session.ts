// Stateless session tokens: `${expiresAt}.${base64url(HMAC-SHA256(secret, expiresAt))}`.
const enc = new TextEncoder()

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
}

const toB64Url = (buf: ArrayBuffer): string =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

function fromB64Url(s: string): Uint8Array<ArrayBuffer> | null {
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
    return Uint8Array.from(bin, (c) => c.charCodeAt(0))
  } catch {
    return null
  }
}

export async function signSession(secret: string, expiresAt: number): Promise<string> {
  const payload = String(expiresAt)
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload))
  return `${payload}.${toB64Url(sig)}`
}

export async function verifySession(secret: string, token: string, now: number): Promise<boolean> {
  const [payload, sig, ...rest] = token.split('.')
  if (!payload || !sig || rest.length > 0 || !/^\d+$/.test(payload)) return false
  const sigBytes = fromB64Url(sig)
  if (!sigBytes) return false
  // subtle.verify compares in constant time
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), sigBytes, enc.encode(payload))
  return ok && Number(payload) > now
}
