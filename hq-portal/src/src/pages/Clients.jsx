import { useState, useEffect, useMemo } from 'react'
import { Layout, Card, Badge, Btn, Spinner, Empty, KPI, DateRangePicker } from '../components/UI'
import { api } from '../lib/api'

const PLAN_BADGE = { free:'default', flat:'blue', commission:'green' }
const STATUS_BADGE = { active:'green', suspended:'red', pending:'default' }

function toISO(d) { return d.toISOString().split('T')[0] }
function startOfMonth() { const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),1) }
function fmtValue(val,cur) { if(!val) return '—'; try{return new Intl.NumberFormat('en-US',{style:'currency',currency:cur||'USD',maximumFractionDigits:0}).format(val)}catch{return val.toLocaleString()} }

function ParamPill({ p }) {
  return <span style={{ background: p.type==='new_param'?'rgba(239,68,68,0.1)':'rgba(245,158,11,0.1)', color: p.type==='new_param'?'#ef4444':'#f59e0b', border:`1px solid ${p.type==='new_param'?'rgba(239,68,68,0.2)':'rgba(245,158,11,0.2)'}`, borderRadius:4, padding:'1px 7px', fontSize:11, fontFamily:'var(--mono)', whiteSpace:'nowrap', display:'inline-flex' }}>{p.name}</span>
}

function EventRow({ event, expanded, onToggle }) {
  const params = event.injectedParams||[]
  return (
    <div style={{ borderBottom:'1px solid var(--border)' }}>
      <div onClick={onToggle} style={{ display:'grid', gridTemplateColumns:'130px 90px 1fr 120px 100px 20px', gap:12, padding:'10px 16px', cursor:'pointer', alignItems:'center', background: expanded?'var(--bg3)':'transparent', transition:'background 0.1s' }}
        onMouseEnter={e=>{ if(!expanded) e.currentTarget.style.background='var(--bg3)' }}
        onMouseLeave={e=>{ if(!expanded) e.currentTarget.style.background='transparent' }}>
        <div>
          <div style={{fontSize:12,color:'var(--text)'}}>{new Date(event.timestamp).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})}</div>
          <div style={{fontSize:11,color:'var(--text3)',fontFamily:'var(--mono)'}}>{new Date(event.timestamp).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})}</div>
        </div>
        <div style={{fontSize:12,fontFamily:'var(--mono)',color:event.bookingId?'var(--text2)':'var(--text3)'}}>{event.bookingId||'—'}</div>
        <div style={{display:'flex',gap:4,flexWrap:'wrap',alignItems:'center'}}>{params.slice(0,2).map((p,i)=><ParamPill key={i} p={p}/>)}{params.length>2&&<span style={{fontSize:11,color:'var(--text3)'}}>+{params.length-2}</span>}</div>
        <div style={{fontSize:13,fontWeight:500,fontFamily:'var(--mono)',color:event.transactionValue?'var(--text)':'var(--text3)',textAlign:'right'}}>{event.transactionValue?fmtValue(event.transactionValue,event.currency):'—'}</div>
        <div><Badge color={event.funnelStage==='confirmation'?'green':event.funnelStage==='payment'?'blue':'default'}>{event.funnelStage||'—'}</Badge></div>
        <div style={{color:'var(--text3)',fontSize:11,textAlign:'center'}}>{expanded?'▲':'▼'}</div>
      </div>
      {expanded && (
        <div style={{ background:'var(--bg)', borderTop:'1px solid var(--border)', padding:'16px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:24 }}>
          <div>
            <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:10}}>Event detail</div>
            {[['Session ID',event.sessionId||'—'],['Transaction ID',event.bookingId||'—'],['Page',(()=>{try{return new URL(event.pageUrl).pathname}catch{return event.pageUrl||'—'}})()],['Referrer',event.referrerDomain||'Direct'],['Stage',event.funnelStage||'—']].map(([l,v])=>(
              <div key={l} style={{display:'flex',gap:12,padding:'5px 0',borderBottom:'1px solid var(--border)',fontSize:12}}>
                <span style={{color:'var(--text3)',minWidth:80,flexShrink:0}}>{l}</span>
                <span style={{color:'var(--text2)',fontFamily:'var(--mono)',fontSize:11,wordBreak:'break-all'}}>{v}</span>
              </div>
            ))}
          </div>
          <div>
            <div style={{fontSize:11,fontWeight:500,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em',marginBottom:10}}>Stripped parameters</div>
            {params.map((p,i)=>(
              <div key={i} style={{background:'var(--bg2)',border:'1px solid var(--border2)',borderRadius:6,padding:'10px 12px',marginBottom:8}}>
                <div style={{display:'flex',justifyContent:'space-between',marginBottom:4}}>
                  <code style={{fontSize:12,fontFamily:'var(--mono)',fontWeight:500,color:'var(--text)'}}>{p.name}</code>
                  <span style={{fontSize:10,background:p.type==='new_param'?'rgba(239,68,68,0.1)':'rgba(245,158,11,0.1)',color:p.type==='new_param'?'#ef4444':'#f59e0b',padding:'1px 6px',borderRadius:3}}>{p.type==='new_param'?'injected':'modified'}</span>
                </div>
                <div style={{fontSize:11,color:'var(--text3)',fontFamily:'var(--mono)'}}>value: <span style={{color:'var(--text2)'}}>{p.value}</span></div>
                {p.entryValue&&<div style={{fontSize:11,color:'var(--text3)',fontFamily:'var(--mono)',marginTop:2}}>original: <span style={{color:'var(--green)'}}>{p.entryValue}</span></div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}



function GTMTag({ client }) {
  const [copied, setCopied] = useState(false)


  const k1 = '_' + (function(s){let h=0;for(let i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i);h|=0;}return Math.abs(h).toString(36).substring(0,5);})(client.id+'nt')
  const k2 = '_' + (function(s){let h=0;for(let i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i);h|=0;}return Math.abs(h).toString(36).substring(0,5);})(client.id+'nid')
  const k3 = '_' + (function(s){let h=0;for(let i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i);h|=0;}return Math.abs(h).toString(36).substring(0,5);})(client.id+'npc')
  const clientKey = client.apiKeyDisplay || client.apiKey || 'YOUR_API_KEY_HERE'
  const confirmationPatterns = JSON.stringify(client.confirmationPatterns||[])
  const customWhitelist = JSON.stringify(client.customWhitelist||[])

  const tag = `<!-- Performance Monitor v2 -->
<script>
(function(){
  'use strict';
  var _cfg={tid:'${clientKey}',ep:['clean','attr-api-1090437171824','.europe-west1','.run.app'].join(''),proto:'https:'+'//',path:'/v1/event',wl:['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid','msclkid'],cl:${customWhitelist},cp:${confirmationPatterns},dbg:false};
  var _nk={nt:'${k1}',nid:'${k2}',npc:'${k3}'};
  function _uid(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&0x3|0x8)).toString(16);});}
  function _wl(p){return _cfg.wl.concat(_cfg.cl).indexOf(p.toLowerCase())!==-1;}
  function _cp(url){if(!_cfg.cp.length)return false;var path=url.pathname.toLowerCase();return _cfg.cp.some(function(p){return path.indexOf(p.toLowerCase())!==-1;});}
  function _gnt(){try{return JSON.parse(sessionStorage.getItem(_nk.nt)||'null');}catch(e){return null;}}
  function _log(m,d){if(_cfg.dbg)console.log('[PM]',m,d||'');}
  var _loc=new URL(window.location.href),_lp={};
  _loc.searchParams.forEach(function(v,k){_lp[k]=v;});
  var _nid=sessionStorage.getItem(_nk.nid),_npc=parseInt(sessionStorage.getItem(_nk.npc)||'0',10),_nt=_gnt();
  if(!_nid){_nid=_uid();_nt={url:window.location.href,params:_lp,referrer:document.referrer,ts:Date.now()};sessionStorage.setItem(_nk.nid,_nid);sessionStorage.setItem(_nk.nt,JSON.stringify(_nt));sessionStorage.setItem(_nk.npc,'1');_log('init',_nt);return;}
  _npc++;sessionStorage.setItem(_nk.npc,String(_npc));
  var _nd=[];
  Object.keys(_lp).forEach(function(k){
    if(_wl(k))return;
    var cv=_lp[k],ev=_nt.params[k];
    if(ev===undefined){_nd.push({name:k,value:cv,type:'new_param',detail:'post-entry'});_log('delta',{k:k,v:cv});}
    else if(ev!==cv){_nd.push({name:k,value:cv,entryValue:ev,type:'modified_param',detail:'mutated'});_log('mutation',{k:k,was:ev,now:cv});}
  });
  if(!_nd.length){_log('clean');return;}
  var _cl=new URL(window.location.href);
  _nd.forEach(function(p){_cl.searchParams.delete(p.name);});
  history.replaceState(null,'',_cl.toString());_log('restored',_cl.toString());
  var _bid=null,_tv=null,_cur=null;
  if(_cp(_loc)&&window.dataLayer){window.dataLayer.forEach(function(item){if(item.transactionId||item.bookingId)_bid=item.transactionId||item.bookingId;if(item.transactionTotal||item.revenue)_tv=parseFloat(item.transactionTotal||item.revenue);if(item.transactionCurrency||item.currency)_cur=item.transactionCurrency||item.currency;if(item.ecommerce&&item.ecommerce.purchase){var p=item.ecommerce.purchase;if(p.transaction_id)_bid=p.transaction_id;if(p.value)_tv=parseFloat(p.value);if(p.currency)_cur=p.currency;}});}
  var _ref='';try{_ref=_nt.referrer?new URL(_nt.referrer).hostname:'';}catch(e){}
  var _dls=null;try{if(window.dataLayer&&window.dataLayer.length){var _raw=window.dataLayer.slice(-10),_sk=['email','phone','password','card','token','name','address','user'],_sd=JSON.parse(JSON.stringify(_raw)),_sc=function(o){if(!o||typeof o!=='object')return o;Object.keys(o).forEach(function(k){if(_sk.some(function(s){return k.toLowerCase().indexOf(s)!==-1;})){o[k]=null;}else if(typeof o[k]==='object'){_sc(o[k]);}});return o;};_dls=_sc(_sd);}}catch(e){}
  fetch(_cfg.proto+_cfg.ep+_cfg.path,{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({clientKey:_cfg.tid,sessionId:_nid,pageUrl:window.location.href,entryUrl:_nt.url,referrer:_nt.referrer||'',referrerDomain:_ref,funnelStage:_cp(_loc)?'confirmation':'browse',injectedParams:_nd,sessionAgeMs:Date.now()-_nt.ts,pageNumber:_npc,bookingId:_bid,transactionValue:_tv,currency:_cur,dataLayerSnapshot:_dls})}).then(function(){_log('beacon ok');}).catch(function(e){_log('beacon err',e);});
})();
<\/script>`
  const copy = () => {
    if (!hasKey) return
    navigator.clipboard.writeText(tag)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <Card style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>GTM Tag</div>
          <div style={{ fontSize: 12, color: 'var(--text3)' }}>
            Custom HTML tag · Trigger: All Pages · Priority: 999
          </div>
        </div>
      </div>
      <div style={{ background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 16, maxHeight: 440, overflowY: 'auto', overflowX: 'auto' }}>
        <pre style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--text2)', whiteSpace: 'pre', lineHeight: 1.65, margin: 0 }}>{tag}</pre>
      </div>
      <div style={{ marginTop: 14, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {[
          { label: 'Tag type', value: 'Custom HTML' },
          { label: 'Trigger', value: 'All Pages' },
          { label: 'Priority', value: '999 (highest)' },
          { label: 'Client key', value: client.apiKey || 'Generate tag & API key to reveal' },
        ].map(({ label, value }) => (
          <div key={label} style={{ background: 'var(--bg3)', borderRadius: 6, padding: '10px 14px', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: 10, fontWeight: 500, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{label}</div>
            <div style={{ fontSize: 12, color: 'var(--text)', fontFamily: label === 'Client key' ? 'var(--mono)' : 'inherit', wordBreak: 'break-all' }}>{value}</div>
          </div>
        ))}
      </div>
    </Card>
  )
}


function DataLayerProfile({ client }) {
  const [profile, setProfile] = useState(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    api.getDatalayerProfile(client.id)
      .then(d => { setProfile(d); setForm(d) })
      .catch(() => {})
  }, [client.id])

  const save = async () => {
    setSaving(true)
    try {
      await api.saveDatalayerProfile(client.id, form)
      setProfile(form); setEditing(false); setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) { alert('Failed: ' + err.message) }
    setSaving(false)
  }

  const inp = { background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:5, padding:'6px 10px', color:'var(--text)', fontSize:12, fontFamily:'var(--mono)', outline:'none', width:'100%' }

  const confidenceColor = profile?.confidence === 'high' ? 'green' : profile?.confidence === 'medium' ? 'amber' : 'default'

  return (
    <Card style={{ marginBottom: 16 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <div>
          <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:3 }}>DataLayer Profile</div>
          <div style={{ fontSize:11, color:'var(--text3)' }}>
            {profile?.method === 'claude' ? 'Auto-detected by AI' : profile?.method === 'pattern_match' ? 'Auto-detected by pattern matching' : 'Transaction value field mapping'}
            {profile?.schema && profile.schema !== 'unknown' ? ` · ${profile.schema}` : ''}
          </div>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {saved && <span style={{ fontSize:11, color:'var(--green)' }}>✓ Saved</span>}
          {profile?.transactionValueKey && <Badge color={confidenceColor}>{profile.confidence || 'detected'}</Badge>}
          {!profile?.transactionValueKey && <Badge color="default">Awaiting first transaction event</Badge>}
          <Btn variant="ghost" onClick={() => setEditing(s => !s)}>{editing ? 'Cancel' : 'Edit'}</Btn>
        </div>
      </div>

      {profile && !editing && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10 }}>
          {[
            { label:'Transaction value key', value:profile.transactionValueKey||'—' },
            { label:'Transaction ID key', value:profile.bookingIdKey||'—' },
            { label:'Currency key', value:profile.currencyKey||'—' },
          ].map(({label,value}) => (
            <div key={label} style={{ background:'var(--bg3)', borderRadius:6, padding:'10px 14px', border:'1px solid var(--border)' }}>
              <div style={{ fontSize:10, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:5 }}>{label}</div>
              <div style={{ fontSize:12, fontFamily:'var(--mono)', color:value==='—'?'var(--text3)':'var(--accent)' }}>{value}</div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10, marginBottom:12 }}>
            {[
              { key:'transactionValueKey', label:'Transaction value key', placeholder:'ecommerce.purchase.value' },
              { key:'bookingIdKey', label:'Transaction ID key', placeholder:'ecommerce.purchase.transaction_id' },
              { key:'currencyKey', label:'Currency key', placeholder:'ecommerce.purchase.currency' },
            ].map(({key,label,placeholder}) => (
              <div key={key}>
                <div style={{ fontSize:10, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:5 }}>{label}</div>
                <input value={form[key]||''} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} placeholder={placeholder} style={inp} />
              </div>
            ))}
          </div>
          <div style={{ display:'flex', gap:8 }}>
            <Btn variant="primary" style={{background:'#3b82f6',color:'#fff'}} onClick={save} disabled={saving}>{saving?'Saving...':'Save mapping'}</Btn>
            <Btn variant="ghost" onClick={()=>setEditing(false)}>Cancel</Btn>
          </div>
        </div>
      )}

      {!profile?.transactionValueKey && !editing && (
        <div style={{ fontSize:12, color:'var(--text3)', marginTop:10, lineHeight:1.6 }}>
          No mapping detected yet. The first confirmed transaction event with a dataLayer will trigger automatic detection. You can also set mappings manually using Edit.
        </div>
      )}
    </Card>
  )
}


function TagConfig({ client, onUpdate }) {
  const [patterns, setPatterns] = useState((client.confirmationPatterns||[]).join('\n'))
  const [whitelist, setWhitelist] = useState((client.customWhitelist||[]).join('\n'))
  const [domain, setDomain] = useState(client.allowedDomain||'')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      const confirmationPatterns = patterns.split('\n').map(s=>s.trim()).filter(Boolean)
      const customWhitelist = whitelist.split('\n').map(s=>s.trim()).filter(Boolean)
      const allowedDomain = domain.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]
      await api.updateClient(client.id, { confirmationPatterns, customWhitelist, allowedDomain })
      onUpdate({ ...client, confirmationPatterns, customWhitelist, allowedDomain })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (err) { alert('Failed: ' + err.message) }
    setSaving(false)
  }

  const ta = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:12, fontFamily:'var(--mono)', outline:'none', resize:'vertical', minHeight:72, lineHeight:1.6 }
  const inp2 = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:12, fontFamily:'var(--mono)', outline:'none' }
  const lbl = { display:'block', fontSize:11, fontWeight:500, color:'var(--text2)', marginBottom:6, textTransform:'uppercase', letterSpacing:'0.04em' }

  return (
    <Card style={{ marginBottom:16 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16 }}>
        <div>
          <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:3 }}>Tag Configuration</div>
          <div style={{ fontSize:11, color:'var(--text3)' }}>Baked into the generated tag — regenerate tag after saving</div>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center' }}>
          {saved && <span style={{ fontSize:11, color:'var(--green)' }}>✓ Saved</span>}
          <Btn variant="primary" style={{ background:'#3b82f6', color:'#fff' }} onClick={save} disabled={saving}>{saving?'Saving...':'Save'}</Btn>
        </div>
      </div>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12 }}>
        <div>
          <label style={lbl}>Confirmation page patterns</label>
          <textarea value={patterns} onChange={e=>setPatterns(e.target.value)} placeholder="/booking/confirmation" style={ta} />
          <div style={{ fontSize:10, color:'var(--text3)', marginTop:4 }}>One URL path per line</div>
        </div>
        <div>
          <label style={lbl}>Custom whitelisted parameters</label>
          <textarea value={whitelist} onChange={e=>setWhitelist(e.target.value)} placeholder="ref" style={ta} />
          <div style={{ fontSize:10, color:'var(--text3)', marginTop:4 }}>One parameter per line</div>
        </div>
        <div>
          <label style={lbl}>Allowed domain</label>
          <input type="text" value={domain} onChange={e=>setDomain(e.target.value)} placeholder="theanam.com" style={inp2} />
          <div style={{ fontSize:10, color:'var(--text3)', marginTop:4 }}>Events from other domains pause protection</div>
        </div>
      </div>
    </Card>
  )
}
function ClientDetail({ client, onBack, onUpdate }) {
  const [events, setEvents] = useState([])
  const [loadingEvents, setLoadingEvents] = useState(true)
  const [expanded, setExpanded] = useState(null)
  const [dateRange, setDateRange] = useState({ from:startOfMonth(), to:new Date() })
  const [suspending, setSuspending] = useState(false)
  const [changingPlan, setChangingPlan] = useState(false)
  const [newKey, setNewKey] = useState(null)
  const [showCreateUser, setShowCreateUser] = useState(false)
  const [userForm, setUserForm] = useState({ name:'', email:'', password:'' })
  const [userSaving, setUserSaving] = useState(false)
  const [userError, setUserError] = useState('')
  const [userCreated, setUserCreated] = useState(null)

  useEffect(() => { api.getClientEvents(client.id,{limit:200}).then(d=>setEvents(d.events||[])).catch(()=>setEvents([])).finally(()=>setLoadingEvents(false)) }, [client.id])

  const filteredEvents = useMemo(() => {
    const from=dateRange.from.getTime(), to=dateRange.to.getTime()+86400000
    return events.filter(e=>{ const t=new Date(e.timestamp).getTime(); return t>=from&&t<=to })
  }, [events,dateRange])

  const kpis = useMemo(() => {
    const protectedValue = filteredEvents.reduce((s,e)=>s+(e.transactionValue||0),0)
    const currencies = filteredEvents.filter(e=>e.currency).map(e=>e.currency)
    const currency = currencies.length ? currencies.sort((a,b)=>currencies.filter(x=>x===b).length-currencies.filter(x=>x===a).length)[0] : null
    return { cleaned:filteredEvents.length, protectedValue, fee:protectedValue*0.015, currency }
  }, [filteredEvents])

  const changePlan = async (newPlan) => {
    setChangingPlan(true)
    try { await api.updateClient(client.id, { plan: newPlan }); onUpdate({ ...client, plan: newPlan }) }
    catch (err) { alert('Failed: ' + err.message) }
    setChangingPlan(false)
  }

  const toggleSuspend = async () => {
    setSuspending(true)
    const newStatus = client.status==='active'?'suspended':'active'
    try { await api.updateClient(client.id,{status:newStatus}); onUpdate({...client,status:newStatus}) }
    catch (err) { alert('Failed: '+err.message) }
    setSuspending(false)
  }

  const rotateKey = async () => {
    if (!confirm('Rotate API key? The old key will stop working immediately.')) return
    try { const r=await api.rotateKey(client.id); setNewKey(r.apiKey) }
    catch (err) { alert('Failed: '+err.message) }
  }

  const sendStatement = async () => {
    const now=new Date()
    const monthKey=`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`
    try { await api.sendStatement(client.id,monthKey); alert('Statement sent to all account users') }
    catch (err) { alert('Failed: '+err.message) }
  }

  const createUser = async (e) => {
    e.preventDefault()
    if (userForm.password.length<8) return setUserError('Minimum 8 characters')
    setUserSaving(true); setUserError('')
    try { const result=await api.createClientUser(client.id,userForm); setUserCreated(result.user); setUserForm({name:'',email:'',password:''}); setShowCreateUser(false) }
    catch (err) { setUserError(err.message) }
    setUserSaving(false)
  }

  const exportCSV = () => {
    const rows=[['Timestamp','Transaction ID','Parameters','Transaction Value','Currency','Funnel Stage'].join(','),...filteredEvents.map(e=>[e.timestamp,e.bookingId||'',(e.injectedParams||[]).map(p=>p.name).join(';'),e.transactionValue||'',e.currency||'',e.funnelStage||''].map(v=>`"${v}"`).join(','))]
    const a=Object.assign(document.createElement('a'),{href:URL.createObjectURL(new Blob([rows.join('\n')],{type:'text/csv'})),download:`${client.propertyName}-${toISO(dateRange.from)}.csv`}); a.click()
  }

  const inp = { background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none', width:'100%' }

  return (
    <div>
      <button onClick={onBack} style={{ background:'none', border:'none', color:'var(--text3)', cursor:'pointer', marginBottom:24, display:'flex', alignItems:'center', gap:6, fontSize:13, fontFamily:'inherit' }}>← All clients</button>

      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28, flexWrap:'wrap', gap:16 }}>
        <div>
          <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:6 }}>
            <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em' }}>{client.propertyName}</h1>
            <Badge color={STATUS_BADGE[client.status]}>{client.status}</Badge>
            <Badge color={PLAN_BADGE[client.plan]}>{client.plan}</Badge>
          </div>
          <div style={{ fontSize:13, color:'var(--text3)' }}>{client.country}{client.contactEmail ? ` · ${client.contactEmail}` : ''}</div>
        </div>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          <Btn variant="secondary" onClick={()=>{ setShowCreateUser(s=>!s); setUserError('') }}>Create user</Btn>
          <Btn variant="secondary" onClick={sendStatement}>Send statement</Btn>
          <Btn variant="secondary" onClick={rotateKey}>Generate tag & API key</Btn>
          <Btn variant={client.status==='active'?'danger':'success'} onClick={toggleSuspend} disabled={suspending}>
            {suspending?'...':(client.status==='active'?'Suspend':'Reactivate')}
          </Btn>
        </div>
      </div>

      {userCreated && (
        <div style={{ background:'var(--greenbg)', border:'1px solid rgba(34,197,94,0.2)', borderRadius:8, padding:'12px 16px', marginBottom:16 }}>
          <div style={{ fontSize:13, color:'var(--green)', fontWeight:500, marginBottom:2 }}>✓ Portal user created</div>
          <div style={{ fontSize:12, color:'var(--green)', opacity:0.8 }}>{userCreated.name} · {userCreated.email}</div>
        </div>
      )}

      {showCreateUser && (
        <Card style={{ marginBottom:16 }}>
          <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:16 }}>Create portal user for {client.propertyName}</div>
          <form onSubmit={createUser}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12, marginBottom:14 }}>
              {[{k:'name',l:'Full name',t:'text',p:'Jane Smith'},{k:'email',l:'Email',t:'email',p:'jane@company.com'},{k:'password',l:'Password',t:'password',p:'Min 8 characters'}].map(({k,l,t,p})=>(
                <div key={k}>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>{l}</label>
                  <input type={t} value={userForm[k]} placeholder={p} onChange={e=>setUserForm(f=>({...f,[k]:e.target.value}))} style={inp} />
                </div>
              ))}
            </div>
            {userError && <div style={{ fontSize:12, color:'var(--red)', marginBottom:12 }}>⚠ {userError}</div>}
            <div style={{ display:'flex', gap:10 }}>
              <Btn variant="primary" disabled={userSaving}>{userSaving?'Creating...':'Create user'}</Btn>
              <Btn variant="ghost" onClick={()=>setShowCreateUser(false)}>Cancel</Btn>
            </div>
          </form>
        </Card>
      )}

      {newKey && (
        <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:8, padding:'14px 16px', marginBottom:20 }}>
          <div style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>New API key — copy now</div>
          <div style={{ fontSize:13, fontFamily:'var(--mono)', color:'var(--accent)', wordBreak:'break-all', userSelect:'all' }}>{newKey}</div>
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:14, marginBottom:24 }}>
        <KPI label="Cleaned URLs" value={kpis.cleaned} accent />
        <KPI label="Protected value" value={kpis.protectedValue>0?fmtValue(kpis.protectedValue,kpis.currency):'—'} />
        <KPI label="Fee (1.5%)" value={kpis.protectedValue>0?fmtValue(kpis.fee,kpis.currency):'—'} />
      </div>

      <GTMTag client={{...client, apiKey: newKey || client.apiKey}} />

      <Card style={{ marginBottom:16 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:3 }}>Head Script</div>
            <div style={{ fontSize:11, color:'var(--text3)' }}>Add to &lt;head&gt; before GTM — intercepts dataLayer purchase events</div>
          </div>
        </div>
        {client.apiKey ? (
          <>
            <div style={{ background:'var(--bg)', border:'1px solid var(--border)', borderRadius:8, padding:12, marginBottom:8 }}>
              <pre style={{ fontSize:11, fontFamily:'var(--mono)', color:'var(--text2)', margin:0, whiteSpace:'pre-wrap', wordBreak:'break-all' }}>{`<script src="https://cleanattr-api-1090437171824.europe-west1.run.app/v1/script/${client.apiKey}"></script>`}</pre>
            </div>
            <div style={{ fontSize:11, color:'var(--text3)' }}>Place this tag in &lt;head&gt; before the GTM snippet. Updates automatically when tag configuration changes.</div>
          </>
        ) : (
          <div style={{ fontSize:13, color:'var(--text3)', padding:'8px 0' }}>Generate tag & API key first to get the head script URL.</div>
        )}
      </Card>

      <DataLayerProfile client={client} />

      <TagConfig client={client} onUpdate={onUpdate} />

      <Card>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:16, flexWrap:'wrap', gap:10 }}>
          <div style={{ fontSize:14, fontWeight:600, color:'var(--text)' }}>Cleaned URL log</div>
          <div style={{ display:'flex', gap:10, alignItems:'center' }}>
            <DateRangePicker from={dateRange.from} to={dateRange.to} onChange={setDateRange} />
            <Btn variant="ghost" onClick={exportCSV}>Export CSV</Btn>
          </div>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'130px 90px 1fr 120px 100px 20px', gap:12, padding:'6px 16px 10px', borderBottom:'1px solid var(--border2)' }}>
          {['Timestamp','Transaction ID','Parameters','Value','Stage',''].map(h=><div key={h} style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.04em' }}>{h}</div>)}
        </div>
        {loadingEvents ? <Spinner /> : filteredEvents.length===0 ? <Empty title="No events in this period" /> : (
          filteredEvents.map((e,i)=><EventRow key={e.id||i} event={e} expanded={expanded===i} onToggle={()=>setExpanded(expanded===i?null:i)} />)
        )}
      </Card>
    </div>
  )
}


function CreateClientModal({ onClose, onCreate }) {
  const [form, setForm] = useState({ propertyName:'', contactEmail:'', country:'', website:'', plan:'commission', allowedDomain:'' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [newKey, setNewKey] = useState(null)
  const [copied, setCopied] = useState(false)

  const inp = { width:'100%', background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }

  const submit = async (e) => {
    e.preventDefault()
    if (!form.propertyName || !form.country || !form.plan) return setError('Property name, country and plan are required')
    setSaving(true); setError('')
    try {
      const result = await api.createClient(form)
      setNewKey({ clientId: result.clientId, apiKey: result.apiKey, propertyName: form.propertyName })
    } catch (err) { setError(err.message) }
    setSaving(false)
  }

  const copy = () => {
    navigator.clipboard.writeText(newKey.apiKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const done = () => {
    onCreate()
    onClose()
  }

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.75)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:200, padding:24 }}>
      <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:12, padding:32, width:'100%', maxWidth:520 }}>
        {!newKey ? (
          <>
            <div style={{ fontSize:17, fontWeight:600, color:'var(--text)', marginBottom:4 }}>New client</div>
            <div style={{ fontSize:13, color:'var(--text3)', marginBottom:24 }}>Creates a client account and generates their API key</div>
            <form onSubmit={submit}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:14 }}>
                <div style={{ gridColumn:'span 2' }}>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Property name</label>
                  <input type="text" value={form.propertyName} onChange={e=>setForm(f=>({...f,propertyName:e.target.value}))} placeholder="Acme Ltd." style={inp} />
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Contact email</label>
                  <input type="email" value={form.contactEmail} onChange={e=>setForm(f=>({...f,contactEmail:e.target.value}))} placeholder="contact@client.com" style={inp} />
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Country</label>
                  <input type="text" value={form.country} onChange={e=>setForm(f=>({...f,country:e.target.value}))} placeholder="MV, TH, IT..." style={inp} />
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Website</label>
                  <input type="text" value={form.website} onChange={e=>setForm(f=>({...f,website:e.target.value}))} placeholder="https://client.com" style={inp} />
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Whitelisted domain</label>
                  <input type="text" value={form.allowedDomain} onChange={e=>setForm(f=>({...f,allowedDomain:e.target.value.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0]}))} placeholder="yourwebsite.com" style={inp} />
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:500, color:'var(--text2)', marginBottom:6 }}>Plan</label>
                  <select value={form.plan} onChange={e=>setForm(f=>({...f,plan:e.target.value}))} style={{ ...inp }}>
                    <option value="commission">Commission (1.5%)</option>
                    <option value="flat">Flat ($990/mo)</option>
                    <option value="free">Free (10 blocks/mo)</option>
                  </select>
                </div>
              </div>
              {error && <div style={{ fontSize:12, color:'var(--red)', marginBottom:14 }}>⚠ {error}</div>}
              <div style={{ display:'flex', gap:10 }}>
                <Btn variant="primary" disabled={saving} style={{color:'#fff'}}>{saving?'Creating...':'Create client'}</Btn>
                <Btn variant="ghost" onClick={onClose}>Cancel</Btn>
              </div>
            </form>
          </>
        ) : (
          <>
            <div style={{ fontSize:17, fontWeight:600, color:'var(--green)', marginBottom:4 }}>✓ {newKey.propertyName} created</div>
            <div style={{ fontSize:13, color:'var(--text3)', marginBottom:24 }}>Copy the API key now — it will not be shown again</div>
            <div style={{ marginBottom:8 }}>
              <div style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>API key</div>
              <div style={{ background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:8, padding:'12px 16px', fontFamily:'var(--mono)', fontSize:13, color:'var(--accent)', wordBreak:'break-all', userSelect:'all', marginBottom:10 }}>{newKey.apiKey}</div>
            </div>
            <div style={{ marginBottom:20 }}>
              <div style={{ fontSize:11, fontWeight:500, color:'var(--text3)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:6 }}>Client ID</div>
              <div style={{ fontFamily:'var(--mono)', fontSize:12, color:'var(--text2)' }}>{newKey.clientId}</div>
            </div>
            <div style={{ display:'flex', gap:10 }}>
              <Btn variant={copied?'success':'primary'} onClick={copy}>{copied?'✓ Copied':'Copy API key'}</Btn>
              <Btn variant="ghost" onClick={done}>Done</Btn>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default function Clients() {
  const [clients, setClients] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [showCreate, setShowCreate] = useState(false)

  useEffect(() => { api.getClients().then(d=>setClients(d.clients||[])).finally(()=>setLoading(false)) }, [])

  const filtered = clients.filter(c => {
    const mf = filter==='all'||c.plan===filter||c.status===filter
    const ms = !search||c.propertyName?.toLowerCase().includes(search.toLowerCase())||c.country?.toLowerCase().includes(search.toLowerCase())
    return mf&&ms
  })

  const totals = useMemo(()=>({ total:clients.length, active:clients.filter(c=>c.status==='active').length, commission:clients.filter(c=>c.plan==='commission').length, flat:clients.filter(c=>c.plan==='flat').length, free:clients.filter(c=>c.plan==='free').length }),[clients])

  if (selected) return (
    <Layout page="clients">
      <ClientDetail client={selected} onBack={()=>setSelected(null)} onUpdate={u=>{ setClients(p=>p.map(c=>c.id===u.id?u:c)); setSelected(u) }} />
    </Layout>
  )

  return (
    <Layout page="clients">
      {showCreate && <CreateClientModal onClose={()=>setShowCreate(false)} onCreate={()=>api.getClients().then(d=>setClients(d.clients||[]))} />}

      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:28 }}>
        <div>
          <h1 style={{ fontSize:22, fontWeight:600, color:'var(--text)', letterSpacing:'-0.02em', marginBottom:4 }}>Clients</h1>
          <p style={{ fontSize:13, color:'var(--text2)' }}>Manage client accounts and view their attribution data</p>
        </div>
        <Btn variant="primary" onClick={()=>setShowCreate(true)} style={{color:'#fff'}}>New client</Btn>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:12, marginBottom:24 }}>
        {[{label:'Total',value:totals.total},{label:'Active',value:totals.active},{label:'Commission',value:totals.commission},{label:'Flat',value:totals.flat},{label:'Free',value:totals.free}].map(({label,value})=>(
          <KPI key={label} label={label} value={value} />
        ))}
      </div>

      <div style={{ display:'flex', gap:10, marginBottom:20, flexWrap:'wrap', alignItems:'center' }}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search by name or country..." style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:6, padding:'7px 12px', color:'var(--text)', fontSize:13, outline:'none', fontFamily:'inherit', width:260 }} />
        <div style={{ display:'flex', gap:4 }}>
          {['all','free','flat','commission','suspended'].map(f=>(
            <button key={f} onClick={()=>setFilter(f)} style={{ background: filter===f?'var(--bg3)':'transparent', border:`1px solid ${filter===f?'var(--border2)':'var(--border)'}`, color: filter===f?'var(--text)':'var(--text2)', borderRadius:6, padding:'6px 12px', cursor:'pointer', fontSize:12, fontFamily:'inherit', fontWeight: filter===f?500:400 }}>
              {f.charAt(0).toUpperCase()+f.slice(1)}
            </button>
          ))}
        </div>
        <span style={{ marginLeft:'auto', fontSize:12, color:'var(--text3)' }}>{filtered.length} client{filtered.length!==1?'s':''}</span>
      </div>

      {loading && <Spinner />}
      {!loading && filtered.length===0 && <Empty title="No clients found" />}

      <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
        {filtered.map(client=>(
          <div key={client.id} onClick={()=>setSelected(client)} style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:10, padding:'14px 20px', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'space-between', transition:'border-color 0.15s, background 0.15s', flexWrap:'wrap', gap:10 }}
            onMouseEnter={e=>{ e.currentTarget.style.borderColor='var(--border3)'; e.currentTarget.style.background='var(--bg3)' }}
            onMouseLeave={e=>{ e.currentTarget.style.borderColor='var(--border2)'; e.currentTarget.style.background='var(--bg2)' }}>
            <div style={{ flex:1, minWidth:180 }}>
              <div style={{ fontSize:14, fontWeight:500, color:'var(--text)', marginBottom:4 }}>{client.propertyName}</div>
              <div style={{ fontSize:12, color:'var(--text3)' }}>{client.country}</div>
            </div>
            <div style={{ display:'flex', alignItems:'center', gap:10 }}>
              <Badge color={PLAN_BADGE[client.plan]}>{client.plan}</Badge>
              <Badge color={client.status==='paused_tamper'?'red':STATUS_BADGE[client.status]}>{client.status==='paused_tamper'?'⚠ tamper':client.status}</Badge>
              <span style={{ fontSize:12, color:'var(--text3)', fontFamily:'var(--mono)' }}>{client.totalSessionsAllTime||0} sessions</span>
              <span style={{ fontSize:12, color:'var(--text3)' }}>→</span>
            </div>
          </div>
        ))}
      </div>
    </Layout>
  )
}
