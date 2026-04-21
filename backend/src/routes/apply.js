const express = require('express');
const router = express.Router();
const Joi = require('joi');
const { getDb } = require('../services/firebase');

const applySchema = Joi.object({
  propertyName: Joi.string().min(2).max(200).required(),
  contactEmail: Joi.string().email().required(),
  country: Joi.string().min(2).max(100).required(),
  category: Joi.string().max(100).optional().allow('', null),
  website: Joi.string().uri().max(500).required(),
  bookingEngine: Joi.string().max(200).optional().allow('', null),
  message: Joi.string().max(1000).optional().allow('', null)
});

router.post('/', async (req, res) => {
  const { error, value } = applySchema.validate(req.body, { abortEarly: false });
  if (error) return res.status(400).json({ error: 'Invalid application', details: error.details.map(d => d.message) });
  try {
    const db = getDb();
    const existing = await db.collection('applications').where('contactEmail','==',value.contactEmail).where('status','==','pending').limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'An application from this email is already pending review' });
    const docRef = await db.collection('applications').add({ ...value, status: 'pending', submittedAt: new Date().toISOString() });
    return res.status(201).json({ success: true, applicationId: docRef.id, message: 'Application received. We will be in touch within 24 hours.' });
  } catch (err) { console.error('Application error:', err); return res.status(500).json({ error: 'Failed to submit application' }); }
});
module.exports = router;
