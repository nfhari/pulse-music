import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../api'

const AuthContext = createContext(null)
const KEY = 'pulse.auth'

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? null
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (auth) localStorage.setItem(KEY, JSON.stringify(auth))
    else localStorage.removeItem(KEY)
  }, [auth])

  const signIn = useCallback(async (email, password) => {
    const res = await api('/api/auth/login', { method: 'POST', body: { email, password } })
    setAuth({ token: res.access_token, user: res.user })
  }, [])

  const register = useCallback(async (email, displayName, password) => {
    const res = await api('/api/auth/register', {
      method: 'POST',
      body: { email, display_name: displayName, password },
    })
    setAuth({ token: res.access_token, user: res.user })
  }, [])

  const signOut = useCallback(() => setAuth(null), [])

  const value = useMemo(
    () => ({ user: auth?.user ?? null, token: auth?.token ?? null, signIn, register, signOut }),
    [auth, signIn, register, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
