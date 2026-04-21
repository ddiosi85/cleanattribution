import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner, Empty, Badge } from '../components/UI'
import { api } from '../lib/api'

function fmtValue(val,currency) {
  if(!val&&val!==0) return '—'
  try{return new Intl.NumberFormat('en-US',{style:'currency',currency:currency||'USD',maximumFractionDigits:0}).format(val)}
  catch{return Number(val).toLocaleString()}
}

export default function Reports() {
  const [months,setMonths]=useState([])
  const [selected,setSelected]=useState(null)
  const [report,setReport]=useState(null)
  const [loading,setLoading]=useState(true)
  const [loadingReport,setLoadingReport]=useState(false)

  useEffect(()=>{
    api.getReports()
      .then(d=>{ const m=d.months||[]; setMonths(m); if(m.length) loadReport(m[0].month) })
      .finally(()=>setLoading(false))
  },[])

  const loadReport=async(month)=>{
    setSelected(month); setLoadingReport(true); setReport(null)
    try{ const r=await api.getMonthlyReport(month); setReport(r) }
    catch(e){ setReport(null) }
    setLoadingReport(false)
  }

  const exportCSV=()=>{
    if(!report?.events) return
    const rows=[['Timestamp','Booking ID','Parameters','Transaction Value','Currency','Funnel Stage'].join(','),...report.events.map(e=>[e.timestamp,e.bookingId||'',(e.paramsStripped||[]).join(';'),e.transactionValue||'',e.currency||'',e.funnelStage||''].map(v=>`"${v}"`).join(','))]
    const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),download:`report-${selected}.csv`})
    a.click()
  }

  if(loading) return <Layout page="reports"><Spinner/></Layout>

  return (
    <Layout page="reports">
      <div style={{marginBottom:28}}>
        <h1 style={{fontSize:20,fontWeight:600,color:'var(--text)',letterSpacing:'-0.02em',marginBottom:3}}>Reports</h1>
        <p style={{fontSize:13,color:'var(--text2)'}}>Monthly attribution protection reports</p>
      </div>

      {months.length===0 ? <Empty title="No reports yet" body="Reports will appear here once you have a full month of data." /> : (
        <div style={{display:'grid',gridTemplateColumns:'200px 1fr',gap:16}}>
          <div style={{display:'flex',flexDirection:'column',gap:4}}>
            {months.map(m=>(
              <button key={m.month} onClick={()=>loadReport(m.month)} style={{ textAlign:'left', padding:'10px 14px', borderRadius:8, cursor:'pointer', background:selected===m.month?'var(--bg3)':'var(--bg2)', border:`1px solid ${selected===m.month?'var(--border2)':'var(--border)'}`, fontFamily:'inherit', transition:'all 0.15s' }}>
                <div style={{fontSize:13,fontWeight:500,color:'var(--text)',marginBottom:3}}>{new Date(m.month+'-01').toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</div>
                <div style={{fontSize:11,color:'var(--text3)'}}>{m.blockCount} events</div>
              </button>
            ))}
          </div>

          <div>
            {loadingReport && <Spinner />}
            {!loadingReport && report && (
              <>
                <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:16}}>
                  {[
                    {label:'Total events',value:report.summary?.totalBlockedEvents||0},
                    {label:'Protected value',value:report.summary?.totalProtectedValue>0?fmtValue(report.summary.totalProtectedValue):'-—'},
                    {label:'Fee (1.5%)',value:report.fee?.amount?fmtValue(report.fee.amount,report.fee.currency):'—'},
                  ].map(({label,value})=>(
                    <div key={label} style={{background:'var(--bg2)',border:'1px solid var(--border2)',borderRadius:'var(--r2)',padding:'16px 20px'}}>
                      <div style={{fontSize:11,color:'var(--text3)',fontWeight:500,textTransform:'uppercase',letterSpacing:'0.04em',marginBottom:8}}>{label}</div>
                      <div style={{fontSize:22,fontWeight:600,color:'var(--text)',letterSpacing:'-0.02em'}}>{value}</div>
                    </div>
                  ))}
                </div>

                <Card title={`${new Date(selected+'-01').toLocaleDateString('en-GB',{month:'long',year:'numeric'})} — Event log`} action={<Btn variant="secondary" onClick={exportCSV}>Export CSV</Btn>}>
                  <div style={{display:'grid',gridTemplateColumns:'140px 90px 1fr 130px 100px',gap:12,padding:'6px 20px 10px',borderBottom:'1px solid var(--border2)'}}>
                    {['Timestamp','Booking ID','Parameters','Transaction value','Stage'].map(h=>(
                      <div key={h} style={{fontSize:10,color:'var(--text3)',fontWeight:500,textTransform:'uppercase',letterSpacing:'0.07em'}}>{h}</div>
                    ))}
                  </div>
                  {!report.events?.length ? <Empty title="No events" /> : report.events.map((e,i)=>(
                    <div key={i} style={{display:'grid',gridTemplateColumns:'140px 90px 1fr 130px 100px',gap:12,padding:'10px 20px',borderBottom:'1px solid var(--border)',alignItems:'center'}}>
                      <div>
                        <div style={{fontSize:12,color:'var(--text)'}}>{new Date(e.timestamp).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}</div>
                        <div style={{fontSize:11,color:'var(--text3)',fontFamily:'var(--mono)'}}>{new Date(e.timestamp).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</div>
                      </div>
                      <div style={{fontSize:11,fontFamily:'var(--mono)',color:e.bookingId?'var(--text2)':'var(--text3)'}}>{e.bookingId||'—'}</div>
                      <div style={{display:'flex',gap:4,flexWrap:'wrap'}}>{(e.paramsStripped||[]).map((p,j)=><span key={j} style={{background:'rgba(239,68,68,0.08)',color:'#ef4444',border:'1px solid rgba(239,68,68,0.18)',borderRadius:4,padding:'1px 6px',fontSize:11,fontFamily:'var(--mono)'}}>{p}</span>)}</div>
                      <div style={{fontSize:13,fontWeight:500,fontFamily:'var(--mono)',color:e.transactionValue?'var(--text)':'var(--text3)',textAlign:'right'}}>{e.transactionValue?fmtValue(e.transactionValue,e.currency):'—'}</div>
                      <div><Badge variant={e.funnelStage==='confirmation'?'green':e.funnelStage==='payment'?'blue':'default'}>{e.funnelStage||'—'}</Badge></div>
                    </div>
                  ))}
                </Card>
              </>
            )}
          </div>
        </div>
      )}
    </Layout>
  )
}
