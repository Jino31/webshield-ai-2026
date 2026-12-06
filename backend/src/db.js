const mongoose = require('mongoose');
const { mongoUri } = require('./config');

// Don't queue queries for 10s when the DB is down — fail fast instead.
mongoose.set('bufferCommands', false);

async function connectDb() {
  if (!mongoUri) {
    console.log('[db] MONGO_URI not set — using the built-in file store (data/store.json) for feedback, history and admin.');
    return;
  }
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log('[db] Connected to MongoDB');
  } catch (err) {
    console.log('[db] MongoDB connection failed:', err.message, '— continuing without a database.');
  }
}

const dbReady = () => mongoose.connection.readyState === 1;

module.exports = { connectDb, dbReady };
