import { useState, useEffect } from 'react'
import { useAuth, useTheme } from '../hooks/useAuth'


export function TamperBanner({ domain, detectedAt, onReactivate }) {
  const [reactivating, setReactivating] = useState(false)
  const handleReactivate = async () => {
    setReactivating(true)
    try { await onReactivate() } 
    catch (err) { alert('Failed to reactivate: ' + err.message) }
    setReactivating(false)
  }
  return (
    <div style={{ background:'rgba(239,68,68,0.08)', borderBottom:'2px solid #ef4444', padding:'14px 32px', display:'flex', justifyContent:'space-between', alignItems:'center', gap:16 }}>
      <div>
        <div style={{ fontSize:13, fontWeight:600, color:'#ef4444', marginBottom:3 }}>
          ⚠ Tag modification detected on {domain}. System paused.
        </div>
        <div style={{ fontSize:12, color:'var(--text2)', lineHeight:1.6 }}>
          Verify any changes with your admin users before reactivating the service.
          {detectedAt && <span style={{ color:'var(--text3)', marginLeft:8 }}>Detected: {new Date(detectedAt).toLocaleDateString('en-GB', {day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}</span>}
        </div>
      </div>
      <button onClick={handleReactivate} disabled={reactivating} style={{ background:'#ef4444', color:'#fff', border:'none', borderRadius:6, padding:'8px 18px', cursor:reactivating?'not-allowed':'pointer', fontSize:12, fontWeight:600, fontFamily:'inherit', opacity:reactivating?0.6:1, flexShrink:0, whiteSpace:'nowrap' }}>
        {reactivating ? 'Reactivating...' : 'Reactivate'}
      </button>
    </div>
  )
}

export function Layout({ children, page, tamper, onReactivate }) {
  const { toggle, theme } = useTheme()
  const { logout, user } = useAuth()
  const nav = [
    { id:'overview', label:'Overview', href:'/' },
    { id:'reports', label:'Reports', href:'/reports' },
    { id:'users', label:'Users', href:'/users' },
    { id:'billing', label:'Billing', href:'/billing' },
    { id:'integration', label:'Integration', href:'/integration' },
  ]
  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column' }}>
      <header style={{ height:56, borderBottom:'1px solid var(--border2)', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 32px', position:'sticky', top:0, zIndex:50, background:'var(--bg)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:32 }}>
          <div style={{ display:'flex', alignItems:'center', gap:8 }}>
            <div style={{ width:26, height:26, borderRadius:6, background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, fontWeight:700, color:'#fff' }}>CA</div>
            <span style={{ fontSize:13, fontWeight:500, color:'var(--text)' }}>Clean Attribution</span>
          </div>
          <nav style={{ display:'flex', gap:1 }}>
            {nav.map(n => (
              <a key={n.id} href={n.href} style={{ padding:'5px 12px', borderRadius:6, fontSize:13, fontWeight:page===n.id?500:400, color:page===n.id?'var(--text)':'var(--text2)', background:page===n.id?'var(--bg3)':'transparent', textDecoration:'none', transition:'all 0.15s', border:page===n.id?'1px solid var(--border2)':'1px solid transparent' }}>{n.label}</a>
            ))}
          </nav>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          {user && <span style={{ fontSize:12, color:'var(--text3)' }}>{user.name}</span>}
          <button onClick={toggle} style={{ background:'var(--bg3)', border:'1px solid var(--border2)', color:'var(--text2)', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>{theme==='dark'?'☀ Light':'☾ Dark'}</button>
          <button onClick={logout} style={{ background:'none', border:'1px solid var(--border)', color:'var(--text3)', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>Sign out</button>
        </div>
      </header>
      {tamper && <TamperBanner domain={tamper.domain} detectedAt={tamper.detectedAt} onReactivate={onReactivate} />}
      <main style={{ flex:1, padding:'36px 32px', maxWidth:1200, width:'100%', margin:'0 auto' }}>{children}</main>
    </div>
  )
}

export function KPI({ label, value, sub, accent }) {
  return (
    <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:'var(--r2)', padding:'20px 24px', borderTop:accent?'3px solid var(--accent)':'1px solid var(--border2)', paddingTop:accent?18:20 }}>
      <div style={{ fontSize:11, color:'var(--text3)', fontWeight:500, letterSpacing:'0.04em', textTransform:'uppercase', marginBottom:10 }}>{label}</div>
      <div style={{ fontSize:28, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', lineHeight:1, marginBottom:sub?8:0 }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--text3)' }}>{sub}</div>}
    </div>
  )
}

export function Card({ children, style, title, subtitle, action }) {
  return (
    <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:'var(--r2)', overflow:'hidden', ...style }}>
      {(title||action) && (
        <div style={{ padding:'16px 20px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div>
            <div style={{ fontSize:13, fontWeight:600, color:'var(--text)' }}>{title}</div>
            {subtitle && <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>{subtitle}</div>}
          </div>
          {action}
        </div>
      )}
      <div style={{ padding:title?'16px 20px':'20px' }}>{children}</div>
    </div>
  )
}

export function Badge({ children, variant='default', color }) {
  const key = color||variant
  const v = { default:{background:'var(--bg4)',color:'var(--text2)'}, blue:{background:'var(--accentbg)',color:'var(--accent)'}, green:{background:'var(--greenbg)',color:'var(--green)'}, red:{background:'var(--redbg)',color:'var(--red)'}, amber:{background:'var(--amberbg)',color:'var(--amber)'}, gray:{background:'var(--bg4)',color:'var(--text2)'} }[key]||{background:'var(--bg4)',color:'var(--text2)'}
  return <span style={{ ...v, fontSize:11, fontWeight:500, padding:'3px 8px', borderRadius:5, display:'inline-flex', alignItems:'center' }}>{children}</span>
}

export function Btn({ children, onClick, variant='secondary', size='sm', disabled, style:s }) {
  const variants = { primary:{background:'#3b82f6',color:'#ffffff',border:'none',fontWeight:600}, secondary:{background:'var(--bg3)',color:'var(--text2)',border:'1px solid var(--border2)'}, ghost:{background:'transparent',color:'var(--text2)',border:'1px solid var(--border)'}, danger:{background:'rgba(239,68,68,0.1)',color:'#ef4444',border:'1px solid rgba(239,68,68,0.2)'}, success:{background:'rgba(34,197,94,0.1)',color:'#22c55e',border:'1px solid rgba(34,197,94,0.2)'} }
  const v = variants[variant]||variants.secondary
  const sz = size==='sm'?{padding:'6px 14px',fontSize:12}:{padding:'9px 20px',fontSize:13}
  return <button onClick={onClick} disabled={disabled} style={{ ...v, ...sz, borderRadius:6, cursor:disabled?'not-allowed':'pointer', fontWeight:500, opacity:disabled?0.5:1, transition:'opacity 0.15s', fontFamily:'inherit', ...s }}>{children}</button>
}

export function Spinner() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', padding:'48px 0' }}>
      <div style={{ width:24, height:24, border:'2px solid var(--border2)', borderTopColor:'var(--accent)', borderRadius:'50%', animation:'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export function Empty({ title, body }) {
  return (
    <div style={{ textAlign:'center', padding:'48px 24px', color:'var(--text3)' }}>
      <div style={{ fontSize:14, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{title||'No data'}</div>
      {body && <div style={{ fontSize:13, color:'var(--text3)', maxWidth:320, margin:'0 auto', lineHeight:1.6 }}>{body}</div>}
    </div>
  )
}

export function StatusBar({ plan, blocksUsed, blocksAllowed, protectionActive }) {
  if (plan !== 'free') {
    return (
      <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 14px', background:'var(--greenbg)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:8, fontSize:12 }}>
        <span style={{ width:7, height:7, borderRadius:'50%', background:'var(--green)', boxShadow:'0 0 6px var(--green)', flexShrink:0 }} />
        <span style={{ color:'var(--green)', fontWeight:500 }}>Protection active</span>
        <span style={{ color:'var(--text3)', marginLeft:4 }}>· {plan} plan</span>
      </div>
    )
  }
  const pct = Math.min((blocksUsed/blocksAllowed)*100,100)
  const color = !protectionActive?'var(--red)':pct>70?'var(--amber)':'var(--green)'
  return (
    <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:8, padding:'12px 16px' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
        <div style={{ display:'flex', alignItems:'center', gap:8 }}>
          <span style={{ width:7, height:7, borderRadius:'50%', background:protectionActive?'var(--green)':'var(--red)', boxShadow:`0 0 6px ${protectionActive?'var(--green)':'var(--red)'}` }} />
          <span style={{ fontSize:12, fontWeight:500, color:protectionActive?'var(--green)':'var(--red)' }}>{protectionActive?'Protection active':'Protection suspended'}</span>
        </div>
        <span style={{ fontSize:11, color:'var(--text3)' }}>{blocksUsed} / {blocksAllowed} free blocks used</span>
      </div>
      <div style={{ height:4, background:'var(--bg4)', borderRadius:2 }}>
        <div style={{ height:'100%', borderRadius:2, background:color, width:`${pct}%`, transition:'width 0.4s ease' }} />
      </div>
    </div>
  )
}
