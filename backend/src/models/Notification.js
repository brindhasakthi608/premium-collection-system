const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    policyHolder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PolicyHolder',
      default: null,
    },
    policyNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    installment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Installment',
      default: null,
    },
    channel: {
      type: String,
      enum: ['Email', 'SMS', 'System'],
      default: 'Email',
    },
    category: {
      type: String,
      enum: ['Due Reminder', 'Grace Period Alert', 'Overdue Notice', 'Payment Receipt', 'Reconciliation Alert'],
      default: 'Due Reminder',
    },
    recipientName: {
      type: String,
      required: true,
      trim: true,
    },
    recipientContact: {
      type: String,
      required: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Sent (Simulated)', 'Delivered (Simulated)', 'Read'],
      default: 'Sent (Simulated)',
    },
    sentBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ sentAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
