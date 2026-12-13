import { authPaths, type RefreshRequest, type TokenPair } from './types'
import {
  clearTokens, getAccessToken, getRefreshToken, getSessionId, setTokens,
} from '@/features/auth/tokenStorage'

const baseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '')
if (!baseUrl) {
  throw new Error('Missing VITE_API_BASE_URL. Set it in .env.local and restart Vite.')
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, body: unknown) {
    super(`API request failed (HTTP ${status})`)
    this.status = status
    this.body = body
  }
}

type RequestOptions = {
  method?: string
  body?: unknown
  auth?: boolean
  signal?: AbortSignal
}

async function send<T>(path: string, options: RequestOptions, token: string | null): Promise<T> {
  const headers = new Headers({ Accept: 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  const response = await fetch(baseUrl + path, {
    method: options.method ?? 'GET',
    headers,
    body: JSON.stringify(options.body),
    signal: options.signal,
  })
  const text = await response.text()
  let body: unknown
  if (text) {
    try {
      body = JSON.parse(text)
    } catch (error) {
      if (response.ok) throw error
      body = text
    }
  }
  if (!response.ok) throw new ApiError(response.status, body)
  return body as T
}

let pendingRefresh: Promise<boolean> | undefined
let refreshingSession: number | undefined

async function rotate(refreshToken: string) {
  try {
    const body: RefreshRequest = { refreshToken }
    const tokens = await send<TokenPair>(authPaths.refresh, { method: 'POST', body }, null)
    // Ignore a late response if logout or a new login changed the session.
    if (refreshToken !== getRefreshToken()) return false
    setTokens(tokens, true)
    return true
  } catch {
    if (refreshToken === getRefreshToken()) clearTokens()
    return false
  }
}

export function refresh(): Promise<boolean> {
  const token = getRefreshToken()
  if (!token) {
    if (getAccessToken()) clearTokens()
    return Promise.resolve(false)
  }
  const session = getSessionId()
  if (!pendingRefresh || refreshingSession !== session) {
    refreshingSession = session
    pendingRefresh = rotate(token).finally(() => {
      if (refreshingSession === session) pendingRefresh = undefined
    })
  }
  return pendingRefresh
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const token = options.auth === false ? null : getAccessToken()
  const session = getSessionId()
  const originalRefresh = getRefreshToken()
  try {
    return await send<T>(path, options, token)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || options.auth === false ||
        session !== getSessionId()) {
      throw error
    }
    // Another request may already have rotated the tokens before this 401 arrived.
    if (token === getAccessToken() && originalRefresh === getRefreshToken()) {
      if (!await refresh()) throw error
    }
    const current = getAccessToken()
    if (!current || session !== getSessionId()) throw error
    return send<T>(path, options, current)
  }
}
