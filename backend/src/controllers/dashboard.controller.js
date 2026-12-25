const PolicyHolder = require('../models/PolicyHolder');
const Payment = require('../models/Payment');
const Installment = require('../models/Installment');
const Reconciliation = require('../models/Reconciliation');
const Notification = require('../models/Notification');
const { addDays, startOfDay, endOfDay } = require('../utils/helpers');

async function getDashboardStats(req, res, next) {
  try {
    const isAgent = req.user.role === 'Agent';
    const policyFilter = isAgent ? { assignedAgent: req.user._id } : {};
    const paymentFilter = isAgent
      ? { assignedAgent: req.user._id, status: 'Completed' }
      : { status: 'Completed' };

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());
    const monthStart = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1);
    const trendStart = addDays(todayStart, -13);

    // Scoped policy IDs for agent installment queries
    let installmentFilter = {};
    if (isAgent) {
      const agentPolicyIds = await PolicyHolder.find(policyFilter).distinct('_id');
      installmentFilter = { policyHolder: { $in: agentPolicyIds } };
    }

    const [
      totalPolicies,
      statusCountsRaw,
      planTypeCountsRaw,
      todayPaymentsAgg,
      monthPaymentsAgg,
      totalCollectedAgg,
      pendingInstallmentsAgg,
      graceInstallmentsCount,
      overdueInstallmentsCount,
      paidInstallmentsCount,
      totalInstallmentsDueSoFar,
      methodBreakdownRaw,
      dailyTrendRaw,
      monthlyTrendRaw,
      recentPayments,
      upcomingDues,
      discrepancyCount,
      notificationCount,
    ] = await Promise.all([
      PolicyHolder.countDocuments(policyFilter),
      PolicyHolder.aggregate([
        { $match: policyFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      PolicyHolder.aggregate([
        { $match: policyFilter },
        { $group: { _id: '$planType', count: { $sum: 1 }, totalPremium: { $sum: '$premiumAmount' } } },
        { $sort: { count: -1 } },
      ]),
      Payment.aggregate([
        { $match: { ...paymentFilter, paymentDate: { $gte: todayStart, $lte: todayEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: { ...paymentFilter, paymentDate: { $gte: monthStart, $lte: todayEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Payment.aggregate([
        { $match: paymentFilter },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Installment.aggregate([
        {
          $match: {
            ...installmentFilter,
            status: { $in: ['Due Soon', 'Grace Period', 'Overdue'] },
          },
        },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: { $add: ['$amountDue', '$lateFee'] } },
            count: { $sum: 1 },
          },
        },
      ]),
      Installment.countDocuments({ ...installmentFilter, status: 'Grace Period' }),
      Installment.countDocuments({ ...installmentFilter, status: 'Overdue' }),
      Installment.countDocuments({ ...installmentFilter, status: 'Paid' }),
      Installment.countDocuments({
        ...installmentFilter,
        dueDate: { $lte: todayEnd },
      }),
      Payment.aggregate([
        { $match: paymentFilter },
        { $group: { _id: '$paymentMethod', total: { $sum: '$amount' }, count: { $sum: 1 } } },
        { $sort: { total: -1 } },
      ]),
      Payment.aggregate([
        { $match: { ...paymentFilter, paymentDate: { $gte: trendStart, $lte: todayEnd } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$paymentDate' } },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Payment.aggregate([
        {
          $match: {
            ...paymentFilter,
            paymentDate: { $gte: new Date(todayStart.getFullYear(), todayStart.getMonth() - 5, 1) },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate' } },
            total: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Payment.find(paymentFilter)
        .populate('policyHolder', 'fullName policyNumber planName')
        .populate('collectedBy', 'name role')
        .sort({ paymentDate: -1 })
        .limit(7),
      Installment.find({
        ...installmentFilter,
        status: { $in: ['Due Soon', 'Grace Period', 'Overdue'] },
      })
        .populate('policyHolder', 'fullName policyNumber planName email phone paymentFrequency gracePeriodDays')
        .sort({ dueDate: 1 })
        .limit(7),
      isAgent ? 0 : Reconciliation.countDocuments({ status: 'Discrepancy' }),
      Notification.countDocuments(isAgent ? { sentBy: req.user._id } : {}),
    ]);

    // Build complete 14-day series with zero-fill
    const dailyMap = new Map(dailyTrendRaw.map((d) => [d._id, d]));
    const dailyTrend = [];
    for (let i = 13; i >= 0; i--) {
      const dt = addDays(todayStart, -i);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      const found = dailyMap.get(key);
      dailyTrend.push({
        date: key,
        label: dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        total: found ? found.total : 0,
        count: found ? found.count : 0,
      });
    }

    // Build complete 6-month series
    const monthMap = new Map(monthlyTrendRaw.map((m) => [m._id, m]));
    const monthlyTrend = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(todayStart.getFullYear(), todayStart.getMonth() - i, 1);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const found = monthMap.get(key);
      monthlyTrend.push({
        month: key,
        label: dt.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        total: found ? found.total : 0,
        count: found ? found.count : 0,
      });
    }

    const statusCounts = statusCountsRaw.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {});

    const collectionRate =
      totalInstallmentsDueSoFar > 0
        ? Math.round((paidInstallmentsCount / totalInstallmentsDueSoFar) * 1000) / 10
        : 100;

    res.json({
      success: true,
      data: {
        summary: {
          dailyCollections: todayPaymentsAgg[0]?.total || 0,
          dailyCount: todayPaymentsAgg[0]?.count || 0,
          monthlyCollections: monthPaymentsAgg[0]?.total || 0,
          monthlyCount: monthPaymentsAgg[0]?.count || 0,
          totalCollections: totalCollectedAgg[0]?.total || 0,
          totalPaymentsCount: totalCollectedAgg[0]?.count || 0,
          pendingDuesAmount: pendingInstallmentsAgg[0]?.totalAmount || 0,
          pendingDuesCount: pendingInstallmentsAgg[0]?.count || 0,
          gracePeriodCount: graceInstallmentsCount,
          overdueCount: overdueInstallmentsCount,
          totalPolicies,
          activePolicies: statusCounts.Active || 0,
          collectionRate: Math.min(collectionRate, 100),
          discrepancyCount,
          notificationCount,
        },
        charts: {
          dailyTrend,
          monthlyTrend,
          methodBreakdown: methodBreakdownRaw.map((m) => ({
            method: m._id,
            total: m.total,
            count: m.count,
          })),
          statusBreakdown: Object.entries(statusCounts).map(([status, count]) => ({
            status,
            count,
          })),
          planBreakdown: planTypeCountsRaw.map((p) => ({
            planType: p._id,
            count: p.count,
            totalPremium: p.totalPremium,
          })),
        },
        recentPayments,
        upcomingDues,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboardStats };
