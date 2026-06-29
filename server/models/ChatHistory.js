const mongoose = require('mongoose');

const citationSchema = new mongoose.Schema(
  {
    policyTitle: { type: String, required: true },
    section: { type: String, default: '' }
  },
  { _id: false }
);

const chatHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true },
  employeeName: { type: String, default: 'Employee' },
  question: { type: String, required: true },
  answer: { type: String, required: true },
  contextUsed: { type: Array, default: [] },
  citations: { type: [citationSchema], default: [] },
  confidenceScore: { type: Number, default: 0 },
  ticketCreated: { type: Boolean, default: false },
  ticketId: { type: String, default: null },
  feedback: { type: String, enum: ['helpful', 'not_helpful', null], default: null }
}, { timestamps: true });

module.exports = mongoose.model('ChatHistory', chatHistorySchema);
