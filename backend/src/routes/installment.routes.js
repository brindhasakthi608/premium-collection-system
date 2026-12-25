const express = require('express');
const { listInstallments, getPendingForPolicy } = require('../controllers/installment.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', listInstallments);
router.get('/policy/:policyHolderId/pending', getPendingForPolicy);

module.exports = router;
