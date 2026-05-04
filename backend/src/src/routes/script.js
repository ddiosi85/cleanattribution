const express = require('express');
const router = express.Router();
const { getDb } = require('../services/firebase');
const { hashKey } = require('../middleware/auth');

router.get('/:clientKey', async (req, res) => {
  try {
    const db = getDb();
    const keyHash = hashKey(req.params.clientKey);
    const clientSnap = await db.collection('clients').where('keyHash','==',keyHash).limit(1).get();

    if (clientSnap.empty) {
      return res.status(200).set('Content-Type','application/javascript').send('');
    }

    const client = clientSnap.docs[0].data();
    if (client.status === 'suspended') {
      return res.status(200).set('Content-Type','application/javascript').send('');
    }

    const apiKey = client.apiKey || '';
    const confirmationPatterns = JSON.stringify(client.confirmationPatterns || []);
    const customWhitelist = JSON.stringify(client.customWhitelist || []);
    const apiBase = 'https://cleanattr-api-1090437171824.europe-west1.run.app';

    const script = `(function(){
  var _k='${apiKey}';
  var _ab='${apiBase}';
  var _cp=${confirmationPatterns};
  var _cl=${customWhitelist};
  var _wl=['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid','fbclid','msclkid'];

  function _uid(){
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,function(c){
      var r=Math.random()*16|0;return(c==='x'?r:(r&0x3|0x8)).toString(16);
    });
  }

  function _wlCheck(p){
    return _wl.concat(_cl).indexOf(p.toLowerCase())!==-1;
  }

  function _cpMatch(url){
    if(!_cp.length)return false;
    var path=url.toLowerCase();
    return _cp.some(function(p){return path.indexOf(p.toLowerCase())!==-1;});
  }

  // Capture ground truth on session entry
  var _sid=sessionStorage.getItem('_ca_sid');
  if(!_sid){
    _sid=_uid();
    var _loc=new URL(window.location.href);
    var _params={};
    var _affParam=null;
    _loc.searchParams.forEach(function(v,k){
      _params[k]=v;
      if(!_wlCheck(k)) _affParam=k+'='+v;
    });

    sessionStorage.setItem('_ca_sid',_sid);
    sessionStorage.setItem('_ca_gt',JSON.stringify({
      url:window.location.href,
      params:_params,
      referrer:document.referrer,
      ts:Date.now()
    }));

    // Report session entry to backend for server-side storage
    fetch(_ab+'/v1/session/init',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      keepalive:true,
      body:JSON.stringify({
        clientKey:_k,
        sessionId:_sid,
        entryUrl:window.location.href,
        referrer:document.referrer||'',
        affiliateParam:_affParam,
        params:_params
      })
    }).catch(function(){});
  }

  // Read ground truth
  var _gt=null;
  try{_gt=JSON.parse(sessionStorage.getItem('_ca_gt'));}catch(e){}

  // Wrap dataLayer.push to intercept purchase/conversion events
  window.dataLayer=window.dataLayer||[];
  var _origPush=Array.prototype.push.bind(window.dataLayer);
  window.dataLayer.push=function(){
    var args=Array.prototype.slice.call(arguments);
    args.forEach(function(obj){
      if(!obj||typeof obj!=='object')return;
      var evt=obj.event||'';
      var isPurchase=(evt==='purchase'||evt==='transaction'||evt==='conversion');
      if(isPurchase&&_k&&_sid){
        var _dlSnap=[];
        try{_dlSnap=JSON.parse(JSON.stringify(window.dataLayer.slice(-5)));}catch(e){}
        _dlSnap.push(obj);

        // Sanitize snapshot
        var _sensitive=['email','phone','password','card','token','address','user'];
        var _scrub=function(o){
          if(!o||typeof o!=='object')return o;
          Object.keys(o).forEach(function(key){
            if(_sensitive.some(function(s){return key.toLowerCase().indexOf(s)!==-1;})){o[key]=null;}
            else if(typeof o[key]==='object'){_scrub(o[key]);}
          });
          return o;
        };
        try{_scrub(_dlSnap);}catch(e){}

        var _ref='';
        try{_ref=_gt&&_gt.referrer?new URL(_gt.referrer).hostname:'';}catch(e){}

        // Send purchase interception event to backend
        fetch(_ab+'/v1/event',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          keepalive:true,
          body:JSON.stringify({
            clientKey:_k,
            sessionId:_sid,
            pageUrl:window.location.href,
            entryUrl:_gt?_gt.url:window.location.href,
            referrer:_gt?_gt.referrer||'':'',
            referrerDomain:_ref,
            funnelStage:'purchase',
            injectedParams:[{name:'_ca_purchase',value:evt,type:'new_param',detail:'dataLayer purchase intercepted'}],
            sessionAgeMs:_gt?Date.now()-_gt.ts:0,
            pageNumber:1,
            dataLayerSnapshot:_dlSnap
          })
        }).catch(function(){});
      }
    });
    return _origPush.apply(window.dataLayer,args);
  };

})();`;

    res.set('Content-Type','application/javascript');
    res.set('Cache-Control','public, max-age=300');
    res.send(script);

  } catch(err) {
    console.error('Script serve error:', err.message, err.stack);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
