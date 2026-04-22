const express = require('express');
const router = express.Router();
const { getDb } = require('../services/firebase');

async function getClient(req) {
  const db = getDb();
  const snap = await db.collection('clients').doc(req.user.clientId).get();
  if (!snap.exists) throw new Error('Client not found');
  return { id: snap.id, ...snap.data() };
}

router.get('/dashboard', async (req, res) => {
  try {
    const db = getDb();
    const clientId = req.user.clientId;
    const client = await getClient(req);
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const usageSnap = await db.collection('clients').doc(clientId).collection('usage').doc(monthKey).get();
    const usage = usageSnap.exists ? usageSnap.data() : { billableSessionCount: 0, unprotectedSessionCount: 0 };
    const isPaid = client.plan === 'flat' || client.plan === 'commission';
    const FREE_TIER_LIMIT = 10;
    if (!isPaid) {
      return res.json({ plan: 'free', status: client.status, allowedDomain: client.allowedDomain||null, tamperDetectedAt: client.tamperDetectedAt||null, tamperDomain: client.tamperDomain||null, thisMonth: { blocksUsed: usage.billableSessionCount||0, blocksAllowed: FREE_TIER_LIMIT, unprotectedEvents: usage.unprotectedSessionCount||0, protectionActive: (usage.billableSessionCount||0) < FREE_TIER_LIMIT }, totalSessionsAllTime: client.totalSessionsAllTime||0, upgradePrompt: (usage.billableSessionCount||0) >= FREE_TIER_LIMIT });
    }
    const thirtyDaysAgo = new Date(now - 30*24*60*60*1000).toISOString();
    const eventsSnap = await db.collection('events').where('clientId','==',clientId).where('timestamp','>=',thirtyDaysAgo).orderBy('timestamp','desc').limit(500).get();
    const events = eventsSnap.docs.map(d => d.data());
    const totalValue = events.reduce((s,e)=>s+(e.transactionValue||0),0);
    let feeThisMonth = null;
    if (client.plan === 'commission') {
      const monthEvents = events.filter(e=>e.monthKey===monthKey);
      feeThisMonth = parseFloat((monthEvents.reduce((s,e)=>s+(e.transactionValue||0),0)*0.015).toFixed(2));
    }
    return res.json({ plan: client.plan, status: client.status, allowedDomain: client.allowedDomain||null, tamperDetectedAt: client.tamperDetectedAt||null, tamperDomain: client.tamperDomain||null, thisMonth: { blocksCount: usage.billableSessionCount||0, protectedValue: totalValue, fee: feeThisMonth }, last30Days: { totalBlocks: events.length, totalProtectedValue: totalValue }, totalSessionsAllTime: client.totalSessionsAllTime||0 });
  } catch (err) { console.error('Dashboard error:', err); res.status(500).json({ error: 'Failed to load dashboard' }); }
});

router.get('/events', async (req, res) => {
  try {
    const client = await getClient(req);
    if (client.plan === 'free') return res.status(403).json({ error: 'Upgrade to access event logs' });
    const db = getDb();
    const { limit = 100, before } = req.query;
    const pageLimit = Math.min(parseInt(limit), 200);
    let query = db.collection('events').where('clientId','==',req.user.clientId).orderBy('timestamp','desc').limit(pageLimit);
    if (before) query = query.startAfter(before);
    const snap = await query.get();
    const events = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    res.json({ events, count: events.length, hasMore: events.length === pageLimit });
  } catch (err) { console.error('Events error:', err); res.status(500).json({ error: 'Failed to load events' }); }
});

router.get('/config', async (req, res) => {
  try {
    const client = await getClient(req);
    res.json({ clientId: client.id, propertyName: client.propertyName, plan: client.plan, funnelConfig: client.funnelConfig||null, whitelistedParams: client.whitelistedParams||[], status: client.status, country: client.country, apiKey: client.apiKey||null, allowedDomain: client.allowedDomain||null, confirmationPatterns: client.confirmationPatterns||[], customWhitelist: client.customWhitelist||[] });
  } catch (err) { res.status(500).json({ error: 'Failed to load config' }); }
});

router.patch('/config', async (req, res) => {
  try {
    const db = getDb();
    const { funnelConfig, whitelistedParams } = req.body;
    const updates = {};
    if (funnelConfig) updates.funnelConfig = funnelConfig;
    if (whitelistedParams) updates.whitelistedParams = whitelistedParams;
    updates.configUpdatedAt = new Date().toISOString();
    await db.collection('clients').doc(req.user.clientId).update(updates);
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to update config' }); }
});

module.exports = router;

router.post('/ai-summary', async (req, res) => {
  try {
    const db = getDb();
    const client = await getClient(req);

    // Get Anthropic API key from company config
    const configSnap = await db.collection('system').doc('company_config').get();
    const anthropicKey = configSnap.exists ? configSnap.data().anthropicKey : null;
    if (!anthropicKey) return res.status(503).json({ error: 'AI analysis not configured' });

    const { events, dateRange, propertyName, currency } = req.body;
    if (!events || !events.length) return res.status(400).json({ error: 'No events provided' });

    // Build data summary
    const paramFrequency = {};
    events.forEach(e => { (e.injectedParams||[]).forEach(p => { paramFrequency[p.name] = (paramFrequency[p.name]||0)+1; }); });
    const topParams = Object.entries(paramFrequency).sort((a,b)=>b[1]-a[1]).slice(0,10).map(([name,count])=>`${name} (${count}x)`).join(', ');
    const totalValue = events.reduce((s,e)=>s+(e.transactionValue||0),0);
    const billableEvents = events.filter(e=>e.transactionValue).length;
    const fee = totalValue * 0.015;
    const funnelBreakdown = events.reduce((acc,e)=>{ acc[e.funnelStage||'unknown']=(acc[e.funnelStage||'unknown']||0)+1; return acc; },{});
    const referrers = [...new Set(events.filter(e=>e.referrerDomain).map(e=>e.referrerDomain))].slice(0,5).join(', ');

    const fmt = (val, cur) => { if(!val) return 'not recorded'; try{ return new Intl.NumberFormat('en-US',{style:'currency',currency:cur||'USD',maximumFractionDigits:0}).format(val); }catch{ return val.toLocaleString(); } };

    const prompt = `You are analysing URL attribution manipulation data for ${propertyName||client.propertyName} for the period ${dateRange.from} to ${dateRange.to}.

Data summary:
- Total manipulation events detected and blocked: ${events.length}
- Events with confirmed transaction value: ${billableEvents}
- Total protected transaction value: ${fmt(totalValue, currency)}
- Fee at 1.5%: ${fmt(fee, currency)}
- Most frequently injected parameters: ${topParams||'none recorded'}
- Funnel stage breakdown: ${JSON.stringify(funnelBreakdown)}
- Top referring domains at session entry: ${referrers||'not recorded'}

Write a concise executive summary in 3-4 paragraphs. No bullet points, no headers, no sign-off. Cover:
1. What was detected and blocked in plain English
2. What the injection patterns suggest about the source and intent
3. The financial significance — what was protected and what the exposure would have been
4. Overall risk assessment for this period

Be direct, specific, and professional. No generic filler.`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': anthropicKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 1000, messages: [{ role: 'user', content: prompt }] })
    });

    const data = await response.json();
    const text = data.content?.find(b=>b.type==='text')?.text || '';
    if (!text) throw new Error('No response from AI');

    res.json({ summary: text });
  } catch (err) {
    console.error('AI summary error:', err);
    res.status(500).json({ error: 'Failed to generate analysis' });
  }
});

// POST /v1/client/reactivate — client requests reactivation after tamper pause
router.post('/reactivate', async (req, res) => {
  try {
    const db = getDb();
    const client = await getClient(req);
    if (client.status !== 'paused_tamper') {
      return res.status(400).json({ error: 'Account is not paused' });
    }
    await db.collection('clients').doc(client.id).update({
      status: 'active',
      reactivatedAt: new Date().toISOString(),
      tamperDetectedAt: null,
      tamperDomain: null
    });
    res.json({ reactivated: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reactivate' });
  }
});
