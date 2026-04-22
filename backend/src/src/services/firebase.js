const admin = require('firebase-admin');
let db;
const initFirebase = () => {
  if (admin.apps.length > 0) return;
  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId: process.env.GCP_PROJECT_ID });
  db = admin.firestore();
  db.settings({ ignoreUndefinedProperties: true });
  console.log('Firebase initialized');
};
const getDb = () => { if (!db) throw new Error('Firebase not initialized'); return db; };
module.exports = { initFirebase, getDb };
