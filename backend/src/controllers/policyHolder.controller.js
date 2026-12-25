const PolicyHolder = require('../models/PolicyHolder');
const Installment = require('../models/Installment');
const Payment = require('../models/Payment');
const {
  FREQUENCY_MONTHS,
  addMonths,
  addDays,
  getGraceDays,
  generatePolicyNumber,
  computeInstallmentStatus,
  calculateLateFee,
} = require('../utils/helpers');

function scopeFilter(user, base = {}) {
  if (user.role === 'Agent') {
    return { ...base, assignedAgent: user._id };
  }
  return base;
}

async function listPolicyHolders(req, res, next) {
  try {
    const { search, status, planType, frequency, agentId } = req.query;
    const filter = scopeFilter(req.user);

    if (status && status !== 'All') filter.status = status;
    if (planType && planType !== 'All') filter.planType = planType;
    if (frequency && frequency !== 'All') filter.paymentFrequency = frequency;
    if (agentId && agentId !== 'All' && req.user.role !== 'Agent') {
      filter.assignedAgent = agentId;
    }

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { fullName: { $regex: q, $options: 'i' } },
        { policyNumber: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
        { phone: { $regex: q, $options: 'i' } },
        { planName: { $regex: q, $options: 'i' } },
        { city: { $regex: q, $options: 'i' } },
      ];
    }

    const policyHolders = await PolicyHolder.find(filter)
      .populate('assignedAgent', 'name email employeeId')
      .sort({ createdAt: -1 });

    // Attach quick installment & payment summary per policy holder
    const ids = policyHolders.map((p) => p._id);
    const [instAgg, payAgg] = await Promise.all([
      Installment.aggregate([
        { $match: { policyHolder: { $in: ids } } },
        {
          $group: {
            _id: '$policyHolder',
            totalScheduled: { $sum: 1 },
            paidCount: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, 1, 0] } },
            overdueCount: {
              $sum: { $cond: [{ $in: ['$status', ['Grace Period', 'Overdue']] }, 1, 0] },
            },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { policyHolder: { $in: ids }, status: 'Completed' } },
        { $group: { _id: '$policyHolder', totalPaid: { $sum: '$amount' } } },
      ]),
    ]);

    const instMap = new Map(instAgg.map((x) => [String(x._id), x]));
    const payMap = new Map(payAgg.map((x) => [String(x._id), x]));

    const enriched = policyHolders.map((p) => {
      const obj = p.toObject();
      const ist = instMap.get(String(p._id));
      const py = payMap.get(String(p._id));
      return {
        ...obj,
        installmentSummary: {
          totalScheduled: ist?.totalScheduled || 0,
          paidCount: ist?.paidCount || 0,
          overdueCount: ist?.overdueCount || 0,
          totalPaid: py?.totalPaid || 0,
        },
      };
    });

    res.json({ success: true, count: enriched.length, data: enriched });
  } catch (err) {
    next(err);
  }
}

async function getPolicyHolder(req, res, next) {
  try {
    const policy = await PolicyHolder.findById(req.params.id).populate(
      'assignedAgent',
      'name email employeeId phone branch'
    );
    if (!policy) {
      return res.status(404).json({ success: false, message: 'Policy holder not found.' });
    }
    if (req.user.role === 'Agent' && String(policy.assignedAgent._id) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your assigned policy holders.',
      });
    }

    const [installments, payments] = await Promise.all([
      Installment.find({ policyHolder: policy._id }).sort({ installmentNumber: 1 }),
      Payment.find({ policyHolder: policy._id })
        .populate('collectedBy', 'name role')
        .sort({ paymentDate: -1 }),
    ]);

    res.json({
      success: true,
      data: {
        policyHolder: policy,
        installments,
        payments,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createPolicyHolder(req, res, next) {
  try {
    const {
      policyNumber,
      fullName,
      email,
      phone,
      address,
      city,
      dateOfBirth,
      nomineeName,
      nomineeRelation,
      planName,
      planType,
      sumAssured,
      premiumAmount,
      paymentFrequency,
      termYears,
      startDate,
      assignedAgent,
      branch,
      notes,
    } = req.body;

    const freq = paymentFrequency || 'Quarterly';
    const gracePeriodDays = getGraceDays(freq);
    const start = startDate ? new Date(startDate) : new Date();
    start.setHours(0, 0, 0, 0);
    const term = Number(termYears) || 15;
    const maturityDate = addMonths(start, term * 12);
    const nextDueDate = start;

    const agentId =
      req.user.role === 'Agent' ? req.user._id : assignedAgent || req.user._id;

    const finalPolicyNo = policyNumber
      ? policyNumber.trim().toUpperCase()
      : generatePolicyNumber();

    const policyHolder = await PolicyHolder.create({
      policyNumber: finalPolicyNo,
      fullName: fullName.trim(),
      email: email.toLowerCase().trim(),
      phone: phone.trim(),
      address: address || '',
      city: city || 'Mumbai',
      dateOfBirth: dateOfBirth || null,
      nomineeName: nomineeName || '',
      nomineeRelation: nomineeRelation || 'Spouse',
      planName: planName.trim(),
      planType,
      sumAssured: Number(sumAssured),
      premiumAmount: Number(premiumAmount),
      paymentFrequency: freq,
      termYears: term,
      startDate: start,
      maturityDate,
      nextDueDate,
      gracePeriodDays,
      status: computeInstallmentStatus(nextDueDate, gracePeriodDays, false) === 'Overdue'
        ? 'Overdue'
        : computeInstallmentStatus(nextDueDate, gracePeriodDays, false) === 'Grace Period'
        ? 'Grace Period'
        : 'Active',
      assignedAgent: agentId,
      branch: branch || req.user.branch || 'Mumbai Central Branch (042)',
      notes: notes || '',
    });

    // Generate initial 8 installment schedule entries
    const freqMonths = FREQUENCY_MONTHS[freq];
    const totalScheduled = 8;
    const installments = [];
    for (let k = 1; k <= totalScheduled; k++) {
      const dueDate = addMonths(start, (k - 1) * freqMonths);
      dueDate.setHours(0, 0, 0, 0);
      const graceEndDate = addDays(dueDate, gracePeriodDays);
      const st = computeInstallmentStatus(dueDate, gracePeriodDays, false);
      installments.push({
        policyHolder: policyHolder._id,
        policyNumber: policyHolder.policyNumber,
        installmentNumber: k,
        totalScheduled,
        dueDate,
        graceEndDate,
        amountDue: policyHolder.premiumAmount,
        lateFee: calculateLateFee(policyHolder.premiumAmount, dueDate),
        amountPaid: 0,
        status: st,
      });
    }
    await Installment.insertMany(installments);

    const populated = await PolicyHolder.findById(policyHolder._id).populate(
      'assignedAgent',
      'name email employeeId'
    );

    res.status(201).json({
      success: true,
      message: `Policy holder ${populated.fullName} (${populated.policyNumber}) created with ${totalScheduled} scheduled installments.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function updatePolicyHolder(req, res, next) {
  try {
    const policy = await PolicyHolder.findById(req.params.id);
    if (!policy) {
      return res.status(404).json({ success: false, message: 'Policy holder not found.' });
    }
    if (req.user.role === 'Agent' && String(policy.assignedAgent) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only edit your assigned policy holders.',
      });
    }

    const allowedFields = [
      'fullName',
      'email',
      'phone',
      'address',
      'city',
      'dateOfBirth',
      'nomineeName',
      'nomineeRelation',
      'planName',
      'planType',
      'sumAssured',
      'premiumAmount',
      'paymentFrequency',
      'termYears',
      'nextDueDate',
      'status',
      'notes',
      'branch',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        policy[field] = req.body[field];
      }
    }

    if (req.user.role === 'Admin' && req.body.assignedAgent) {
      policy.assignedAgent = req.body.assignedAgent;
    }

    if (req.body.paymentFrequency) {
      policy.gracePeriodDays = getGraceDays(req.body.paymentFrequency);
    }

    await policy.save();
    const populated = await PolicyHolder.findById(policy._id).populate(
      'assignedAgent',
      'name email employeeId'
    );

    res.json({
      success: true,
      message: 'Policy holder updated successfully.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function deletePolicyHolder(req, res, next) {
  try {
    const policy = await PolicyHolder.findById(req.params.id);
    if (!policy) {
      return res.status(404).json({ success: false, message: 'Policy holder not found.' });
    }

    await Promise.all([
      Installment.deleteMany({ policyHolder: policy._id }),
      Payment.deleteMany({ policyHolder: policy._id }),
      PolicyHolder.findByIdAndDelete(policy._id),
    ]);

    res.json({
      success: true,
      message: `Policy ${policy.policyNumber} and its related records were deleted.`,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listPolicyHolders,
  getPolicyHolder,
  createPolicyHolder,
  updatePolicyHolder,
  deletePolicyHolder,
};
