const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getDb } = require('../services/firebase');
const Joi = require('joi');

const JWT_SECRET = process.env.JWT_SECRET || 'change-me';

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 30*24*60*60*1000 })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(header+'.'+body).digest('base64url');
  return header+'.'+body+'.'+sig;
}

function verifyToken(token) {
  try {
    const [header, body, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(header+'.'+body).digest('base64url');
    if (sig !== expected) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (payload.exp < Date.now()) return null;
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

const requireAuth = async (req, res, next) => {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  const payload = verifyToken(auth.split(' ')[1]);
  if (!payload) return res.status(401).json({ error: 'Invalid or expired token' });
  req.user = payload;
  next();
};

router.post('/login', async (req, res) => {
  const { error, value } = Joi.object({ email: Joi.string().email().required(), password: Joi.string().min(8).required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    const snap = await db.collection('user_index').where('email','==',value.email.toLowerCase()).limit(1).get();
    if (snap.empty) return res.status(401).json({ error: 'Invalid email or password' });
    const userDoc = snap.docs[0];
    const user = userDoc.data();
    if (!verifyPassword(value.password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password' });
    const token = signToken({ userId: userDoc.id, clientId: user.clientId, email: user.email, name: user.name });
    res.json({ token, user: { id: userDoc.id, email: user.email, name: user.name, clientId: user.clientId } });
  } catch (err) { console.error('Login error:', err); res.status(500).json({ error: 'Login failed' }); }
});

router.post('/invite', requireAuth, async (req, res) => {
  const { error, value } = Joi.object({ email: Joi.string().email().required(), name: Joi.string().min(1).max(100).required(), password: Joi.string().min(8).required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    const existing = await db.collection('user_index').where('email','==',value.email.toLowerCase()).limit(1).get();
    if (!existing.empty) return res.status(409).json({ error: 'Email already registered' });
    const now = new Date().toISOString();
    const userRef = await db.collection('user_index').add({ email: value.email.toLowerCase(), name: value.name, passwordHash: hashPassword(value.password), clientId: req.user.clientId, createdAt: now, invitedBy: req.user.userId });
    await db.collection('clients').doc(req.user.clientId).collection('users').doc(userRef.id).set({ email: value.email.toLowerCase(), name: value.name, createdAt: now, invitedBy: req.user.userId });
    res.status(201).json({ user: { id: userRef.id, email: value.email, name: value.name } });
  } catch (err) { res.status(500).json({ error: 'Failed to create user' }); }
});

router.get('/users', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('clients').doc(req.user.clientId).collection('users').orderBy('createdAt','asc').get();
    res.json({ users: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
  } catch (err) { res.status(500).json({ error: 'Failed to load users' }); }
});

router.delete('/users/:userId', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const { userId } = req.params;
    if (userId === req.user.userId) return res.status(400).json({ error: 'Cannot remove your own account' });
    const snap = await db.collection('user_index').doc(userId).get();
    if (!snap.exists || snap.data().clientId !== req.user.clientId) return res.status(404).json({ error: 'User not found' });
    await db.collection('user_index').doc(userId).delete();
    await db.collection('clients').doc(req.user.clientId).collection('users').doc(userId).delete();
    res.json({ deleted: true });
  } catch (err) { res.status(500).json({ error: 'Failed to remove user' }); }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('user_index').doc(req.user.userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const data = snap.data();
    res.json({ id: snap.id, email: data.email, name: data.name, clientId: data.clientId });
  } catch (err) { res.status(500).json({ error: 'Failed to load user' }); }
});

router.patch('/password', requireAuth, async (req, res) => {
  const { error, value } = Joi.object({ currentPassword: Joi.string().required(), newPassword: Joi.string().min(8).required() }).validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });
  try {
    const db = getDb();
    const snap = await db.collection('user_index').doc(req.user.userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    if (!verifyPassword(value.currentPassword, snap.data().passwordHash)) return res.status(401).json({ error: 'Current password incorrect' });
    await db.collection('user_index').doc(req.user.userId).update({ passwordHash: hashPassword(value.newPassword), passwordChangedAt: new Date().toISOString() });
    res.json({ updated: true });
  } catch (err) { res.status(500).json({ error: 'Failed to update password' }); }
});

router.requireAuth = requireAuth;
router.signToken = signToken;
module.exports = router;
