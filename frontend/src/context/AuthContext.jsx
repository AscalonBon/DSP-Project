import { createContext, useContext, useEffect, useState } from 'react'
import { api, refreshSession, setAuthLostHandler, setToken } from '../api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Restore the session on page load using the refresh cookie.
  useEffect(() => {
    let active = true
    setAuthLostHandler(() => {
      setToken(null)
      setUser(null)
    })
    refreshSession()
      .then(() => api('/api/me'))
      .then((me) => {
        if (active) setUser(me)
      })
      .catch(() => {
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function refreshUser() {
    const me = await api('/api/me')
    setUser(me)
    return me
  }

  async function authenticate(path, body) {
    const data = await api(path, { method: 'POST', body })
    setToken(data.accessToken)
    return refreshUser() // /api/me includes the `onboarded` flag
  }

  const login = (email, password) => authenticate('/api/auth/login', { email, password })
  const register = (name, email, password) =>
    authenticate('/api/auth/register', { name, email, password })

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {
      // Even if the server call fails, clear the local session.
    }
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>')
  return context
}
