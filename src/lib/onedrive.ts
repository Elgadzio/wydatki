import { InteractionRequiredAuthError, PublicClientApplication, type AccountInfo } from '@azure/msal-browser'

// Uprawnienie tylko do folderu aplikacji (OneDrive/Aplikacje/<nazwa aplikacji>),
// a nie do całego dysku.
const SCOPES = ['Files.ReadWrite.AppFolder', 'User.Read']
const GRAPH = 'https://graph.microsoft.com/v1.0/me/drive/special/approot'

export const CLIENT_ID: string = import.meta.env.VITE_MS_CLIENT_ID ?? ''

let msal: PublicClientApplication | null = null
let ready: Promise<void> | null = null

export function isConfigured(): boolean {
  return CLIENT_ID.length > 0
}

/** Wywoływane przy starcie aplikacji, żeby dokończyć logowanie po powrocie z ekranu Microsoftu. */
export function initAuth(): Promise<void> {
  if (!isConfigured()) return Promise.resolve()
  if (!ready) {
    msal = new PublicClientApplication({
      auth: {
        clientId: CLIENT_ID,
        authority: 'https://login.microsoftonline.com/consumers',
        redirectUri: window.location.origin + import.meta.env.BASE_URL,
      },
      cache: { cacheLocation: 'localStorage' },
    })
    ready = msal.initialize().then(async () => {
      const result = await msal!.handleRedirectPromise()
      if (result?.account) msal!.setActiveAccount(result.account)
    })
  }
  return ready
}

export function account(): AccountInfo | null {
  if (!msal) return null
  return msal.getActiveAccount() ?? msal.getAllAccounts()[0] ?? null
}

export async function signIn(): Promise<void> {
  await initAuth()
  await msal!.loginRedirect({ scopes: SCOPES })
}

export async function signOut(): Promise<void> {
  await initAuth()
  const acc = account()
  if (acc) await msal!.clearCache({ account: acc })
}

async function token(): Promise<string> {
  await initAuth()
  const acc = account()
  if (!acc) throw new Error('Nie zalogowano do OneDrive')
  try {
    return (await msal!.acquireTokenSilent({ scopes: SCOPES, account: acc })).accessToken
  } catch (e) {
    if (e instanceof InteractionRequiredAuthError) {
      await msal!.acquireTokenRedirect({ scopes: SCOPES, account: acc })
    }
    throw e
  }
}

export class GraphError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function graph(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(GRAPH + path, {
    ...init,
    headers: { Authorization: `Bearer ${await token()}`, ...(init.headers ?? {}) },
  })
  if (!res.ok) throw new GraphError(res.status, `OneDrive: ${res.status} ${await res.text().catch(() => '')}`)
  return res
}

const enc = (p: string) => p.split('/').map(encodeURIComponent).join('/')

export interface DriveItem {
  name: string
  eTag: string
  size: number
}

/** Plik jako tekst albo null, jeśli nie istnieje. */
export async function readText(path: string): Promise<{ text: string; eTag: string } | null> {
  try {
    const meta = (await (await graph(`:/${enc(path)}`)).json()) as DriveItem
    const res = await graph(`:/${enc(path)}:/content`)
    return { text: await res.text(), eTag: meta.eTag }
  } catch (e) {
    if (e instanceof GraphError && e.status === 404) return null
    throw e
  }
}

/** Zapis pliku; z `ifMatch` zapis się nie uda (412), jeśli ktoś zmienił plik w międzyczasie. */
export async function writeText(path: string, text: string, ifMatch?: string): Promise<void> {
  await graph(`:/${enc(path)}:/content`, {
    method: 'PUT',
    headers: { 'Content-Type': 'text/plain', ...(ifMatch ? { 'If-Match': ifMatch } : {}) },
    body: text,
  })
}

export async function list(folder: string): Promise<DriveItem[]> {
  try {
    const res = await graph(`:/${enc(folder)}:/children?$select=name,eTag,size`)
    return ((await res.json()) as { value: DriveItem[] }).value
  } catch (e) {
    if (e instanceof GraphError && e.status === 404) return []
    throw e
  }
}
