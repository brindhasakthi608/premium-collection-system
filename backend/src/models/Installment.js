const mongoose = require('mongoose');

const installmentSchema = new mongoose.Schema(
  {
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
    installmentNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    totalScheduled: {
      type: Number,
      required: true,
      min: 1,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    graceEndDate: {
      type: Date,
      required: true,
    },
    amountDue: {
      type: Number,
      required: true,
      min: 0,
    },
    lateFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    amountPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['Paid', 'Pending', 'Due Soon', 'Grace Period', 'Overdue', 'Waived'],
      default: 'Pending',
      index: true,
    },
    paidDate: {
      type: Date,
      default: null,
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    reminderCount: {
      type: Number,
      default: 0,
    },
    lastReminderAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

installmentSchema.index({ policyHolder: 1, installmentNumber: 1 }, { unique: true });

module.exports = mongoose.model('Installment', installmentSchema);
