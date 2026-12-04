const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema(
  {
    organizationName: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
    },
    domain: {
      type: String,
      trim: true,
      lowercase: true,
    },
    subscriptionPlan: {
      type: String,
      enum: ['free', 'pro', 'enterprise'],
      default: 'free',
    },
    settings: {
      maxDocuments: { type: Number, default: 50 },
      monthlyTokenLimit: { type: Number, default: 500000 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Organization', organizationSchema);