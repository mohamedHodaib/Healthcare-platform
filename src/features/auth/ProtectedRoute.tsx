import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './useAuth'

export function ProtectedRoute({ allowedRoles }: { allowedRoles?: string[] }) {
  const { user, isInitializing } = useAuth()
  if (isInitializing) return <p>Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (allowedRoles && (!user.role || !allowedRoles.includes(user.role))) {
    return <p>Access denied</p>
  }
  return <Outlet />
}
