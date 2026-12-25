const mongoose = require('mongoose');

const reconciliationSchema = new mongoose.Schema(
  {
    batchCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    statementDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    receiptNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    policyNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    bankReference: {
      type: String,
      trim: true,
      default: '',
    },
    paymentMethod: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Net Banking', 'Bank Transfer', 'Cheque', 'Unknown'],
      default: 'Bank Transfer',
    },
    systemAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    bankAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    difference: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Matched', 'Discrepancy', 'Resolved'],
      default: 'Matched',
      index: true,
    },
    discrepancyType: {
      type: String,
      enum: [
        'None',
        'Amount Mismatch',
        'Missing in Bank',
        'Missing in System',
        'Duplicate Entry',
        'Cheque Bounce',
      ],
      default: 'None',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    resolutionNote: {
      type: String,
      trim: true,
      default: '',
    },
    checkedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

reconciliationSchema.index({ batchCode: 1, status: 1 });

module.exports = mongoose.model('Reconciliation', reconciliationSchema);
