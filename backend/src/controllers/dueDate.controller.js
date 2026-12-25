const Installment = require('../models/Installment');
const PolicyHolder = require('../models/PolicyHolder');
const Notification = require('../models/Notification');
const { computeInstallmentStatus, calculateLateFee, formatINR } = require('../utils/helpers');

async function listDueDates(req, res, next) {
  try {
    const { bucket = 'all', search } = req.query;
    const policyFilter = req.user.role === 'Agent' ? { assignedAgent: req.user._id } : {};

    if (search && search.trim()) {
      const q = search.trim();
      policyFilter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { policyNumber: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }

    const policies = await PolicyHolder.find(policyFilter).populate(
      'assignedAgent',
      'name email employeeId'
    );
    const policyMap = new Map(policies.map((p) => [String(p._id), p]));
    const policyIds = policies.map((p) => p._id);

    const unpaid = await Installment.find({
      policyHolder: { $in: policyIds },
      status: { $ne: 'Paid' },
    }).sort({ dueDate: 1 });

    // Pick earliest unpaid installment per policy for clean Due Dates management
    const earliestMap = new Map();
    for (const inst of unpaid) {
      const key = String(inst.policyHolder);
      if (!earliestMap.has(key)) earliestMap.set(key, inst);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let items = [];
    for (const [policyId, inst] of earliestMap.entries()) {
      const policy = policyMap.get(policyId);
      if (!policy) continue;

      const due = new Date(inst.dueDate);
      due.setHours(0, 0, 0, 0);
      const graceEnd = new Date(inst.graceEndDate);
      graceEnd.setHours(0, 0, 0, 0);

      const daysUntilDue = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const daysUntilGraceEnd = Math.ceil((graceEnd.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const status = computeInstallmentStatus(due, policy.gracePeriodDays, false, today);
      const lateFee = calculateLateFee(inst.amountDue, due, today);

      items.push({
        installmentId: inst._id,
        installmentNumber: inst.installmentNumber,
        policyHolderId: policy._id,
        policyNumber: policy.policyNumber,
        fullName: policy.fullName,
        email: policy.email,
        phone: policy.phone,
        planName: policy.planName,
        planType: policy.planType,
        paymentFrequency: policy.paymentFrequency,
        assignedAgent: policy.assignedAgent,
        dueDate: inst.dueDate,
        graceEndDate: inst.graceEndDate,
        gracePeriodDays: policy.gracePeriodDays,
        daysUntilDue,
        daysUntilGraceEnd,
        amountDue: inst.amountDue,
        lateFee,
        totalPayable: inst.amountDue + lateFee,
        status,
        reminderCount: inst.reminderCount || 0,
        lastReminderAt: inst.lastReminderAt,
      });
    }

    const summary = {
      totalDue: items.length,
      dueThisWeek: items.filter((i) => i.daysUntilDue >= 0 && i.daysUntilDue <= 7).length,
      gracePeriod: items.filter((i) => i.status === 'Grace Period').length,
      overdue: items.filter((i) => i.status === 'Overdue').length,
      upcoming: items.filter((i) => i.daysUntilDue > 7).length,
      totalAmountDue: items.reduce((s, i) => s + i.totalPayable, 0),
    };

    if (bucket === 'week') {
      items = items.filter((i) => i.daysUntilDue >= 0 && i.daysUntilDue <= 7);
    } else if (bucket === 'grace') {
      items = items.filter((i) => i.status === 'Grace Period');
    } else if (bucket === 'overdue') {
      items = items.filter((i) => i.status === 'Overdue');
    } else if (bucket === 'upcoming') {
      items = items.filter((i) => i.daysUntilDue > 7);
    }

    res.json({ success: true, summary, data: items });
  } catch (err) {
    next(err);
  }
}

async function sendReminder(req, res, next) {
  try {
    const { installmentId, policyHolderId, channel = 'Email', customMessage } = req.body;

    let policy = null;
    let installment = null;

    if (installmentId) {
      installment = await Installment.findById(installmentId).populate('policyHolder');
      if (installment) policy = installment.policyHolder;
    } else if (policyHolderId) {
      policy = await PolicyHolder.findById(policyHolderId);
      if (policy) {
        installment = await Installment.findOne({
          policyHolder: policy._id,
          status: { $ne: 'Paid' },
        }).sort({ dueDate: 1 });
      }
    }

    if (!policy) {
      return res.status(404).json({ success: false, message: 'Policy holder not found.' });
    }

    if (req.user.role === 'Agent' && String(policy.assignedAgent) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only send reminders for your assigned policy holders.',
      });
    }

    const dueDateStr = installment
      ? new Date(installment.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : new Date(policy.nextDueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const status = installment
      ? computeInstallmentStatus(installment.dueDate, policy.gracePeriodDays, false)
      : policy.status;
    const lateFee = installment ? calculateLateFee(installment.amountDue, installment.dueDate) : 0;
    const totalPayable = (installment ? installment.amountDue : policy.premiumAmount) + lateFee;

    const category =
      status === 'Overdue' || status === 'Lapsed'
        ? 'Overdue Notice'
        : status === 'Grace Period'
        ? 'Grace Period Alert'
        : 'Due Reminder';

    const subject =
      category === 'Overdue Notice'
        ? `Urgent: Overdue Premium Notice — ${policy.policyNumber}`
        : category === 'Grace Period Alert'
        ? `Grace Period Reminder — Policy ${policy.policyNumber}`
        : `Upcoming Premium Reminder — Policy ${policy.policyNumber}`;

    const message =
      customMessage && customMessage.trim()
        ? customMessage.trim()
        : `Dear ${policy.fullName}, this is a friendly reminder that your ${policy.paymentFrequency.toLowerCase()} premium of ${formatINR(totalPayable)}${lateFee > 0 ? ` (includes ${formatINR(lateFee)} late fee)` : ''} for ${policy.planName} (Policy #${policy.policyNumber}) was/is due on ${dueDateStr}. Grace period: ${policy.gracePeriodDays} days. Please remit payment to keep your insurance protection uninterrupted.`;

    const notification = await Notification.create({
      policyHolder: policy._id,
      policyNumber: policy.policyNumber,
      installment: installment ? installment._id : null,
      channel: channel === 'SMS' ? 'SMS' : 'Email',
      category,
      recipientName: policy.fullName,
      recipientContact: channel === 'SMS' ? policy.phone : policy.email,
      subject,
      message,
      status: 'Sent (Simulated)',
      sentBy: req.user._id,
      sentAt: new Date(),
    });

    if (installment) {
      installment.reminderCount = (installment.reminderCount || 0) + 1;
      installment.lastReminderAt = new Date();
      await installment.save();
    }

    res.status(201).json({
      success: true,
      message: `Simulated ${notification.channel} reminder sent to ${policy.fullName}.`,
      data: notification,
    });
  } catch (err) {
    next(err);
  }
}

async function sendBulkReminders(req, res, next) {
  try {
    const { installmentIds, channel = 'Email' } = req.body;
    if (!Array.isArray(installmentIds) || installmentIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Select at least one due policy to send bulk reminders.',
      });
    }

    const installments = await Installment.find({ _id: { $in: installmentIds } }).populate('policyHolder');
    const created = [];

    for (const inst of installments) {
      const policy = inst.policyHolder;
      if (!policy) continue;
      if (req.user.role === 'Agent' && String(policy.assignedAgent) !== String(req.user._id)) continue;

      const status = computeInstallmentStatus(inst.dueDate, policy.gracePeriodDays, false);
      const lateFee = calculateLateFee(inst.amountDue, inst.dueDate);
      const dueStr = new Date(inst.dueDate).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const category =
        status === 'Overdue'
          ? 'Overdue Notice'
          : status === 'Grace Period'
          ? 'Grace Period Alert'
          : 'Due Reminder';

      const notification = await Notification.create({
        policyHolder: policy._id,
        policyNumber: policy.policyNumber,
        installment: inst._id,
        channel: channel === 'SMS' ? 'SMS' : 'Email',
        category,
        recipientName: policy.fullName,
        recipientContact: channel === 'SMS' ? policy.phone : policy.email,
        subject: `${category}: Policy ${policy.policyNumber} (${policy.planName})`,
        message: `Dear ${policy.fullName}, your premium of ${formatINR(inst.amountDue + lateFee)} for policy ${policy.policyNumber} due on ${dueStr} requires attention (${status}). Please pay before grace period expiry to stay covered.`,
        status: 'Sent (Simulated)',
        sentBy: req.user._id,
        sentAt: new Date(),
      });

      inst.reminderCount = (inst.reminderCount || 0) + 1;
      inst.lastReminderAt = new Date();
      await inst.save();
      created.push(notification);
    }

    res.status(201).json({
      success: true,
      message: `${created.length} simulated ${channel} reminder(s) queued & dispatched.`,
      count: created.length,
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listDueDates, sendReminder, sendBulkReminders };
