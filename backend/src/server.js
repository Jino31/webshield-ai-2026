const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const { connectDb } = require('./db');

const app = express();
app.set('trust proxy', 1); // correct client IPs behind Render/Railway proxies (for rate limiting)

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));
app.use(cors(config.corsOrigins.length ? { origin: config.corsOrigins } : {}));
app.use(express.json({ limit: '100kb' }));

// Serverless (Vercel) cold start: make sure the database connection attempt has finished before handling a request
const ready = connectDb();
app.use(async (req, res, next) => { await ready; next(); });

app.get('/api', (req, res) => res.json({ name: 'WebShield AI API', status: 'ok', storage: require('./store').mode() }));
app.get('/healthz', (req, res) => res.send('ok'));

app.use('/api', require('./routes/public'));
app.use('/api', require('./routes/assistant'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/auth'));

app.use('/api', (req, res) => res.status(404).json({ success: false, error: 'Not found' }));

// Outside Vercel, the same server also serves the built website (npm run build, then npm start)
const DIST = path.join(__dirname, '..', '..', 'frontend', 'dist');
if (!process.env.VERCEL && fs.existsSync(path.join(DIST, 'index.html'))) {
  app.use(express.static(DIST));
  app.get(/^(?!\/api\/).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')));
}

// Central error handler (Express 5 forwards errors from async routes here automatically)
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') {
    return res.status(400).json({ success: false, error: 'Invalid request body.' });
  }
  if (err.status === 400) return res.status(400).json({ success: false, error: err.message });
  console.error('[error]', err);
  res.status(500).json({ success: false, error: 'Something went wrong. Please try again.' });
});

process.on('unhandledRejection', (e) => console.error('[unhandledRejection]', e));

if (!process.env.VERCEL) {
  ready.then(() => {
    app.listen(config.port, () => console.log(`[api] WebShield AI API running on http://localhost:${config.port}`));
  });
}

module.exports = app;
