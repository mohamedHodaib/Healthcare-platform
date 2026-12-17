import { claims, type AuthResult, type User } from '@/api/types'

let accessToken: string | null = null
let user: User | null = null
let sessionId = 0
const listeners = new Set<() => void>()

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const getSessionId = () => sessionId
export const getUser = () => user
export const getAccessToken = () => accessToken

// MVP: localStorage survives reloads but XSS can read the refresh token.
// Prefer an HttpOnly cookie when supported by the backend.
export const getRefreshToken = () => localStorage.getItem('refreshToken')
export const getStoredId = () => localStorage.getItem('sessionUserId')

function decodePart(part: string) {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
  const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0))
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

function decodeUser(token: string): User {
  const parts = token.split('.')
  if (parts.length !== 3
    || parts.some(part => !/^[\w-]+$/.test(part) 
      || part.length % 4 === 1)) {
    throw new Error('Malformed JWT')
  }
  const header = decodePart(parts[0])
  if (typeof header?.alg !== 'string') throw new Error('Invalid JWT header')
  const data = decodePart(parts[1])
  const id = data[claims.id] ?? data.sub ?? data.nameid
  const email = data[claims.email] ?? data.email
  const role = data[claims.role] ?? data.role
  const roles = Array.isArray(role) ? role : [role]
  if (typeof id !== 'string' || !id.trim() || !roles.length ||
      roles.some(value => typeof value !== 'string' || !value.trim())) {
    throw new Error('Invalid JWT identity or roles')
  }
  return { id, roles, email: typeof email === 'string' ? email : undefined }
}

export function setTokens(tokens: AuthResult, rotating = false) {
  const next = decodeUser(tokens.accessToken)
  if (typeof tokens.refreshToken !== 'string' || !tokens.refreshToken.trim()) {
    throw new Error('Missing refresh token')
  }
  localStorage.setItem('refreshToken', tokens.refreshToken)
  if (getStoredId() !== next.id) localStorage.setItem('sessionUserId', next.id)
  if (!rotating || user?.id !== next.id) sessionId++
  accessToken = tokens.accessToken
  user = next
  listeners.forEach(listener => listener())
}

export function clearMemory() {
  sessionId++
  accessToken = null
  user = null
  listeners.forEach(listener => listener())
}

export function clearTokens() {
  localStorage.removeItem('refreshToken')
  localStorage.removeItem('sessionUserId')
  clearMemory()
}

export function listenForSessionChanges(restore: () => void, signedOut: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.storageArea && event.storageArea !== localStorage) return
    if ((event.key === 'refreshToken' || event.key === null) && !getRefreshToken()) {
      clearMemory()
      signedOut()
    } else if (event.key === 'sessionUserId' && getStoredId() && getStoredId() !== user?.id) {
      clearMemory()
      restore()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}
