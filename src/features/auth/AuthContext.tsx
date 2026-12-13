import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import * as authApi from '@/api/authApi'
import type { LoginRequest } from '@/api/types'
import { clearTokens, getRefreshToken, getUser, setTokens, subscribe } from './tokenStorage'
import { AuthContext } from './useAuth'

async function login(credentials: LoginRequest) {
  setTokens(await authApi.login(credentials))
}

async function logout() {
  const refreshToken = getRefreshToken()
  const pending = refreshToken ? authApi.logout({ refreshToken }) : undefined
  clearTokens()
  await pending
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(subscribe, getUser)
  const [isInitializing, setInitializing] = useState(true)

  useEffect(() => {
    let active = true
    authApi.refresh().finally(() => {
      if (active) setInitializing(false)
    })
    return () => { active = false }
  }, [])

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!user, isInitializing, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
