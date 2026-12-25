const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe, listAgents, listUsers } = require('../controllers/auth.controller');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters.'),
    body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address.'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long.'),
    body('role').optional().isIn(['Admin', 'Cashier', 'Agent']).withMessage('Role must be Admin, Cashier, or Agent.'),
  ],
  handleValidation,
  register
);

router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Please provide a valid email address.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  handleValidation,
  login
);

router.get('/me', protect, getMe);
router.get('/agents', protect, authorize('Admin', 'Cashier'), listAgents);
router.get('/users', protect, authorize('Admin'), listUsers);

module.exports = router;
