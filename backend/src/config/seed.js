const User = require('../models/User');
const PolicyHolder = require('../models/PolicyHolder');
const Installment = require('../models/Installment');
const Payment = require('../models/Payment');
const Reconciliation = require('../models/Reconciliation');
const Notification = require('../models/Notification');
const {
  FREQUENCY_MONTHS,
  addMonths,
  addDays,
  getGraceDays,
  calculateLateFee,
  calculateGST,
  computeInstallmentStatus,
} = require('../utils/helpers');

const SEED_POLICY_HOLDERS = [
  {
    policyNumber: 'LIC-24-100101',
    fullName: 'Rajesh Kumar Sharma',
    email: 'rajesh.sharma@example.com',
    phone: '+91 98201 44510',
    address: '402, Shanti Residency, Andheri West',
    city: 'Mumbai',
    nomineeName: 'Sunita Sharma',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Anand (Plan 915)',
    planType: 'Endowment',
    sumAssured: 1500000,
    premiumAmount: 12500,
    paymentFrequency: 'Quarterly',
    termYears: 20,
    paidCount: 5,
    nextDueOffsetDays: 14, // Upcoming
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-24-100102',
    fullName: 'Priya Nair',
    email: 'priya.nair@example.com',
    phone: '+91 98450 22319',
    address: '18, Green Park Avenue, Indiranagar',
    city: 'Bengaluru',
    nomineeName: 'Arvind Nair',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Umang (Plan 945)',
    planType: 'Whole Life',
    sumAssured: 2500000,
    premiumAmount: 18500,
    paymentFrequency: 'Quarterly',
    termYears: 25,
    paidCount: 4,
    nextDueOffsetDays: 3, // Due Soon
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-23-100103',
    fullName: 'Amitabh Desai',
    email: 'amitabh.desai@example.com',
    phone: '+91 98250 77812',
    address: '7, Navrangpura Society, CG Road',
    city: 'Ahmedabad',
    nomineeName: 'Meera Desai',
    nomineeRelation: 'Mother',
    planName: 'New Money Back (Plan 920)',
    planType: 'Money Back',
    sumAssured: 1000000,
    premiumAmount: 8200,
    paymentFrequency: 'Monthly',
    termYears: 20,
    paidCount: 8,
    nextDueOffsetDays: -8, // Grace Period (monthly = 15 days)
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-23-100104',
    fullName: 'Sneha Kulkarni',
    email: 'sneha.kulkarni@example.com',
    phone: '+91 97654 11209',
    address: '211, Prabhat Heights, Kothrud',
    city: 'Pune',
    nomineeName: 'Rohan Kulkarni',
    nomineeRelation: 'Brother',
    planName: 'Tech Term (Plan 854)',
    planType: 'Term Plan',
    sumAssured: 5000000,
    premiumAmount: 24000,
    paymentFrequency: 'Yearly',
    termYears: 30,
    paidCount: 2,
    nextDueOffsetDays: -18, // Grace Period (yearly = 30 days)
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-22-100105',
    fullName: 'Vikramjit Singh',
    email: 'vikramjit.singh@example.com',
    phone: '+91 98111 33490',
    address: 'B-42, Greater Kailash Part II',
    city: 'New Delhi',
    nomineeName: 'Harpreet Kaur',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Akshay VII (Plan 857)',
    planType: 'Pension Plan',
    sumAssured: 3000000,
    premiumAmount: 42000,
    paymentFrequency: 'Half-Yearly',
    termYears: 15,
    paidCount: 4,
    nextDueOffsetDays: -44, // Overdue
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-24-100106',
    fullName: 'Ananya Chatterjee',
    email: 'ananya.chatterjee@example.com',
    phone: '+91 98300 66211',
    address: '15A, Ballygunge Circular Road',
    city: 'Kolkata',
    nomineeName: 'Subir Chatterjee',
    nomineeRelation: 'Father',
    planName: 'New Children Money Back (932)',
    planType: 'Child Plan',
    sumAssured: 1200000,
    premiumAmount: 11200,
    paymentFrequency: 'Quarterly',
    termYears: 18,
    paidCount: 4,
    nextDueOffsetDays: 22, // Active
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-23-100107',
    fullName: 'Mohammed Farhan',
    email: 'm.farhan@example.com',
    phone: '+91 98490 55104',
    address: 'Plot 29, Banjara Hills Road 12',
    city: 'Hyderabad',
    nomineeName: 'Zoya Farhan',
    nomineeRelation: 'Spouse',
    planName: 'SIIP (Plan 852)',
    planType: 'ULIP',
    sumAssured: 2000000,
    premiumAmount: 15000,
    paymentFrequency: 'Monthly',
    termYears: 15,
    paidCount: 7,
    nextDueOffsetDays: 5, // Due Soon
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-22-100108',
    fullName: 'Kavita Iyer',
    email: 'kavita.iyer@example.com',
    phone: '+91 98401 88723',
    address: '92, Adyar Crescent Street',
    city: 'Chennai',
    nomineeName: 'Suresh Iyer',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Labh (Plan 936)',
    planType: 'Endowment',
    sumAssured: 1800000,
    premiumAmount: 16400,
    paymentFrequency: 'Quarterly',
    termYears: 16,
    paidCount: 6,
    nextDueOffsetDays: 45, // Active
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-21-100109',
    fullName: 'Sandeep Verma',
    email: 'sandeep.verma@example.com',
    phone: '+91 99280 11902',
    address: '14, Malviya Nagar Sector 4',
    city: 'Jaipur',
    nomineeName: 'Neha Verma',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Lakshya (Plan 933)',
    planType: 'Endowment',
    sumAssured: 1000000,
    premiumAmount: 9800,
    paymentFrequency: 'Quarterly',
    termYears: 21,
    paidCount: 5,
    nextDueOffsetDays: -75, // Overdue / Lapsed
    forceStatus: 'Lapsed',
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-24-100110',
    fullName: 'Meenakshi Sundaram',
    email: 'meenakshi.s@example.com',
    phone: '+91 94430 99811',
    address: '5, Race Course Road',
    city: 'Coimbatore',
    nomineeName: 'Karthik Sundaram',
    nomineeRelation: 'Son',
    planName: 'Jeevan Shanti (Plan 858)',
    planType: 'Pension Plan',
    sumAssured: 2200000,
    premiumAmount: 36500,
    paymentFrequency: 'Half-Yearly',
    termYears: 12,
    paidCount: 3,
    nextDueOffsetDays: 2, // Due Soon
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-23-100111',
    fullName: 'Deepak Joshi',
    email: 'deepak.joshi@example.com',
    phone: '+91 98260 33145',
    address: '88, Vijay Nagar Scheme 54',
    city: 'Indore',
    nomineeName: 'Pooja Joshi',
    nomineeRelation: 'Spouse',
    planName: 'New Endowment (Plan 914)',
    planType: 'Endowment',
    sumAssured: 800000,
    premiumAmount: 6500,
    paymentFrequency: 'Monthly',
    termYears: 20,
    paidCount: 9,
    nextDueOffsetDays: 19, // Active
    agentIndex: 0,
  },
  {
    policyNumber: 'LIC-24-100112',
    fullName: 'Ritu Malhotra',
    email: 'ritu.malhotra@example.com',
    phone: '+91 98712 44019',
    address: 'C-19, Sector 50',
    city: 'Noida',
    nomineeName: 'Manish Malhotra',
    nomineeRelation: 'Spouse',
    planName: 'Bima Jyoti (Plan 860)',
    planType: 'Money Back',
    sumAssured: 1600000,
    premiumAmount: 19200,
    paymentFrequency: 'Quarterly',
    termYears: 15,
    paidCount: 3,
    nextDueOffsetDays: -12, // Grace Period
    agentIndex: 0,
  },
  // Assigned to second agent (demonstrates backend RBAC scoping!)
  {
    policyNumber: 'LIC-23-100113',
    fullName: 'Arjun Reddy',
    email: 'arjun.reddy@example.com',
    phone: '+91 98660 77310',
    address: '45, Jubilee Hills Phase 2',
    city: 'Hyderabad',
    nomineeName: 'Divya Reddy',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Amar (Plan 855)',
    planType: 'Term Plan',
    sumAssured: 7500000,
    premiumAmount: 31500,
    paymentFrequency: 'Yearly',
    termYears: 25,
    paidCount: 2,
    nextDueOffsetDays: 60, // Active
    agentIndex: 1,
  },
  {
    policyNumber: 'LIC-24-100114',
    fullName: 'Nandini Rao',
    email: 'nandini.rao@example.com',
    phone: '+91 99001 55421',
    address: '112, Koramangala 4th Block',
    city: 'Bengaluru',
    nomineeName: 'Prakash Rao',
    nomineeRelation: 'Father',
    planName: 'Jeevan Tarun (Plan 934)',
    planType: 'Child Plan',
    sumAssured: 1400000,
    premiumAmount: 13800,
    paymentFrequency: 'Quarterly',
    termYears: 20,
    paidCount: 4,
    nextDueOffsetDays: 4, // Due Soon
    agentIndex: 1,
  },
  {
    policyNumber: 'LIC-22-100115',
    fullName: 'Harish Tiwari',
    email: 'harish.tiwari@example.com',
    phone: '+91 94150 22890',
    address: '23, Gomti Nagar Extension',
    city: 'Lucknow',
    nomineeName: 'Rekha Tiwari',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Umang (Plan 945)',
    planType: 'Whole Life',
    sumAssured: 1200000,
    premiumAmount: 10500,
    paymentFrequency: 'Quarterly',
    termYears: 30,
    paidCount: 5,
    nextDueOffsetDays: -38, // Overdue
    agentIndex: 1,
  },
  {
    policyNumber: 'LIC-23-100116',
    fullName: 'Swati Banerjee',
    email: 'swati.banerjee@example.com',
    phone: '+91 98311 40928',
    address: '61, Salt Lake Sector 2',
    city: 'Kolkata',
    nomineeName: 'Arijit Banerjee',
    nomineeRelation: 'Spouse',
    planName: 'Nivesh Plus (Plan 849)',
    planType: 'ULIP',
    sumAssured: 2000000,
    premiumAmount: 28000,
    paymentFrequency: 'Half-Yearly',
    termYears: 15,
    paidCount: 3,
    nextDueOffsetDays: 34, // Active
    agentIndex: 1,
  },
  {
    policyNumber: 'LIC-24-100117',
    fullName: 'Karan Mehta',
    email: 'karan.mehta@example.com',
    phone: '+91 98209 61230',
    address: '904, Sea View Towers, Worli',
    city: 'Mumbai',
    nomineeName: 'Aditi Mehta',
    nomineeRelation: 'Spouse',
    planName: 'Jeevan Anand (Plan 915)',
    planType: 'Endowment',
    sumAssured: 3500000,
    premiumAmount: 22500,
    paymentFrequency: 'Quarterly',
    termYears: 20,
    paidCount: 4,
    nextDueOffsetDays: 28, // Active
    agentIndex: 1,
  },
  {
    policyNumber: 'LIC-23-100118',
    fullName: 'Bhavna Patel',
    email: 'bhavna.patel@example.com',
    phone: '+91 98980 14789',
    address: '12, Alkapuri Main Road',
    city: 'Vadodara',
    nomineeName: 'Nilesh Patel',
    nomineeRelation: 'Spouse',
    planName: 'New Money Back (Plan 920)',
    planType: 'Money Back',
    sumAssured: 900000,
    premiumAmount: 7800,
    paymentFrequency: 'Monthly',
    termYears: 20,
    paidCount: 6,
    nextDueOffsetDays: -11, // Grace Period
    agentIndex: 1,
  },
];

const PAYMENT_METHODS = ['UPI', 'Net Banking', 'Card', 'Bank Transfer', 'Cash', 'Cheque'];

async function seedDatabase({ force = false } = {}) {
  const existingUsers = await User.countDocuments();
  const existingPolicies = await PolicyHolder.countDocuments();

  if (!force && existingUsers > 0 && existingPolicies > 0) {
    console.log('[Seed] Database already contains data — skipping seed.');
    return;
  }

  if (force) {
    await Promise.all([
      User.deleteMany({}),
      PolicyHolder.deleteMany({}),
      Installment.deleteMany({}),
      Payment.deleteMany({}),
      Reconciliation.deleteMany({}),
      Notification.deleteMany({}),
    ]);
  }

  console.log('[Seed] Seeding users, 18 policy holders, installments, payments, reconciliations & notifications...');

  // 1. Seed Users (all 3 roles + extra agent)
  const adminUser = await User.create({
    name: 'Aarav Menon',
    email: 'admin@pcs-lic.com',
    password: 'Admin@123',
    role: 'Admin',
    employeeId: 'EMP-ADM-001',
    branch: 'Mumbai Central Branch (042)',
    phone: '+91 98200 00001',
  });

  const cashierUser = await User.create({
    name: 'Neha Deshmukh',
    email: 'cashier@pcs-lic.com',
    password: 'Cashier@123',
    role: 'Cashier',
    employeeId: 'EMP-CSH-014',
    branch: 'Mumbai Central Branch (042)',
    phone: '+91 98200 00002',
  });

  const agent1 = await User.create({
    name: 'Rohan Kulkarni',
    email: 'agent@pcs-lic.com',
    password: 'Agent@123',
    role: 'Agent',
    employeeId: 'AGT-LIC-204',
    branch: 'Mumbai Central Branch (042)',
    phone: '+91 98200 00003',
  });

  const agent2 = await User.create({
    name: 'Siddharth Rao',
    email: 'agent2@pcs-lic.com',
    password: 'Agent@123',
    role: 'Agent',
    employeeId: 'AGT-LIC-219',
    branch: 'Pune Regional Branch (051)',
    phone: '+91 98200 00004',
  });

  const agents = [agent1, agent2];
  const today = new Date();
  const createdPayments = [];
  let receiptSeq = 1001;

  // 2. Seed Policy Holders, Installments, and historical Payments
  for (let i = 0; i < SEED_POLICY_HOLDERS.length; i++) {
    const item = SEED_POLICY_HOLDERS[i];
    const assignedAgent = agents[item.agentIndex] || agent1;
    const freqMonths = FREQUENCY_MONTHS[item.paymentFrequency];
    const gracePeriodDays = getGraceDays(item.paymentFrequency);

    // Anchor next due date relative to today
    const nextDueDate = addDays(today, item.nextDueOffsetDays);
    nextDueDate.setHours(0, 0, 0, 0);
    const startDate = addMonths(nextDueDate, -(item.paidCount * freqMonths));
    const maturityDate = addMonths(startDate, item.termYears * 12);

    let derivedStatus = 'Active';
    if (item.forceStatus) {
      derivedStatus = item.forceStatus;
    } else if (item.nextDueOffsetDays < -gracePeriodDays) {
      derivedStatus = 'Overdue';
    } else if (item.nextDueOffsetDays < 0) {
      derivedStatus = 'Grace Period';
    }

    const policyHolder = await PolicyHolder.create({
      policyNumber: item.policyNumber,
      fullName: item.fullName,
      email: item.email,
      phone: item.phone,
      address: item.address,
      city: item.city,
      dateOfBirth: new Date(1975 + (i % 20), (i * 3) % 12, 5 + (i % 20)),
      nomineeName: item.nomineeName,
      nomineeRelation: item.nomineeRelation,
      planName: item.planName,
      planType: item.planType,
      sumAssured: item.sumAssured,
      premiumAmount: item.premiumAmount,
      paymentFrequency: item.paymentFrequency,
      termYears: item.termYears,
      startDate,
      maturityDate,
      nextDueDate,
      gracePeriodDays,
      status: derivedStatus,
      assignedAgent: assignedAgent._id,
      branch: assignedAgent.branch,
    });

    const totalScheduled = Math.max(item.paidCount + 4, 8);

    for (let k = 1; k <= totalScheduled; k++) {
      const dueDate = addMonths(startDate, (k - 1) * freqMonths);
      dueDate.setHours(0, 0, 0, 0);
      const graceEndDate = addDays(dueDate, gracePeriodDays);
      const isPaid = k <= item.paidCount;

      let paidDate = null;
      if (isPaid) {
        if (k === item.paidCount && i < 3) {
          // Make first 3 policies have payments TODAY so Daily Collections is populated!
          paidDate = new Date(today);
          paidDate.setHours(9 + i * 2, 15 + i * 10, 0, 0);
        } else if (k === item.paidCount && i < 6) {
          // Recent payments within past week
          paidDate = addDays(today, -(i - 1));
          paidDate.setHours(11 + i, 20, 0, 0);
        } else {
          // Spread historical payments realistically around their due dates
          const jitter = ((i + k) % 7) - 3;
          paidDate = addDays(dueDate, jitter);
          if (paidDate > today) {
            paidDate = addDays(today, -((i % 5) + 1));
          }
          paidDate.setHours(10 + ((i + k) % 6), 10 + ((i * 7) % 45), 0, 0);
        }
      }

      const instStatus = computeInstallmentStatus(dueDate, gracePeriodDays, isPaid, today);
      const lateFee = isPaid ? 0 : calculateLateFee(item.premiumAmount, dueDate, today);

      const installment = await Installment.create({
        policyHolder: policyHolder._id,
        policyNumber: policyHolder.policyNumber,
        installmentNumber: k,
        totalScheduled,
        dueDate,
        graceEndDate,
        amountDue: item.premiumAmount,
        lateFee,
        amountPaid: isPaid ? item.premiumAmount : 0,
        status: instStatus,
        paidDate,
        reminderCount: instStatus === 'Grace Period' || instStatus === 'Overdue' ? 2 : instStatus === 'Due Soon' ? 1 : 0,
        lastReminderAt: instStatus === 'Grace Period' || instStatus === 'Overdue' || instStatus === 'Due Soon' ? addDays(today, -2) : null,
      });

      if (isPaid) {
        const method = PAYMENT_METHODS[(i + k) % PAYMENT_METHODS.length];
        const gstAmount = calculateGST(item.premiumAmount, item.planType);
        const totalPaid = item.premiumAmount + gstAmount;
        const pDateStr = `${paidDate.getFullYear()}${String(paidDate.getMonth() + 1).padStart(2, '0')}${String(paidDate.getDate()).padStart(2, '0')}`;
        const receiptNumber = `RCP-${pDateStr}-${receiptSeq++}`;
        const refPrefix = method === 'UPI' ? 'UPI' : method === 'Cash' ? 'CSH' : method === 'Cheque' ? 'CHQ' : 'TXN';
        const transactionReference = `${refPrefix}${20260000 + receiptSeq}`;

        // Assign reconciliation statuses to demonstrate reconciliation module
        let recStatus = 'Matched';
        if (receiptSeq % 13 === 0) recStatus = 'Discrepancy';
        else if (paidDate > addDays(today, -3)) recStatus = 'Pending';

        const payment = await Payment.create({
          receiptNumber,
          policyHolder: policyHolder._id,
          policyNumber: policyHolder.policyNumber,
          installment: installment._id,
          installmentNumber: k,
          baseAmount: item.premiumAmount,
          lateFee: 0,
          gstAmount,
          amount: totalPaid,
          paymentMethod: method,
          transactionReference,
          paymentDate: paidDate,
          status: 'Completed',
          reconciliationStatus: recStatus,
          collectedBy: k % 3 === 0 ? adminUser._id : cashierUser._id,
          assignedAgent: assignedAgent._id,
          remarks: `Installment #${k} (${item.paymentFrequency}) renewal premium`,
        });

        installment.payment = payment._id;
        await installment.save();
        createdPayments.push({ payment, policyHolder });
      }
    }
  }

  // 3. Seed Reconciliation batch records (Matched + Discrepancies + Resolved)
  const batchCode = `REC-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const recentMatched = createdPayments.slice(-8);

  for (let i = 0; i < recentMatched.length; i++) {
    const { payment } = recentMatched[i];
    if (i === 1) {
      // Amount mismatch discrepancy
      const bankAmt = payment.amount - 500;
      await Reconciliation.create({
        batchCode,
        statementDate: addDays(today, -1),
        payment: payment._id,
        receiptNumber: payment.receiptNumber,
        policyNumber: payment.policyNumber,
        bankReference: payment.transactionReference,
        paymentMethod: payment.paymentMethod,
        systemAmount: payment.amount,
        bankAmount: bankAmt,
        difference: payment.amount - bankAmt,
        status: 'Discrepancy',
        discrepancyType: 'Amount Mismatch',
        notes: 'Bank settlement credited ₹500 less than receipt total (possible gateway fee deduction).',
        checkedBy: cashierUser._id,
      });
      payment.reconciliationStatus = 'Discrepancy';
      await payment.save();
    } else if (i === 3) {
      // Missing in bank discrepancy
      await Reconciliation.create({
        batchCode,
        statementDate: addDays(today, -1),
        payment: payment._id,
        receiptNumber: payment.receiptNumber,
        policyNumber: payment.policyNumber,
        bankReference: payment.transactionReference,
        paymentMethod: payment.paymentMethod,
        systemAmount: payment.amount,
        bankAmount: 0,
        difference: payment.amount,
        status: 'Discrepancy',
        discrepancyType: 'Missing in Bank',
        notes: 'Receipt issued in branch; awaiting clearing house bank credit entry.',
        checkedBy: adminUser._id,
      });
      payment.reconciliationStatus = 'Discrepancy';
      await payment.save();
    } else if (i === 5) {
      // Resolved discrepancy
      await Reconciliation.create({
        batchCode,
        statementDate: addDays(today, -3),
        payment: payment._id,
        receiptNumber: payment.receiptNumber,
        policyNumber: payment.policyNumber,
        bankReference: payment.transactionReference,
        paymentMethod: payment.paymentMethod,
        systemAmount: payment.amount,
        bankAmount: payment.amount,
        difference: 0,
        status: 'Resolved',
        discrepancyType: 'Duplicate Entry',
        notes: 'Gateway sent duplicate webhook notification; verified single debit on bank statement.',
        resolutionNote: 'Confirmed with HDFC settlement desk. Single debit verified; duplicate alert closed.',
        checkedBy: cashierUser._id,
        resolvedBy: adminUser._id,
        resolvedAt: addDays(today, -1),
      });
      payment.reconciliationStatus = 'Resolved';
      await payment.save();
    } else {
      await Reconciliation.create({
        batchCode,
        statementDate: addDays(today, -1),
        payment: payment._id,
        receiptNumber: payment.receiptNumber,
        policyNumber: payment.policyNumber,
        bankReference: payment.transactionReference,
        paymentMethod: payment.paymentMethod,
        systemAmount: payment.amount,
        bankAmount: payment.amount,
        difference: 0,
        status: 'Matched',
        discrepancyType: 'None',
        notes: 'Auto-matched with bank settlement statement.',
        checkedBy: cashierUser._id,
      });
      payment.reconciliationStatus = 'Matched';
      await payment.save();
    }
  }

  // Unmatched bank entry (Missing in System)
  await Reconciliation.create({
    batchCode,
    statementDate: today,
    payment: null,
    receiptNumber: '',
    policyNumber: 'LIC-23-100103',
    bankReference: 'NEFT8829104431',
    paymentMethod: 'Bank Transfer',
    systemAmount: 0,
    bankAmount: 8569,
    difference: -8569,
    status: 'Discrepancy',
    discrepancyType: 'Missing in System',
    notes: 'Direct NEFT received in nodal account without corresponding receipt generated in system.',
    checkedBy: adminUser._id,
  });

  // 4. Seed Simulated Notifications & Reminders
  const alertPolicies = await PolicyHolder.find({
    status: { $in: ['Grace Period', 'Overdue', 'Lapsed'] },
  }).limit(6);

  for (let i = 0; i < alertPolicies.length; i++) {
    const p = alertPolicies[i];
    const isOverdue = p.status === 'Overdue' || p.status === 'Lapsed';
    await Notification.create({
      policyHolder: p._id,
      policyNumber: p.policyNumber,
      channel: i % 3 === 0 ? 'SMS' : 'Email',
      category: isOverdue ? 'Overdue Notice' : 'Grace Period Alert',
      recipientName: p.fullName,
      recipientContact: i % 3 === 0 ? p.phone : p.email,
      subject: isOverdue
        ? `Urgent: Overdue Premium Notice for Policy ${p.policyNumber}`
        : `Grace Period Reminder: Policy ${p.policyNumber} (${p.planName})`,
      message: isOverdue
        ? `Dear ${p.fullName}, your renewal premium of ₹${p.premiumAmount.toLocaleString('en-IN')} for ${p.planName} (${p.policyNumber}) is overdue. Please pay promptly to reinstate policy benefits and avoid lapse charges.`
        : `Dear ${p.fullName}, your policy ${p.policyNumber} is currently within the ${p.gracePeriodDays}-day grace period. Kindly remit ₹${p.premiumAmount.toLocaleString('en-IN')} before grace expiry to keep your cover active.`,
      status: 'Sent (Simulated)',
      sentBy: adminUser._id,
      sentAt: addDays(today, -(i % 4)),
    });
  }

  console.log('[Seed] Done!');
  console.log('  - Users seeded: 4 (Admin, Cashier, 2 Agents)');
  console.log(`  - Policy Holders seeded: ${SEED_POLICY_HOLDERS.length}`);
  console.log(`  - Payments seeded: ${createdPayments.length}`);
  console.log('  - Demo Logins:');
  console.log('      Admin:   admin@pcs-lic.com / Admin@123');
  console.log('      Cashier: cashier@pcs-lic.com / Cashier@123');
  console.log('      Agent:   agent@pcs-lic.com / Agent@123');
}

module.exports = { seedDatabase };
