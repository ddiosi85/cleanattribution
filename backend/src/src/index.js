require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const { initFirebase } = require('./services/firebase');
const eventRoutes = require('./routes/events');
const clientRoutes = require('./routes/clients');
const adminRoutes = require('./routes/admin');
const reportRoutes = require('./routes/reports');
const applyRoutes = require('./routes/apply');
const authRoutes = require('./routes/auth');
const billingRoutes = require('./routes/billing');
const adminAuthRoutes = require('./routes/admin-auth');
const admin2faRoutes = require('./routes/admin-2fa');
const client2faRoutes = require('./routes/client-2fa');
const { authenticateClient } = require('./middleware/auth');
const scriptRoutes = require('./routes/script');
const sessionRoutes = require('./routes/session');

const app = express();
const PORT = process.env.PORT || 8080;

initFirebase();
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '10kb' }));

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',')
  : ['https://hq.cleanattribution.com','https://app.cleanattribution.com'];

// Script endpoint - public, open CORS
app.use('/v1/script', cors({ origin: '*' }), scriptRoutes);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    callback(new Error('Not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Key']
}));

const webhookLimiter = rateLimit({ windowMs: 60*1000, max: 300, standardHeaders: true, legacyHeaders: false });
const apiLimiter = rateLimit({ windowMs: 15*60*1000, max: 100, standardHeaders: true, legacyHeaders: false });
const applyLimiter = rateLimit({ windowMs: 60*60*1000, max: 10, standardHeaders: true, legacyHeaders: false });
const authLimiter = rateLimit({ windowMs: 15*60*1000, max: 20, standardHeaders: true, legacyHeaders: false });

app.post('/v1/session/init', webhookLimiter, sessionRoutes);
app.post('/v1/event', webhookLimiter, eventRoutes);
app.post('/v1/apply', applyLimiter, applyRoutes);
// 2FA validate must be registered BEFORE auth routes
app.post('/v1/admin-auth/2fa/validate', authLimiter, (req, res, next) => {
  req.url = '/validate';
  admin2faRoutes(req, res, next);
});
app.post('/v1/auth/2fa/validate', authLimiter, (req, res, next) => { req.url = '/validate'; client2faRoutes(req, res, next); });
// Authenticated 2FA routes (setup, verify, reset)
app.post('/v1/admin-auth/2fa/setup', authLimiter, adminAuthRoutes.requireAdminJWT, (req, res, next) => { req.url = '/setup'; admin2faRoutes(req, res, next); });
app.post('/v1/admin-auth/2fa/verify', authLimiter, adminAuthRoutes.requireAdminJWT, (req, res, next) => { req.url = '/verify'; admin2faRoutes(req, res, next); });
app.delete('/v1/admin-auth/2fa/:userId', authLimiter, adminAuthRoutes.requireAdminJWT, (req, res, next) => { req.url = '/' + req.params.userId; admin2faRoutes(req, res, next); });
app.post('/v1/auth/2fa/setup', authLimiter, authRoutes.requireAuth, (req, res, next) => { req.url = '/setup'; client2faRoutes(req, res, next); });
app.post('/v1/auth/2fa/verify', authLimiter, authRoutes.requireAuth, (req, res, next) => { req.url = '/verify'; client2faRoutes(req, res, next); });
app.delete('/v1/auth/2fa/:userId', authLimiter, authRoutes.requireAuth, (req, res, next) => { req.url = '/' + req.params.userId; client2faRoutes(req, res, next); });
// Admin auth routes
app.use('/v1/admin-auth', authLimiter, adminAuthRoutes);
// Client auth routes — AFTER 2fa validate
app.use('/v1/auth', authLimiter, authRoutes);
app.use('/v1/client', apiLimiter, authRoutes.requireAuth, clientRoutes);
app.use('/v1/billing', apiLimiter, authRoutes.requireAuth, billingRoutes);
app.use('/v1/admin', apiLimiter, adminAuthRoutes.requireAdminJWT, adminRoutes);
app.use('/v1/reports', apiLimiter, authRoutes.requireAuth, reportRoutes);

app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Clean Attribution backend running on port ${PORT}`);
});

module.exports = app;
