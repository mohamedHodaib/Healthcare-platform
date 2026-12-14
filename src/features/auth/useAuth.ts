import { createContext, useContext } from 'react'
import type { LoginRequest, User } from '@/api/types'

type AuthState = {
  user: User | null
  isAuthenticated: boolean
  isInitializing: boolean
  initFailed: boolean
  retry: () => Promise<void>
  login: (credentials: LoginRequest) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth requires AuthProvider')
  return auth
}
