import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth'

export function ProtectedRoute({ allowedRoles }: { allowedRoles?: string[] }) {
  const location = useLocation()
  const { user, isInitializing, initFailed, retry } = useAuth()
  if (isInitializing) return <p>Loading…</p>
  if (initFailed) {
    return (
      <>
        <p>Can't reach the server</p>
        <button onClick={retry}>Retry</button>
      </>
    )
  }
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />
  if (allowedRoles && !user.roles.some(role => allowedRoles.includes(role))) {
    return <p>Access denied</p>
  }
  return <Outlet />
}
