const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    policyHolder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PolicyHolder',
      required: true,
      index: true,
    },
    policyNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    installment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Installment',
      default: null,
    },
    installmentNumber: {
      type: Number,
      default: null,
    },
    baseAmount: {
      type: Number,
      required: [true, 'Base premium amount is required'],
      min: [1, 'Base amount must be greater than 0'],
    },
    lateFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    gstAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    amount: {
      type: Number,
      required: [true, 'Total payment amount is required'],
      min: [1, 'Total amount must be greater than 0'],
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Net Banking', 'Bank Transfer', 'Cheque'],
      required: [true, 'Payment method is required'],
    },
    transactionReference: {
      type: String,
      trim: true,
      default: '',
    },
    paymentDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    status: {
      type: String,
      enum: ['Completed', 'Pending', 'Voided', 'Refunded'],
      default: 'Completed',
      index: true,
    },
    reconciliationStatus: {
      type: String,
      enum: ['Pending', 'Matched', 'Discrepancy', 'Resolved'],
      default: 'Pending',
    },
    collectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isBulkEntry: {
      type: Boolean,
      default: false,
    },
    bulkBatchId: {
      type: String,
      default: null,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
    voidReason: {
      type: String,
      trim: true,
      default: '',
    },
    voidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    voidedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

paymentSchema.index({ paymentDate: -1, status: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
