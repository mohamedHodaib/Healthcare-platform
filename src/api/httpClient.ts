import { authPaths, type AuthResult, type RefreshRequest } from './types'
import {
  clearTokens, getAccessToken, getRefreshToken, getSessionId, getUser, setTokens,
} from '@/features/auth/tokenStorage'

const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
if (!baseUrl) {
  throw new Error('Missing VITE_API_BASE_URL. Set it in .env.local and restart Vite.')
}

const messages: Record<number, string> = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found',
  409: 'Conflict', 429: 'Too Many Requests', 500: 'Internal Server Error',
  502: 'Bad Gateway', 503: 'Service Unavailable', 504: 'Gateway Timeout',
}

function normalizeFields(input: unknown) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return
  const fields: Record<string, string[]> = Object.create(null)
  for (const [key, errors] of Object.entries(input)) {
    if (Array.isArray(errors) && errors.every(item => typeof item === 'string')) {
      const name = key.replace(/^[A-Z]+(?=[A-Z][a-z]|$)|^[A-Z]/, s => s.toLowerCase())
      fields[name] = errors
    }
  }
  return fields
}

export class ApiError extends Error {
  readonly status: number
  readonly raw: unknown
  readonly fieldErrors?: Record<string, string[]>

  constructor(status: number, raw: unknown) {
    const data = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {}
    const message = [data.error, data.Detail, data.detail, data.Title, data.title]
      .find((item): item is string => typeof item === 'string' && !!item.trim())
    super(message ?? messages[status] ?? `HTTP ${status}`)
    this.name = 'ApiError'
    this.status = status
    this.raw = raw
    this.fieldErrors = normalizeFields(data.Errors ?? data.errors)
  }
}

export class NetworkError extends Error {
  constructor(cause: unknown) {
    super("Can't reach the server", { cause })
    this.name = 'NetworkError'
  }
}

export class SessionChanged extends Error {
  constructor() {
    super('Session changed')
    this.name = 'SessionChanged'
  }
}

type RequestOptions = {
  method?: string
  body?: () => unknown
  signal?: AbortSignal
}

async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const body = JSON.stringify(options.body?.())
  if (body !== undefined) headers.set('Content-Type', 'application/json')
  let response: Response
  let text: string
  try {
    response = await fetch(baseUrl + path, {
      method: options.method ?? 'GET', headers, body, signal: options.signal,
    })
    text = await response.text()
  } catch (error) {
    throw new NetworkError(error)
  }
  let raw: unknown = null
  if (text) {
    try {
      raw = JSON.parse(text)
    } catch {
      raw = text
    }
  }
  if (!response.ok) throw new ApiError(response.status, raw)
  return (text ? raw : undefined) as T
}

export function isRejectedRefresh(error: unknown) {
  return error instanceof ApiError && (error.status === 400 || error.status === 401)
}

async function rotate(session: number) {
  if (session !== getSessionId()) throw new SessionChanged()
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false
  const previous = getUser()?.id
  const body: RefreshRequest = { refreshToken }
  let tokens: AuthResult
  try {
    tokens = await send<AuthResult>(authPaths.refresh, {
      method: 'POST', body: () => body, signal: AbortSignal.timeout(15000),
    }, null)
  } catch (error) {
    if (isRejectedRefresh(error) && session === getSessionId() && refreshToken === getRefreshToken()) {
      clearTokens()
    }
    throw error
  }
  if (session !== getSessionId() || refreshToken !== getRefreshToken()) throw new SessionChanged()
  setTokens(tokens, true)
  if (previous && previous !== getUser()?.id) throw new SessionChanged()
  return true
}

let pending: { session: number; promise: Promise<boolean> } | undefined

export function refresh(): Promise<boolean> {
  const session = getSessionId()
  if (pending?.session === session) return pending.promise
  if (!getRefreshToken()) return Promise.resolve(false)
  const work = () => rotate(session)
  const task = globalThis.navigator?.locks
    ? navigator.locks.request('auth-refresh', work)
    : work()
  const promise = task.finally(() => {
    if (pending?.promise === promise) pending = undefined
  })
  pending = { session, promise }
  return promise
}

const anonymous: string[] = [authPaths.login, authPaths.register, authPaths.refresh]

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const skipAuth = anonymous.includes(path.split(/[?#]/)[0].replace(/\/+$/, ''))
  const token = skipAuth ? null : getAccessToken()
  const session = getSessionId()
  try {
    return await send<T>(path, options, token)
  } catch (error) {
    if (skipAuth || !(error instanceof ApiError) || error.status !== 401) throw error
    if (session !== getSessionId()) throw new SessionChanged()
    if (token === getAccessToken() && !await refresh()) throw error
    if (session !== getSessionId()) throw new SessionChanged()
    options.signal?.throwIfAborted()
    return send<T>(path, options, getAccessToken())
  }
}
