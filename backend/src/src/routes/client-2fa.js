const express = require('express');
const router = express.Router();
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { getDb } = require('../services/firebase');

function generateBackupCodes() {
  return Array.from({ length: 8 }, () => crypto.randomBytes(4).toString('hex').toUpperCase());
}
function hashCode(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

// POST /v1/auth/2fa/setup
router.post('/setup', async (req, res) => {
  try {
    const { userId, email } = req.user;
    const db = getDb();
    const snap = await db.collection('user_index').doc(userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });

    const secret = speakeasy.generateSecret({
      name: `Clean Attribution (${email})`,
      issuer: 'Clean Attribution'
    });

    await db.collection('user_index').doc(userId).update({
      totp_pending: secret.base32,
      totp_pending_at: new Date().toISOString()
    });

    const qrCode = await QRCode.toDataURL(secret.otpauth_url);
    res.json({ secret: secret.base32, qrCode });
  } catch (err) {
    res.status(500).json({ error: 'Failed to setup 2FA' });
  }
});

// POST /v1/auth/2fa/verify
router.post('/verify', async (req, res) => {
  try {
    const { userId } = req.user;
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Code required' });

    const db = getDb();
    const snap = await db.collection('user_index').doc(userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const user = snap.data();
    if (!user.totp_pending) return res.status(400).json({ error: 'No pending 2FA setup' });

    const valid = speakeasy.totp.verify({
      secret: user.totp_pending,
      encoding: 'base32',
      token: code.replace(/\s/g, ''),
      window: 2
    });

    if (!valid) return res.status(401).json({ error: 'Invalid code — please try again' });

    const backupCodes = generateBackupCodes();
    const hashedCodes = backupCodes.map(c => ({ code: hashCode(c), used: false }));

    await db.collection('user_index').doc(userId).update({
      totp_secret: user.totp_pending,
      totp_enabled: true,
      totp_pending: null,
      totp_pending_at: null,
      backup_codes: hashedCodes,
      totp_enabled_at: new Date().toISOString()
    });

    res.json({ success: true, backupCodes });
  } catch (err) {
    res.status(500).json({ error: 'Failed to verify 2FA' });
  }
});

// POST /v1/auth/2fa/validate
router.post('/validate', async (req, res) => {
  try {
    const { userId, code } = req.body;
    if (!userId || !code) return res.status(400).json({ error: 'userId and code required' });

    const db = getDb();
    const snap = await db.collection('user_index').doc(userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const user = snap.data();

    const totpValid = speakeasy.totp.verify({
      secret: user.totp_secret,
      encoding: 'base32',
      token: code.replace(/\s/g, ''),
      window: 2
    });

    const authRoutes = require('./auth');
    const signToken = authRoutes.signToken;

    if (totpValid) {
      const token = signToken({ userId, clientId: user.clientId, email: user.email, name: user.name });
      return res.json({ success: true, token, user: { id: userId, email: user.email, name: user.name, clientId: user.clientId } });
    }

    const codeHash = hashCode(code.replace(/\s/g, '').toUpperCase());
    const backupCodes = user.backup_codes || [];
    const matchIndex = backupCodes.findIndex(b => b.code === codeHash && !b.used);

    if (matchIndex !== -1) {
      backupCodes[matchIndex].used = true;
      await db.collection('user_index').doc(userId).update({ backup_codes: backupCodes });
      const token = signToken({ userId, clientId: user.clientId, email: user.email, name: user.name });
      return res.json({ success: true, token, user: { id: userId, email: user.email, name: user.name, clientId: user.clientId }, backupCodeUsed: true, remainingCodes: backupCodes.filter(b => !b.used).length });
    }

    return res.status(401).json({ error: 'Invalid code' });
  } catch (err) {
    res.status(500).json({ error: 'Validation failed' });
  }
});

// DELETE /v1/auth/2fa/:userId — admin resets a client user 2FA (called from admin routes)
router.delete('/:userId', async (req, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('user_index').doc(req.params.userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });

    await db.collection('user_index').doc(req.params.userId).update({
      totp_secret: null,
      totp_enabled: false,
      totp_pending: null,
      backup_codes: [],
      totp_reset_at: new Date().toISOString()
    });

    res.json({ reset: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reset 2FA' });
  }
});

module.exports = router;
