// One tiny data layer used by the whole API.
// MongoDB when MONGO_URI connects; otherwise a JSON file (backend/data/store.json), so the admin
// dashboard, feedback and history work even without a database.
// Collections: scans, feedback, reports, users.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');
const { dbReady } = require('./db');

const FILE = process.env.STORE_FILE || (process.env.VERCEL ? '/tmp/store.json' : path.join(__dirname, '..', 'data', 'store.json'));
const CAP = 5000;
let mem = { scans: [], feedback: [], reports: [], users: [] };
try { if (fs.existsSync(FILE)) mem = { ...mem, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) }; } catch (e) { console.log('[store] could not read store file:', e.message); }

let timer;
function save() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(`${FILE}.tmp`, JSON.stringify(mem)); fs.renameSync(`${FILE}.tmp`, FILE); }
    catch (e) { console.log('[store] could not save:', e.message); }
  }, 400);
}

const models = {};
const M = (col) => models[col] || (models[col] = mongoose.models[col] || mongoose.model(col, new mongoose.Schema({}, { strict: false, minimize: false }), col));
const norm = (d) => { if (!d) return null; const o = d.toObject ? d.toObject() : { ...d }; if (o._id) { o.id = String(o._id); delete o._id; } delete o.__v; return o; };
const match = (d, where) => Object.entries(where || {}).every(([k, v]) => d[k] === v);
const mode = () => (dbReady() ? 'mongodb' : 'file');

async function insert(col, doc) {
  const rec = { ...doc, createdAt: new Date().toISOString() };
  if (mode() === 'mongodb') return norm(await M(col).create(rec));
  rec.id = crypto.randomUUID();
  mem[col].unshift(rec);
  if (mem[col].length > CAP) mem[col].length = CAP;
  save();
  return rec;
}

async function list(col, { where = {}, limit = 100 } = {}) {
  if (mode() === 'mongodb') return (await M(col).find(where).sort({ createdAt: -1 }).limit(limit).lean()).map(norm);
  return mem[col].filter((d) => match(d, where)).slice(0, limit);
}

async function count(col, where = {}) {
  if (mode() === 'mongodb') return M(col).countDocuments(where);
  return mem[col].filter((d) => match(d, where)).length;
}

async function update(col, id, patch) {
  try {
    if (mode() === 'mongodb') return norm(await M(col).findByIdAndUpdate(id, { $set: patch }, { new: true }).lean());
  } catch { return null; }
  const d = mem[col].find((x) => x.id === id);
  if (!d) return null;
  Object.assign(d, patch); save();
  return d;
}

async function remove(col, id) {
  try {
    if (mode() === 'mongodb') return !!(await M(col).findByIdAndDelete(id));
  } catch { return false; }
  const i = mem[col].findIndex((x) => x.id === id);
  if (i < 0) return false;
  mem[col].splice(i, 1); save();
  return true;
}

// Create the record, or update the existing one that matches `where`. fn(existing|null) returns the fields to write.
async function upsert(col, where, fn) {
  const [existing] = await list(col, { where, limit: 1 });
  if (existing) return update(col, existing.id, fn(existing));
  return insert(col, { ...where, ...fn(null) });
}

module.exports = { insert, list, count, update, remove, upsert, mode };
