import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner, Empty } from '../components/UI'
import { api } from '../lib/api'
import { useAuth } from '../hooks/useAuth'

const inp = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }

export default function Users() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [form, setForm] = useState({ name:'', email:'', password:'' })
  const [pwForm, setPwForm] = useState({ current:'', next:'', confirm:'' })
  const [formError, setFormError] = useState('')
  const [pwError, setPwError] = useState('')
  const [saving, setSaving] = useState(false)
  const [pwSaving, setPwSaving] = useState(false)
  const [removing, setRemoving] = useState(null)
  const [pwSaved, setPwSaved] = useState(false)
  const { user: currentUser } = useAuth()

  useEffect(() => { api.getUsers().then(d=>setUsers(d.users||[])).finally(()=>setLoading(false)) }, [])

  const invite = async (e) => {
    e.preventDefault()
    if (form.password.length < 8) return setFormError('Minimum 8 characters')
    setSaving(true); setFormError('')
    try {
      const result = await api.inviteUser({ name:form.name, email:form.email, password:form.password })
      setUsers(prev => [...prev, result.user])
      setForm({ name:'', email:'', password:'' })
      setShowInvite(false)
    } catch (err) { setFormError(err.message) }
    setSaving(false)
  }

  const remove = async (userId) => {
    if (!confirm('Remove this user?')) return
    setRemoving(userId)
    try { await api.removeUser(userId); setUsers(prev=>prev.filter(u=>u.id!==userId)) }
    catch (err) { alert('Failed: '+err.message) }
    setRemoving(null)
  }

  const changePassword = async (e) => {
    e.preventDefault()
    if (pwForm.next !== pwForm.confirm) return setPwError('Passwords do not match')
    if (pwForm.next.length < 8) return setPwError('Minimum 8 characters')
    setPwSaving(true); setPwError('')
    try {
      await api.changePassword({ currentPassword:pwForm.current, newPassword:pwForm.next })
      setPwForm({ current:'', next:'', confirm:'' })
      setPwSaved(true); setTimeout(()=>setPwSaved(false), 3000)
      setShowPassword(false)
    } catch (err) { setPwError(err.message) }
    setPwSaving(false)
  }

  if (loading) return <Layout page="users"><Spinner /></Layout>

  return (
    <Layout page="users">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontSize:20, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:3 }}>Users</h1>
        <p style={{ fontSize:13, color:'var(--text2)' }}>Manage portal access for your team</p>
      </div>

      <div style={{ maxWidth:580 }}>
        {pwSaved && <div style={{ background:'var(--greenbg)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:8, padding:'12px 16px', marginBottom:20, fontSize:13, color:'var(--green)' }}>✓ Password updated</div>}

        <Card style={{ marginBottom:16 }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:showInvite?20:0 }}>
            <div>
              <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:2 }}>Team members</div>
              <div style={{ fontSize:12, color:'var(--text3)' }}>{users.length} {users.length===1?'user':'users'} with access</div>
            </div>
            <Btn variant="secondary" onClick={()=>{ setShowInvite(s=>!s); setFormError('') }}>{showInvite?'Cancel':'Add user'}</Btn>
          </div>

          {showInvite && (
            <div style={{ background:'var(--bg3)', borderRadius:8, padding:16, marginBottom:16, border:'1px solid var(--border2)' }}>
              <form onSubmit={invite}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:12 }}>
                  {[{k:'name',l:'Full name',t:'text',p:'Jane Smith'},{k:'email',l:'Email',t:'email',p:'jane@company.com'}].map(({k,l,t,p})=>(
                    <div key={k}>
                      <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{l}</label>
                      <input type={t} value={form[k]} placeholder={p} onChange={e=>setForm(f=>({...f,[k]:e.target.value}))} style={inp} />
                    </div>
                  ))}
                  <div style={{ gridColumn:'span 2' }}>
                    <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Password</label>
                    <input type="password" value={form.password} placeholder="Min 8 characters" onChange={e=>setForm(f=>({...f,password:e.target.value}))} style={inp} />
                  </div>
                </div>
                {formError && <div style={{ fontSize:12, color:'var(--red)', marginBottom:12 }}>⚠ {formError}</div>}
                <Btn variant="primary" style={{ background:'#3b82f6', color:'#fff' }} disabled={saving}>{saving?'Adding...':'Add user'}</Btn>
              </form>
            </div>
          )}

          {users.length===0 ? <Empty title="No users" /> : users.map((u,i) => (
            <div key={u.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 0', borderBottom:i<users.length-1?'1px solid var(--border)':'none' }}>
              <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                <div style={{ width:34, height:34, borderRadius:'50%', background:'var(--accentbg)', border:'1px solid var(--border2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:13, fontWeight:600, color:'var(--accent)', flexShrink:0 }}>
                  {(u.name||u.email).charAt(0).toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize:13, fontWeight:500, color:'var(--text)', marginBottom:2 }}>{u.name}</div>
                  <div style={{ fontSize:12, color:'var(--text3)' }}>{u.email}</div>
                </div>
              </div>
              {u.id===currentUser?.userId
                ? <span style={{ fontSize:11, color:'var(--text3)', padding:'3px 8px', background:'var(--bg3)', borderRadius:5 }}>You</span>
                : <>
                    <Btn variant="ghost" onClick={async()=>{ if(confirm('Reset 2FA for '+u.name+'? They will need to set it up again.')){ try{ await api.reset2FA(u.id); alert('2FA reset successfully.') }catch(e){ alert('Failed: '+e.message) } } }}>Reset 2FA</Btn>
                    <Btn variant="danger" disabled={removing===u.id} onClick={()=>remove(u.id)}>{removing===u.id?'...':'Remove'}</Btn>
                  </>
              }
            </div>
          ))}
        </Card>

        <Card>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:showPassword?20:0 }}>
            <div>
              <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:2 }}>Change password</div>
              <div style={{ fontSize:12, color:'var(--text3)' }}>Update your login password</div>
            </div>
            <Btn variant="secondary" onClick={()=>{ setShowPassword(s=>!s); setPwError('') }}>{showPassword?'Cancel':'Change'}</Btn>
          </div>
          {showPassword && (
            <form onSubmit={changePassword}>
              <div style={{ display:'flex', flexDirection:'column', gap:12, maxWidth:300 }}>
                {[{k:'current',l:'Current password'},{k:'next',l:'New password'},{k:'confirm',l:'Confirm new password'}].map(({k,l})=>(
                  <div key={k}>
                    <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{l}</label>
                    <input type="password" value={pwForm[k]} onChange={e=>setPwForm(f=>({...f,[k]:e.target.value}))} style={inp} />
                  </div>
                ))}
                {pwError && <div style={{ fontSize:12, color:'var(--red)' }}>⚠ {pwError}</div>}
                <div><Btn variant="primary" style={{ background:'#3b82f6', color:'#fff' }} disabled={pwSaving}>{pwSaving?'Updating...':'Update password'}</Btn></div>
              </div>
            </form>
          )}
        </Card>
      </div>
    </Layout>
  )
}
