const mongoose = require('mongoose');

const knowledgeBaseSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Knowledge Base name is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    department: {
      type: String,
      default: 'General',
    },
    accessControl: {
      type: String,
      enum: ['all_employees', 'restricted'],
      default: 'all_employees',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('KnowledgeBase', knowledgeBaseSchema);