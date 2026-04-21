import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner } from '../components/UI'
import { api } from '../lib/api'

const FIELDS = [
  { key:'name', label:'Company name', placeholder:'Your company legal name', span:2 },
  { key:'email', label:'Billing email', placeholder:'billing@cleanattribution.com' },
  { key:'website', label:'Website', placeholder:'cleanattribution.com' },
  { key:'address', label:'Address', placeholder:'Street address', span:2 },
  { key:'city', label:'City', placeholder:'City' },
  { key:'country', label:'Country', placeholder:'Country' },
  { key:'vatNumber', label:'VAT / Tax number', placeholder:'Optional' },
  { key:'bankDetails', label:'Bank transfer details', placeholder:'Bank name, IBAN, SWIFT, reference instructions...', span:2, multiline:true },
  { key:'stripeLink', label:'Stripe payment link', placeholder:'https://buy.stripe.com/... (optional)', span:2 },
  { key:'anthropicKey', label:'Anthropic API key (for client AI analysis)', placeholder:'sk-ant-...', span:2 },
]

const inp = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }

export default function CompanySettings() {
  const [form, setForm] = useState({})
  const [original, setOriginal] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { api.getCompany().then(data=>{ setForm(data); setOriginal(data) }).finally(()=>setLoading(false)) }, [])

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try { await api.updateCompany(form); setOriginal(form); setSaved(true); setTimeout(()=>setSaved(false),3000) }
    catch (err) { setError(err.message) }
    setSaving(false)
  }

  const isDirty = JSON.stringify(form) !== JSON.stringify(original)
  if (loading) return <Layout page="company"><Spinner /></Layout>

  return (
    <Layout page="company">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:4 }}>Company settings</h1>
        <p style={{ fontSize:13, color:'var(--text2)' }}>Your billing details appear on every invoice and statement sent to clients</p>
      </div>

      <div style={{ maxWidth:680 }}>
        {saved && <div style={{ background:'var(--greenbg)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:8, padding:'12px 16px', marginBottom:20, fontSize:13, color:'var(--green)' }}>✓ Company details saved</div>}

        <Card style={{ marginBottom:16 }}>
          <form onSubmit={save}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
              {FIELDS.map(({ key, label, placeholder, span, multiline }) => (
                <div key={key} style={{ gridColumn: span===2 ? 'span 2' : 'span 1' }}>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{label}</label>
                  {multiline
                    ? <textarea value={form[key]||''} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder={placeholder} rows={4} style={{ ...inp, resize:'vertical', lineHeight:1.6 }} />
                    : <input type="text" value={form[key]||''} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder={placeholder} style={inp} />
                  }
                </div>
              ))}
            </div>
            {error && <div style={{ fontSize:13, color:'var(--red)', marginTop:16 }}>{error}</div>}
            <div style={{ marginTop:20, display:'flex', gap:10 }}>
              <Btn variant="primary" disabled={saving||!isDirty}>{saving?'Saving...':'Save details'}</Btn>
              {isDirty && <Btn variant="ghost" onClick={()=>setForm(original)}>Discard changes</Btn>}
            </div>
          </form>
        </Card>

        <Card title="Statement preview">
          <div style={{ background:'var(--bg)', border:'1px solid var(--border)', borderRadius:8, padding:20, fontFamily:'var(--mono)', fontSize:12, color:'var(--text2)', lineHeight:1.8 }}>
            <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:4 }}>{form.name||'[Company name]'} — Monthly Statement</div>
            <div style={{ marginBottom:12, color:'var(--text3)' }}>{form.email||'[billing email]'} · {form.website||'[website]'}</div>
            <div style={{ borderTop:'1px solid var(--border)', paddingTop:12 }}>
              {form.bankDetails ? form.bankDetails.split('\n').map((line,i)=><div key={i}>{line}</div>) : <span style={{ color:'var(--text3)' }}>[Bank details will appear here]</span>}
            </div>
            {form.stripeLink && <div style={{ marginTop:8, color:'var(--accent)' }}>Pay by card: {form.stripeLink}</div>}
          </div>
        </Card>
      </div>
    </Layout>
  )
}
