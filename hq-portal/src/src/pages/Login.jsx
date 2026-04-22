import { useState, useEffect } from 'react'
import { useAuth, useTheme } from '../hooks/useAuth'
import { api } from '../lib/api'

export default function Login() {
  const [step, setStep] = useState('credentials')
  const [form, setForm] = useState({ email:'', password:'' })
  const [pendingId, setPendingId] = useState(null)
  const [totpCode, setTotpCode] = useState('')
  const [qrCode, setQrCode] = useState(null)
  const [backupCodes, setBackupCodes] = useState(null)
  const [setupSecret, setSetupSecret] = useState(null)
  const [verifyCode, setVerifyCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [backupSaved, setBackupSaved] = useState(false)
  const { login } = useAuth()
  const { toggle, theme } = useTheme()

  const inp = { width:'100%', background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:8, padding:'10px 14px', color:'var(--text)', fontSize:13, outline:'none', fontFamily:'inherit' }

  const submitCredentials = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const result = await api.login(form.email, form.password)
      if (result.requiresTwoFactor) {
        setPendingId(result.adminId)
        setStep('totp')
      } else if (result.token) {
        localStorage.setItem('ca_hq_jwt', result.token)
        login(result.token, result.user)
        if (result.requiresSetup) {
          const setup = await api.setupAdmin2FA()
          setQrCode(setup.qrCode)
          setSetupSecret(setup.secret)
          setStep('setup2fa')
        } else {
          window.location.href = '/'
        }
      }
    } catch (err) { setError(err.message || 'Invalid email or password') }
    setLoading(false)
  }

  const submitTotp = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const result = await api.validateAdminTotp({ adminId: pendingId, code: totpCode })
      if (result.token) {
        login(result.token, result.user)
        window.location.href = '/'
      }
    } catch (err) { setError(err.message || 'Invalid code') }
    setLoading(false)
  }

  const verifySetup = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try {
      const result = await api.verifyAdmin2FA(verifyCode)
      setBackupCodes(result.backupCodes)
      setStep('backupcodes')
    } catch (err) { setError(err.message || 'Invalid code') }
    setLoading(false)
  }

  const finishSetup = () => { window.location.href = '/' }

  return (
    <div style={{ minHeight:'100vh', background:'var(--bg)', display:'flex', flexDirection:'column' }}>
      <header style={{ padding:'20px 32px', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:30, height:30, borderRadius:8, background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:12, fontWeight:700, color:'#fff' }}>CA</div>
          <span style={{ fontSize:14, fontWeight:500, color:'var(--text)' }}>Clean Attribution</span>
          <span style={{ fontSize:10, fontWeight:500, color:'var(--accent)', background:'var(--accentbg)', padding:'2px 6px', borderRadius:4 }}>HQ</span>
        </div>
        <button onClick={toggle} style={{ background:'var(--bg3)', border:'1px solid var(--border2)', color:'var(--text2)', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>{theme==='dark'?'☀ Light':'☾ Dark'}</button>
      </header>

      <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}>
        <div style={{ width:'100%', maxWidth: step==='backupcodes'?480:380 }}>

          {step==='credentials' && (
            <>
              <div style={{ marginBottom:32 }}>
                <h1 style={{ fontSize:24, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:8 }}>Sign in to HQ</h1>
                <p style={{ fontSize:13, color:'var(--text2)', lineHeight:1.6 }}>Access the Clean Attribution admin portal.</p>
              </div>
              <form onSubmit={submitCredentials}>
                <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Email</label><input type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="you@company.com" autoFocus style={inp} /></div>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Password</label><input type="password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} placeholder="••••••••" style={inp} /></div>
                </div>
                {error && <div style={{ fontSize:12, color:'var(--red)', marginBottom:14 }}>⚠ {error}</div>}
                <button type="submit" disabled={loading} style={{ width:'100%', background:'#3b82f6', color:'#fff', border:'none', borderRadius:8, padding:11, fontSize:14, fontWeight:600, cursor:loading?'not-allowed':'pointer', opacity:loading?0.65:1, fontFamily:'inherit' }}>
                  {loading?'Please wait...':'Sign in'}
                </button>
              </form>
            </>
          )}

          {step==='totp' && (
            <>
              <div style={{ marginBottom:32 }}>
                <h1 style={{ fontSize:24, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:8 }}>Two-factor authentication</h1>
                <p style={{ fontSize:13, color:'var(--text2)', lineHeight:1.6 }}>Enter the 6-digit code from your authenticator app, or one of your backup codes.</p>
              </div>
              <form onSubmit={submitTotp}>
                <div style={{ marginBottom:20 }}>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Authentication code</label>
                  <input type="text" value={totpCode} onChange={e=>setTotpCode(e.target.value.replace(/\s/g,''))} placeholder="000000" maxLength={8} autoFocus style={{ ...inp, fontSize:24, letterSpacing:'0.3em', textAlign:'center', fontFamily:'var(--mono)' }} />
                </div>
                {error && <div style={{ fontSize:12, color:'var(--red)', marginBottom:14 }}>⚠ {error}</div>}
                <button type="submit" disabled={loading||totpCode.length<6} style={{ width:'100%', background:'#3b82f6', color:'#fff', border:'none', borderRadius:8, padding:11, fontSize:14, fontWeight:600, cursor:(loading||totpCode.length<6)?'not-allowed':'pointer', opacity:(loading||totpCode.length<6)?0.65:1, fontFamily:'inherit' }}>
                  {loading?'Verifying...':'Verify'}
                </button>
              </form>
              <div style={{ marginTop:16, textAlign:'center' }}>
                <button onClick={()=>{ setStep('credentials'); setError(''); setTotpCode('') }} style={{ background:'none', border:'none', color:'var(--text3)', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>← Back</button>
              </div>
            </>
          )}

          {step==='setup2fa' && (
            <>
              <div style={{ marginBottom:24 }}>
                <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:8 }}>Set up two-factor authentication</h1>
                <p style={{ fontSize:13, color:'var(--text2)', lineHeight:1.6 }}>Scan the QR code with Google Authenticator or Authy, then enter the 6-digit code to confirm.</p>
              </div>
              {qrCode && (
                <div style={{ display:'flex', justifyContent:'center', marginBottom:20 }}>
                  <div style={{ background:'#fff', padding:16, borderRadius:12, border:'1px solid var(--border2)' }}>
                    <img src={qrCode} alt="2FA QR Code" style={{ width:180, height:180, display:'block' }} />
                  </div>
                </div>
              )}
              {setupSecret && (
                <div style={{ background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:8, padding:'10px 14px', marginBottom:20, textAlign:'center' }}>
                  <div style={{ fontSize:10, color:'var(--text3)', marginBottom:4, textTransform:'uppercase', letterSpacing:'0.06em' }}>Manual entry key</div>
                  <div style={{ fontSize:12, fontFamily:'var(--mono)', color:'var(--text)', letterSpacing:'0.1em', userSelect:'all' }}>{setupSecret}</div>
                </div>
              )}
              <form onSubmit={verifySetup}>
                <div style={{ marginBottom:16 }}>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Enter code to confirm</label>
                  <input type="text" value={verifyCode} onChange={e=>setVerifyCode(e.target.value.replace(/\s/g,''))} placeholder="000000" maxLength={6} autoFocus style={{ ...inp, fontSize:20, letterSpacing:'0.2em', textAlign:'center', fontFamily:'var(--mono)' }} />
                </div>
                {error && <div style={{ fontSize:12, color:'var(--red)', marginBottom:14 }}>⚠ {error}</div>}
                <button type="submit" disabled={loading||verifyCode.length<6} style={{ width:'100%', background:'#3b82f6', color:'#fff', border:'none', borderRadius:8, padding:11, fontSize:14, fontWeight:600, cursor:(loading||verifyCode.length<6)?'not-allowed':'pointer', opacity:(loading||verifyCode.length<6)?0.65:1, fontFamily:'inherit' }}>
                  {loading?'Verifying...':'Confirm setup'}
                </button>
              </form>
            </>
          )}

          {step==='backupcodes' && (
            <>
              <div style={{ marginBottom:24 }}>
                <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:8 }}>Save your backup codes</h1>
                <p style={{ fontSize:13, color:'var(--text2)', lineHeight:1.6 }}>These 8 codes can each be used once if you lose your authenticator. <strong style={{ color:'var(--red)' }}>Save them now — they will not be shown again.</strong></p>
              </div>
              <div style={{ background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:10, padding:20, marginBottom:20 }}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                  {backupCodes && backupCodes.map((code,i) => (
                    <div key={i} style={{ background:'var(--bg2)', border:'1px solid var(--border)', borderRadius:6, padding:'8px 12px', fontFamily:'var(--mono)', fontSize:13, color:'var(--text)', textAlign:'center', letterSpacing:'0.1em' }}>{code}</div>
                  ))}
                </div>
                <button onClick={()=>{ navigator.clipboard.writeText(backupCodes.join('\n')); setBackupSaved(true) }} style={{ width:'100%', marginTop:14, background:'var(--bg4)', border:'1px solid var(--border2)', color:'var(--text2)', borderRadius:6, padding:'8px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>
                  {backupSaved?'✓ Copied to clipboard':'Copy all codes'}
                </button>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                <input type="checkbox" id="saved" checked={backupSaved} onChange={e=>setBackupSaved(e.target.checked)} style={{ width:16, height:16, cursor:'pointer' }} />
                <label htmlFor="saved" style={{ fontSize:13, color:'var(--text2)', cursor:'pointer' }}>I have saved my backup codes in a safe place</label>
              </div>
              <button onClick={finishSetup} disabled={!backupSaved} style={{ width:'100%', background:'#3b82f6', color:'#fff', border:'none', borderRadius:8, padding:11, fontSize:14, fontWeight:600, cursor:backupSaved?'pointer':'not-allowed', opacity:backupSaved?1:0.5, fontFamily:'inherit' }}>
                Complete setup
              </button>
            </>
          )}

        </div>
      </div>
    </div>
  )
}
