const mongoose = require('mongoose');

const faqSchema = new mongoose.Schema({
  question: { type: String, required: true },
  answer: { type: String, required: true }
});

const policySchema = new mongoose.Schema({
  category: { type: String, required: true },
  title: { type: String, required: true },
  content: { type: String, required: true },
  keywords: [{ type: String }],
  faqs: [faqSchema]
}, { timestamps: true });

module.exports = mongoose.model('Policy', policySchema);
