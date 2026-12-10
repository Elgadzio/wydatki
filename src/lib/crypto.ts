// Szyfrowanie end-to-end: klucz powstaje z hasła głównego (PBKDF2-SHA256)
// i nigdy nie opuszcza urządzenia. Dane w OneDrive to wyłącznie szyfrogram AES-256-GCM.

const ITERATIONS = 600_000
const enc = new TextEncoder()
const dec = new TextDecoder()

export interface Envelope {
  v: 1
  iv: string
  ct: string
}

function toB64(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

export function newSalt(): string {
  return toB64(crypto.getRandomValues(new Uint8Array(16)))
}

/** Klucz jest nieeksportowalny: można go zapisać w IndexedDB, ale nie da się go z niej odczytać jako bajty. */
export async function deriveKey(password: string, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

export async function encryptJSON(key: CryptoKey, data: unknown): Promise<Envelope> {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(data)))
  return { v: 1, iv: toB64(iv), ct: toB64(new Uint8Array(ct)) }
}

export async function decryptJSON<T>(key: CryptoKey, env: Envelope): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(env.iv) }, key, fromB64(env.ct))
  return JSON.parse(dec.decode(pt)) as T
}

export async function sha256Hex(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(s))
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
