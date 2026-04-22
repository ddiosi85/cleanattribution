const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { getDb } = require('../services/firebase');

router.get('/details', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('clients').doc(req.user.clientId).get();
    const data = snap.data();
    res.json({ billing: data.billingDetails || { companyName: data.propertyName||'', contactName:'', email: data.contactEmail||'', address:'', city:'', country: data.country||'', vatNumber:'', stripeLink:'' } });
  } catch (err) { res.status(500).json({ error: 'Failed to load billing details' }); }
});

router.patch('/details', async (req, res) => {
  const { error, value } = Joi.object({ companyName: Joi.string().max(200).optional().allow(''), contactName: Joi.string().max(200).optional().allow(''), email: Joi.string().email().optional().allow(''), address: Joi.string().max(500).optional().allow(''), city: Joi.string().max(100).optional().allow(''), country: Joi.string().max(100).optional().allow(''), vatNumber: Joi.string().max(50).optional().allow(''), stripeLink: Joi.string().uri().optional().allow('') }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    await db.collection('clients').doc(req.user.clientId).update({ billingDetails: value, billingUpdatedAt: new Date().toISOString() });
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to update billing details' }); }
});

router.get('/invoices', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('invoices').where('clientId','==',req.user.clientId).orderBy('createdAt','desc').get();
    res.json({ invoices: snap.docs.map(d => ({ id: d.id, invoiceNumber: d.data().invoiceNumber, period: d.data().period, amount: d.data().amount, currency: d.data().currency, status: d.data().status, createdAt: d.data().createdAt })) });
  } catch (err) { res.status(500).json({ error: 'Failed to load invoices' }); }
});

router.get('/invoices/:invoiceId', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('invoices').doc(req.params.invoiceId).get();
    if (!snap.exists) return res.status(404).json({ error: 'Invoice not found' });
    if (snap.data().clientId !== req.user.clientId) return res.status(403).json({ error: 'Forbidden' });
    res.json({ id: snap.id, ...snap.data() });
  } catch (err) { res.status(500).json({ error: 'Failed to load invoice' }); }
});

module.exports = router;
