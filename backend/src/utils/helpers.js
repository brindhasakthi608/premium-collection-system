const crypto = require('crypto');

const FREQUENCY_MONTHS = {
  Monthly: 1,
  Quarterly: 3,
  'Half-Yearly': 6,
  Yearly: 12,
};

const GRACE_DAYS_BY_FREQ = {
  Monthly: 15,
  Quarterly: 30,
  'Half-Yearly': 30,
  Yearly: 30,
};

function addMonths(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setMonth(d.getMonth() + months);
  if (d.getDate() < day) {
    d.setDate(0);
  }
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function getGraceDays(frequency) {
  return GRACE_DAYS_BY_FREQ[frequency] ?? 30;
}

function calculateLateFee(premiumAmount, dueDate, paymentDate = new Date()) {
  const due = new Date(dueDate);
  const paid = new Date(paymentDate);
  const diffMs = paid.getTime() - due.getTime();
  const daysLate = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (daysLate <= 15) return 0;
  // Standard simulated late interest: 9% p.a. simple interest pro-rated monthly, capped at 10%
  const monthsLate = Math.ceil(daysLate / 30);
  const raw = Math.round(premiumAmount * 0.0075 * monthsLate);
  return Math.min(raw, Math.round(premiumAmount * 0.1));
}

function computeInstallmentStatus(dueDate, gracePeriodDays, isPaid = false, now = new Date()) {
  if (isPaid) return 'Paid';
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  const graceEnd = addDays(due, gracePeriodDays);
  const daysUntilDue = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (daysUntilDue > 7) return 'Pending';
  if (daysUntilDue >= 0) return 'Due Soon';
  if (today <= graceEnd) return 'Grace Period';
  return 'Overdue';
}

function generateReceiptNumber() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  const seq = String(Math.floor(1000 + Math.random() * 9000));
  return `RCP-${y}${m}${day}-${seq}${rand.slice(0, 2)}`;
}

function generatePolicyNumber() {
  const prefix = 'LIC';
  const year = String(new Date().getFullYear()).slice(-2);
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `${prefix}-${year}-${rand}`;
}

function generateBatchCode(prefix = 'REC') {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix}-${y}${m}${day}-${rand}`;
}

function formatINR(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

function calculateGST(baseAmount, planType) {
  // Standard illustrative 4.5% renewal GST for endowment/money back, 18% for term/ULIP (kept compact & realistic)
  const rate = planType === 'Term Plan' || planType === 'ULIP' ? 0.18 : 0.045;
  return Math.round(baseAmount * rate);
}

function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

module.exports = {
  FREQUENCY_MONTHS,
  GRACE_DAYS_BY_FREQ,
  addMonths,
  addDays,
  getGraceDays,
  calculateLateFee,
  computeInstallmentStatus,
  generateReceiptNumber,
  generatePolicyNumber,
  generateBatchCode,
  formatINR,
  calculateGST,
  startOfDay,
  endOfDay,
};
