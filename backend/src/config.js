require('dotenv').config();

const list = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);

module.exports = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || '',
  mlApiUrl: (process.env.ML_API_URL || 'http://127.0.0.1:8000').replace(/\/$/, ''),
  safeBrowsingKey: process.env.GOOGLE_SAFE_BROWSING_KEY || '',
  virusTotalKey: process.env.VIRUSTOTAL_API_KEY || '',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  firebaseProjectId: process.env.FIREBASE_PROJECT_ID || 'webshield--ai--2026', // public id of the Firebase project; env var overrides
  authSecret: process.env.AUTH_SECRET || '',
  adminEmail: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD || '',
  corsOrigins: list(process.env.CORS_ORIGINS).map((o) => o.replace(/\/$/, ''))
};