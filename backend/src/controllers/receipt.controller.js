const Payment = require('../models/Payment');
const PolicyHolder = require('../models/PolicyHolder');

async function listReceipts(req, res, next) {
  try {
    const { search, method, status } = req.query;
    const filter = req.user.role === 'Agent' ? { assignedAgent: req.user._id } : {};

    if (method && method !== 'All') filter.paymentMethod = method;
    if (status && status !== 'All') filter.status = status;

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

    const receipts = await Payment.find(filter)
      .populate(
        'policyHolder',
        'fullName policyNumber email phone address city planName planType sumAssured paymentFrequency nomineeName nomineeRelation branch'
      )
      .populate('collectedBy', 'name role employeeId branch')
      .populate('assignedAgent', 'name employeeId email')
      .sort({ paymentDate: -1 })
      .limit(100);

    res.json({ success: true, count: receipts.length, data: receipts });
  } catch (err) {
    next(err);
  }
}

async function getReceiptById(req, res, next) {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate(
        'policyHolder',
        'fullName policyNumber email phone address city planName planType sumAssured paymentFrequency nomineeName nomineeRelation startDate maturityDate nextDueDate branch'
      )
      .populate('collectedBy', 'name role employeeId branch')
      .populate('assignedAgent', 'name employeeId email phone');

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Receipt not found.' });
    }

    if (req.user.role === 'Agent' && String(payment.assignedAgent?._id || payment.assignedAgent) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view receipts for your assigned policies.',
      });
    }

    res.json({ success: true, data: payment });
  } catch (err) {
    next(err);
  }
}

module.exports = { listReceipts, getReceiptById };
