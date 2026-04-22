const express = require('express');
const router = express.Router();
const { getDb } = require('../services/firebase');

router.get('/monthly/:yearMonth', async (req, res) => {
  try {
    const client = req.user;
    if (client.plan === 'free') return res.status(403).json({ error: 'Upgrade to access reports' });
    const { yearMonth } = req.params;
    if (!/^\d{4}-\d{2}$/.test(yearMonth)) return res.status(400).json({ error: 'Invalid month format. Use YYYY-MM' });
    const db = getDb();
    const eventsSnap = await db.collection('events').where('clientId','==',client.id).where('monthKey','==',yearMonth).orderBy('timestamp','asc').get();
    const events = eventsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (events.length === 0) return res.json({ clientId: client.id, propertyName: client.propertyName, period: yearMonth, totalEvents: 0, message: 'No events recorded for this period' });
    const totalProtectedValue = events.reduce((s,e)=>s+(e.transactionValue||0),0);
    const paramFrequency = {};
    events.forEach(e => { (e.injectedParams||[]).forEach(p => { paramFrequency[p.name] = (paramFrequency[p.name]||0)+1; }); });
    const topParams = Object.entries(paramFrequency).sort((a,b)=>b[1]-a[1]).map(([name,count])=>({name,count}));
    const funnelBreakdown = events.reduce((acc,e) => { acc[e.funnelStage] = (acc[e.funnelStage]||0)+1; return acc; }, {});
    let fee = null;
    if (client.plan === 'commission' && totalProtectedValue > 0) {
      fee = { rate: '1.5%', protectedValue: totalProtectedValue, amount: parseFloat((totalProtectedValue*0.015).toFixed(2)), currency: events.find(e=>e.currency)?.currency||null };
    } else if (client.plan === 'flat') {
      fee = { type: 'flat', amount: 990, currency: 'USD' };
    }
    res.json({ clientId: client.id, propertyName: client.propertyName, period: yearMonth, summary: { totalBlockedEvents: events.length, totalProtectedValue, topParameterPatterns: topParams, funnelBreakdown, eventsWithBookingId: events.filter(e=>e.bookingId).length, eventsWithTransactionValue: events.filter(e=>e.transactionValue).length }, fee, events: events.map(e => ({ timestamp: e.timestamp, bookingId: e.bookingId||null, transactionValue: e.transactionValue||null, currency: e.currency||null, funnelStage: e.funnelStage, paramsStripped: (e.injectedParams||[]).map(p=>p.name), referrer: e.referrer||null })) });
  } catch (err) { console.error('Report error:', err); res.status(500).json({ error: 'Failed to generate report' }); }
});

router.get('/available', async (req, res) => {
  try {
    const client = req.user;
    if (client.plan === 'free') return res.status(403).json({ error: 'Upgrade to access reports' });
    const db = getDb();
    const usageSnap = await db.collection('clients').doc(client.id).collection('usage').get();
    const months = usageSnap.docs.map(d => ({ month: d.id, blockCount: d.data().billableSessionCount||0, unprotectedCount: d.data().unprotectedSessionCount||0 })).sort((a,b)=>b.month.localeCompare(a.month));
    res.json({ months });
  } catch (err) { res.status(500).json({ error: 'Failed to load available reports' }); }
});

module.exports = router;
