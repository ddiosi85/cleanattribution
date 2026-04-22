import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner, Empty, Badge } from '../components/UI'
import { api } from '../lib/api'

const inp = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }

const FIELDS = [
  { key:'companyName', label:'Company name', placeholder:'Acme Ltd.', span:2 },
  { key:'contactName', label:'Contact name', placeholder:'Jane Smith' },
  { key:'email', label:'Billing email', placeholder:'billing@company.com' },
  { key:'address', label:'Address', placeholder:'Street address', span:2 },
  { key:'city', label:'City', placeholder:'City' },
  { key:'country', label:'Country', placeholder:'Country' },
  { key:'vatNumber', label:'VAT / Tax number', placeholder:'Optional' },
]

export default function Billing() {
  const [billing, setBilling] = useState({})
  const [original, setOriginal] = useState({})
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [viewingInvoice, setViewingInvoice] = useState(null)

  useEffect(() => {
    Promise.all([api.getBilling(), api.getInvoices()])
      .then(([b, i]) => { setBilling(b.billing||{}); setOriginal(b.billing||{}); setInvoices(i.invoices||[]) })
      .finally(() => setLoading(false))
  }, [])

  const save = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try { await api.updateBilling(billing); setOriginal(billing); setSaved(true); setTimeout(()=>setSaved(false),3000) }
    catch (err) { setError(err.message) }
    setSaving(false)
  }

  const isDirty = JSON.stringify(billing) !== JSON.stringify(original)

  const viewInvoice = async (id) => {
    try { const inv = await api.getInvoice(id); setViewingInvoice(inv) }
    catch (err) { alert('Failed to load invoice') }
  }

  if (loading) return <Layout page="billing"><Spinner /></Layout>

  return (
    <Layout page="billing">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontSize:20, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:3 }}>Billing</h1>
        <p style={{ fontSize:13, color:'var(--text2)' }}>Billing details and invoice history</p>
      </div>

      {viewingInvoice && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.85)', zIndex:200, display:'flex', flexDirection:'column' }}>
          <div style={{ padding:'16px 24px', background:'var(--bg2)', borderBottom:'1px solid var(--border2)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <div style={{ fontSize:13, fontWeight:600, color:'var(--text)' }}>Invoice {viewingInvoice.invoiceNumber}</div>
            <Btn variant="ghost" onClick={()=>setViewingInvoice(null)}>Close</Btn>
          </div>
          <div style={{ flex:1, overflow:'auto', padding:24 }}>
            {viewingInvoice.htmlContent
              ? <iframe srcDoc={viewingInvoice.htmlContent} style={{ width:'100%', height:'100%', minHeight:600, border:'none', borderRadius:8, background:'#fff' }} />
              : <div style={{ color:'var(--text2)', fontSize:13 }}>No invoice content available</div>
            }
          </div>
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, maxWidth:900 }}>
        <div>
          {saved && <div style={{ background:'var(--greenbg)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:8, padding:'12px 16px', marginBottom:16, fontSize:13, color:'var(--green)' }}>✓ Billing details saved</div>}
          <Card title="Billing details" subtitle="Used on invoices and statements">
            <form onSubmit={save}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:16 }}>
                {FIELDS.map(({ key, label, placeholder, span }) => (
                  <div key={key} style={{ gridColumn:span===2?'span 2':'span 1' }}>
                    <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{label}</label>
                    <input type="text" value={billing[key]||''} onChange={e=>setBilling(f=>({...f,[key]:e.target.value}))} placeholder={placeholder} style={inp} />
                  </div>
                ))}
              </div>
              {error && <div style={{ fontSize:12, color:'var(--red)', marginBottom:12 }}>{error}</div>}
              <div style={{ display:'flex', gap:10 }}>
                <Btn variant="primary" style={{ background:'#3b82f6', color:'#fff' }} disabled={saving||!isDirty}>{saving?'Saving...':'Save details'}</Btn>
                {isDirty && <Btn variant="ghost" onClick={()=>setBilling(original)}>Discard</Btn>}
              </div>
            </form>
          </Card>
        </div>

        <Card title="Invoice history">
          {invoices.length===0 ? (
            <Empty title="No invoices yet" body="Invoices will appear here once generated by your account manager." />
          ) : invoices.map((inv,i) => (
            <div key={inv.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 0', borderBottom:i<invoices.length-1?'1px solid var(--border)':'none' }}>
              <div>
                <div style={{ fontSize:13, fontWeight:500, color:'var(--text)', marginBottom:3 }}>{inv.invoiceNumber}</div>
                <div style={{ fontSize:11, color:'var(--text3)' }}>{inv.period}</div>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:13, fontWeight:600, color:'var(--text)', fontFamily:'var(--mono)' }}>
                    {inv.amount ? new Intl.NumberFormat('en-US',{style:'currency',currency:inv.currency||'USD',minimumFractionDigits:2}).format(inv.amount) : '—'}
                  </div>
                </div>
                <Badge variant={inv.status==='paid'?'green':inv.status==='sent'?'blue':'default'}>{inv.status||'pending'}</Badge>
                <Btn variant="ghost" onClick={()=>viewInvoice(inv.id)}>View</Btn>
              </div>
            </div>
          ))}
        </Card>
      </div>
    </Layout>
  )
}
