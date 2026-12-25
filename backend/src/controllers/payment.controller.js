const Payment = require('../models/Payment');
const PolicyHolder = require('../models/PolicyHolder');
const Installment = require('../models/Installment');
const Notification = require('../models/Notification');
const {
  generateReceiptNumber,
  generateBatchCode,
  calculateGST,
  calculateLateFee,
  computeInstallmentStatus,
  addMonths,
  FREQUENCY_MONTHS,
  formatINR,
} = require('../utils/helpers');

async function recordSinglePaymentInternal({
  policyHolder,
  installmentId,
  baseAmount,
  lateFee,
  includeGst = true,
  paymentMethod,
  transactionReference,
  paymentDate,
  remarks,
  collectedByUser,
  isBulkEntry = false,
  bulkBatchId = null,
}) {
  const payDate = paymentDate ? new Date(paymentDate) : new Date();

  // Locate installment (explicit or earliest unpaid)
  let installment = null;
  if (installmentId) {
    installment = await Installment.findOne({
      _id: installmentId,
      policyHolder: policyHolder._id,
    });
  } else {
    installment = await Installment.findOne({
      policyHolder: policyHolder._id,
      status: { $ne: 'Paid' },
    }).sort({ installmentNumber: 1 });
  }

  const finalBase = baseAmount !== undefined && Number(baseAmount) > 0
    ? Number(baseAmount)
    : installment
    ? installment.amountDue
    : policyHolder.premiumAmount;

  const finalLateFee = lateFee !== undefined
    ? Math.max(0, Number(lateFee))
    : installment
    ? calculateLateFee(finalBase, installment.dueDate, payDate)
    : 0;

  const gstAmount = includeGst ? calculateGST(finalBase, policyHolder.planType) : 0;
  const totalAmount = finalBase + finalLateFee + gstAmount;

  const receiptNumber = generateReceiptNumber();
  const refPrefix =
    paymentMethod === 'UPI' ? 'UPI' : paymentMethod === 'Cash' ? 'CSH' : paymentMethod === 'Cheque' ? 'CHQ' : 'TXN';
  const txRef = transactionReference && transactionReference.trim()
    ? transactionReference.trim()
    : `${refPrefix}${Date.now().toString().slice(-8)}`;

  const payment = await Payment.create({
    receiptNumber,
    policyHolder: policyHolder._id,
    policyNumber: policyHolder.policyNumber,
    installment: installment ? installment._id : null,
    installmentNumber: installment ? installment.installmentNumber : null,
    baseAmount: finalBase,
    lateFee: finalLateFee,
    gstAmount,
    amount: totalAmount,
    paymentMethod,
    transactionReference: txRef,
    paymentDate: payDate,
    status: 'Completed',
    reconciliationStatus: paymentMethod === 'Cash' ? 'Matched' : 'Pending',
    collectedBy: collectedByUser._id,
    assignedAgent: policyHolder.assignedAgent,
    isBulkEntry,
    bulkBatchId,
    remarks: remarks || (installment ? `Installment #${installment.installmentNumber} premium payment` : 'Premium payment'),
  });

  // Update installment if matched
  if (installment) {
    installment.status = 'Paid';
    installment.amountPaid = finalBase + finalLateFee;
    installment.lateFee = finalLateFee;
    installment.paidDate = payDate;
    installment.payment = payment._id;
    await installment.save();
  }

  // Recompute next due date & policy status
  const nextUnpaid = await Installment.findOne({
    policyHolder: policyHolder._id,
    status: { $ne: 'Paid' },
  }).sort({ dueDate: 1 });

  if (nextUnpaid) {
    policyHolder.nextDueDate = nextUnpaid.dueDate;
    const st = computeInstallmentStatus(nextUnpaid.dueDate, policyHolder.gracePeriodDays, false);
    policyHolder.status =
      st === 'Overdue' ? 'Overdue' : st === 'Grace Period' ? 'Grace Period' : 'Active';
  } else {
    const freqMonths = FREQUENCY_MONTHS[policyHolder.paymentFrequency] || 3;
    policyHolder.nextDueDate = addMonths(policyHolder.nextDueDate, freqMonths);
    policyHolder.status = 'Active';
  }
  await policyHolder.save();

  // Simulated email receipt notification
  await Notification.create({
    policyHolder: policyHolder._id,
    policyNumber: policyHolder.policyNumber,
    installment: installment ? installment._id : null,
    channel: 'Email',
    category: 'Payment Receipt',
    recipientName: policyHolder.fullName,
    recipientContact: policyHolder.email,
    subject: `Premium Payment Receipt ${receiptNumber} — ${policyHolder.policyNumber}`,
    message: `Dear ${policyHolder.fullName}, we have received ${formatINR(totalAmount)} via ${paymentMethod} (Ref: ${txRef}) towards your policy ${policyHolder.policyNumber} (${policyHolder.planName}). Official receipt #${receiptNumber} has been generated.`,
    status: 'Sent (Simulated)',
    sentBy: collectedByUser._id,
    sentAt: new Date(),
  });

  return payment;
}

async function listPayments(req, res, next) {
  try {
    const { search, method, status, startDate, endDate, policyHolderId, page = 1, limit = 25 } = req.query;
    const filter = req.user.role === 'Agent' ? { assignedAgent: req.user._id } : {};

    if (method && method !== 'All') filter.paymentMethod = method;
    if (status && status !== 'All') filter.status = status;
    if (policyHolderId) filter.policyHolder = policyHolderId;

    if (startDate || endDate) {
      filter.paymentDate = {};
      if (startDate) filter.paymentDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.paymentDate.$lte = end;
      }
    }

    if (search && search.trim()) {
      const q = search.trim();
      const matchingPolicies = await PolicyHolder.find({
        $or: [
          { fullName: { $regex: q, $options: 'i' } },
          { policyNumber: { $regex: q, $options: 'i' } },
        ],
      }).distinct('_id');

      filter.$or = [
        { receiptNumber: { $regex: q, $options: 'i' } },
        { policyNumber: { $regex: q, $options: 'i' } },
        { transactionReference: { $regex: q, $options: 'i' } },
        { policyHolder: { $in: matchingPolicies } },
      ];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(200, Math.max(1, Number(limit) || 25));
    const skip = (pageNum - 1) * limitNum;

    const [payments, totalCount, totalsAgg] = await Promise.all([
      Payment.find(filter)
        .populate('policyHolder', 'fullName policyNumber email phone planName planType paymentFrequency city')
        .populate('collectedBy', 'name role employeeId')
        .populate('assignedAgent', 'name employeeId')
        .sort({ paymentDate: -1 })
        .skip(skip)
        .limit(limitNum),
      Payment.countDocuments(filter),
      Payment.aggregate([
        { $match: { ...filter, status: 'Completed' } },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: '$amount' },
            totalBase: { $sum: '$baseAmount' },
            totalGst: { $sum: '$gstAmount' },
            totalLateFee: { $sum: '$lateFee' },
            completedCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    res.json({
      success: true,
      data: payments,
      pagination: {
        page: pageNum,
        limit: limitNum,
        totalCount,
        totalPages: Math.ceil(totalCount / limitNum) || 1,
      },
      totals: totalsAgg[0] || {
        totalAmount: 0,
        totalBase: 0,
        totalGst: 0,
        totalLateFee: 0,
        completedCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function createPayment(req, res, next) {
  try {
    const {
      policyHolderId,
      installmentId,
      baseAmount,
      lateFee,
      includeGst = true,
      paymentMethod,
      transactionReference,
      paymentDate,
      remarks,
    } = req.body;

    const policyHolder = await PolicyHolder.findById(policyHolderId);
    if (!policyHolder) {
      return res.status(404).json({ success: false, message: 'Policy holder not found.' });
    }

    const payment = await recordSinglePaymentInternal({
      policyHolder,
      installmentId,
      baseAmount,
      lateFee,
      includeGst,
      paymentMethod,
      transactionReference,
      paymentDate,
      remarks,
      collectedByUser: req.user,
    });

    const populated = await Payment.findById(payment._id)
      .populate('policyHolder', 'fullName policyNumber email phone address city planName planType sumAssured paymentFrequency nomineeName')
      .populate('collectedBy', 'name role employeeId branch')
      .populate('assignedAgent', 'name employeeId');

    res.status(201).json({
      success: true,
      message: `Payment of ${formatINR(populated.amount)} recorded! Receipt ${populated.receiptNumber} generated.`,
      data: populated,
    });
  } catch (err) {
    next(err);
  }
}

async function createBulkPayments(req, res, next) {
  try {
    const { entries, includeGst = true } = req.body;
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one payment row for bulk entry.',
      });
    }
    if (entries.length > 50) {
      return res.status(400).json({
        success: false,
        message: 'Bulk entry is limited to 50 payments per batch.',
      });
    }

    const batchId = generateBatchCode('BULK');
    const results = [];
    const errors = [];

    for (let i = 0; i < entries.length; i++) {
      const row = entries[i];
      try {
        let policyHolder = null;
        if (row.policyHolderId) {
          policyHolder = await PolicyHolder.findById(row.policyHolderId);
        } else if (row.policyNumber) {
          policyHolder = await PolicyHolder.findOne({
            policyNumber: String(row.policyNumber).trim().toUpperCase(),
          });
        }

        if (!policyHolder) {
          errors.push({
            row: i + 1,
            policyNumber: row.policyNumber || '',
            error: 'Policy holder not found.',
          });
          continue;
        }

        const validMethods = ['Cash', 'UPI', 'Card', 'Net Banking', 'Bank Transfer', 'Cheque'];
        const method = validMethods.includes(row.paymentMethod) ? row.paymentMethod : 'Cash';
        const amountVal = Number(row.amount || row.baseAmount || policyHolder.premiumAmount);

        if (isNaN(amountVal) || amountVal <= 0) {
          errors.push({
            row: i + 1,
            policyNumber: policyHolder.policyNumber,
            error: 'Invalid payment amount.',
          });
          continue;
        }

        const payment = await recordSinglePaymentInternal({
          policyHolder,
          baseAmount: amountVal,
          lateFee: Number(row.lateFee || 0),
          includeGst: row.includeGst !== undefined ? Boolean(row.includeGst) : includeGst,
          paymentMethod: method,
          transactionReference: row.transactionReference || '',
          paymentDate: row.paymentDate || new Date(),
          remarks: row.remarks || `Bulk batch ${batchId}`,
          collectedByUser: req.user,
          isBulkEntry: true,
          bulkBatchId: batchId,
        });

        results.push({
          row: i + 1,
          receiptNumber: payment.receiptNumber,
          policyNumber: policyHolder.policyNumber,
          fullName: policyHolder.fullName,
          amount: payment.amount,
          paymentMethod: payment.paymentMethod,
          paymentId: payment._id,
        });
      } catch (rowErr) {
        errors.push({
          row: i + 1,
          policyNumber: row.policyNumber || '',
          error: rowErr.message,
        });
      }
    }

    res.status(results.length > 0 ? 201 : 400).json({
      success: results.length > 0,
      message: `Bulk batch ${batchId}: ${results.length} succeeded, ${errors.length} failed.`,
      batchId,
      succeeded: results,
      failed: errors,
    });
  } catch (err) {
    next(err);
  }
}

async function voidPayment(req, res, next) {
  try {
    const { reason, status = 'Voided' } = req.body;
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }
    if (payment.status === 'Voided' || payment.status === 'Refunded') {
      return res.status(400).json({
        success: false,
        message: `Payment is already marked as ${payment.status}.`,
      });
    }

    payment.status = status === 'Refunded' ? 'Refunded' : 'Voided';
    payment.voidReason = reason ? reason.trim() : 'Voided by administrator';
    payment.voidedBy = req.user._id;
    payment.voidedAt = new Date();
    await payment.save();

    // Revert linked installment status back to unpaid/computed
    if (payment.installment) {
      const installment = await Installment.findById(payment.installment);
      if (installment) {
        const policy = await PolicyHolder.findById(payment.policyHolder);
        const graceDays = policy?.gracePeriodDays ?? 30;
        installment.status = computeInstallmentStatus(installment.dueDate, graceDays, false);
        installment.amountPaid = 0;
        installment.paidDate = null;
        installment.payment = null;
        await installment.save();
      }
    }

    res.json({
      success: true,
      message: `Payment ${payment.receiptNumber} marked as ${payment.status}.`,
      data: payment,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listPayments,
  createPayment,
  createBulkPayments,
  voidPayment,
};
