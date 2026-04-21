import { useState, useEffect } from 'react'
import { Layout, Card, Spinner, Empty, KPI } from '../components/UI'
import { api } from '../lib/api'

function fmtCurrency(n) {
  if (!n) return '—'
  try { return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n) }
  catch { return `$${Number(n).toLocaleString()}` }
}

export default function Analytics() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => { api.getAnalytics().then(setData).finally(()=>setLoading(false)) }, [])

  if (loading) return <Layout page="analytics"><Spinner /></Layout>
  if (!data) return <Layout page="analytics"><Empty title="No data" /></Layout>

  const maxCount = data.topParameterPatterns?.[0]?.count || 1

  return (
    <Layout page="analytics">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:4 }}>Analytics</h1>
        <p style={{ fontSize:13, color:'var(--text2)' }}>Cross-client attribution data — last 30 days</p>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:14, marginBottom:24 }}>
        <KPI label="Total events" value={Number(data.totalEvents||0).toLocaleString()} accent />
        <KPI label="Protected value" value={fmtCurrency(data.totalProtectedValue)} />
        <KPI label="Commission due" value={fmtCurrency(data.totalCommissionDue)} />
        <KPI label="Period" value="30 days" sub="rolling window" />
      </div>

      <Card title="Injection pattern frequency" subtitle="Most common parameters being injected across all clients" style={{ marginBottom:16 }}>
        {data.topParameterPatterns?.length ? (
          data.topParameterPatterns.map((p,i) => (
            <div key={i} style={{ marginBottom:12 }}>
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:5 }}>
                <code style={{ fontSize:13, color:'var(--text2)', fontFamily:'var(--mono)' }}>{p.name}</code>
                <span style={{ fontSize:13, fontWeight:500, color:'var(--text)', fontFamily:'var(--mono)' }}>{p.count}</span>
              </div>
              <div style={{ height:4, background:'var(--bg4)', borderRadius:2 }}>
                <div style={{ height:'100%', borderRadius:2, background:'var(--accent)', width:`${(p.count/maxCount)*100}%`, transition:'width 0.4s ease' }} />
              </div>
            </div>
          ))
        ) : <Empty title="No patterns detected yet" body="Install the GTM tag on client sites to start detecting injection patterns." />}
      </Card>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <Card title="Geographic distribution">
          {Object.entries(data.byCountry||{}).sort((a,b)=>b[1]-a[1]).length ? (
            Object.entries(data.byCountry).sort((a,b)=>b[1]-a[1]).map(([country,count],i,arr) => {
              const max = arr[0][1]
              return (
                <div key={country} style={{ marginBottom:10 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                    <span style={{ fontSize:13, color:'var(--text2)' }}>{country}</span>
                    <span style={{ fontSize:13, fontWeight:500, color:'var(--text)', fontFamily:'var(--mono)' }}>{count}</span>
                  </div>
                  <div style={{ height:3, background:'var(--bg4)', borderRadius:2 }}>
                    <div style={{ height:'100%', background:'var(--accent)', borderRadius:2, width:`${(count/max)*100}%` }} />
                  </div>
                </div>
              )
            })
          ) : <Empty title="No geographic data" />}
        </Card>

        <Card title="Commission breakdown this month">
          {data.commissionDueThisMonth?.length ? (
            data.commissionDueThisMonth.map((c,i) => (
              <div key={i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom: i<data.commissionDueThisMonth.length-1 ? '1px solid var(--border)' : 'none' }}>
                <span style={{ fontSize:13, color:'var(--text2)' }}>{c.propertyName}</span>
                <span style={{ fontSize:13, fontWeight:600, color:'var(--green)', fontFamily:'var(--mono)' }}>{fmtCurrency(c.feeOwed)}</span>
              </div>
            ))
          ) : <Empty title="No commission data" />}
        </Card>
      </div>
    </Layout>
  )
}
