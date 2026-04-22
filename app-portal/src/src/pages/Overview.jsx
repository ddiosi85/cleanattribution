import { useState, useEffect, useMemo, useRef } from 'react'
import { Layout, Card, Badge, Spinner, Empty, Btn, KPI, StatusBar } from '../components/UI'
import { api } from '../lib/api'

function toISO(date) { return date.toISOString().split('T')[0] }
function startOfLast30() { return new Date(Date.now()-30*86400000) }
function endOfToday() { return new Date() }

const PRESETS = [
  { label:'Last 30 days', from:()=>startOfLast30(), to:()=>endOfToday() },
  { label:'This month', from:()=>{ const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),1) }, to:()=>endOfToday() },
  { label:'Last 7 days', from:()=>new Date(Date.now()-7*86400000), to:()=>endOfToday() },
  { label:'Last 90 days', from:()=>new Date(Date.now()-90*86400000), to:()=>endOfToday() },
]

function fmtValue(val,currency) {
  if(!val&&val!==0) return '—'
  try{return new Intl.NumberFormat('en-US',{style:'currency',currency:currency||'USD',maximumFractionDigits:0}).format(val)}
  catch{return Number(val).toLocaleString()}
}
function fmtDate(iso){return new Date(iso).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}
function fmtTime(iso){return new Date(iso).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}

function ParamPill({p}) {
  return <span style={{ display:'inline-flex', alignItems:'center', background:p.type==='new_param'?'rgba(239,68,68,0.08)':'rgba(245,158,11,0.08)', color:p.type==='new_param'?'#ef4444':'#d97706', border:`1px solid ${p.type==='new_param'?'rgba(239,68,68,0.18)':'rgba(245,158,11,0.18)'}`, borderRadius:4, padding:'1px 6px', fontSize:11, fontFamily:'var(--mono)', whiteSpace:'nowrap' }}>{p.name}</span>
}

function ExpandedDetail({event}) {
  return (
    <div style={{ background:'var(--bg)', borderTop:'1px solid var(--border)', padding:'16px 20px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:24 }}>
      <div>
        <div style={{ fontSize:10, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:10, fontWeight:500 }}>Session detail</div>
        {[['Session ID',event.sessionId||'—'],['Transaction ID',event.bookingId||'—'],['Page URL',(()=>{try{return new URL(event.pageUrl).pathname}catch{return event.pageUrl||'—'}})()],['Referrer',event.referrerDomain||event.referrer||'Direct'],['Funnel stage',event.funnelStage||'—'],['Page number',event.pageNumber||'—'],['Session age',event.sessionAgeMs?`${Math.round(event.sessionAgeMs/1000)}s`:'—']].map(([label,value])=>(
          <div key={label} style={{ display:'flex', gap:12, padding:'5px 0', borderBottom:'1px solid var(--border)', fontSize:12 }}>
            <span style={{ color:'var(--text3)', minWidth:100, flexShrink:0, fontSize:11 }}>{label}</span>
            <span style={{ color:'var(--text2)', fontFamily:'var(--mono)', wordBreak:'break-all', fontSize:11 }}>{value}</span>
          </div>
        ))}
      </div>
      <div>
        <div style={{ fontSize:10, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.08em', marginBottom:10, fontWeight:500 }}>Stripped parameters</div>
        {(event.injectedParams||[]).map((p,i)=>(
          <div key={i} style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:6, padding:'10px 12px', marginBottom:8 }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:5 }}>
              <code style={{ fontSize:12, fontFamily:'var(--mono)', fontWeight:500, color:'var(--text)' }}>{p.name}</code>
              <span style={{ fontSize:10, padding:'2px 6px', borderRadius:3, fontWeight:500, background:p.type==='new_param'?'rgba(239,68,68,0.08)':'rgba(245,158,11,0.08)', color:p.type==='new_param'?'#ef4444':'#d97706' }}>{p.type==='new_param'?'Injected':'Modified'}</span>
            </div>
            <div style={{ fontSize:11, color:'var(--text3)', fontFamily:'var(--mono)' }}>value: <span style={{ color:'var(--text2)' }}>{p.value}</span></div>
            {p.entryValue&&<div style={{ fontSize:11, color:'var(--text3)', fontFamily:'var(--mono)', marginTop:3 }}>original: <span style={{ color:'var(--green)' }}>{p.entryValue}</span></div>}
          </div>
        ))}
      </div>
    </div>
  )
}

function EventRow({event,expanded,onToggle,currency}) {
  const params = event.injectedParams||[]
  return (
    <div style={{ borderBottom:'1px solid var(--border)' }}>
      <div onClick={onToggle} style={{ display:'grid', gridTemplateColumns:'140px 90px 1fr 130px 100px 24px', gap:12, padding:'10px 20px', cursor:'pointer', alignItems:'center', background:expanded?'var(--bg3)':'transparent', transition:'background 0.1s' }}
        onMouseEnter={e=>{if(!expanded)e.currentTarget.style.background='var(--bg3)'}}
        onMouseLeave={e=>{if(!expanded)e.currentTarget.style.background='transparent'}}>
        <div><div style={{fontSize:12,color:'var(--text)'}}>{fmtDate(event.timestamp)}</div><div style={{fontSize:11,color:'var(--text3)',fontFamily:'var(--mono)',marginTop:1}}>{fmtTime(event.timestamp)}</div></div>
        <div style={{fontSize:11,fontFamily:'var(--mono)',color:event.bookingId?'var(--text2)':'var(--text3)'}}>{event.bookingId||'—'}</div>
        <div style={{display:'flex',gap:4,flexWrap:'wrap',alignItems:'center'}}>{params.slice(0,2).map((p,i)=><ParamPill key={i} p={p}/>)}{params.length>2&&<span style={{fontSize:11,color:'var(--text3)'}}>+{params.length-2}</span>}</div>
        <div style={{fontSize:13,fontWeight:500,fontFamily:'var(--mono)',color:event.transactionValue?'var(--text)':'var(--text3)',textAlign:'right'}}>{event.transactionValue?fmtValue(event.transactionValue,event.currency||currency):'—'}</div>
        <div><Badge variant={event.funnelStage==='confirmation'?'green':event.funnelStage==='payment'?'blue':'default'}>{event.funnelStage||'—'}</Badge></div>
        <div style={{color:'var(--text3)',fontSize:10,textAlign:'center'}}>{expanded?'▲':'▼'}</div>
      </div>
      {expanded&&<ExpandedDetail event={event}/>}
    </div>
  )
}

function DateRangePicker({from,to,onChange}) {
  const [open,setOpen]=useState(false)
  const [activePreset,setActivePreset]=useState('Last 30 days')
  const ref=useRef()
  useEffect(()=>{const h=(e)=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false)};document.addEventListener('mousedown',h);return()=>document.removeEventListener('mousedown',h)},[])
  const applyPreset=(p)=>{setActivePreset(p.label);onChange({from:p.from(),to:p.to()});setOpen(false)}
  return (
    <div ref={ref} style={{position:'relative',display:'inline-block'}}>
      <button onClick={()=>setOpen(o=>!o)} style={{display:'flex',alignItems:'center',gap:8,background:'var(--bg2)',border:'1px solid var(--border2)',borderRadius:6,padding:'6px 12px',cursor:'pointer',color:'var(--text2)',fontSize:12,fontFamily:'inherit',whiteSpace:'nowrap'}}>
        <svg width="12" height="12" viewBox="0 0 16 16" fill="none"><rect x="2" y="3" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M5 1v3M11 1v3M2 7h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
        {activePreset==='Custom'?`${toISO(from)} — ${toISO(to)}`:activePreset}
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none"><path d="M2 3.5L5 6.5L8 3.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      {open&&(
        <div style={{position:'absolute',top:'calc(100% + 6px)',left:0,zIndex:100,background:'var(--bg2)',border:'1px solid var(--border2)',borderRadius:8,padding:'8px',minWidth:200,boxShadow:'0 8px 24px rgba(0,0,0,0.3)'}}>
          {PRESETS.map(p=><div key={p.label} onClick={()=>applyPreset(p)} style={{padding:'7px 10px',borderRadius:5,cursor:'pointer',fontSize:12,color:activePreset===p.label?'var(--accent)':'var(--text2)',background:activePreset===p.label?'var(--accentbg)':'transparent',fontWeight:activePreset===p.label?500:400}}>{p.label}</div>)}
          <div style={{borderTop:'1px solid var(--border)',margin:'6px 0',padding:'6px 0 0'}}>
            <div style={{fontSize:10,color:'var(--text3)',marginBottom:6,padding:'0 10px',textTransform:'uppercase',letterSpacing:'0.06em'}}>Custom range</div>
            <div style={{display:'flex',gap:6,padding:'0 6px',alignItems:'center'}}>
              <input type="date" value={toISO(from)} onChange={e=>{setActivePreset('Custom');onChange({from:new Date(e.target.value),to})}} style={{flex:1,background:'var(--bg3)',border:'1px solid var(--border2)',borderRadius:5,padding:'5px 8px',color:'var(--text)',fontSize:11,fontFamily:'inherit',outline:'none'}}/>
              <span style={{color:'var(--text3)',fontSize:11}}>—</span>
              <input type="date" value={toISO(to)} onChange={e=>{setActivePreset('Custom');onChange({from,to:new Date(e.target.value)})}} style={{flex:1,background:'var(--bg3)',border:'1px solid var(--border2)',borderRadius:5,padding:'5px 8px',color:'var(--text)',fontSize:11,fontFamily:'inherit',outline:'none'}}/>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function AISummary({events,dateRange,propertyName,currency}) {
  const [summary,setSummary]=useState('')
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const [generated,setGenerated]=useState(false)

  const generate=async()=>{
    if(!events.length) return
    setLoading(true);setError('');setSummary('')
    try {
      const result = await api.getAISummary({
        events: events.map(e=>({
          timestamp:e.timestamp, bookingId:e.bookingId||null,
          transactionValue:e.transactionValue||null, currency:e.currency||null,
          funnelStage:e.funnelStage||null, referrerDomain:e.referrerDomain||null,
          injectedParams:e.injectedParams||[]
        })),
        dateRange:{ from:toISO(dateRange.from), to:toISO(dateRange.to) },
        propertyName, currency
      })
      setSummary(result.summary)
      setGenerated(true)
    } catch(err) { setError('Failed to generate analysis. Please try again.') }
    setLoading(false)
  }

  if(!events.length) return null

  return (
    <Card
      title="AI Analysis"
      subtitle={generated?`Generated for ${toISO(dateRange.from)} — ${toISO(dateRange.to)}`:'Executive summary of your attribution protection data'}
      action={
        <Btn variant="primary" onClick={generate} disabled={loading} style={{background:'#3b82f6',color:'#fff',display:'flex',alignItems:'center',gap:6}}>
          {loading?(<><span style={{width:12,height:12,border:'2px solid rgba(255,255,255,0.3)',borderTopColor:'#fff',borderRadius:'50%',display:'inline-block',animation:'spin 0.7s linear infinite'}}/>Analysing...</>):generated?'Regenerate':'✦ Generate analysis'}
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </Btn>
      }
      style={{marginBottom:20}}
    >
      {!generated&&!loading&&!error&&(
        <div style={{padding:'8px 0',color:'var(--text3)',fontSize:13,lineHeight:1.7}}>
          Press <strong style={{color:'var(--text2)'}}>Generate analysis</strong> to get an AI-powered executive summary of your attribution protection data for the selected period. Covers injection patterns, financial impact, and risk assessment.
        </div>
      )}
      {loading&&(
        <div style={{padding:'20px 0',display:'flex',alignItems:'center',gap:12,color:'var(--text3)',fontSize:13}}>
          <div style={{width:16,height:16,border:'2px solid var(--border2)',borderTopColor:'var(--accent)',borderRadius:'50%',animation:'spin 0.7s linear infinite',flexShrink:0}}/>
          Analysing {events.length} events...
        </div>
      )}
      {error&&<div style={{fontSize:13,color:'var(--red)',padding:'8px 0'}}>⚠ {error}</div>}
      {summary&&<div style={{fontSize:13,color:'var(--text2)',lineHeight:1.85,whiteSpace:'pre-wrap'}}>{summary}</div>}
    </Card>
  )
}

export default function Overview() {
  const [events,setEvents]=useState([])
  const [config,setConfig]=useState(null)
  const [dash,setDash]=useState(null)
  const [loading,setLoading]=useState(true)
  const [expanded,setExpanded]=useState(null)
  const [hasMore,setHasMore]=useState(false)
  const [loadingMore,setLoadingMore]=useState(false)
  const [dateRange,setDateRange]=useState({from:startOfLast30(),to:endOfToday()})
  const [tamper,setTamper]=useState(null)
  const [isPaid,setIsPaid]=useState(false)

  useEffect(()=>{
    Promise.all([api.getDashboard(),api.getConfig()])
      .then(([d,c])=>{
        setDash(d);setConfig(c)
        setIsPaid(d.plan!=='free')
        if(d.status==='paused_tamper') setTamper({domain:d.tamperDomain,detectedAt:d.tamperDetectedAt})
        if(d.plan!=='free') return api.getEvents({limit:200})
      })
      .then(d=>{if(d){setEvents(d.events||[]);setHasMore(d.hasMore)}})
      .finally(()=>setLoading(false))
  },[])

  const filteredEvents=useMemo(()=>{
    const from=dateRange.from.getTime(),to=dateRange.to.getTime()+86400000
    return events.filter(e=>{const t=new Date(e.timestamp).getTime();return t>=from&&t<=to})
  },[events,dateRange])

  const kpis=useMemo(()=>{
    const protectedValue=filteredEvents.reduce((s,e)=>s+(e.transactionValue||0),0)
    const currencies=filteredEvents.filter(e=>e.currency).map(e=>e.currency)
    const currency=currencies.length?currencies.sort((a,b)=>currencies.filter(x=>x===b).length-currencies.filter(x=>x===a).length)[0]:null
    return{cleaned:filteredEvents.length,protectedValue,currency}
  },[filteredEvents])

  const loadMore=async()=>{
    setLoadingMore(true)
    const last=events[events.length-1].timestamp
    const d=await api.getEvents({limit:100,before:last})
    setEvents(prev=>[...prev,...(d.events||[])])
    setHasMore(d.hasMore);setLoadingMore(false)
  }

  const exportCSV=()=>{
    const rows=[['Timestamp','Transaction ID','Parameters','Transaction Value','Currency','Funnel Stage','Session ID'].join(','),...filteredEvents.map(e=>[e.timestamp,e.bookingId||'',(e.injectedParams||[]).map(p=>p.name).join(';'),e.transactionValue||'',e.currency||'',e.funnelStage||'',e.sessionId||''].map(v=>`"${v}"`).join(','))]
    const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),download:`ca-${toISO(dateRange.from)}-${toISO(dateRange.to)}.csv`})
    a.click()
  }

  const handleReactivate = async () => { await api.reactivate(); setTamper(null); window.location.reload() }
  if(loading) return <Layout page="overview"><Spinner/></Layout>

  return (
    <Layout page="overview" tamper={tamper} onReactivate={handleReactivate}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',marginBottom:24}}>
        <div>
          <h1 style={{fontSize:20,fontWeight:600,color:'var(--text)',letterSpacing:'-0.02em',marginBottom:3}}>{config?.propertyName||'Dashboard'}</h1>
          <p style={{fontSize:13,color:'var(--text2)'}}>URL attribution protection</p>
        </div>
        <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange}/>
      </div>

      <div style={{marginBottom:24}}>
        <StatusBar plan={dash?.plan} blocksUsed={dash?.thisMonth?.blocksUsed||dash?.thisMonth?.blocksCount||0} blocksAllowed={dash?.thisMonth?.blocksAllowed||10} protectionActive={dash?.plan==='free'?dash?.thisMonth?.protectionActive:true}/>
      </div>

      {dash?.plan==='free'&&dash?.upgradePrompt&&(
        <div style={{background:'rgba(239,68,68,0.06)',border:'1px solid rgba(239,68,68,0.2)',borderRadius:8,padding:'14px 18px',marginBottom:24,display:'flex',justifyContent:'space-between',alignItems:'center',gap:16}}>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:'#ef4444',marginBottom:3}}>Free tier limit reached — protection suspended</div>
            <div style={{fontSize:12,color:'var(--text2)',lineHeight:1.5}}>{dash?.thisMonth?.unprotectedEvents>0&&`${Number(dash.thisMonth.unprotectedEvents).toLocaleString()} attempts passed through unblocked this month.`}</div>
          </div>
          <Btn variant="danger" size="md" onClick={()=>window.location.href='/billing'}>Upgrade</Btn>
        </div>
      )}

      <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:12,marginBottom:24}}>
        <KPI label="Cleaned URLs" value={Number(kpis.cleaned).toLocaleString()} accent/>
        <KPI label="Protected transaction value" value={kpis.protectedValue>0?fmtValue(kpis.protectedValue,kpis.currency):'—'}/>
        <KPI label="Fee (1.5%)" value={kpis.protectedValue>0?fmtValue(kpis.protectedValue*0.015,kpis.currency):'—'}/>
      </div>

      {isPaid&&<AISummary events={filteredEvents} dateRange={dateRange} propertyName={config?.propertyName} currency={kpis.currency}/>}

      {isPaid?(
        <Card title="Cleaned URL log" subtitle={`${filteredEvents.length} events in period`} action={<Btn variant="secondary" onClick={exportCSV}>Export CSV</Btn>}>
          <div style={{display:'grid',gridTemplateColumns:'140px 90px 1fr 130px 100px 24px',gap:12,padding:'6px 20px 10px',borderBottom:'1px solid var(--border2)'}}>
            {['Timestamp','Transaction ID','Parameters stripped','Transaction value','Stage',''].map(h=>(
              <div key={h} style={{fontSize:10,color:'var(--text3)',fontWeight:500,textTransform:'uppercase',letterSpacing:'0.07em'}}>{h}</div>
            ))}
          </div>
          {filteredEvents.length===0
            ?<Empty title="No events in this period" body="No URL cleaning events were recorded for the selected date range."/>
            :<>
              {filteredEvents.map((e,i)=><EventRow key={e.id||i} event={e} expanded={expanded===i} onToggle={()=>setExpanded(expanded===i?null:i)} currency={kpis.currency}/>)}
              {hasMore&&(<div style={{padding:'14px 20px',borderTop:'1px solid var(--border)',textAlign:'center'}}><Btn variant="secondary" onClick={loadMore} disabled={loadingMore}>{loadingMore?'Loading...':'Load more'}</Btn></div>)}
            </>
          }
        </Card>
      ):(
        <Card title="Upgrade to access the full event log">
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:20,marginBottom:24}}>
            {[{t:'Complete URL cleaning log',b:'Every cleaned URL with timestamp, parameters stripped, booking ID and transaction value.'},{t:'AI analysis',b:'Executive summary of your attribution data — patterns, financial impact, and risk assessment.'},{t:'CSV export',b:'Export any date range as a CSV for affiliate network disputes.'},{t:'Transaction value tracking',b:'Link cleaned URLs to transaction values and booking IDs where available.'}].map(({t,b})=>(
              <div key={t} style={{display:'flex',gap:12}}>
                <div style={{width:16,height:16,borderRadius:'50%',background:'var(--accentbg)',border:'1px solid var(--accent)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,marginTop:2}}><span style={{fontSize:9,color:'var(--accent)'}}>✓</span></div>
                <div><div style={{fontSize:13,fontWeight:500,color:'var(--text)',marginBottom:3}}>{t}</div><div style={{fontSize:12,color:'var(--text3)',lineHeight:1.6}}>{b}</div></div>
              </div>
            ))}
          </div>
          <div style={{paddingTop:18,borderTop:'1px solid var(--border)',display:'flex',gap:10}}>
            <Btn variant="primary" size="md" style={{background:'#3b82f6',color:'#fff'}} onClick={()=>window.location.href='/billing'}>Commission plan — 1.5% of protected value</Btn>
            <Btn variant="secondary" size="md" onClick={()=>window.location.href='/billing'}>Flat plan — $990/month</Btn>
          </div>
        </Card>
      )}
    </Layout>
  )
}
