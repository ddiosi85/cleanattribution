const crypto = require('crypto');
const { getDb } = require('../services/firebase');
const authenticateClient = async (req, res, next) => {
  try {
    const clientKey = req.headers['x-client-key'];
    if (!clientKey) return res.status(401).json({ error: 'Missing client key' });
    const keyHash = hashKey(clientKey);
    const db = getDb();
    const clientSnap = await db.collection('clients').where('keyHash','==',keyHash).where('status','==','active').limit(1).get();
    if (clientSnap.empty) return res.status(401).json({ error: 'Invalid or inactive client key' });
    const clientDoc = clientSnap.docs[0];
    req.client = { id: clientDoc.id, ...clientDoc.data() };
    next();
  } catch (err) { console.error('Auth error:', err); res.status(500).json({ error: 'Authentication failed' }); }
};
const authenticateAdmin = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing admin token' });
  const token = authHeader.split(' ')[1];
  if (!process.env.ADMIN_SECRET_TOKEN || token !== process.env.ADMIN_SECRET_TOKEN) return res.status(403).json({ error: 'Invalid admin token' });
  next();
};
const hashKey = (key) => crypto.createHash('sha256').update(key).digest('hex');
module.exports = { authenticateClient, authenticateAdmin, hashKey };
