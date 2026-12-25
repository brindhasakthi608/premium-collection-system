const express = require('express');
const { body } = require('express-validator');
const { listDueDates, sendReminder, sendBulkReminders } = require('../controllers/dueDate.controller');
const { protect } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();
router.use(protect);

router.get('/', listDueDates);

router.post(
  '/remind',
  [body('channel').optional().isIn(['Email', 'SMS']).withMessage('Channel must be Email or SMS.')],
  handleValidation,
  sendReminder
);

router.post(
  '/remind-bulk',
  [
    body('installmentIds').isArray({ min: 1 }).withMessage('Select at least one installment.'),
    body('channel').optional().isIn(['Email', 'SMS']).withMessage('Channel must be Email or SMS.'),
  ],
  handleValidation,
  sendBulkReminders
);

module.exports = router;
