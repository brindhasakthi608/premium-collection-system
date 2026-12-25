const express = require('express');
const { listNotifications, markAsRead } = require('../controllers/notification.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', listNotifications);
router.patch('/:id/read', markAsRead);

module.exports = router;
