import { createContext, useContext, useState, useEffect } from 'react'

const AuthCtx = createContext()
const ThemeCtx = createContext()

export function AuthProvider({ children }) {
  const [jwt, setJwt] = useState(() => localStorage.getItem('ca_app_jwt'))
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('ca_app_user') || 'null') } catch { return null } })
  const login = (token, userData) => { localStorage.setItem('ca_app_jwt', token); localStorage.setItem('ca_app_user', JSON.stringify(userData)); setJwt(token); setUser(userData) }
  const logout = () => { localStorage.removeItem('ca_app_jwt'); localStorage.removeItem('ca_app_user'); setJwt(null); setUser(null) }
  return <AuthCtx.Provider value={{ jwt, user, login, logout, isAuthed: !!jwt }}>{children}</AuthCtx.Provider>
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => localStorage.getItem('ca_app_theme') || 'dark')
  useEffect(() => { document.documentElement.setAttribute('data-theme', theme); localStorage.setItem('ca_app_theme', theme) }, [theme])
  const toggle = () => setTheme(t => t === 'dark' ? 'light' : 'dark')
  return <ThemeCtx.Provider value={{ theme, toggle }}>{children}</ThemeCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
export const useTheme = () => useContext(ThemeCtx)
