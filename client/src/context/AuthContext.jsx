import { createContext, useContext, useMemo, useState } from 'react'
import { api } from '../services/api'

const AuthContext = createContext(null)

function readStoredUser() {
  const token = localStorage.getItem('fieldwatch_token') || sessionStorage.getItem('fieldwatch_token')
  const stored = localStorage.getItem('fieldwatch_user') || sessionStorage.getItem('fieldwatch_user')
  if (!token || token.startsWith('demo-jwt-token-') || !stored) {
    localStorage.removeItem('fieldwatch_token')
    localStorage.removeItem('fieldwatch_user')
    sessionStorage.removeItem('fieldwatch_token')
    sessionStorage.removeItem('fieldwatch_user')
    return null
  }

  try {
    const parsed = JSON.parse(stored)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser)

  async function login(credentials, remember = true) {
    const result = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })
    const storage = remember ? localStorage : sessionStorage
    const otherStorage = remember ? sessionStorage : localStorage
    otherStorage.removeItem('fieldwatch_token')
    otherStorage.removeItem('fieldwatch_user')
    storage.setItem('fieldwatch_token', result.token)
    storage.setItem('fieldwatch_user', JSON.stringify(result.user))
    setUser(result.user)
    return result.user
  }

  async function register(details) {
    const result = await api('/auth/register', { method: 'POST', body: JSON.stringify(details) })
    localStorage.setItem('fieldwatch_token', result.token)
    localStorage.setItem('fieldwatch_user', JSON.stringify(result.user))
    setUser(result.user)
    return result.user
  }

  function logout() {
    localStorage.removeItem('fieldwatch_token')
    localStorage.removeItem('fieldwatch_user')
    sessionStorage.removeItem('fieldwatch_token')
    sessionStorage.removeItem('fieldwatch_user')
    setUser(null)
  }

  const value = useMemo(() => ({ user, login, register, logout }), [user])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
