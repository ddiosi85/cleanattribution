import { useState, useEffect, useMemo } from 'react'
import { Layout, KPI, EarningsKPI, Card, Spinner, Empty, DateRangePicker, EarningsChart, SectionHeader } from '../components/UI'
import { api } from '../lib/api'

function fmtCurrency(n) {
  if (!n) return '—'
  try { return new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n) }
  catch { return `$${Number(n).toLocaleString()}` }
}

function startOfMonth() { const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),1) }

function buildDailyEarnings(commissionClients, from, to) {
  const days = []
  const cur = new Date(from); cur.setHours(0,0,0,0)
  const end = new Date(to); end.setHours(23,59,59,999)
  while (cur <= end) { days.push({ date:new Date(cur).toISOString().split('T')[0], earnings:0 }); cur.setDate(cur.getDate()+1) }
  return days
}

export default function Dashboard() {
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [dateRange, setDateRange] = useState({ from:startOfMonth(), to:new Date() })

  useEffect(() => {
    api.getAnalytics().then(setAnalytics).finally(()=>setLoading(false))
  }, [])

  const chartData = useMemo(() => buildDailyEarnings([], dateRange.from, dateRange.to), [dateRange])

  if (loading) return <Layout page="dashboard"><Spinner /></Layout>

  return (
    <Layout page="dashboard">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:4 }}>Dashboard</h1>
          <p style={{ fontSize:13, color:'var(--text2)' }}>Attribution protection overview</p>
        </div>
        <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))', gap:14, marginBottom:24 }}>
        <EarningsKPI value={fmtCurrency(analytics?.totalCommissionDue)} sub="commission at 1.5%" />
        <KPI label="URLs cleaned" value={Number(analytics?.totalEvents||0).toLocaleString()} sub="last 30 days" accent />
        <KPI label="Protected value" value={fmtCurrency(analytics?.totalProtectedValue)} sub="last 30 days" />
        <KPI label="Commission clients" value={analytics?.commissionDueThisMonth?.length||0} sub="with activity this month" />
      </div>

      <Card title="Daily earnings" subtitle="1.5% commission on protected transaction value" style={{ marginBottom:20 }}>
        {chartData.some(d=>d.earnings>0)
          ? <EarningsChart data={chartData} />
          : <Empty title="Earnings chart ready" body="Daily earnings will populate here once commission clients have confirmed transactions linked to cleaned URLs. Install the GTM tag to start." />
        }
      </Card>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
        <Card title="Commission due this month">
          {analytics?.commissionDueThisMonth?.length ? (
            analytics.commissionDueThisMonth.map((c,i) => (
              <div key={i} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 0', borderBottom: i<analytics.commissionDueThisMonth.length-1 ? '1px solid var(--border)' : 'none' }}>
                <div>
                  <div style={{ fontSize:13, color:'var(--text)', fontWeight:500, marginBottom:2 }}>{c.propertyName}</div>
                  <div style={{ fontSize:11, color:'var(--text3)' }}>{fmtCurrency(c.protectedValue)} protected</div>
                </div>
                <div style={{ textAlign:'right' }}>
                  <div style={{ fontSize:14, fontWeight:600, color:'var(--green)' }}>{fmtCurrency(c.feeOwed)}</div>
                  <div style={{ fontSize:10, color:'var(--text3)' }}>1.5%</div>
                </div>
              </div>
            ))
          ) : <Empty title="No commission activity" body="Commission will appear once clients have protected transactions." />}
        </Card>

        <Card title="Top injection patterns" subtitle="Last 30 days">
          {analytics?.topParameterPatterns?.length ? (
            analytics.topParameterPatterns.slice(0,8).map((p,i) => {
              const max = analytics.topParameterPatterns[0].count
              return (
                <div key={i} style={{ marginBottom:10 }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:4 }}>
                    <code style={{ fontSize:12, color:'var(--text2)', fontFamily:'var(--mono)' }}>{p.name}</code>
                    <span style={{ fontSize:12, fontWeight:500, color:'var(--text)', fontFamily:'var(--mono)' }}>{p.count}</span>
                  </div>
                  <div style={{ height:3, background:'var(--bg4)', borderRadius:2 }}>
                    <div style={{ height:'100%', borderRadius:2, background:'var(--accent)', width:`${(p.count/max)*100}%` }} />
                  </div>
                </div>
              )
            })
          ) : <Empty title="No patterns yet" body="Install the GTM tag to start detecting injection patterns." />}
        </Card>
      </div>
    </Layout>
  )
}
