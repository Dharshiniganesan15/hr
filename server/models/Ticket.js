const mongoose = require('mongoose');

const chatTurnSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ['employee', 'assistant'], required: true },
    text: { type: String, required: true }
  },
  { _id: false }
);

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: { type: String, required: true, unique: true },
    employeeId: { type: String, default: null },
    employeeName: { type: String, default: 'Employee' },
    subject: { type: String, required: true },
    question: { type: String, default: '' },
    description: { type: String, default: '' },
    category: { type: String, default: 'General' },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    assignedTo: { type: String, default: 'HR Team' },
    source: { type: String, default: 'ai_assistant' },
    chatHistory: { type: [chatTurnSchema], default: [] },
    resolvedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ticket', ticketSchema);
