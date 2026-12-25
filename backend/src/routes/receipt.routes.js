const express = require('express');
const { listReceipts, getReceiptById } = require('../controllers/receipt.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', listReceipts);
router.get('/:id', getReceiptById);

module.exports = router;
