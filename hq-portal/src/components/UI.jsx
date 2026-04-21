import { useState, useEffect } from 'react'
import { useAuth, useTheme } from '../hooks/useAuth'

export function Layout({ children, page }) {
  const { toggle, theme } = useTheme()
  const { logout, user } = useAuth()
  const nav = [
    { id:'dashboard', label:'Dashboard', href:'/' },
    { id:'clients', label:'Clients', href:'/clients' },
    { id:'applications', label:'Applications', href:'/applications' },
    { id:'analytics', label:'Analytics', href:'/analytics' },
    { id:'company', label:'Company', href:'/company' },
    { id:'templates', label:'Templates', href:'/templates' },
    { id:'team', label:'Team', href:'/team' },
  ]
  return (
    <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column' }}>
      <header style={{ height:56, borderBottom:'1px solid var(--border2)', display:'flex', alignItems:'center', justifyContent:'space-between', padding:'0 32px', position:'sticky', top:0, zIndex:50, background:'var(--bg)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:32 }}>
          <div style={{ display:'flex', alignItems:'center', gap:10 }}>
            <div style={{ width:28, height:28, borderRadius:7, background:'var(--accent)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'#fff' }}>CA</div>
            <span style={{ fontSize:13, fontWeight:500, color:'var(--text)' }}>Clean Attribution</span>
            <span style={{ fontSize:10, fontWeight:500, color:'var(--accent)', background:'var(--accentbg)', padding:'2px 6px', borderRadius:4 }}>HQ</span>
          </div>
          <nav style={{ display:'flex', gap:1 }}>
            {nav.map(n => (
              <a key={n.id} href={n.href} style={{ padding:'5px 12px', borderRadius:6, fontSize:13, fontWeight: page===n.id ? 500 : 400, color: page===n.id ? 'var(--text)' : 'var(--text2)', background: page===n.id ? 'var(--bg3)' : 'transparent', textDecoration:'none', transition:'all 0.15s', border: page===n.id ? '1px solid var(--border2)' : '1px solid transparent' }}>{n.label}</a>
            ))}
          </nav>
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:10 }}>
          {user && <span style={{ fontSize:12, color:'var(--text3)' }}>{user.name}</span>}
          <button onClick={toggle} style={{ background:'var(--bg3)', border:'1px solid var(--border2)', color:'var(--text2)', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>{theme==='dark'?'☀ Light':'☾ Dark'}</button>
          <button onClick={logout} style={{ background:'none', border:'1px solid var(--border)', color:'var(--text3)', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit' }}>Sign out</button>
        </div>
      </header>
      <main style={{ flex:1, padding:'36px 32px', maxWidth:1280, width:'100%', margin:'0 auto' }}>{children}</main>
    </div>
  )
}

export function KPI({ label, value, sub, accent }) {
  return (
    <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:'var(--r2)', padding:'20px 24px', borderTop: accent ? '3px solid var(--accent)' : '1px solid var(--border2)', paddingTop: accent ? 18 : 20 }}>
      <div style={{ fontSize:11, color:'var(--text3)', fontWeight:500, letterSpacing:'0.04em', textTransform:'uppercase', marginBottom:10 }}>{label}</div>
      <div style={{ fontSize:28, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', lineHeight:1, marginBottom: sub ? 8 : 0 }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--text3)' }}>{sub}</div>}
    </div>
  )
}

export function EarningsKPI({ value, sub }) {
  return (
    <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:'var(--r2)', padding:'20px 24px', borderTop:'3px solid var(--green)', paddingTop:18 }}>
      <div style={{ fontSize:11, color:'var(--text3)', fontWeight:500, letterSpacing:'0.04em', textTransform:'uppercase', marginBottom:10 }}>Total earnings</div>
      <div style={{ fontSize:28, fontWeight:600, color:'var(--green)', letterSpacing:'-0.02em', lineHeight:1, marginBottom: sub ? 8 : 0 }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:'var(--text3)' }}>{sub}</div>}
    </div>
  )
}

export function StatCard({ label, value, sub, accent }) {
  return <KPI label={label} value={value} sub={sub} accent={accent} />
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
      <div style={{ padding: title ? '16px 20px' : '20px' }}>{children}</div>
    </div>
  )
}

export function Badge({ children, color, variant }) {
  const key = color || variant || 'default'
  const v = { default:{ bg:'var(--bg4)', color:'var(--text2)' }, blue:{ bg:'var(--accentbg)', color:'var(--accent)' }, green:{ bg:'var(--greenbg)', color:'var(--green)' }, red:{ bg:'var(--redbg)', color:'var(--red)' }, amber:{ bg:'var(--amberbg)', color:'var(--amber)' }, gray:{ bg:'var(--bg4)', color:'var(--text2)' } }[key] || { bg:'var(--bg4)', color:'var(--text2)' }
  return <span style={{ ...v, fontSize:11, fontWeight:500, padding:'3px 8px', borderRadius:5, display:'inline-flex', alignItems:'center' }}>{children}</span>
}

export function Btn({ children, onClick, variant='secondary', size='sm', disabled, style: s }) {
  const variants = {
    primary:   { background:'#3b82f6', color:'#ffffff', border:'none', fontWeight:600 },
    secondary: { background:'var(--bg3)', color:'var(--text2)', border:'1px solid var(--border2)' },
    ghost:     { background:'transparent', color:'var(--text2)', border:'1px solid var(--border)' },
    danger:    { background:'rgba(239,68,68,0.1)', color:'#ef4444', border:'1px solid rgba(239,68,68,0.2)' },
    success:   { background:'rgba(34,197,94,0.1)', color:'#22c55e', border:'1px solid rgba(34,197,94,0.2)' },
    default:   { background:'var(--bg3)', color:'var(--text2)', border:'1px solid var(--border2)' },
  }
  const v = variants[variant] || variants.default
  const sz = size==='sm' ? { padding:'6px 14px', fontSize:12 } : { padding:'9px 20px', fontSize:13 }
  return <button onClick={onClick} disabled={disabled} style={{ ...v, ...sz, borderRadius:6, cursor: disabled ? 'not-allowed' : 'pointer', fontWeight:500, opacity: disabled ? 0.5 : 1, transition:'opacity 0.15s', fontFamily:'inherit', ...s }}>{children}</button>
}

export function Button({ children, onClick, variant='default', disabled, style: s }) {
  return <Btn onClick={onClick} variant={variant} disabled={disabled} style={s}>{children}</Btn>
}

export function Loading() { return <Spinner /> }

export function Spinner() {
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', padding:'48px 0' }}>
      <div style={{ width:24, height:24, border:'2px solid var(--border2)', borderTopColor:'var(--accent)', borderRadius:'50%', animation:'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}

export function Empty({ message, title, body }) {
  return (
    <div style={{ textAlign:'center', padding:'48px 24px', color:'var(--text3)' }}>
      <div style={{ fontSize:14, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{title || message || 'No data'}</div>
      {body && <div style={{ fontSize:13, color:'var(--text3)', maxWidth:320, margin:'0 auto', lineHeight:1.6 }}>{body}</div>}
    </div>
  )
}

export function SectionHeader({ children }) {
  return <div style={{ fontSize:11, color:'var(--text3)', fontWeight:500, letterSpacing:'0.04em', textTransform:'uppercase', marginBottom:14, paddingBottom:10, borderBottom:'1px solid var(--border)' }}>{children}</div>
}

const PRESETS = [
  { label:'This month', from:()=>{ const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),1) }, to:()=>new Date() },
  { label:'Last 7 days', from:()=>new Date(Date.now()-7*86400000), to:()=>new Date() },
  { label:'Last 30 days', from:()=>new Date(Date.now()-30*86400000), to:()=>new Date() },
  { label:'Last 90 days', from:()=>new Date(Date.now()-90*86400000), to:()=>new Date() },
]

function toISO(d) { return d.toISOString().split('T')[0] }

export function DateRangePicker({ from, to, onChange }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState('This month')
  const apply = (p) => { setActive(p.label); onChange({ from:p.from(), to:p.to() }); setOpen(false) }
  return (
    <div style={{ position:'relative', display:'inline-block' }}>
      <button onClick={()=>setOpen(o=>!o)} style={{ display:'flex', alignItems:'center', gap:8, background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:6, padding:'6px 12px', cursor:'pointer', color:'var(--text2)', fontSize:12, fontFamily:'inherit', whiteSpace:'nowrap' }}>
        📅 {active==='Custom'?`${toISO(from)} — ${toISO(to)}`:active} ▾
      </button>
      {open && (
        <div style={{ position:'absolute', top:'calc(100% + 6px)', left:0, zIndex:100, background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:8, padding:8, minWidth:200, boxShadow:'0 8px 24px rgba(0,0,0,0.3)' }}>
          {PRESETS.map(p => (
            <div key={p.label} onClick={()=>apply(p)} style={{ padding:'7px 10px', borderRadius:5, cursor:'pointer', fontSize:12, color: active===p.label ? 'var(--accent)' : 'var(--text2)', background: active===p.label ? 'var(--accentbg)' : 'transparent', fontWeight: active===p.label ? 500 : 400 }}>{p.label}</div>
          ))}
          <div style={{ borderTop:'1px solid var(--border)', margin:'6px 0', paddingTop:6 }}>
            <div style={{ display:'flex', gap:6, alignItems:'center' }}>
              <input type="date" value={toISO(from)} onChange={e=>{ setActive('Custom'); onChange({ from:new Date(e.target.value), to }) }} style={{ flex:1, background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:5, padding:'5px 8px', color:'var(--text)', fontSize:11, outline:'none', fontFamily:'inherit' }} />
              <span style={{ color:'var(--text3)', fontSize:11 }}>—</span>
              <input type="date" value={toISO(to)} onChange={e=>{ setActive('Custom'); onChange({ from, to:new Date(e.target.value) }) }} style={{ flex:1, background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:5, padding:'5px 8px', color:'var(--text)', fontSize:11, outline:'none', fontFamily:'inherit' }} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export function EarningsChart({ data }) {
  if (!data || data.length === 0) return <Empty title="No earnings data" body="Earnings will appear here once commission clients have protected transactions." />
  const width=800, height=200, pl=60, pr=20, pt=16, pb=40
  const cw=width-pl-pr, ch=height-pt-pb
  const maxVal = Math.max(...data.map(d=>d.earnings), 1)
  const points = data.map((d,i) => ({ x: pl+(i/Math.max(data.length-1,1))*cw, y: pt+ch-((d.earnings/maxVal)*ch), ...d }))
  const linePath = points.map((p,i)=>`${i===0?'M':'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = `${linePath} L ${points[points.length-1].x} ${pt+ch} L ${points[0].x} ${pt+ch} Z`
  const yTicks = [0,0.25,0.5,0.75,1].map(t=>({ y:pt+ch-t*ch, value:t*maxVal }))
  const step = Math.ceil(data.length/8)
  const xLabels = points.filter((_,i)=>i%step===0||i===points.length-1)
  const fmtY = v => v>=1000?`$${(v/1000).toFixed(1)}k`:`$${Math.round(v)}`
  return (
    <div style={{ width:'100%', overflowX:'auto' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width:'100%', height:'auto', display:'block' }}>
        <defs>
          <linearGradient id="eg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#22c55e" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#22c55e" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {yTicks.map((t,i) => (
          <g key={i}>
            <line x1={pl} y1={t.y} x2={width-pr} y2={t.y} stroke="rgba(255,255,255,0.05)" strokeWidth="1" />
            <text x={pl-8} y={t.y+4} textAnchor="end" fill="#4a5068" fontSize="10" fontFamily="Geist Mono,monospace">{fmtY(t.value)}</text>
          </g>
        ))}
        <path d={areaPath} fill="url(#eg)" />
        <path d={linePath} fill="none" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p,i) => p.earnings>0 && <circle key={i} cx={p.x} cy={p.y} r="3" fill="#22c55e" stroke="var(--bg2)" strokeWidth="2" />)}
        {xLabels.map((p,i) => <text key={i} x={p.x} y={height-8} textAnchor="middle" fill="#4a5068" fontSize="10" fontFamily="Geist,sans-serif">{new Date(p.date).toLocaleDateString('en-GB',{day:'2-digit',month:'short'})}</text>)}
      </svg>
    </div>
  )
}

export const inputStyle = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }
