import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner, Empty } from '../components/UI'
import { api } from '../lib/api'

export default function Applications() {
  const [apps, setApps] = useState([])
  const [loading, setLoading] = useState(true)
  const [approving, setApproving] = useState(null)
  const [newKey, setNewKey] = useState(null)
  const [modal, setModal] = useState(null)

  useEffect(() => { api.getPending().then(d=>setApps(d.applications||[])).finally(()=>setLoading(false)) }, [])

  const approve = async (app) => {
    setApproving(app.id)
    try {
      const result = await api.createClient({ propertyName:app.propertyName, contactEmail:app.contactEmail, country:app.country, website:app.website, plan:'free' })
      setNewKey({ name:app.propertyName, key:result.apiKey, clientId:result.clientId })
      setApps(prev=>prev.filter(a=>a.id!==app.id))
      setModal(null)
    } catch (e) { alert('Approval failed: '+e.message) }
    setApproving(null)
  }

  return (
    <Layout page="applications">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:4 }}>Applications</h1>
          <p style={{ fontSize:13, color:'var(--text2)' }}>Pending client applications</p>
        </div>
      </div>

      {newKey && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200 }}>
          <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:12, padding:32, maxWidth:480, width:'90%' }}>
            <div style={{ fontSize:13, color:'var(--green)', fontWeight:600, marginBottom:16 }}>✓ {newKey.name} approved</div>
            <div style={{ fontSize:11, color:'var(--text3)', marginBottom:8, textTransform:'uppercase', letterSpacing:'0.06em' }}>API key — copy now, shown once</div>
            <div style={{ background:'var(--bg3)', borderRadius:6, padding:'12px 16px', fontFamily:'var(--mono)', fontSize:12, color:'var(--accent)', wordBreak:'break-all', marginBottom:16, userSelect:'all', border:'1px solid var(--border2)' }}>{newKey.key}</div>
            <div style={{ fontSize:12, color:'var(--text2)', marginBottom:20 }}>Client ID: <span style={{ fontFamily:'var(--mono)', color:'var(--text)' }}>{newKey.clientId}</span></div>
            <div style={{ display:'flex', gap:10 }}>
              <Btn variant="primary" onClick={()=>navigator.clipboard.writeText(newKey.key)}>Copy key</Btn>
              <Btn variant="ghost" onClick={()=>setNewKey(null)}>Done</Btn>
            </div>
          </div>
        </div>
      )}

      {modal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.8)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200 }}>
          <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:12, padding:32, maxWidth:440, width:'90%' }}>
            <div style={{ fontSize:15, fontWeight:600, color:'var(--text)', marginBottom:8 }}>Approve {modal.propertyName}?</div>
            <div style={{ fontSize:13, color:'var(--text2)', marginBottom:24, lineHeight:1.6 }}>Creates a free plan client account and generates their API key.</div>
            <div style={{ display:'flex', gap:10 }}>
              <Btn variant="primary" onClick={()=>approve(modal)} disabled={approving===modal.id}>{approving===modal.id?'Approving...':'Approve'}</Btn>
              <Btn variant="ghost" onClick={()=>setModal(null)}>Cancel</Btn>
            </div>
          </div>
        </div>
      )}

      {loading && <Spinner />}
      {!loading && apps.length===0 && <Empty title="No pending applications" body="New applications submitted via the public form will appear here." />}

      <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
        {apps.map(app => (
          <Card key={app.id}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', flexWrap:'wrap', gap:12 }}>
              <div style={{ flex:1, minWidth:200 }}>
                <div style={{ fontSize:15, color:'var(--text)', fontWeight:600, marginBottom:10 }}>{app.propertyName}</div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:8, marginBottom:12 }}>
                  {[{label:'Email',value:app.contactEmail},{label:'Country',value:app.country},{label:'Website',value:app.website},{label:'Platform',value:app.bookingEngine||'—'}].map(({label,value})=>(
                    <div key={label}>
                      <div style={{ fontSize:10, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:3, fontWeight:500 }}>{label}</div>
                      <div style={{ fontSize:13, color:'var(--text2)' }}>{value}</div>
                    </div>
                  ))}
                </div>
                {app.message && <div style={{ fontSize:13, color:'var(--text2)', fontStyle:'italic', borderLeft:'2px solid var(--border2)', paddingLeft:12, marginTop:8 }}>"{app.message}"</div>}
                <div style={{ fontSize:11, color:'var(--text3)', marginTop:10 }}>Submitted {new Date(app.submittedAt).toLocaleDateString()}</div>
              </div>
              <div style={{ display:'flex', gap:8, flexShrink:0 }}>
                <Btn variant="primary" onClick={()=>setModal(app)}>Approve</Btn>
                <Btn variant="danger">Reject</Btn>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </Layout>
  )
}
