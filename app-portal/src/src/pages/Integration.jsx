import { useState, useEffect } from 'react'
import { Layout, Card, Btn, Spinner } from '../components/UI'
import { api } from '../lib/api'




export default function Integration() {
  const [config, setConfig] = useState(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [keyCopied, setKeyCopied] = useState(false)
  const [domain, setDomain] = useState('')
  const [domainSaving, setDomainSaving] = useState(false)
  const [domainSaved, setDomainSaved] = useState(false)

  useEffect(() => {
    api.getConfig().then(c => {
      setConfig(c)
      setDomain(c?.allowedDomain || '')
    }).finally(()=>setLoading(false))
  }, [])

  const saveDomain = async () => {
    setDomainSaving(true)
    try {
      await api.updateDomain(domain)
      setDomainSaved(true)
      setTimeout(() => setDomainSaved(false), 3000)
    } catch (err) { alert('Failed: ' + err.message) }
    setDomainSaving(false)
  }

  if (loading) return <Layout page="integration"><Spinner /></Layout>

  const clientKey = config?.apiKey || null
  const apiEndpoint = 'https://cleanattr-api-1090437171824.europe-west1.run.app'

  const copy = () => { navigator.clipboard.writeText(buildTag(clientKey, apiEndpoint)); setCopied(true); setTimeout(()=>setCopied(false),2500) }
  const copyKey = () => { navigator.clipboard.writeText(clientKey); setKeyCopied(true); setTimeout(()=>setKeyCopied(false),2500) }

  return (
    <Layout page="integration">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontSize:20, fontWeight:600, color:"var(--text)", letterSpacing:"-0.02em", marginBottom:3 }}>Integration</h1>
        <p style={{ fontSize:13, color:"var(--text2)" }}>Install the GTM tag to activate URL attribution protection</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:20 }}>
        {[
          { label:"Account", value:config?.propertyName||"—" },
          { label:"Plan", value:config?.plan||"—" },
          { label:"Status", value:config?.status||"—" },
          { label:"Client key", value:clientKey||"Not generated yet", mono:!!clientKey },
        ].map(({label,value,mono,action})=>(
          <div key={label} style={{ background:"var(--bg2)", border:"1px solid var(--border2)", borderRadius:"var(--r2)", padding:"14px 18px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <div>
              <div style={{ fontSize:11, fontWeight:500, color:"var(--text3)", textTransform:"uppercase", letterSpacing:"0.04em", marginBottom:5 }}>{label}</div>
              <div style={{ fontSize:12, color:"var(--text)", fontFamily:mono?"var(--mono)":"inherit", wordBreak:"break-all" }}>{value}</div>
            </div>
            {action}
          </div>
        ))}
      </div>

      <Card
        title="GTM Tag"
        subtitle="Custom HTML tag · Trigger: All Pages · Priority: 999"
        style={{ marginBottom:20 }}>
        {!clientKey ? (
          <div style={{ padding:"32px 0", textAlign:"center" }}>
            <div style={{ fontSize:32, marginBottom:16 }}>🔑</div>
            <div style={{ fontSize:14, fontWeight:600, color:"var(--text)", marginBottom:8 }}>Tag not activated yet</div>
            <div style={{ fontSize:13, color:"var(--text2)", lineHeight:1.7, maxWidth:360, margin:"0 auto" }}>
              Your account manager will generate your unique tag and API key. You will see it here once it's ready.
            </div>
          </div>
        ) : (
          <>
            <div style={{ background:"var(--bg)", border:"1px solid var(--border)", borderRadius:8, padding:16, maxHeight:440, overflowY:"auto", overflowX:"auto", marginBottom:12 }}>
              <pre style={{ fontSize:11, fontFamily:"var(--mono)", color:"var(--text2)", whiteSpace:"pre", lineHeight:1.65, margin:0 }}>{buildTag(clientKey, apiEndpoint)}</pre>
            </div>
            <div style={{ fontSize:12, color:"var(--text3)" }}>Select all text above and copy (Ctrl+A then Ctrl+C)</div>
          </>
        )}
      </Card>
            <Card style={{ marginBottom:20 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:600, color:"var(--text)", marginBottom:3 }}>Head Script</div>
            <div style={{ fontSize:11, color:"var(--text3)" }}>Add to &lt;head&gt; before GTM — intercepts dataLayer purchase events for fraud detection</div>
          </div>
        </div>
        {clientKey ? (
          <>
            <div style={{ background:"var(--bg)", border:"1px solid var(--border)", borderRadius:8, padding:12, marginBottom:8 }}>
              <pre style={{ fontSize:11, fontFamily:"var(--mono)", color:"var(--text2)", margin:0, whiteSpace:"pre-wrap", wordBreak:"break-all" }}>{`<script src="https://cleanattr-api-1090437171824.europe-west1.run.app/v1/script/${clientKey}"></script>`}</pre>
            </div>
            <div style={{ fontSize:11, color:"var(--text3)" }}>Place in &lt;head&gt; before the GTM snippet. Updates automatically when configuration changes.</div>
          </>
        ) : (
          <div style={{ fontSize:13, color:"var(--text3)", padding:"8px 0" }}>Tag & API key not generated yet. Contact your account manager.</div>
        )}
      </Card>

      <Card title="Setup instructions">
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
          {[
            { step:"1", title:"Create a new tag", body:"In Google Tag Manager, go to Tags → New → Custom HTML." },
            { step:"2", title:"Paste the tag", body:"Copy the tag above and paste it into the HTML field." },
            { step:"3", title:"Set the trigger", body:"Set trigger to All Pages so it fires on every page view." },
            { step:"4", title:"Set priority 999", body:"In advanced settings, set tag priority to 999 so it fires before other tags." },
            { step:"5", title:"Configure confirmation page", body:"Add your booking confirmation URL pattern to CONFIRMATION_PATTERNS. Example: /booking/confirmation" },
            { step:"6", title:"Publish", body:"Save and publish your GTM container. Protection is active immediately." },
          ].map(({step,title,body})=>(
            <div key={step} style={{ display:"flex", gap:14 }}>
              <div style={{ width:28, height:28, borderRadius:"50%", background:"var(--accentbg)", border:"1px solid var(--accent)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:12, fontWeight:600, color:"var(--accent)", flexShrink:0 }}>{step}</div>
              <div>
                <div style={{ fontSize:13, fontWeight:500, color:"var(--text)", marginBottom:4 }}>{title}</div>
                <div style={{ fontSize:12, color:"var(--text3)", lineHeight:1.6 }}>{body}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginTop:16 }}>
        <div style={{ background:'var(--bg2)', border:'1px solid var(--border2)', borderRadius:'var(--r2)', padding:'20px' }}>
          <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:4 }}>Domain whitelist</div>
          <div style={{ fontSize:12, color:'var(--text3)', marginBottom:14, lineHeight:1.6 }}>
            Register the domain where the GTM tag is installed. Events from other domains will pause protection automatically.
          </div>
          {domainSaved && <div style={{ fontSize:12, color:'var(--green)', marginBottom:10 }}>✓ Domain saved</div>}
          <div style={{ display:'flex', gap:10, alignItems:'center' }}>
            <input
              type="text" value={domain}
              onChange={e => setDomain(e.target.value.replace(/^https?:\/\//, '').replace(/^www\./, '').split('/')[0])}
              placeholder="yourwebsite.com"
              style={{ flex:1, background:'var(--bg3)', border:'1px solid var(--border2)', borderRadius:6, padding:'8px 12px', color:'var(--text)', fontSize:13, fontFamily:'inherit', outline:'none' }}
            />
            <Btn variant="primary" onClick={saveDomain} disabled={domainSaving} style={{ background:'#3b82f6', color:'#fff', whiteSpace:'nowrap' }}>
              {domainSaving ? 'Saving...' : 'Save domain'}
            </Btn>
          </div>
          {config?.allowedDomain && (
            <div style={{ marginTop:10, fontSize:11, color:'var(--text3)' }}>
              Currently whitelisted: <span style={{ color:'var(--green)', fontFamily:'var(--mono)' }}>{config.allowedDomain}</span>
            </div>
          )}
        </div>

        <div style={{ background:'linear-gradient(135deg, rgba(59,130,246,0.06) 0%, rgba(59,130,246,0.02) 100%)', border:'1px solid rgba(59,130,246,0.2)', borderRadius:'var(--r2)', padding:'20px', display:'flex', flexDirection:'column', justifyContent:'space-between' }}>
          <div>
            <div style={{ fontSize:11, fontWeight:600, color:'var(--accent)', textTransform:'uppercase', letterSpacing:'0.06em', marginBottom:8 }}>Premium</div>
            <div style={{ fontSize:14, fontWeight:600, color:'var(--text)', marginBottom:8 }}>Server-Side Protection</div>
            <div style={{ fontSize:12, color:'var(--text2)', lineHeight:1.7, marginBottom:16 }}>
              Works with server-side tracking stacks. Full attribution chain coverage including booking engine webhooks. Protects against bypasses that GTM-only implementations cannot address.
            </div>
          </div>
          <a href="https://cleanattribution.com/server-side" target="_blank" rel="noopener noreferrer" style={{ display:'inline-flex', alignItems:'center', gap:6, background:'var(--accent)', color:'#fff', borderRadius:6, padding:'8px 16px', fontSize:12, fontWeight:600, textDecoration:'none', alignSelf:'flex-start' }}>
            Learn more →
          </a>
        </div>
      </div>

    </Layout>
  )
}

function buildTag(clientKey, apiEndpoint) {
  return `<!-- Clean Attribution v2 | All Pages | Priority 999 -->
<script>
(function(){
  var CLIENT_KEY = '` + clientKey + `';
  var API_ENDPOINT = '` + apiEndpoint + `/v1/event';
  var WHITELISTED_PARAMS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid','msclkid'];
  var CLIENT_WHITELIST = [];
  var CONFIRMATION_PATTERNS = [];
  var DEBUG = false;
  var KEYS = { groundTruth:'_ca_gt', sessionId:'_ca_sid', pageCount:'_ca_pc' };

  function genId(){return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==='x'?r:(r&0x3|0x8)).toString(16)});}
  function isWhitelisted(p){return WHITELISTED_PARAMS.concat(CLIENT_WHITELIST).indexOf(p.toLowerCase())!==-1;}
  function isConfirmation(url){if(!CONFIRMATION_PATTERNS.length)return false;var path=url.pathname.toLowerCase();return CONFIRMATION_PATTERNS.some(function(p){return path.indexOf(p.toLowerCase())!==-1;});}
  function getGT(){try{return JSON.parse(sessionStorage.getItem(KEYS.groundTruth)||'null');}catch(e){return null;}}
  function log(m,d){if(DEBUG)console.log('[CA]',m,d||'');}

  var currentUrl=new URL(window.location.href);
  var currentParams={};
  currentUrl.searchParams.forEach(function(v,k){currentParams[k]=v;});
  var sessionId=sessionStorage.getItem(KEYS.sessionId);
  var pageCount=parseInt(sessionStorage.getItem(KEYS.pageCount)||'0',10);
  var groundTruth=getGT();

  if(!sessionId){
    sessionId=genId();
    groundTruth={url:window.location.href,params:currentParams,referrer:document.referrer,timestamp:Date.now()};
    sessionStorage.setItem(KEYS.sessionId,sessionId);
    sessionStorage.setItem(KEYS.groundTruth,JSON.stringify(groundTruth));
    sessionStorage.setItem(KEYS.pageCount,'1');
    log('Session started',groundTruth);
    return;
  }

  pageCount++;
  sessionStorage.setItem(KEYS.pageCount,String(pageCount));

  var injected=[];
  Object.keys(currentParams).forEach(function(key){
    if(isWhitelisted(key))return;
    var cur=currentParams[key],entry=groundTruth.params[key];
    if(entry===undefined){injected.push({name:key,value:cur,type:'new_param',detail:'Not present at session entry'});log('Injected',{key:key,value:cur});}
    else if(entry!==cur){injected.push({name:key,value:cur,entryValue:entry,type:'modified_param',detail:'Value changed after entry'});log('Modified',{key:key,was:entry,now:cur});}
  });

  if(!injected.length){log('No injections');return;}

  var cleanUrl=new URL(window.location.href);
  injected.forEach(function(p){cleanUrl.searchParams.delete(p.name);});
  history.replaceState(null,'',cleanUrl.toString());
  log('URL cleaned',cleanUrl.toString());

  var bookingId=null,transactionValue=null,currency=null;
  if(isConfirmation(currentUrl)&&window.dataLayer){
    window.dataLayer.forEach(function(item){
      if(item.transactionId||item.bookingId)bookingId=item.transactionId||item.bookingId;
      if(item.transactionTotal||item.revenue)transactionValue=parseFloat(item.transactionTotal||item.revenue);
      if(item.transactionCurrency||item.currency)currency=item.transactionCurrency||item.currency;
      if(item.ecommerce&&item.ecommerce.purchase){var p=item.ecommerce.purchase;if(p.transaction_id)bookingId=p.transaction_id;if(p.value)transactionValue=parseFloat(p.value);if(p.currency)currency=p.currency;}
    });
  }

  var refDomain='';
  try{refDomain=groundTruth.referrer?new URL(groundTruth.referrer).hostname:'';}catch(e){}

  fetch(API_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({clientKey:CLIENT_KEY,sessionId:sessionId,pageUrl:window.location.href,entryUrl:groundTruth.url,referrer:groundTruth.referrer||'',referrerDomain:refDomain,funnelStage:isConfirmation(currentUrl)?'confirmation':'browse',injectedParams:injected,sessionAgeMs:Date.now()-groundTruth.timestamp,pageNumber:pageCount,bookingId:bookingId,transactionValue:transactionValue,currency:currency})}).then(function(){log('Sent');}).catch(function(e){log('Failed',e);});
})();
</script>`;
}
