import { claims, type TokenPair, type User } from '@/api/types'

let accessToken: string | null = null
let user: User | null = null
let sessionId = 0
export const getSessionId = () => sessionId
const listeners = new Set<() => void>()

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export const getUser = () => user
export const getAccessToken = () => accessToken

// MVP: localStorage survives reloads but XSS can read the refresh token.
// Prefer an HttpOnly cookie when supported by the backend.
export const getRefreshToken = () => localStorage.getItem('refreshToken')

function decodeUser(token: string): User {
  const payload = token.split('.')[1]
  if (!payload) throw new Error('Missing JWT payload')
  const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
  const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0))
  const data = JSON.parse(new TextDecoder().decode(bytes))
  const id = data[claims.id]
  const role = data[claims.role]
  const email = data[claims.email]
  if (typeof id !== 'string' || !id) throw new Error('Missing JWT subject')
  return {
    id,
    role: typeof role === 'string' ? role : undefined,
    email: typeof email === 'string' ? email : undefined,
  }
}

export function setTokens(tokens: TokenPair, rotating = false) {
  const nextUser = decodeUser(tokens.accessToken)
  if (!tokens.refreshToken) throw new Error('Missing refresh token')
  localStorage.setItem('refreshToken', tokens.refreshToken)
  if (!rotating) sessionId++
  accessToken = tokens.accessToken
  user = nextUser
  listeners.forEach(listener => listener())
}

export function clearTokens() {
  sessionId++
  accessToken = null
  user = null
  localStorage.removeItem('refreshToken')
  listeners.forEach(listener => listener())
}
