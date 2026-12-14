import { request } from './httpClient'
import { authPaths, type AuthResult, type LoginRequest, type LogoutRequest, type RegisterRequest } from './types'
import { clearMemory, clearTokens, getRefreshToken, getStoredId, getUser } from '@/features/auth/tokenStorage'

export { refresh, isRejectedRefresh } from './httpClient'

export function login(body: LoginRequest) {
  return request<AuthResult>(authPaths.login, { method: 'POST', body: () => body })
}

export function register(body: RegisterRequest) {
  return request<AuthResult>(authPaths.register, { method: 'POST', body: () => body })
}

// Revocation is best effort because the server may be offline.
// Bound the entire wait, including any shared refresh, to five seconds.
// Always sign out locally so a failed revoke cannot trap the user.
export async function logout() {
  const id = getUser()?.id ?? getStoredId()
  const controller = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    if (!getRefreshToken() || getStoredId() !== id) return
    const deadline = new Promise<void>(resolve => {
      timer = setTimeout(() => {
        controller.abort()
        resolve()
      }, 5000)
    })
    await Promise.race([deadline, request<void>(authPaths.logout, {
      method: 'POST',
      signal: controller.signal,
      body: (): LogoutRequest => {
        const refreshToken = getRefreshToken()
        if (!refreshToken || getStoredId() !== id) throw new Error('Session changed during logout')
        return { refreshToken }
      },
    })])
  } catch {
    // The local cleanup below also runs after a timeout or 401.
  } finally {
    clearTimeout(timer)
    if (getStoredId() === id) clearTokens()
    else if (getUser()?.id === id) clearMemory()
  }
}
