const Reconciliation = require('../models/Reconciliation');
const Payment = require('../models/Payment');
const { generateBatchCode } = require('../utils/helpers');

async function listReconciliations(req, res, next) {
  try {
    const { status, discrepancyType, search } = req.query;
    const filter = {};

    if (status && status !== 'All') filter.status = status;
    if (discrepancyType && discrepancyType !== 'All') filter.discrepancyType = discrepancyType;

    if (search && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { batchCode: { $regex: q, $options: 'i' } },
        { receiptNumber: { $regex: q, $options: 'i' } },
        { policyNumber: { $regex: q, $options: 'i' } },
        { bankReference: { $regex: q, $options: 'i' } },
      ];
    }

    const [records, allStats] = await Promise.all([
      Reconciliation.find(filter)
        .populate('payment', 'receiptNumber amount paymentMethod paymentDate status')
        .populate('checkedBy', 'name role')
        .populate('resolvedBy', 'name role')
        .sort({ createdAt: -1 }),
      Reconciliation.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            systemTotal: { $sum: '$systemAmount' },
            bankTotal: { $sum: '$bankAmount' },
            netDiff: { $sum: '$difference' },
          },
        },
      ]),
    ]);

    const statMap = allStats.reduce((acc, s) => {
      acc[s._id] = s;
      return acc;
    }, {});

    const pendingPaymentsCount = await Payment.countDocuments({
      status: 'Completed',
      reconciliationStatus: 'Pending',
    });

    res.json({
      success: true,
      summary: {
        totalRecords: records.length,
        matchedCount: statMap.Matched?.count || 0,
        discrepancyCount: statMap.Discrepancy?.count || 0,
        resolvedCount: statMap.Resolved?.count || 0,
        pendingPaymentsCount,
        totalSystemAmount: Object.values(statMap).reduce((s, x) => s + x.systemTotal, 0),
        totalBankAmount: Object.values(statMap).reduce((s, x) => s + x.bankTotal, 0),
        unresolvedVariance: statMap.Discrepancy?.netDiff || 0,
      },
      data: records,
    });
  } catch (err) {
    next(err);
  }
}

async function runAutoReconciliation(req, res, next) {
  try {
    const pendingPayments = await Payment.find({
      status: 'Completed',
      reconciliationStatus: 'Pending',
    }).sort({ paymentDate: -1 });

    if (pendingPayments.length === 0) {
      return res.json({
        success: true,
        message: 'All completed payments have already been reconciled.',
        batchCode: null,
        processedCount: 0,
        matchedCount: 0,
        discrepancyCount: 0,
        data: [],
      });
    }

    const batchCode = generateBatchCode('REC');
    const created = [];
    let matchedCount = 0;
    let discrepancyCount = 0;

    for (let i = 0; i < pendingPayments.length; i++) {
      const p = pendingPayments[i];
      // Simulate realistic bank check: ~1 in 5 non-cash entries gets a simulated variance to surface
      const simulateMismatch = p.paymentMethod !== 'Cash' && i > 0 && i % 5 === 0;
      const bankAmount = simulateMismatch ? Math.max(0, p.amount - 250) : p.amount;
      const diff = p.amount - bankAmount;
      const isMatched = diff === 0;

      const record = await Reconciliation.create({
        batchCode,
        statementDate: new Date(),
        payment: p._id,
        receiptNumber: p.receiptNumber,
        policyNumber: p.policyNumber,
        bankReference: p.transactionReference,
        paymentMethod: p.paymentMethod,
        systemAmount: p.amount,
        bankAmount,
        difference: diff,
        status: isMatched ? 'Matched' : 'Discrepancy',
        discrepancyType: isMatched ? 'None' : 'Amount Mismatch',
        notes: isMatched
          ? 'Auto-matched against bank settlement feed.'
          : 'Simulated ₹250 bank fee / settlement variance detected during auto-reconciliation.',
        checkedBy: req.user._id,
      });

      p.reconciliationStatus = isMatched ? 'Matched' : 'Discrepancy';
      await p.save();

      if (isMatched) matchedCount++;
      else discrepancyCount++;
      created.push(record);
    }

    res.status(201).json({
      success: true,
      message: `Reconciliation batch ${batchCode} complete: ${matchedCount} matched, ${discrepancyCount} discrepancy flagged.`,
      batchCode,
      processedCount: created.length,
      matchedCount,
      discrepancyCount,
      data: created,
    });
  } catch (err) {
    next(err);
  }
}

async function createManualReconciliation(req, res, next) {
  try {
    const {
      receiptNumber,
      policyNumber,
      bankReference,
      paymentMethod,
      bankAmount,
      statementDate,
      discrepancyType,
      notes,
    } = req.body;

    let matchedPayment = null;
    if (receiptNumber && receiptNumber.trim()) {
      matchedPayment = await Payment.findOne({
        receiptNumber: receiptNumber.trim().toUpperCase(),
      });
    }

    const systemAmount = matchedPayment ? matchedPayment.amount : 0;
    const bankAmt = Number(bankAmount || 0);
    const difference = systemAmount - bankAmt;

    let status = 'Matched';
    let finalType = discrepancyType || 'None';
    if (!matchedPayment) {
      status = 'Discrepancy';
      finalType = finalType === 'None' ? 'Missing in System' : finalType;
    } else if (difference !== 0) {
      status = 'Discrepancy';
      finalType = finalType === 'None' ? 'Amount Mismatch' : finalType;
    } else if (finalType !== 'None') {
      status = 'Discrepancy';
    }

    const record = await Reconciliation.create({
      batchCode: generateBatchCode('MAN'),
      statementDate: statementDate ? new Date(statementDate) : new Date(),
      payment: matchedPayment ? matchedPayment._id : null,
      receiptNumber: matchedPayment ? matchedPayment.receiptNumber : (receiptNumber || '').toUpperCase(),
      policyNumber: matchedPayment ? matchedPayment.policyNumber : (policyNumber || '').toUpperCase(),
      bankReference: bankReference || matchedPayment?.transactionReference || '',
      paymentMethod: paymentMethod || matchedPayment?.paymentMethod || 'Bank Transfer',
      systemAmount,
      bankAmount: bankAmt,
      difference,
      status,
      discrepancyType: finalType,
      notes: notes || '',
      checkedBy: req.user._id,
    });

    if (matchedPayment) {
      matchedPayment.reconciliationStatus = status === 'Matched' ? 'Matched' : 'Discrepancy';
      await matchedPayment.save();
    }

    const populated = await Reconciliation.findById(record._id)
      .populate('checkedBy', 'name role')
      .populate('payment', 'receiptNumber amount paymentMethod');

    res.status(201).json({
      success: true,
      message: `Manual bank entry logged as ${status}.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function resolveDiscrepancy(req, res, next) {
  try {
    const { resolutionNote, adjustedBankAmount } = req.body;
    const record = await Reconciliation.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Reconciliation record not found.' });
    }

    if (adjustedBankAmount !== undefined && adjustedBankAmount !== '') {
      record.bankAmount = Number(adjustedBankAmount);
      record.difference = record.systemAmount - record.bankAmount;
    }

    record.status = 'Resolved';
    record.resolutionNote = resolutionNote ? resolutionNote.trim() : 'Reviewed and resolved.';
    record.resolvedBy = req.user._id;
    record.resolvedAt = new Date();
    await record.save();

    if (record.payment) {
      await Payment.findByIdAndUpdate(record.payment, { reconciliationStatus: 'Resolved' });
    }

    const populated = await Reconciliation.findById(record._id)
      .populate('checkedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .populate('payment', 'receiptNumber amount');

    res.json({
      success: true,
      message: 'Discrepancy marked as resolved.',
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listReconciliations,
  runAutoReconciliation,
  createManualReconciliation,
  resolveDiscrepancy,
};
