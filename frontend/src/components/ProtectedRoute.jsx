import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { PageLoading } from './ui.jsx'

// Wrap routes in this to require login (and optionally a role / completed onboarding).
function ProtectedRoute({ role, requireOnboarded = true }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoading />
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />
  if (requireOnboarded && !user.onboarded) return <Navigate to="/onboarding" replace />

  return <Outlet />
}

export default ProtectedRoute
