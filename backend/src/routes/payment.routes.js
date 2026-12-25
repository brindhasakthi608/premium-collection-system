const express = require('express');
const { body } = require('express-validator');
const {
  listPayments,
  createPayment,
  createBulkPayments,
  voidPayment,
} = require('../controllers/payment.controller');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(protect);

router.get('/', listPayments);

router.post(
  '/',
  authorize('Admin', 'Cashier'),
  [
    body('policyHolderId').isMongoId().withMessage('Please select a valid policy holder.'),
    body('paymentMethod')
      .isIn(['Cash', 'UPI', 'Card', 'Net Banking', 'Bank Transfer', 'Cheque'])
      .withMessage('Select a valid payment method.'),
    body('baseAmount').optional().isFloat({ min: 1 }).withMessage('Base amount must be greater than 0.'),
    body('lateFee').optional().isFloat({ min: 0 }).withMessage('Late fee cannot be negative.'),
  ],
  handleValidation,
  createPayment
);

router.post(
  '/bulk',
  authorize('Admin', 'Cashier'),
  [body('entries').isArray({ min: 1 }).withMessage('Provide at least one payment entry.')],
  handleValidation,
  createBulkPayments
);

router.patch(
  '/:id/void',
  authorize('Admin'),
  [body('status').optional().isIn(['Voided', 'Refunded']).withMessage('Status must be Voided or Refunded.')],
  handleValidation,
  voidPayment
);

module.exports = router;
