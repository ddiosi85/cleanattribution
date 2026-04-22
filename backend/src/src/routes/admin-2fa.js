const express = require('express');
const router = express.Router();
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const crypto = require('crypto');
const { getDb } = require('../services/firebase');

// Generate 8 single-use backup codes
function generateBackupCodes() {
  return Array.from({ length: 8 }, () => crypto.randomBytes(4).toString('hex').toUpperCase());
}

// Hash a backup code for storage
function hashCode(code) {
  return crypto.createHash('sha256').update(code).digest('hex');
}

// POST /v1/admin-auth/2fa/setup — generate secret and QR code
router.post('/setup', async (req, res) => {
  try {
    const { adminId } = req.adminUser;
    const db = getDb();
    const snap = await db.collection('admin_users').doc(adminId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const user = snap.data();

    // Generate new secret
    const secret = speakeasy.generateSecret({
      name: `Clean Attribution HQ (${user.email})`,
      issuer: 'Clean Attribution'
    });

    // Store pending secret (not active until verified)
    await db.collection('admin_users').doc(adminId).update({
      totp_pending: secret.base32,
      totp_pending_at: new Date().toISOString()
    });

    // Generate QR code
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    res.json({ secret: secret.base32, qrCode: qrCodeUrl });
  } catch (err) {
    console.error('2FA setup error:', err);
    res.status(500).json({ error: 'Failed to setup 2FA' });
  }
});

// POST /v1/admin-auth/2fa/verify — confirm setup with first code + activate
router.post('/verify', async (req, res) => {
  try {
    const { adminId } = req.adminUser;
    const { code } = req.body;
    if (!code) return res.status(400).json({ error: 'Code required' });

    const db = getDb();
    const snap = await db.collection('admin_users').doc(adminId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const user = snap.data();

    if (!user.totp_pending) return res.status(400).json({ error: 'No pending 2FA setup' });

    // Verify the code against pending secret
    const valid = speakeasy.totp.verify({
      secret: user.totp_pending,
      encoding: 'base32',
      token: code.replace(/\s/g, ''),
      window: 2
    });

    if (!valid) return res.status(401).json({ error: 'Invalid code — please try again' });

    // Generate backup codes
    const backupCodes = generateBackupCodes();
    const hashedCodes = backupCodes.map(c => ({ code: hashCode(c), used: false }));

    // Activate 2FA
    await db.collection('admin_users').doc(adminId).update({
      totp_secret: user.totp_pending,
      totp_enabled: true,
      totp_pending: null,
      totp_pending_at: null,
      backup_codes: hashedCodes,
      totp_enabled_at: new Date().toISOString()
    });

    // Return plaintext backup codes — shown once only
    res.json({ success: true, backupCodes });
  } catch (err) {
    console.error('2FA verify error:', err);
    res.status(500).json({ error: 'Failed to verify 2FA' });
  }
});

// POST /v1/admin-auth/2fa/validate — validate code during login
router.post('/validate', async (req, res) => {
  try {
    const { adminId, email } = req.body;
    const { code } = req.body;
    if (!adminId || !code) return res.status(400).json({ error: 'adminId and code required' });

    const db = getDb();
    const snap = await db.collection('admin_users').doc(adminId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });
    const user = snap.data();

    // Try TOTP first
    const totpValid = speakeasy.totp.verify({
      secret: user.totp_secret,
      encoding: 'base32',
      token: code.replace(/\s/g, ''),
      window: 2
    });

    if (totpValid) {
      const adminAuth = require('./admin-auth'); const signAdminToken = adminAuth.signAdminToken;
      const token = signAdminToken({ adminId, email: user.email, name: user.name });
      return res.json({ success: true, token, user: { id: adminId, email: user.email, name: user.name } });
    }

    // Try backup codes
    const codeHash = hashCode(code.replace(/\s/g, '').toUpperCase());
    const backupCodes = user.backup_codes || [];
    const matchIndex = backupCodes.findIndex(b => b.code === codeHash && !b.used);

    if (matchIndex !== -1) {
      backupCodes[matchIndex].used = true;
      await db.collection('admin_users').doc(adminId).update({ backup_codes: backupCodes });
      const adminAuth = require('./admin-auth'); const signAdminToken = adminAuth.signAdminToken;
      const token = signAdminToken({ adminId, email: user.email, name: user.name });
      return res.json({ success: true, token, user: { id: adminId, email: user.email, name: user.name }, backupCodeUsed: true, remainingCodes: backupCodes.filter(b => !b.used).length });
    }

    return res.status(401).json({ error: 'Invalid code' });
  } catch (err) {
    console.error('2FA validate error:', err);
    res.status(500).json({ error: 'Validation failed' });
  }
});

// DELETE /v1/admin-auth/2fa/:userId — admin resets another user 2FA
router.delete('/:userId', async (req, res) => {
  try {
    const { adminId } = req.adminUser;
    const { userId } = req.params;
    if (userId === adminId) return res.status(400).json({ error: 'Cannot reset your own 2FA this way — use the setup flow' });

    const db = getDb();
    const snap = await db.collection('admin_users').doc(userId).get();
    if (!snap.exists) return res.status(404).json({ error: 'User not found' });

    await db.collection('admin_users').doc(userId).update({
      totp_secret: null,
      totp_enabled: false,
      totp_pending: null,
      backup_codes: [],
      totp_reset_at: new Date().toISOString(),
      totp_reset_by: adminId
    });

    res.json({ reset: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to reset 2FA' });
  }
});

module.exports = router;
