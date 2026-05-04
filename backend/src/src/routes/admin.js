const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { getDb } = require('../services/firebase');
const { generateMonthlyInvoice, sendInvoiceEmail, generateInvoiceHTML, getCompanyConfig } = require('../services/invoices');
const { v4: uuidv4 } = require('uuid');
const { hashKey } = require('../middleware/auth');

router.get('/clients', async (req, res) => {
  try {
    const db = getDb();
    const { status } = req.query;
    let query = db.collection('clients').orderBy('createdAt','desc');
    if (status) query = query.where('status','==',status);
    const snap = await query.get();
    const clients = snap.docs.map(d => { const data = d.data(); delete data.keyHash; return { id: d.id, ...data }; });
    res.json({ clients, count: clients.length });
  } catch (err) { res.status(500).json({ error: 'Failed to load clients' }); }
});

router.post('/clients', async (req, res) => {
  try {
    const db = getDb();
    const { propertyName, contactEmail, country, plan, website, bookingEngine, affiliateNetworks, funnelConfig, whitelistedParams, allowedDomain } = req.body;
    if (!propertyName || !country || !plan) return res.status(400).json({ error: 'Missing required fields' });
    const rawKey = `ca_${uuidv4().replace(/-/g,'')}`;
    const keyHash = hashKey(rawKey);
    const now = new Date().toISOString();
    const docRef = await db.collection('clients').add({ propertyName, contactEmail: contactEmail||null, country, plan, website: website||null, bookingEngine: bookingEngine||null, affiliateNetworks: affiliateNetworks||[], funnelConfig: funnelConfig||null, whitelistedParams: whitelistedParams||[], keyHash, status:'active', createdAt: now, approvedAt: now, totalSessionsAllTime: 0, lastEventAt: null, allowedDomain: allowedDomain ? allowedDomain.replace(/^www\./, '').replace(/^https?:\/\//, '') : null });
    res.status(201).json({ clientId: docRef.id, apiKey: rawKey, message: 'Client created. Copy the API key.' });
  } catch (err) { res.status(500).json({ error: 'Failed to create client' }); }
});

router.patch('/clients/:clientId', async (req, res) => {
  try {
    const db = getDb();
    const allowed = ['plan','status','funnelConfig','whitelistedParams','country','allowedDomain','confirmationPatterns','customWhitelist'];
    const updates = {};
    allowed.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });
    updates.updatedAt = new Date().toISOString();
    await db.collection('clients').doc(req.params.clientId).update(updates);
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to update client' }); }
});

router.post('/clients/:clientId/rotate-key', async (req, res) => {
  try {
    const db = getDb();
    const rawKey = `ca_${uuidv4().replace(/-/g,'')}`;
    const keyHash = hashKey(rawKey);
    await db.collection('clients').doc(req.params.clientId).update({ keyHash, apiKey: rawKey, headScriptSecret: require("crypto").randomBytes(32).toString("hex"), keyRotatedAt: new Date().toISOString() });
    res.json({ apiKey: rawKey, message: 'Key rotated.' });
  } catch (err) { res.status(500).json({ error: 'Failed to rotate key' }); }
});

router.post('/clients/:clientId/create-user', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'name, email and password required' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  try {
    const db = getDb();
    const clientSnap = await db.collection('clients').doc(req.params.clientId).get();
    if (!clientSnap.exists) return res.status(404).json({ error: 'Client not found' });
    const existing = await db.collection('user_index').where('email','==',email.toLowerCase()).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Email already registered' });
    const crypto = require('crypto');
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    const passwordHash = `${salt}:${hash}`;
    const now = new Date().toISOString();
    const userRef = await db.collection('user_index').add({ email: email.toLowerCase(), name, passwordHash, clientId: req.params.clientId, createdAt: now, createdByAdmin: true });
    await db.collection('clients').doc(req.params.clientId).collection('users').doc(userRef.id).set({ email: email.toLowerCase(), name, createdAt: now, createdByAdmin: true });
    res.status(201).json({ user: { id: userRef.id, email, name }, message: 'User created.' });
  } catch (err) { console.error('Create user error:', err); res.status(500).json({ error: 'Failed to create user' }); }
});

router.get('/analytics', async (req, res) => {
  try {
    const db = getDb();
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`;
    const thirtyDaysAgo = new Date(now - 30*24*60*60*1000).toISOString();
    const eventsSnap = await db.collection('events').where('timestamp','>=',thirtyDaysAgo).get();
    const events = eventsSnap.docs.map(d => d.data());
    const paramPatterns = {};
    events.forEach(e => { (e.injectedParams||[]).forEach(p => { paramPatterns[p.name] = (paramPatterns[p.name]||0)+1; }); });
    const topParameterPatterns = Object.entries(paramPatterns).sort((a,b)=>b[1]-a[1]).slice(0,20).map(([name,count])=>({name,count}));
    const byCountry = {};
    events.forEach(e => { if (e.propertyCountry) byCountry[e.propertyCountry] = (byCountry[e.propertyCountry]||0)+1; });
    const totalProtectedValue = events.reduce((s,e)=>s+(e.transactionValue||0),0);
    const clientsSnap = await db.collection('clients').where('plan','==','commission').get();
    const commissionDue = [];
    for (const clientDoc of clientsSnap.docs) {
      const client = clientDoc.data();
      const monthEvents = events.filter(e=>e.clientId===clientDoc.id&&e.monthKey===monthKey&&e.transactionValue);
      const monthValue = monthEvents.reduce((s,e)=>s+e.transactionValue,0);
      if (monthValue > 0) commissionDue.push({ clientId: clientDoc.id, propertyName: client.propertyName, protectedValue: monthValue, feeOwed: parseFloat((monthValue*0.015).toFixed(2)) });
    }
    res.json({ period:'last_30_days', totalEvents: events.length, totalProtectedValue, topParameterPatterns, byCountry, commissionDueThisMonth: commissionDue, totalCommissionDue: commissionDue.reduce((s,c)=>s+c.feeOwed,0) });
  } catch (err) { res.status(500).json({ error: 'Failed to load analytics' }); }
});

router.get('/pending', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('applications').where('status','==','pending').orderBy('submittedAt','asc').get();
    res.json({ applications: snap.docs.map(d=>({id:d.id,...d.data()})) });
  } catch (err) { res.status(500).json({ error: 'Failed to load pending' }); }
});

router.get('/company', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('system').doc('company_config').get();
    res.json(snap.exists ? snap.data() : { name:'', address:'', city:'', country:'', vatNumber:'', email:'', website:'', bankDetails:'', stripeLink:'', logoUrl:'' });
  } catch (err) { res.status(500).json({ error: 'Failed to load company config' }); }
});

router.patch('/company', async (req, res) => {
  const { error, value } = Joi.object({ name: Joi.string().max(200).optional().allow(''), address: Joi.string().max(500).optional().allow(''), city: Joi.string().max(100).optional().allow(''), country: Joi.string().max(100).optional().allow(''), vatNumber: Joi.string().max(50).optional().allow(''), email: Joi.string().email().optional().allow(''), website: Joi.string().max(100).optional().allow(''), bankDetails: Joi.string().max(1000).optional().allow(''), stripeLink: Joi.string().uri().optional().allow(''), logoUrl: Joi.string().uri().optional().allow(''), anthropicKey: Joi.string().max(200).optional().allow('') }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    await db.collection('system').doc('company_config').set(value, { merge: true });
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to update company config' }); }
});

router.get('/invoices', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('invoices').orderBy('createdAt','desc').limit(100).get();
    res.json({ invoices: snap.docs.map(d=>({id:d.id,...d.data(),htmlContent:undefined})) });
  } catch (err) { res.status(500).json({ error: 'Failed to load invoices' }); }
});

router.post('/invoices/generate', async (req, res) => {
  const { clientId, monthKey } = req.body;
  if (!clientId || !monthKey) return res.status(400).json({ error: 'clientId and monthKey required' });
  try {
    const invoice = await generateMonthlyInvoice(clientId, monthKey);
    if (!invoice) return res.json({ message: 'No billable sessions' });
    const db = getDb();
    const clientSnap = await db.collection('clients').doc(clientId).get();
    if (clientSnap.exists) await sendInvoiceEmail(invoice, { id: clientId, ...clientSnap.data() });
    res.json({ invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, amount: invoice.amount });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/invoices/:invoiceId/html', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('invoices').doc(req.params.invoiceId).get();
    if (!snap.exists) return res.status(404).json({ error: 'Invoice not found' });
    const data = snap.data();
    if (data.htmlContent) { res.setHeader('Content-Type','text/html'); return res.send(data.htmlContent); }
    const clientSnap = await db.collection('clients').doc(data.clientId).get();
    const company = await getCompanyConfig(db);
    res.setHeader('Content-Type','text/html');
    res.send(generateInvoiceHTML(data, clientSnap.data(), company));
  } catch (err) { res.status(500).json({ error: 'Failed to load invoice' }); }
});

router.get('/client-events', async (req, res) => {
  try {
    const db = getDb();
    const { clientId, limit = 200 } = req.query;
    if (!clientId) return res.status(400).json({ error: 'clientId required' });
    const snap = await db.collection('events').where('clientId','==',clientId).orderBy('timestamp','desc').limit(parseInt(limit)).get();
    res.json({ events: snap.docs.map(d=>({id:d.id,...d.data()})), count: snap.docs.length });
  } catch (err) { res.status(500).json({ error: 'Failed to load client events' }); }
});

router.post('/statements/send', async (req, res) => {
  const { clientId, monthKey } = req.body;
  if (!clientId || !monthKey) return res.status(400).json({ error: 'clientId and monthKey required' });
  try {
    const db = getDb();
    const clientSnap = await db.collection('clients').doc(clientId).get();
    if (!clientSnap.exists) return res.status(404).json({ error: 'Client not found' });
    const client = { id: clientId, ...clientSnap.data() };
    const company = await getCompanyConfig(db);
    const sessionsSnap = await db.collection('clients').doc(clientId).collection('sessions').where('billingMonth','==',monthKey).get();
    const sessions = sessionsSnap.docs.map(d => d.data());
    const billable = sessions.filter(s=>s.transactionValue);
    const nonBillable = sessions.filter(s=>!s.transactionValue);
    const totalProtectedValue = billable.reduce((s,e)=>s+(e.transactionValue||0),0);
    const fee = totalProtectedValue * 0.015;
    const currencies = billable.filter(s=>s.currency).map(s=>s.currency);
    const dominantCurrency = currencies.length ? currencies.sort((a,b)=>currencies.filter(x=>x===b).length-currencies.filter(x=>x===a).length)[0] : null;
    const fmt = (val,cur) => { if(!val) return '—'; if(!cur) return val.toLocaleString('en-US',{minimumFractionDigits:2}); try{return new Intl.NumberFormat('en-US',{style:'currency',currency:cur,minimumFractionDigits:2}).format(val);}catch{return `${cur} ${val.toFixed(2)}`;} };
    const periodDate = new Date(monthKey+'-01');
    const periodStart = periodDate.toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'});
    const periodEnd = new Date(periodDate.getFullYear(),periodDate.getMonth()+1,0).toLocaleDateString('en-GB',{day:'2-digit',month:'long',year:'numeric'});
    const separator = '─'.repeat(58);
    const billableRows = billable.sort((a,b)=>new Date(a.firstDetectedAt)-new Date(b.firstDetectedAt)).map(s=>{
      const d = new Date(s.firstDetectedAt).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
      const t = new Date(s.firstDetectedAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
      return `${d} ${t}  ${(s.bookingId||'—').padEnd(14)}  ${fmt(s.transactionValue,dominantCurrency).padStart(12)}  ${fmt((s.transactionValue||0)*0.015,dominantCurrency).padStart(12)}`;
    }).join('\n');
    const statementTable = billable.length > 0 ? `${'Date/Time'.padEnd(17)}  ${'Booking ID'.padEnd(14)}  ${'Transaction'.padStart(12)}  ${'Fee (1.5%)'.padStart(12)}\n${separator}\n${billableRows}\n${separator}\nTotal protected value:  ${fmt(totalProtectedValue,dominantCurrency).padStart(24)}\nTotal fee due:          ${fmt(fee,dominantCurrency).padStart(24)}` : 'No confirmed transaction events this period.';
    const nonBillableTable = nonBillable.length > 0 ? `ADDITIONAL BLOCKED EVENTS (no transaction value recorded)\n\n${'Date/Time'.padEnd(17)}  Parameters detected\n${'─'.repeat(50)}\n${nonBillable.sort((a,b)=>new Date(a.firstDetectedAt)-new Date(b.firstDetectedAt)).map(s=>{const d=new Date(s.firstDetectedAt).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});const t=new Date(s.firstDetectedAt).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});return `${d} ${t}  ${(s.allInjectedParams||[]).map(p=>p.name).join(', ')}`;}).join('\n')}\n\nThese events were blocked at the browsing stage. No fee is charged for these events.` : '';
    const templateSnap = await db.collection('system').doc('email_templates').get();
    const templates = templateSnap.exists ? templateSnap.data() : {};
    const template = templates.statement || { subject: `Clean Attribution — ${periodStart} to ${periodEnd} Statement — {{property_name}}`, body: `Dear {{property_name}} team,\n\nBetween {{period_start}} and {{period_end}}, Clean Attribution detected and blocked {{total_events}} malicious URL attribution manipulation attempts on your website. Of these, {{billable_events}} were linked to confirmed transactions with a total protected value of {{protected_value}}.\n\nBILLABLE EVENTS\n\n{{statement_table}}\n\n{{non_billable_table}}\n\nPAYMENT DETAILS\n\n{{bank_details}}\n{{stripe_link}}\n\nClean Attribution` };
    const replacements = { '{{property_name}}': client.propertyName, '{{period_start}}': periodStart, '{{period_end}}': periodEnd, '{{total_events}}': sessions.length.toString(), '{{billable_events}}': billable.length.toString(), '{{protected_value}}': fmt(totalProtectedValue,dominantCurrency), '{{fee_due}}': fmt(fee,dominantCurrency), '{{currency}}': dominantCurrency||'(currency per agreement)', '{{statement_table}}': statementTable, '{{non_billable_table}}': nonBillableTable, '{{bank_details}}': company.bankDetails||'(bank details not configured)', '{{stripe_link}}': company.stripeLink?`Pay by card: ${company.stripeLink}`:'' };
    let subject = template.subject;
    let body = template.body;
    Object.entries(replacements).forEach(([k,v]) => { subject = subject.replace(new RegExp(k.replace(/[{}]/g,'\\$&'),'g'),v); body = body.replace(new RegExp(k.replace(/[{}]/g,'\\$&'),'g'),v); });
    const usersSnap = await db.collection('clients').doc(clientId).collection('users').get();
    const recipients = [...new Set([...usersSnap.docs.map(d=>d.data().email).filter(Boolean), client.billingDetails?.email].filter(Boolean))];
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey && recipients.length) {
      await fetch('https://api.resend.com/emails', { method:'POST', headers:{'Authorization':`Bearer ${resendKey}`,'Content-Type':'application/json'}, body: JSON.stringify({ from:`${company.name||'Clean Attribution'} <${company.email||'billing@cleanattribution.com'}>`, to: recipients, subject, text: body }) });
    }
    res.json({ sent: !!resendKey, recipients, preview: { subject, body: body.substring(0,500)+'...' } });
  } catch (err) { console.error('Statement send error:', err); res.status(500).json({ error: err.message }); }
});

router.get('/templates', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('system').doc('email_templates').get();
    res.json({ templates: snap.exists ? snap.data() : {} });
  } catch (err) { res.status(500).json({ error: 'Failed to load templates' }); }
});

router.patch('/templates/:templateId', async (req, res) => {
  try {
    const db = getDb();
    const { subject, body } = req.body;
    await db.collection('system').doc('email_templates').set({ [req.params.templateId]: { subject, body } }, { merge: true });
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to save template' }); }
});

module.exports = router;

// GET /v1/admin/clients/:clientId/datalayer-profile
router.get('/clients/:clientId/datalayer-profile', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('clients').doc(req.params.clientId).collection('config').doc('datalayer_profile').get();
    res.json(snap.exists ? snap.data() : { transactionValueKey: null, bookingIdKey: null, currencyKey: null, confidence: null, schema: null, autoDetected: false });
  } catch (err) { res.status(500).json({ error: 'Failed to load profile' }); }
});

// PATCH /v1/admin/clients/:clientId/datalayer-profile
router.patch('/clients/:clientId/datalayer-profile', async (req, res) => {
  try {
    const db = getDb();
    await db.collection('clients').doc(req.params.clientId).collection('config').doc('datalayer_profile').set({
      ...req.body, updatedAt: new Date().toISOString(), manuallyEdited: true
    }, { merge: true });
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to save profile' }); }
});
