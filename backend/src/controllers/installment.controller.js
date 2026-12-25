const Installment = require('../models/Installment');
const PolicyHolder = require('../models/PolicyHolder');
const { computeInstallmentStatus, calculateLateFee } = require('../utils/helpers');

async function listInstallments(req, res, next) {
  try {
    const { status, policyHolderId, search, frequency } = req.query;
    const policyFilter = req.user.role === 'Agent' ? { assignedAgent: req.user._id } : {};

    if (frequency && frequency !== 'All') {
      policyFilter.paymentFrequency = frequency;
    }

    if (search && search.trim()) {
      const q = search.trim();
      policyFilter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { policyNumber: { $regex: q, $options: 'i' } },
        { planName: { $regex: q, $options: 'i' } },
      ];
    }

    const policies = await PolicyHolder.find(policyFilter).populate(
      'assignedAgent',
      'name employeeId'
    );
    const policyIds = policies.map((p) => p._id);

    const instFilter = { policyHolder: { $in: policyIds } };
    if (policyHolderId) instFilter.policyHolder = policyHolderId;
    if (status && status !== 'All') instFilter.status = status;

    const installments = await Installment.find(instFilter)
      .populate('policyHolder', 'fullName policyNumber planName planType paymentFrequency gracePeriodDays status email phone')
      .populate('payment', 'receiptNumber paymentMethod paidDate amount')
      .sort({ dueDate: 1 });

    // Build per-policy progress summary
    const allForProgress = await Installment.find({ policyHolder: { $in: policyIds } });
    const progressMap = new Map();
    for (const inst of allForProgress) {
      const key = String(inst.policyHolder);
      if (!progressMap.has(key)) {
        progressMap.set(key, {
          total: 0,
          paid: 0,
          dueSoon: 0,
          gracePeriod: 0,
          overdue: 0,
          pending: 0,
          nextDueDate: null,
        });
      }
      const entry = progressMap.get(key);
      entry.total += 1;
      if (inst.status === 'Paid') entry.paid += 1;
      else if (inst.status === 'Due Soon') entry.dueSoon += 1;
      else if (inst.status === 'Grace Period') entry.gracePeriod += 1;
      else if (inst.status === 'Overdue') entry.overdue += 1;
      else entry.pending += 1;

      if (inst.status !== 'Paid' && (!entry.nextDueDate || inst.dueDate < entry.nextDueDate)) {
        entry.nextDueDate = inst.dueDate;
      }
    }

    const policyProgress = policies.map((p) => {
      const stats = progressMap.get(String(p._id)) || {
        total: 0,
        paid: 0,
        dueSoon: 0,
        gracePeriod: 0,
        overdue: 0,
        pending: 0,
      };
      return {
        policyHolderId: p._id,
        policyNumber: p.policyNumber,
        fullName: p.fullName,
        planName: p.planName,
        paymentFrequency: p.paymentFrequency,
        premiumAmount: p.premiumAmount,
        status: p.status,
        progressPct: stats.total > 0 ? Math.round((stats.paid / stats.total) * 100) : 0,
        ...stats,
      };
    });

    res.json({
      success: true,
      data: installments,
      policyProgress,
      counts: {
        total: allForProgress.length,
        paid: allForProgress.filter((i) => i.status === 'Paid').length,
        pending: allForProgress.filter((i) => i.status === 'Pending').length,
        dueSoon: allForProgress.filter((i) => i.status === 'Due Soon').length,
        gracePeriod: allForProgress.filter((i) => i.status === 'Grace Period').length,
        overdue: allForProgress.filter((i) => i.status === 'Overdue').length,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getPendingForPolicy(req, res, next) {
  try {
    const policy = await PolicyHolder.findById(req.params.policyHolderId);
    if (!policy) {
      return res.status(404).json({ success: false, message: 'Policy holder not found.' });
    }

    const pending = await Installment.find({
      policyHolder: policy._id,
      status: { $ne: 'Paid' },
    }).sort({ installmentNumber: 1 });

    // Refresh late fee & status dynamically
    const enriched = pending.map((inst) => {
      const obj = inst.toObject();
      obj.status = computeInstallmentStatus(inst.dueDate, policy.gracePeriodDays, false);
      obj.lateFee = calculateLateFee(inst.amountDue, inst.dueDate);
      return obj;
    });

    res.json({ success: true, data: enriched, policy });
  } catch (err) {
    next(err);
  }
}

module.exports = { listInstallments, getPendingForPolicy };
