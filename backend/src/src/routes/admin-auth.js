const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getDb } = require('../services/firebase');
const Joi = require('joi');

const JWT_SECRET = process.env.JWT_SECRET || 'change-me';

function signAdminToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, role: 'admin', iat: Date.now(), exp: Date.now() + 30*24*60*60*1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(header+'.'+body).digest('base64url');
  return header+'.'+body+'.'+sig;
}

function verifyAdminToken(token) {
  try {
    const [header, body, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(header+'.'+body).digest('base64url');
    if (sig !== expected) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (payload.exp < Date.now()) return null;
    if (payload.role !== 'admin') return null;
    return payload;
  } catch { return null; }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return salt+':'+hash;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex') === hash;
}

const requireAdminJWT = async (req, res, next) => {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  const payload = verifyAdminToken(auth.split(' ')[1]);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired token' });
  req.adminUser = payload;
  next();
};

router.requireAdminJWT = requireAdminJWT;
router.signAdminToken = signAdminToken;

router.post('/setup', async (req, res) => {
  const { error, value } = Joi.object({ name: Joi.string().min(1).max(100).required(), email: Joi.string().email().required(), password: Joi.string().min(8).required(), setupKey: Joi.string().required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  if (value.setupKey !== process.env.ADMIN_SECRET_TOKEN) return res.status(403).json({ error: 'Invalid setup key' });
  try {
    const db = getDb();
    const existing = await db.collection('admin_users').limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Setup already completed. Use invite to add more admins.' });
    const now = new Date().toISOString();
    const userRef = await db.collection('admin_users').add({ email: value.email.toLowerCase(), name: value.name, passwordHash: hashPassword(value.password), createdAt: now, isFounder: true });
    const token = signAdminToken({ adminId: userRef.id, email: value.email.toLowerCase(), name: value.name });
    res.status(201).json({ token, user: { id: userRef.id, email: value.email, name: value.name } });
  } catch (err) { console.error('Setup error:', err); res.status(500).json({ error: 'Setup failed' }); }
});

router.post('/login', async (req, res) => {
  const { error, value } = Joi.object({ email: Joi.string().email().required(), password: Joi.string().min(8).required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    const snap = await db.collection('admin_users').where('email','==',value.email.toLowerCase()).limit(1).get();
    if (snap.empty) return res.status(401).json({ error: 'Invalid email or password' });
    const userDoc = snap.docs[0];
    const user = userDoc.data();
    if (!verifyPassword(value.password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password' });
    // Check 2FA status
    if (user.totp_enabled) {
      return res.json({ requiresTwoFactor: true, adminId: userDoc.id, name: user.name });
    }

    const token = signAdminToken({ adminId: userDoc.id, email: user.email, name: user.name });
    res.json({ token, user: { id: userDoc.id, email: user.email, name: user.name }, requiresSetup: !user.totp_enabled });
  } catch (err) { console.error('Admin login error:', err); res.status(500).json({ error: 'Login failed' }); }
});

router.get('/users', requireAdminJWT, async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('admin_users').orderBy('createdAt','asc').get();
    res.json({ users: snap.docs.map(d => ({ id: d.id, email: d.data().email, name: d.data().name, createdAt: d.data().createdAt, isFounder: d.data().isFounder||false })) });
  } catch (err) { res.status(500).json({ error: 'Failed to load users' }); }
});

router.post('/invite', requireAdminJWT, async (req, res) => {
  const { error, value } = Joi.object({ name: Joi.string().min(1).max(100).required(), email: Joi.string().email().required(), password: Joi.string().min(8).required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    const existing = await db.collection('admin_users').where('email','==',value.email.toLowerCase()).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Email already registered' });
    const userRef = await db.collection('admin_users').add({ email: value.email.toLowerCase(), name: value.name, passwordHash: hashPassword(value.password), createdAt: new Date().toISOString(), invitedBy: req.adminUser.adminId });
    res.status(201).json({ user: { id: userRef.id, email: value.email, name: value.name } });
  } catch (err) { res.status(500).json({ error: 'Failed to create admin user' }); }
});

router.delete('/users/:userId', requireAdminJWT, async (req, res) => {
  try {
    const db = getDb();
    const { userId } = req.params;
    if (userId === req.adminUser.adminId) return res.status(400).json({ error: 'Cannot remove your own account' });
    const snap = await db.collection('admin_users').doc(userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    if (snap.data().isFounder) return res.status(403).json({ error: 'Cannot remove founder account' });
    await db.collection('admin_users').doc(userId).delete();
    res.json({ deleted: true });
  } catch (err) { res.status(500).json({ error: 'Failed to remove user' }); }
});

router.patch('/password', requireAdminJWT, async (req, res) => {
  const { error, value } = Joi.object({ currentPassword: Joi.string().required(), newPassword: Joi.string().min(8).required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    const snap = await db.collection('admin_users').doc(req.adminUser.adminId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    if (!verifyPassword(value.currentPassword, snap.data().passwordHash)) return res.status(401).json({ error: 'Current password incorrect' });
    await db.collection('admin_users').doc(req.adminUser.adminId).update({ passwordHash: hashPassword(value.newPassword), passwordChangedAt: new Date().toISOString() });
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to update password' }); }
});

router.get('/me', requireAdminJWT, async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('admin_users').doc(req.adminUser.adminId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const d = snap.data();
    res.json({ id: snap.id, email: d.email, name: d.name, isFounder: d.isFounder||false });
  } catch (err) { res.status(500).json({ error: 'Failed to load user' }); }
});

module.exports = router;
