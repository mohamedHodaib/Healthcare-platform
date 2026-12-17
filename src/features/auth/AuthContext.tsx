import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import * as authApi from '@/api/authApi'
import type { LoginRequest } from '@/api/types'
import { getRefreshToken, getUser, listenForSessionChanges, setTokens, subscribe } from '@/api/tokenStorage'
import { AuthContext } from './useAuth'

async function login(credentials: LoginRequest) {
  setTokens(await authApi.login(credentials))
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const user = useSyncExternalStore(subscribe, getUser)
  const [isInitializing, setInitializing] = useState(true)
  const [initFailed, setInitFailed] = useState(false)
  const attempt = useRef({ number: 0 })

  const restore = useCallback(async () => {
    const current = ++attempt.current.number
    try {
      await authApi.refresh()
    } catch (error) {
      if (current === attempt.current.number && !authApi.isRejectedRefresh(error) && getRefreshToken() && !getUser()) {
        setInitFailed(true)
      }
    } finally {
      if (current === attempt.current.number) setInitializing(false)
    }
  }, [])

  const retry = useCallback(() => {
    setInitializing(true)
    setInitFailed(false)
    return restore()
  }, [restore])

  useEffect(() => {
    const active = attempt.current
    const stop = listenForSessionChanges(retry, () => {
      active.number++
      setInitializing(false)
      setInitFailed(false)
    })
    void restore()
    return () => {
      active.number++
      stop()
    }
  }, [restore, retry])

  return (
    <AuthContext.Provider value={{
      user, isAuthenticated: !!user, isInitializing, initFailed,
      retry, login, logout: authApi.logout,
    }}>
      {children}
    </AuthContext.Provider>
  )
}
