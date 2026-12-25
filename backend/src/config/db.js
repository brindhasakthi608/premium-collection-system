const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let memoryServer = null;

async function connectDB() {
  const uri = process.env.MONGO_URI && process.env.MONGO_URI.trim();

  if (uri) {
    console.log('[DB] Connecting to MongoDB via MONGO_URI...');
    await mongoose.connect(uri);
    console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}`);
    return { mode: 'external', uri };
  }

  console.log('[DB] MONGO_URI not set — starting mongodb-memory-server...');
  memoryServer = await MongoMemoryServer.create({
    instance: {
      dbName: 'pcs_lic_003',
    },
  });
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  console.log('[DB] Connected to in-memory MongoDB (no local install required)');
  return { mode: 'memory', uri: memUri };
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
