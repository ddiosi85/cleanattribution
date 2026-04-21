import { useState } from 'react'
import { useAuth, useTheme } from '../hooks/useAuth'
import { api } from '../lib/api'

export default function Login() {
  const [form, setForm] = useState({ email:'', password:'' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const { toggle, theme } = useTheme()

  const inp = { width:'100%', background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:8, padding:'10px 14px', color:'var(--text)', fontSize:13, outline:'none', fontFamily:'inherit' }

  const submit = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const result = await api.login(form.email, form.password)
      if (result.token) {
        localStorage.setItem('ca_client_key', result.user?.clientKey || '')
        login(result.token, result.user)
        window.location.href = '/'
      } else {
        setError('Login failed — please try again')
      }
    } catch (err) { setError(err.message || 'Invalid email or password') }
    setLoading(false)
  }

  return (
    <div style={{ minHeight:'100vh', background:'var(--bg)', display:'flex', flexDirection:'column' }}>
      <header style={{ padding:'20px 32px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <div style={{ width:28, height:28, borderRadius:7, background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'#fff' }}>CA</div>
          <span style={{ fontSize:14, fontWeight:500, color:'var(--text)' }}>Clean Attribution</span>
        </div>
        <button onClick={toggle} style={{ background:'var(--bg3)', border:'1px solid var(--border2)', color:'var(--text2)', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>{theme==='dark'?'☀ Light':'☾ Dark'}</button>
      </header>
      <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
        <div style={{ width:'100%', maxWidth:360 }}>
          <div style={{ marginBottom:32 }}>
            <h1 style={{ fontSize:24, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:8 }}>Sign in</h1>
            <p style={{ fontSize:13, color:'var(--text2)', lineHeight:1.6 }}>Access your attribution protection dashboard.</p>
          </div>
          <form onSubmit={submit}>
            <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
              <div><label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Email</label><input type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="you@company.com" autoFocus style={inp} /></div>
              <div><label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Password</label><input type="password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} placeholder="••••••••" style={inp} /></div>
            </div>
            {error && <div style={{ fontSize:13, color:'var(--red)', marginBottom:14, padding:'10px 14px', background:'rgba(239,68,68,0.08)', borderRadius:6, border:'1px solid rgba(239,68,68,0.2)' }}>⚠ {error}</div>}
            <button type="submit" disabled={loading} style={{ width:'100%', background:'#3b82f6', color:'#fff', border:'none', borderRadius:8, padding:11, fontSize:14, fontWeight:600, cursor:loading?'not-allowed':'pointer', opacity:loading?0.65:1, fontFamily:'inherit' }}>
              {loading?'Signing in...':'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
