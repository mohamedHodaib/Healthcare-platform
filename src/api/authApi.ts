import { request } from './httpClient'
import { authPaths, type LoginRequest, type LogoutRequest, type LogoutResponse, type TokenPair } from './types'

export { refresh } from './httpClient'

export function login(body: LoginRequest) {
  return request<TokenPair>(authPaths.login, { method: 'POST', body, auth: false })
}

export function logout(body: LogoutRequest) {
  return request<LogoutResponse>(authPaths.logout, { method: 'POST', body })
}
