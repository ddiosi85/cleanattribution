const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { getDb } = require('../services/firebase');
const { hashKey } = require('../middleware/auth');

const eventSchema = Joi.object({
  clientKey: Joi.string().required(),
  sessionId: Joi.string().max(100).required(),
  pageUrl: Joi.string().uri().max(2000).required(),
  entryUrl: Joi.string().uri().max(2000).required(),
  referrer: Joi.string().max(2000).optional().allow('', null),
  referrerDomain: Joi.string().max(200).optional().allow('', null),
  injectedParams: Joi.array().items(Joi.object({ name: Joi.string().max(200).required(), value: Joi.string().max(500).required(), type: Joi.string().valid('new_param','modified_param').required(), entryValue: Joi.string().max(500).optional().allow('', null), detail: Joi.string().max(500).optional().allow('', null) })).min(1).required(),
  sessionAgeMs: Joi.number().min(0).optional().allow(null),
  pageNumber: Joi.number().integer().min(1).optional().allow(null),
  bookingId: Joi.string().max(100).optional().allow('', null),
  transactionValue: Joi.number().min(0).max(9999999).optional().allow(null),
  currency: Joi.string().length(3).uppercase().optional().allow('', null),
  dataLayerSnapshot: Joi.array().optional().allow(null),
  sessionToken: Joi.string().max(500).optional().allow('', null),
  affiliateAtEntry: Joi.boolean().optional().allow(null),
  funnelStage: Joi.string().valid('entry','browse','payment','confirmation','purchase').required()
});

router.post('/', async (req, res) => {
  const sendOk = (data) => res.status(200).json(data || { received: true });
  const { error, value } = eventSchema.validate(req.body, { abortEarly: false });
  if (error) { console.warn('Event validation failed:', error.details.map(d => d.message)); return sendOk(); }

  let { clientKey, sessionId, pageUrl, entryUrl, referrer, referrerDomain, funnelStage, injectedParams, sessionAgeMs, pageNumber, bookingId, transactionValue, currency, dataLayerSnapshot, sessionToken, affiliateAtEntry } = value;

  try {
    const db = getDb();
    const keyHash = hashKey(clientKey);
    const clientSnap = await db.collection('clients').where('keyHash','==',keyHash).limit(1).get();
    if (clientSnap.empty) return sendOk();

    const clientDoc = clientSnap.docs[0];
    const client = clientDoc.data();

    if (client.status === 'suspended' || client.status === 'paused_tamper') return sendOk();

    // Domain validation
    if (client.allowedDomain) {
      try {
        const eventDomain = new URL(pageUrl).hostname.replace(/^www\./, '');
        const allowedDomain = client.allowedDomain.replace(/^www\./, '').replace(/^https?:\/\//, '');
        if (eventDomain !== allowedDomain) {
          await clientDoc.ref.update({ status: 'paused_tamper', tamperDetectedAt: new Date().toISOString(), tamperDomain: eventDomain });
          return sendOk();
        }
      } catch(e) { console.warn('Domain validation error:', e.message); }
    }

    // Server-side session verification
    let tokenVerified = false;
    let fraudType = null;
    if (funnelStage === 'purchase') {
      try {
        const sessionInitSnap = await db.collection('session_init').doc(sessionId).get();
        if (sessionInitSnap.exists) {
          const sessionInit = sessionInitSnap.data();
          tokenVerified = true;
          // Check if affiliate was present at session entry
          const hadAffiliateAtEntry = !!sessionInit.affiliateParam;
          if (!hadAffiliateAtEntry) {
            fraudType = 'post_attribution';
          }
        } else {
          // No server-side session record — suspicious
          fraudType = 'unverified_session';
        }
      } catch(e) { console.error('Session verification error:', e); }
    }

    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const isPaid = client.plan === 'flat' || client.plan === 'commission';
    const FREE_TIER_LIMIT = 3;

    // DataLayer extraction on confirmation pages
    if (funnelStage === 'confirmation' && dataLayerSnapshot && dataLayerSnapshot.length > 0) {
      const sanitized = sanitizeDataLayer(dataLayerSnapshot);
      const dlFlat = flattenDataLayer(sanitized);

      // Step 1: Try stored profile
      let profile = null;
      const profileSnap = await db.collection('clients').doc(clientDoc.id).collection('config').doc('datalayer_profile').get();
      if (profileSnap.exists && profileSnap.data().transactionValueKey) {
        profile = profileSnap.data();
      }

      // Step 2: Try common patterns
      if (!profile) {
        profile = tryCommonPatterns(dlFlat);
        if (profile) {
          await db.collection('clients').doc(clientDoc.id).collection('config').doc('datalayer_profile').set({
            ...profile, detectedAt: now.toISOString(), autoDetected: true, method: 'pattern_match'
          });
        }
      }

      // Step 3: Call Claude synchronously
      if (!profile) {
        try { profile = await analyzeWithClaude(clientDoc.id, sanitized, db); }
        catch(e) { console.error('Claude analysis error:', e); }
      }

      // Step 4: Extract values using profile
      if (profile) {
        if (!transactionValue && profile.transactionValueKey) {
          const val = getNestedVal(dlFlat, profile.transactionValueKey);
          if (val !== null && val !== undefined) transactionValue = parseFloat(val) || null;
        }
        if (!bookingId && profile.bookingIdKey) {
          const val = getNestedVal(dlFlat, profile.bookingIdKey);
          if (val !== null && val !== undefined) bookingId = String(val);
        }
        if (!currency && profile.currencyKey) {
          const val = getNestedVal(dlFlat, profile.currencyKey);
          if (val !== null && val !== undefined) currency = String(val).toUpperCase().substring(0,3);
        }
      }

      // Store snapshot for audit trail
      await db.collection('clients').doc(clientDoc.id).collection('datalayer_snapshots').add({
        sessionId, timestamp: now.toISOString(),
        snapshot: JSON.stringify(sanitized).substring(0, 10000),
        transactionValue: transactionValue||null, currency: currency||null,
        profileUsed: profile ? profile.transactionValueKey : null
      });
    }

    const sessionRef = db.collection('clients').doc(clientDoc.id).collection('sessions').doc(sessionId);
    const sessionSnap = await sessionRef.get();
    const sessionExists = sessionSnap.exists;

    if (!sessionExists) {
      const usageRef = db.collection('clients').doc(clientDoc.id).collection('usage').doc(monthKey);
      const usageSnap = await usageRef.get();
      const currentCount = usageSnap.exists ? (usageSnap.data().billableSessionCount || 0) : 0;

      if (!isPaid && currentCount >= FREE_TIER_LIMIT) {
        await db.collection('unprotected_events').add({ clientId: clientDoc.id, sessionId, timestamp: now.toISOString(), monthKey, pageUrl: sanitizeUrl(pageUrl), paramCount: injectedParams.length, funnelStage });
        await usageRef.set({ unprotectedSessionCount: require('firebase-admin').firestore.FieldValue.increment(1) }, { merge: true });
        return sendOk({ received: true, protected: false });
      }

      await sessionRef.set({ clientId: clientDoc.id, sessionId, monthKey, firstDetectedAt: now.toISOString(), lastSeenAt: now.toISOString(), entryUrl: sanitizeUrl(entryUrl), referrer: referrer||null, referrerDomain: referrerDomain||null, funnelStages: [funnelStage], pageCount: pageNumber||1, allInjectedParams: injectedParams, bookingId: bookingId||null, transactionValue: transactionValue||null, currency: currency||null, billed: false, billingMonth: monthKey, isPaidClient: isPaid, affiliateAtEntry: affiliateAtEntry||false, tokenVerified, fraudType });
      await usageRef.set({ billableSessionCount: currentCount+1, lastUpdated: now.toISOString() }, { merge: true });
      await clientDoc.ref.update({ totalSessionsAllTime: (client.totalSessionsAllTime||0)+1, lastEventAt: now.toISOString() });
    } else {
      const existingData = sessionSnap.data();
      const updatedStages = existingData.funnelStages || [];
      if (!updatedStages.includes(funnelStage)) updatedStages.push(funnelStage);
      const existingParamNames = (existingData.allInjectedParams||[]).map(p=>p.name);
      const newParams = injectedParams.filter(p=>!existingParamNames.includes(p.name));
      const sessionUpdate = { lastSeenAt: now.toISOString(), funnelStages: updatedStages, allInjectedParams: [...(existingData.allInjectedParams||[]), ...newParams], pageCount: Math.max(existingData.pageCount||1, pageNumber||1) };
      if (bookingId && !existingData.bookingId) sessionUpdate.bookingId = bookingId;
      if (transactionValue && !existingData.transactionValue) { sessionUpdate.transactionValue = transactionValue; sessionUpdate.currency = currency||null; }
      await sessionRef.update(sessionUpdate);
    }

    await db.collection('events').add({ clientId: clientDoc.id, sessionId, monthKey, timestamp: now.toISOString(), pageUrl: sanitizeUrl(pageUrl), funnelStage, injectedParams, bookingId: bookingId||null, transactionValue: transactionValue||null, currency: currency||null, pageNumber: pageNumber||null, sessionAgeMs: sessionAgeMs||null, isFirstInSession: !sessionExists, propertyCountry: client.country||null, fraudType, tokenVerified, affiliateAtEntry: affiliateAtEntry||false });
    return sendOk({ received: true, protected: isPaid });
  } catch (err) { console.error('Event processing error:', err); return sendOk(); }
});

function flattenDataLayer(dataLayer) {
  if (!Array.isArray(dataLayer)) return dataLayer || {};
  return Object.assign({}, ...dataLayer.filter(i => i && typeof i === 'object').map(i => {
    try { return JSON.parse(JSON.stringify(i)); } catch(e) { return {}; }
  }));
}

function getNestedVal(obj, path) {
  if (!path || !obj) return null;
  const parts = path.replace(/\[([^\]]+)\]/g, '.$1').split('.');
  let current = obj;
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') return null;
    current = current[part];
  }
  return current !== undefined ? current : null;
}

function tryCommonPatterns(dlFlat) {
  const PATTERNS = {
    transactionValue: ['ecommerce.purchase.actionField.revenue','ecommerce.purchase.value','ecommerce.value','transactionTotal','transactionRevenue','revenue','orderTotal','bookingValue','totalAmount','total','amount','price','grandTotal','reservationValue'],
    bookingId: ['ecommerce.purchase.actionField.id','ecommerce.purchase.transaction_id','ecommerce.transaction_id','transactionId','orderId','bookingId','bookingNumber','reservationId','confirmationNumber','confirmationId','referenceNumber','orderNumber'],
    currency: ['ecommerce.purchase.actionField.currency','ecommerce.currencyCode','ecommerce.currency','ecommerce.purchase.currency','currency','transactionCurrency','currencyCode']
  };
  const result = { transactionValueKey: null, bookingIdKey: null, currencyKey: null };
  let matched = 0;
  for (const key of PATTERNS.transactionValue) {
    const val = getNestedVal(dlFlat, key);
    if (val !== null && val !== undefined && !isNaN(parseFloat(val)) && parseFloat(val) > 0) { result.transactionValueKey = key; matched++; break; }
  }
  for (const key of PATTERNS.bookingId) {
    const val = getNestedVal(dlFlat, key);
    if (val !== null && val !== undefined && String(val).length > 0) { result.bookingIdKey = key; matched++; break; }
  }
  for (const key of PATTERNS.currency) {
    const val = getNestedVal(dlFlat, key);
    if (val !== null && val !== undefined && String(val).length === 3) { result.currencyKey = key; matched++; break; }
  }
  if (matched === 0) return null;
  return { ...result, confidence: matched >= 2 ? 'high' : 'medium', schema: 'pattern_match', autoDetected: true };
}

async function analyzeWithClaude(clientId, snapshot, db) {
  const configSnap = await db.collection('system').doc('company_config').get();
  const anthropicKey = configSnap.exists ? configSnap.data().anthropicKey : null;
  if (!anthropicKey) return null;
  const prompt = `You are analysing a website dataLayer from a booking confirmation page. Identify which fields contain the transaction value, booking/order ID, and currency.

DataLayer:
${JSON.stringify(snapshot, null, 2).substring(0, 6000)}

Respond ONLY with valid JSON, no markdown:
{"transactionValueKey":"dot.notation.path or null","bookingIdKey":"dot.notation.path or null","currencyKey":"dot.notation.path or null","confidence":"high|medium|low","schema":"ga4_ecommerce|ua_ecommerce|custom|unknown","notes":"one line explanation"}

Use dot notation for nested paths. Return null for fields not found.`;
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 300, messages: [{ role: 'user', content: prompt }] })
  });
  const data = await response.json();
  const text = data.content?.find(b => b.type === 'text')?.text || '';
  let profile;
  try { profile = JSON.parse(text.replace(/```json|```/g, '').trim()); }
  catch(e) { console.error('Failed to parse Claude response:', text); return null; }
  if (!profile.transactionValueKey && !profile.bookingIdKey) return null;
  await db.collection('clients').doc(clientId).collection('config').doc('datalayer_profile').set({
    ...profile, analyzedAt: new Date().toISOString(), autoDetected: true, method: 'claude'
  });
  console.log('DataLayer profile saved via Claude for client:', clientId, profile);
  return profile;
}

function sanitizeDataLayer(dataLayer) {
  const SENSITIVE = ['email','phone','address','name','firstname','lastname','password','token','card','credit','cvv','ssn','user','userid','customerid'];
  const sanitize = (obj, depth = 0) => {
    if (depth > 5 || obj === null || obj === undefined) return obj;
    if (typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.slice(0, 20).map(i => sanitize(i, depth+1));
    const clean = {};
    Object.keys(obj).slice(0, 50).forEach(key => {
      if (SENSITIVE.some(s => key.toLowerCase().includes(s))) { clean[key] = '[redacted]'; }
      else { clean[key] = sanitize(obj[key], depth+1); }
    });
    return clean;
  };
  return sanitize(dataLayer);
}

function sanitizeUrl(url) {
  try { const parsed = new URL(url); ['email','phone','name','firstname','lastname','password','token','card','guest','user'].forEach(p=>parsed.searchParams.delete(p)); return parsed.toString(); }
  catch { return url ? url.substring(0,500) : null; }
}

module.exports = router;
