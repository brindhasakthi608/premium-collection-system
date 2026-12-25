const express = require('express');
const {
  getCollectionReport,
  getDueReport,
  getReconciliationReport,
} = require('../controllers/report.controller');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/collection', getCollectionReport);
router.get('/due', getDueReport);
router.get('/reconciliation', authorize('Admin', 'Cashier'), getReconciliationReport);

module.exports = router;
