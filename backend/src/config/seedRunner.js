require('dotenv').config();
const { connectDB, disconnectDB } = require('./db');
const { seedDatabase } = require('./seed');

(async () => {
  try {
    await connectDB();
    await seedDatabase({ force: true });
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('[SeedRunner] Error:', err);
    process.exit(1);
  }
})();
