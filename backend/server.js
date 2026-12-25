require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const { connectDB, disconnectDB } = require('./src/config/db');
const { seedDatabase } = require('./src/config/seed');
const { notFound, errorHandler } = require('./src/middleware/errorHandler');

const authRoutes = require('./src/routes/auth.routes');
const dashboardRoutes = require('./src/routes/dashboard.routes');
const policyHolderRoutes = require('./src/routes/policyHolder.routes');
const paymentRoutes = require('./src/routes/payment.routes');
const installmentRoutes = require('./src/routes/installment.routes');
const dueDateRoutes = require('./src/routes/dueDate.routes');
const receiptRoutes = require('./src/routes/receipt.routes');
const reconciliationRoutes = require('./src/routes/reconciliation.routes');
const reportRoutes = require('./src/routes/report.routes');
const notificationRoutes = require('./src/routes/notification.routes');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    service: 'Premium Collection System API (WD-LIC-003)',
    timestamp: new Date().toISOString(),
  });
});

// Mount REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/policy-holders', policyHolderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/installments', installmentRoutes);
app.use('/api/due-dates', dueDateRoutes);
app.use('/api/receipts', receiptRoutes);
app.use('/api/reconciliations', reconciliationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/notifications', notificationRoutes);

// Serve React frontend
const path = require('path');
const dist = path.join(__dirname, '../frontend/dist');
app.use(express.static(dist));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
  res.sendFile(path.join(dist, 'index.html'));
});

// Error Handling
app.use(notFound);
app.use(errorHandler);

let server;

async function start() {
  try {
    const dbInfo = await connectDB();
    await seedDatabase({ force: false });

    server = app.listen(PORT, () => {
      console.log('======================================================');
      console.log('  ShieldLife Premium Collection System (WD-LIC-003)');
      console.log(`  API running at: http://localhost:${PORT}/api`);
      console.log(`  Database mode:  ${dbInfo.mode}`);
      console.log('======================================================');
    });
  } catch (err) {
    console.error('[Server] Startup failed:', err);
    process.exit(1);
  }
}

async function shutdown() {
  console.log('\n[Server] Shutting down gracefully...');
  if (server) {
    server.close();
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start();
