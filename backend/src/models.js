const mongoose = require('mongoose');

const ScanLog = mongoose.model('ScanLog', new mongoose.Schema({
  url: String,
  domain: { type: String, index: true },
  score: Number,
  level: String,          // low | medium | high
  verdict: String,
  mlStatus: String,
  mlProbability: Number,
  topFactors: [String],
  createdAt: { type: Date, default: Date.now, index: true }
}));

const ScamReport = mongoose.model('ScamReport', new mongoose.Schema({
  url: { type: String, required: true, trim: true },
  domain: { type: String, required: true, lowercase: true, index: true },
  category: { type: String, required: true },   // phishing | fake_store | investment | job | malware | other
  description: { type: String, default: '', maxlength: 2000 },
  proofUrl: { type: String, default: null },
  targetedBrand: { type: String, default: null },
  severity: { type: String, default: 'high' },
  verified: { type: Boolean, default: false },  // only verified reports affect risk scores
  createdAt: { type: Date, default: Date.now }
}));

const Feedback = mongoose.model('Feedback', new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 200 },
  message: { type: String, required: true, maxlength: 2000 },
  reviewed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
}));

module.exports = { ScanLog, ScamReport, Feedback };
