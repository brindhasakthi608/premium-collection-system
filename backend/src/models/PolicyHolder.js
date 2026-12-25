const mongoose = require('mongoose');

const policyHolderSchema = new mongoose.Schema(
  {
    policyNumber: {
      type: String,
      required: [true, 'Policy number is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    fullName: {
      type: String,
      required: [true, 'Policy holder name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      trim: true,
      default: 'Mumbai',
    },
    dateOfBirth: {
      type: Date,
      default: null,
    },
    nomineeName: {
      type: String,
      trim: true,
      default: '',
    },
    nomineeRelation: {
      type: String,
      trim: true,
      default: 'Spouse',
    },
    planName: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
    },
    planType: {
      type: String,
      enum: [
        'Endowment',
        'Whole Life',
        'Money Back',
        'Term Plan',
        'Pension Plan',
        'Child Plan',
        'ULIP',
      ],
      required: [true, 'Plan type is required'],
    },
    sumAssured: {
      type: Number,
      required: [true, 'Sum assured is required'],
      min: [10000, 'Sum assured must be at least 10,000'],
    },
    premiumAmount: {
      type: Number,
      required: [true, 'Premium amount is required'],
      min: [100, 'Premium amount must be at least 100'],
    },
    paymentFrequency: {
      type: String,
      enum: ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'],
      required: [true, 'Payment frequency is required'],
      default: 'Quarterly',
    },
    termYears: {
      type: Number,
      required: true,
      min: [1, 'Term must be at least 1 year'],
      max: [50, 'Term cannot exceed 50 years'],
      default: 15,
    },
    startDate: {
      type: Date,
      required: [true, 'Policy start date is required'],
    },
    maturityDate: {
      type: Date,
      required: [true, 'Maturity date is required'],
    },
    nextDueDate: {
      type: Date,
      required: [true, 'Next due date is required'],
    },
    gracePeriodDays: {
      type: Number,
      default: 30,
      min: 0,
      max: 60,
    },
    status: {
      type: String,
      enum: ['Active', 'Grace Period', 'Overdue', 'Lapsed', 'Matured'],
      default: 'Active',
    },
    assignedAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    branch: {
      type: String,
      trim: true,
      default: 'Mumbai Central Branch (042)',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

policyHolderSchema.index({ policyNumber: 1, fullName: 1, status: 1 });
policyHolderSchema.index({ assignedAgent: 1 });
policyHolderSchema.index({ nextDueDate: 1 });

module.exports = mongoose.model('PolicyHolder', policyHolderSchema);
