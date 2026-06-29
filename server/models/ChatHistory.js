const mongoose = require('mongoose');

const chatHistorySchema = new mongoose.Schema({
  userId: { type: String, required: true },
  question: { type: String, required: true },
  answer: { type: String, required: true },
  contextUsed: { type: Array, default: [] },
  confidenceScore: { type: Number, default: 0 },
  ticketCreated: { type: Boolean, default: false },
  ticketId: { type: String, default: null }
}, { timestamps: true });

module.exports = mongoose.model('ChatHistory', chatHistorySchema);
