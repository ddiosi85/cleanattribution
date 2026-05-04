const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { getDb } = require('../services/firebase');
const { hashKey } = require('../middleware/auth');

const initSchema = Joi.object({
  clientKey: Joi.string().required(),
  sessionId: Joi.string().max(100).required(),
  entryUrl: Joi.string().uri().max(2000).required(),
  referrer: Joi.string().max(2000).optional().allow('', null),
  affiliateParam: Joi.string().max(500).optional().allow('', null),
  params: Joi.object().optional().allow(null)
});

router.post('/init', async (req, res) => {
  const sendOk = () => res.status(200).json({ ok: true });
  const { error, value } = initSchema.validate(req.body, { abortEarly: false });
  if (error) return sendOk();

  try {
    const db = getDb();
    const keyHash = hashKey(value.clientKey);
    const clientSnap = await db.collection('clients').where('keyHash','==',keyHash).limit(1).get();
    if (clientSnap.empty) return sendOk();

    const clientDoc = clientSnap.docs[0];
    const client = clientDoc.data();

    if (client.status === 'suspended' || client.status === 'paused_tamper') return sendOk();

    // Domain validation
    if (client.allowedDomain) {
      try {
        const entryDomain = new URL(value.entryUrl).hostname.replace(/^www\./, '');
        const allowed = client.allowedDomain.replace(/^www\./, '').replace(/^https?:\/\//, '');
        if (entryDomain !== allowed) {
          await clientDoc.ref.update({
            status: 'paused_tamper',
            tamperDetectedAt: new Date().toISOString(),
            tamperDomain: entryDomain
          });
          return sendOk();
        }
      } catch(e) {}
    }

    // Store session record server-side
    const now = new Date().toISOString();
    await db.collection('session_init').doc(value.sessionId).set({
      clientId: clientDoc.id,
      sessionId: value.sessionId,
      entryUrl: value.entryUrl,
      referrer: value.referrer || null,
      affiliateParam: value.affiliateParam || null,
      params: value.params || {},
      initiatedAt: now,
      verified: true
    });

    return sendOk();
  } catch(err) {
    console.error('Session init error:', err);
    return sendOk();
  }
});

module.exports = router;
