const express = require('express');
const { body } = require('express-validator');
const {
  listReconciliations,
  runAutoReconciliation,
  createManualReconciliation,
  resolveDiscrepancy,
} = require('../controllers/reconciliation.controller');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
router.use(protect);
router.use(authorize('Admin', 'Cashier'));

router.get('/', listReconciliations);
router.post('/run', runAutoReconciliation);

router.post(
  '/manual',
  [body('bankAmount').isFloat({ min: 0 }).withMessage('Bank amount must be 0 or greater.')],
  handleValidation,
  createManualReconciliation
);

router.patch('/:id/resolve', resolveDiscrepancy);

module.exports = router;
