const Notification = require('../models/Notification');

async function listNotifications(req, res, next) {
  try {
    const filter = req.user.role === 'Agent' ? { sentBy: req.user._id } : {};
    const notifications = await Notification.find(filter)
      .populate('sentBy', 'name role')
      .sort({ sentAt: -1 })
      .limit(50);

    res.json({
      success: true,
      count: notifications.length,
      data: notifications,
    });
  } catch (err) {
    next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const notif = await Notification.findByIdAndUpdate(
      req.params.id,
      { status: 'Read' },
      { new: true }
    );
    if (!notif) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }
    res.json({ success: true, data: notif });
  } catch (err) {
    next(err);
  }
}

module.exports = { listNotifications, markAsRead };
