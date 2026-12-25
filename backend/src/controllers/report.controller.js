const Payment = require('../models/Payment');
const PolicyHolder = require('../models/PolicyHolder');
const Installment = require('../models/Installment');
const Reconciliation = require('../models/Reconciliation');
const { computeInstallmentStatus, calculateLateFee } = require('../utils/helpers');

async function getCollectionReport(req, res, next) {
  try {
    const { startDate, endDate, method } = req.query;
    const filter = { status: 'Completed' };
    if (req.user.role === 'Agent') {
      filter.assignedAgent = req.user._id;
    }
    if (method && method !== 'All') filter.paymentMethod = method;
    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) filter.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = end;
      }
    }

    const [payments, byMethod, byDate, byAgentRaw] = await Promise.all([
      Payment.find(filter)
        .populate('policyHolder', 'fullName policyNumber planName planType paymentFrequency')
        .populate('collectedBy', 'name role')
        .populate('assignedAgent', 'name employeeId')
        .sort({ paymentDate: -1 }),
      Payment.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$paymentMethod',
            totalAmount: { $sum: '$amount' },
            baseAmount: { $sum: '$baseAmount' },
            gstAmount: { $sum: '$gstAmount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { totalAmount: -1 } },
      ]),
      Payment.aggregate([
        { $match: filter },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Payment.aggregate([
        { $match: filter },
        {
          $group: {
            _id: '$assignedAgent',
            totalAmount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        {
          $lookup: {
            from: 'users',
            localField: '_id',
            foreignField: '_id',
            as: 'agent',
          },
        },
        { $unwind: { path: '$agent', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            agentName: { $ifNull: ['$agent.name', 'Unassigned'] },
            employeeId: { $ifNull: ['$agent.employeeId', ''] },
            totalAmount: 1,
            count: 1,
          },
        },
        { $sort: { totalAmount: -1 } },
      ]),
    ]);

    const summary = payments.reduce(
      (acc, p) => {
        acc.totalAmount += p.amount;
        acc.baseAmount += p.baseAmount;
        acc.gstAmount += p.gstAmount;
        acc.lateFee += p.lateFee;
        acc.count += 1;
        return acc;
      },
      { totalAmount: 0, baseAmount: 0, gstAmount: 0, lateFee: 0, count: 0 }
    );

    res.json({
      success: true,
      data: {
        summary,
        byMethod: byMethod.map((m) => ({ method: m._id, ...m })),
        byMonth: byDate.map((d) => ({ month: d._id, totalAmount: d.totalAmount, count: d.count })),
        byAgent: byAgentRaw,
        transactions: payments,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getDueReport(req, res, next) {
  try {
    const policyFilter = req.user.role === 'Agent' ? { assignedAgent: req.user._id } : {};
    const policies = await PolicyHolder.find(policyFilter).populate('assignedAgent', 'name employeeId');
    const policyMap = new Map(policies.map((p) => [String(p._id), p]));
    const policyIds = policies.map((p) => p._id);

    const unpaid = await Installment.find({
      policyHolder: { $in: policyIds },
      status: { $ne: 'Paid' },
    }).sort({ dueDate: 1 });

    // Take earliest unpaid per policy for aging accuracy
    const earliestMap = new Map();
    for (const inst of unpaid) {
      const k = String(inst.policyHolder);
      if (!earliestMap.has(k)) earliestMap.set(k, inst);
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const buckets = {
      upcoming: { label: 'Upcoming (Future)', count: 0, amount: 0 },
      due0to15: { label: 'Grace (1–15 days)', count: 0, amount: 0 },
      grace16to30: { label: 'Grace (16–30 days)', count: 0, amount: 0 },
      overdue31to60: { label: 'Overdue (31–60 days)', count: 0, amount: 0 },
      overdue60plus: { label: 'Critical (60+ days)', count: 0, amount: 0 },
    };

    const items = [];
    let totalDueAmount = 0;
    let totalLateFees = 0;

    for (const [policyId, inst] of earliestMap.entries()) {
      const policy = policyMap.get(policyId);
      if (!policy) continue;

      const due = new Date(inst.dueDate);
      due.setHours(0, 0, 0, 0);
      const daysPastDue = Math.floor((today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
      const status = computeInstallmentStatus(due, policy.gracePeriodDays, false, today);
      const lateFee = calculateLateFee(inst.amountDue, due, today);
      const totalPayable = inst.amountDue + lateFee;

      totalDueAmount += inst.amountDue;
      totalLateFees += lateFee;

      if (daysPastDue <= 0) {
        buckets.upcoming.count++;
        buckets.upcoming.amount += totalPayable;
      } else if (daysPastDue <= 15) {
        buckets.due0to15.count++;
        buckets.due0to15.amount += totalPayable;
      } else if (daysPastDue <= 30) {
        buckets.grace16to30.count++;
        buckets.grace16to30.amount += totalPayable;
      } else if (daysPastDue <= 60) {
        buckets.overdue31to60.count++;
        buckets.overdue31to60.amount += totalPayable;
      } else {
        buckets.overdue60plus.count++;
        buckets.overdue60plus.amount += totalPayable;
      }

      items.push({
        policyNumber: policy.policyNumber,
        fullName: policy.fullName,
        planName: policy.planName,
        paymentFrequency: policy.paymentFrequency,
        agentName: policy.assignedAgent?.name || 'N/A',
        dueDate: inst.dueDate,
        graceEndDate: inst.graceEndDate,
        daysPastDue: Math.max(0, daysPastDue),
        amountDue: inst.amountDue,
        lateFee,
        totalPayable,
        status,
      });
    }

    res.json({
      success: true,
      data: {
        summary: {
          policiesWithDues: items.length,
          totalDueAmount,
          totalLateFees,
          grandTotalPayable: totalDueAmount + totalLateFees,
          overdueCount: items.filter((i) => i.status === 'Overdue').length,
          graceCount: items.filter((i) => i.status === 'Grace Period').length,
        },
        agingBuckets: Object.values(buckets),
        items,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function getReconciliationReport(req, res, next) {
  try {
    const records = await Reconciliation.find({})
      .populate('checkedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .sort({ statementDate: -1, createdAt: -1 });

    const byType = records.reduce((acc, r) => {
      const k = r.discrepancyType || 'None';
      if (!acc[k]) acc[k] = { type: k, count: 0, variance: 0 };
      acc[k].count += 1;
      acc[k].variance += Math.abs(r.difference || 0);
      return acc;
    }, {});

    const summary = records.reduce(
      (acc, r) => {
        acc.total += 1;
        acc.systemTotal += r.systemAmount || 0;
        acc.bankTotal += r.bankAmount || 0;
        acc.netDifference += r.difference || 0;
        if (r.status === 'Matched') acc.matched += 1;
        else if (r.status === 'Discrepancy') acc.discrepancy += 1;
        else if (r.status === 'Resolved') acc.resolved += 1;
        return acc;
      },
      {
        total: 0,
        matched: 0,
        discrepancy: 0,
        resolved: 0,
        systemTotal: 0,
        bankTotal: 0,
        netDifference: 0,
      }
    );

    const matchRate =
      summary.total > 0
        ? Math.round(((summary.matched + summary.resolved) / summary.total) * 1000) / 10
        : 100;

    res.json({
      success: true,
      data: {
        summary: { ...summary, matchRate },
        byType: Object.values(byType),
        records,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getCollectionReport, getDueReport, getReconciliationReport };
