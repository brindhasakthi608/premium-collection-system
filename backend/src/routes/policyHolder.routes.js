const express = require('express');
const { body } = require('express-validator');
const {
  listPolicyHolders,
  getPolicyHolder,
  createPolicyHolder,
  updatePolicyHolder,
  deletePolicyHolder,
} = require('../controllers/policyHolder.controller');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

const policyValidators = [
  body('fullName').trim().isLength({ min: 2 }).withMessage('Policy holder full name is required.'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email address is required.'),
  body('phone').trim().isLength({ min: 7 }).withMessage('Valid phone number is required.'),
  body('planName').trim().notEmpty().withMessage('Plan name is required.'),
  body('planType')
    .isIn(['Endowment', 'Whole Life', 'Money Back', 'Term Plan', 'Pension Plan', 'Child Plan', 'ULIP'])
    .withMessage('Select a valid insurance plan type.'),
  body('sumAssured').isFloat({ min: 10000 }).withMessage('Sum assured must be at least 10,000.'),
  body('premiumAmount').isFloat({ min: 100 }).withMessage('Premium amount must be at least 100.'),
  body('paymentFrequency')
    .isIn(['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'])
    .withMessage('Select a valid payment frequency.'),
];

router.use(protect);

router.get('/', listPolicyHolders);
router.get('/:id', getPolicyHolder);
router.post('/', authorize('Admin', 'Agent'), policyValidators, handleValidation, createPolicyHolder);
router.put('/:id', authorize('Admin', 'Agent'), updatePolicyHolder);
router.delete('/:id', authorize('Admin'), deletePolicyHolder);

module.exports = router;
