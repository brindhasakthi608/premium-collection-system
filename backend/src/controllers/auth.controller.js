const User = require('../models/User');
const { signToken } = require('../middleware/auth');

async function register(req, res, next) {
  try {
    const { name, email, password, role, phone, branch } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const prefix = role === 'Admin' ? 'EMP-ADM' : role === 'Cashier' ? 'EMP-CSH' : 'AGT-LIC';
    const employeeId = `${prefix}-${Math.floor(100 + Math.random() * 900)}`;

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: role || 'Agent',
      employeeId,
      phone: phone ? phone.trim() : '',
      branch: branch ? branch.trim() : 'Mumbai Central Branch (042)',
    });

    const token = signToken(user);
    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Contact an administrator.',
      });
    }

    const token = signToken(user);
    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user: user.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res) {
  res.json({
    success: true,
    user: req.user.toSafeJSON(),
  });
}

async function listAgents(req, res, next) {
  try {
    const agents = await User.find({ role: 'Agent', isActive: true })
      .select('name email employeeId branch phone')
      .sort({ name: 1 });
    res.json({ success: true, data: agents });
  } catch (err) {
    next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await User.find({})
      .select('name email role employeeId branch phone isActive createdAt')
      .sort({ role: 1, name: 1 });
    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, getMe, listAgents, listUsers };
