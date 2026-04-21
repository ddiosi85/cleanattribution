import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner, Badge } from '../components/UI'
import { api } from '../lib/api'

const DEFAULTS = {
  onboarding: { id:'onboarding', label:'Onboarding', color:'green', description:'Sent when a new client is approved', variables:['{{property_name}}','{{api_key}}','{{plan}}','{{portal_url}}'], subject:'Welcome to Clean Attribution — your account is ready', body:`Hi,\n\nYour Clean Attribution account for {{property_name}} has been approved and is now active.\n\nYour API key: {{api_key}}\n\nPlan: {{plan}}\n\nLog into your dashboard at {{portal_url}} to get started.\n\nClean Attribution` },
  statement: { id:'statement', label:'Monthly statement', color:'amber', description:'Monthly invoice and activity statement', variables:['{{property_name}}','{{period_start}}','{{period_end}}','{{total_events}}','{{billable_events}}','{{protected_value}}','{{fee_due}}','{{statement_table}}','{{non_billable_table}}','{{bank_details}}','{{stripe_link}}'], subject:'Clean Attribution — {{period_start}} to {{period_end}} Statement — {{property_name}}', body:`Dear {{property_name}} team,\n\nBetween {{period_start}} and {{period_end}}, Clean Attribution detected and blocked {{total_events}} malicious URL attribution manipulation attempts on your website. Of these, {{billable_events}} were linked to confirmed transactions with a total protected value of {{protected_value}}.\n\nBILLABLE EVENTS\n\n{{statement_table}}\n\n{{non_billable_table}}\n\nPAYMENT DETAILS\n\n{{bank_details}}\n{{stripe_link}}\n\nClean Attribution` },
  suspension: { id:'suspension', label:'Suspension notice', color:'red', description:'Sent when a client is suspended', variables:['{{property_name}}','{{reason}}','{{outstanding_balance}}','{{contact_email}}'], subject:'Clean Attribution — Account suspended — {{property_name}}', body:`Dear {{property_name}} team,\n\nYour Clean Attribution account has been temporarily suspended.\n\nReason: {{reason}}\n\nOutstanding balance: {{outstanding_balance}}\n\nTo reinstate your account, please settle the outstanding balance and contact us at {{contact_email}}.\n\nClean Attribution` },
  reminder: { id:'reminder', label:'Payment reminder', color:'blue', description:'Sent for overdue invoices', variables:['{{property_name}}','{{invoice_number}}','{{amount_due}}','{{due_date}}','{{days_overdue}}','{{bank_details}}','{{stripe_link}}'], subject:'Payment reminder — {{invoice_number}} — {{property_name}}', body:`Dear {{property_name}} team,\n\nThis is a reminder that invoice {{invoice_number}} for {{amount_due}} was due on {{due_date}} and is now {{days_overdue}} days overdue.\n\nPAYMENT DETAILS\n\n{{bank_details}}\n{{stripe_link}}\n\nClean Attribution` },
}

const inp = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }

export default function EmailTemplates() {
  const [templates, setTemplates] = useState(DEFAULTS)
  const [selected, setSelected] = useState('onboarding')
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getTemplates().then(data => {
      if (data?.templates && Object.keys(data.templates).length) {
        const merged = { ...DEFAULTS }
        Object.entries(data.templates).forEach(([id,t]) => { if (merged[id]) merged[id] = { ...merged[id], ...t } })
        setTemplates(merged)
      }
    }).catch(()=>{}).finally(()=>setLoading(false))
  }, [])

  const active = templates[selected]

  const save = async () => {
    setSaving(true)
    try {
      await api.updateTemplate(selected, { subject:form.subject, body:form.body })
      setTemplates(prev=>({ ...prev, [selected]:{ ...prev[selected], ...form } }))
      setEditing(false); setSaved(true); setTimeout(()=>setSaved(false),3000)
    } catch { setTemplates(prev=>({ ...prev, [selected]:{ ...prev[selected], ...form } })); setEditing(false) }
    setSaving(false)
  }

  if (loading) return <Layout page="templates"><Spinner /></Layout>

  return (
    <Layout page="templates">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:4 }}>Email templates</h1>
        <p style={{ fontSize:13, color:'var(--text2)' }}>Customise the emails sent to clients</p>
      </div>

      {saved && <div style={{ background:'var(--greenbg)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:8, padding:'12px 16px', marginBottom:20, fontSize:13, color:'var(--green)' }}>✓ Template saved</div>}

      <div style={{ display:'grid', gridTemplateColumns:'220px 1fr', gap:16 }}>
        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
          {Object.values(templates).map(t => (
            <button key={t.id} onClick={()=>{ setSelected(t.id); setEditing(false) }} style={{ textAlign:'left', padding:'12px 14px', borderRadius:8, cursor:'pointer', background: selected===t.id ? 'var(--bg3)' : 'transparent', border:`1px solid ${selected===t.id?'var(--border2)':'transparent'}`, transition:'all 0.15s', fontFamily:'inherit' }}>
              <div style={{ marginBottom:4 }}><Badge color={t.color}>{t.label}</Badge></div>
              <div style={{ fontSize:11, color:'var(--text3)', lineHeight:1.4 }}>{t.description}</div>
            </button>
          ))}
        </div>

        <Card>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
            <div>
              <div style={{ fontSize:15, fontWeight:600, color:'var(--text)', marginBottom:3 }}>{active.label}</div>
              <div style={{ fontSize:12, color:'var(--text3)' }}>{active.description}</div>
            </div>
            {!editing && <Btn variant="secondary" onClick={()=>{ setForm({ subject:active.subject, body:active.body }); setEditing(true) }}>Edit</Btn>}
          </div>

          <div style={{ marginBottom:16 }}>
            <div style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:8 }}>Available variables</div>
            <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
              {active.variables.map(v => (
                <code key={v} onClick={()=>{ if(editing) setForm(f=>({...f,body:f.body+v})) }} style={{ background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:4, padding:'2px 8px', fontSize:11, color:'var(--accent)', fontFamily:'var(--mono)', cursor: editing ? 'pointer' : 'default' }}>{v}</code>
              ))}
            </div>
            {editing && <div style={{ fontSize:11, color:'var(--text3)', marginTop:6 }}>Click a variable to insert it into the body</div>}
          </div>

          {editing ? (
            <div>
              <div style={{ marginBottom:14 }}>
                <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Subject line</label>
                <input value={form.subject} onChange={e=>setForm(f=>({...f,subject:e.target.value}))} style={inp} />
              </div>
              <div style={{ marginBottom:16 }}>
                <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Body</label>
                <textarea value={form.body} onChange={e=>setForm(f=>({...f,body:e.target.value}))} rows={16} style={{ ...inp, resize:'vertical', lineHeight:1.7, fontFamily:'var(--mono)', fontSize:12 }} />
              </div>
              <div style={{ display:'flex', gap:10 }}>
                <Btn variant="primary" onClick={save} disabled={saving}>{saving?'Saving...':'Save template'}</Btn>
                <Btn variant="ghost" onClick={()=>setEditing(false)}>Cancel</Btn>
              </div>
            </div>
          ) : (
            <div>
              <div style={{ marginBottom:14 }}>
                <div style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>Subject</div>
                <div style={{ fontSize:13, color:'var(--text2)', background:'var(--bg3)', padding:'10px 14px', borderRadius:6, border:'1px solid var(--border)' }}>{active.subject}</div>
              </div>
              <div>
                <div style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>Body</div>
                <pre style={{ fontSize:12, color:'var(--text2)', fontFamily:'var(--mono)', background:'var(--bg3)', padding:14, borderRadius:6, border:'1px solid var(--border)', whiteSpace:'pre-wrap', lineHeight:1.7, maxHeight:400, overflowY:'auto' }}>{active.body}</pre>
              </div>
            </div>
          )}
        </Card>
      </div>
    </Layout>
  )
}
