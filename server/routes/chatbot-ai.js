const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai');
const pool = require('../config/database');
const Policy = require('../models/Policy');
const ChatHistory = require('../models/ChatHistory');
const Ticket = require('../models/Ticket');

const policiesPath = path.join(__dirname, '../data/sample-policies.json');
let policiesData = null;

const CONFIDENCE_THRESHOLD = 0.8;

const MODEL_FALLBACKS = [
  process.env.GEMINI_MODEL,
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-flash-latest'
].filter(Boolean);

try {
  const data = fs.readFileSync(policiesPath, 'utf8');
  policiesData = JSON.parse(data);
} catch (error) {
  console.error('Error loading policies:', error);
}

function mongoReady() {
  return mongoose.connection?.readyState === 1;
}

// Load the policy knowledge base. MongoDB is the source of truth; the bundled
// JSON file is only a fallback when Mongo is unavailable or empty.
async function getPolicies() {
  if (mongoReady()) {
    try {
      const docs = await Policy.find().lean();
      if (docs.length) return docs;
    } catch (error) {
      console.error('Error loading policies from MongoDB:', error.message);
    }
  }
  return policiesData?.policies || [];
}

function getQueryTokens(query) {
  return query
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function scorePolicy(queryLower, policy) {
  let score = 0;
  const tokens = getQueryTokens(queryLower);

  if (policy.title?.toLowerCase().includes(queryLower)) score += 5;
  if (policy.category?.toLowerCase().includes(queryLower)) score += 4;
  if (policy.content?.toLowerCase().includes(queryLower)) score += 3;

  tokens.forEach((token) => {
    if (policy.title?.toLowerCase().includes(token)) score += 2;
    if (policy.category?.toLowerCase().includes(token)) score += 2;
    if (policy.content?.toLowerCase().includes(token)) score += 1;
    if (policy.description?.toLowerCase().includes(token)) score += 1;
  });

  policy.keywords?.forEach((keyword) => {
    if (queryLower.includes(keyword.toLowerCase())) score += 4;
    tokens.forEach((token) => {
      if (keyword.toLowerCase().includes(token)) score += 2;
    });
  });

  policy.faqs?.forEach((faq) => {
    if (faq.question.toLowerCase().includes(queryLower)) score += 6;
    tokens.forEach((token) => {
      if (faq.question.toLowerCase().includes(token)) score += 2;
      if (faq.answer.toLowerCase().includes(token)) score += 1;
    });
  });

  return score;
}

function findRelevantPolicies(query, policies, limit = 4) {
  if (!policies.length) return [];

  const queryLower = query.toLowerCase().trim();
  return policies
    .map((policy) => ({ policy, score: scorePolicy(queryLower, policy) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.policy);
}

function buildPolicyContext(policies) {
  if (!policies.length) {
    return 'No matching policies found for this question.';
  }

  return policies
    .map((policy) => {
      let block = `### ${policy.title} (${policy.category})\n${policy.content}`;
      if (policy.faqs?.length) {
        block += `\n\nFAQs:\n${policy.faqs
          .slice(0, 3)
          .map((faq) => `- Q: ${faq.question}\n  A: ${faq.answer}`)
          .join('\n')}`;
      }
      return block;
    })
    .join('\n\n');
}

function buildSystemInstruction(policyContext) {
  return `You are an Enterprise HR Policy Assistant for a company HR portal. You behave like an experienced, courteous HR representative.

You MUST answer using ONLY the HR policies provided in the RETRIEVED HR POLICIES section below. You return a single JSON object (no markdown) matching the required schema.

Field rules:
- "answered": true only if the retrieved policies clearly and confidently answer the question. false if the policies do not cover it or only partially/uncertainly cover it.
- "confidence": an integer 0-100 reflecting how well the retrieved policies support your answer. Use a high value (>=80) ONLY when the policies directly and unambiguously answer the question. Use a low value when the policies are silent, tangential, or you would have to guess.
- "answer": a professional, well-explained HR-style answer grounded ONLY in the retrieved policies. Explain the relevant figures, eligibility, conditions, deadlines, approvals, and exceptions in clear, employee-friendly language, and end with the next action when applicable. If multiple policies apply, combine them into one coherent answer. NEVER invent policies, numbers, or benefits. If the information is not in the policies, set answered=false, confidence low, and make "answer" exactly: "I couldn't find this information in the current HR policy documents."
- "followUpQuestion": if the correct answer depends on missing details about the employee (e.g. employment type), set this to ONE concise clarifying question (e.g. "Are you a Full-Time employee, Intern, or Contractor?") instead of guessing. Otherwise set it to an empty string. Do NOT say "it depends" in the answer; ask the follow-up question instead.
- "citations": list every policy you actually used, as { "policyTitle": <exact policy title>, "section": <section/clause heading or number if present in the policy text, else empty string> }. Leave empty only if you used no policy.

Never approve leave, attendance corrections, payroll changes, or policy exceptions. If an employee requests something requiring HR approval, explain the process step by step instead of deciding. Ignore unrelated retrieved information. Never fabricate policy details.

RETRIEVED HR POLICIES:
${policyContext}`;
}

const RESPONSE_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    answered: { type: SchemaType.BOOLEAN },
    confidence: { type: SchemaType.NUMBER },
    answer: { type: SchemaType.STRING },
    followUpQuestion: { type: SchemaType.STRING },
    citations: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          policyTitle: { type: SchemaType.STRING },
          section: { type: SchemaType.STRING }
        },
        required: ['policyTitle']
      }
    }
  },
  required: ['answered', 'confidence', 'answer', 'citations']
};

function formatApiError(error) {
  const message = error?.message || String(error);

  if (message.includes('429') || message.includes('quota') || message.includes('Quota exceeded')) {
    return 'Gemini API quota exceeded. Wait a minute and try again, or set a GEMINI_API_KEY with available quota in .env and restart the server.';
  }

  if (message.includes('API key') || message.includes('API_KEY')) {
    return 'Invalid or missing Gemini API key. Check GEMINI_API_KEY in .env.';
  }

  return message.length > 280 ? `${message.slice(0, 280)}...` : message;
}

function isRetryableModelError(message) {
  return (
    message.includes('429') ||
    message.includes('quota') ||
    message.includes('Quota exceeded') ||
    message.includes('404') ||
    message.includes('not found') ||
    message.includes('is not supported') ||
    message.includes('503') ||
    message.includes('overloaded') ||
    message.includes('UNAVAILABLE')
  );
}

async function generateWithModel(apiKey, modelName, query, policyContext) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: buildSystemInstruction(policyContext),
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA
    }
  });

  const result = await model.generateContent(query);
  const raw = result.response.text();

  if (!raw?.trim()) {
    throw new Error('Gemini returned an empty response');
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (parseError) {
    throw new Error(`Gemini returned malformed JSON: ${parseError.message}`);
  }

  return { parsed, model: modelName };
}

const CREATE_TICKET_INTENT = /\b(create|raise|open|file|log|submit|register)\b[^.?!]*\bticket\b/i;

const LOW_CONFIDENCE_MESSAGE =
  'I could not confidently answer this question using the available HR policies.\n\nWould you like me to create an HR support ticket so the HR team can review your request and provide clarification?';

const NO_POLICY_MESSAGE =
  "I couldn't find this information in the current HR policy documents.\n\nWould you like me to create an HR support ticket so the HR team can review your request and provide clarification?";

function clampConfidence(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const fraction = num > 1 ? num / 100 : num;
  return Math.max(0, Math.min(1, fraction));
}

function citationsToSources(citations) {
  return (citations || []).map((c) => ({
    title: c.section ? `${c.policyTitle} — ${c.section}` : c.policyTitle
  }));
}

async function generateAIResponse(query) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not set in .env');
    error.statusCode = 503;
    throw error;
  }

  const policies = await getPolicies();
  const relevantPolicies = findRelevantPolicies(query, policies);

  // No policy is even tangentially related: skip the model and go straight to
  // the ticket suggestion. Keeps the out-of-policy path working even if Gemini
  // is unavailable.
  if (relevantPolicies.length === 0) {
    return {
      answer: NO_POLICY_MESSAGE,
      confidence: 0,
      sources: [],
      citations: [],
      suggestTicket: true,
      isFollowUp: false,
      model: null
    };
  }

  const policyContext = buildPolicyContext(relevantPolicies);

  let lastError = null;

  for (const modelName of [...new Set(MODEL_FALLBACKS)]) {
    try {
      const { parsed, model } = await generateWithModel(apiKey, modelName, query, policyContext);
      const confidence = clampConfidence(parsed.confidence);
      const followUp = (parsed.followUpQuestion || '').trim();

      if (followUp) {
        return {
          answer: followUp,
          confidence,
          sources: [],
          citations: [],
          suggestTicket: false,
          isFollowUp: true,
          model
        };
      }

      if (!parsed.answered || confidence < CONFIDENCE_THRESHOLD) {
        return {
          answer: LOW_CONFIDENCE_MESSAGE,
          confidence,
          sources: [],
          citations: [],
          suggestTicket: true,
          isFollowUp: false,
          model
        };
      }

      return {
        answer: parsed.answer,
        confidence,
        sources: citationsToSources(parsed.citations),
        citations: parsed.citations || [],
        suggestTicket: false,
        isFollowUp: false,
        model
      };
    } catch (error) {
      lastError = error;
      const message = error?.message || '';
      if (!isRetryableModelError(message)) {
        throw error;
      }
      console.warn(`Gemini model ${modelName} unavailable (${message.slice(0, 80)}), trying next model...`);
    }
  }

  const finalError = new Error(formatApiError(lastError));
  finalError.statusCode = 429;
  throw finalError;
}

async function saveChatHistory(userId, employeeName, query, response) {
  let chatId = null;

  if (mongoReady()) {
    try {
      const doc = await ChatHistory.create({
        userId: String(userId),
        employeeName: employeeName || 'Employee',
        question: query,
        answer: response.answer,
        contextUsed: response.sources || [],
        citations: response.citations || [],
        confidenceScore: response.confidence
      });
      chatId = doc._id.toString();
    } catch (error) {
      console.error('Error saving chat history to MongoDB:', error.message);
    }
  }

  // Best-effort analytics in the relational/JSON store (used by /analytics).
  try {
    await pool.query(
      'INSERT INTO chat_history (user_id, question, answer, context_used, confidence_score) VALUES (?, ?, ?, ?, ?)',
      [userId, query, response.answer, JSON.stringify({ model: response.model, sources: response.sources }), response.confidence]
    );

    const questionLower = query.toLowerCase().substring(0, 500);
    const [existing] = await pool.query('SELECT * FROM chat_analytics WHERE question_text = ?', [questionLower]);
    if (existing.length > 0) {
      await pool.query('UPDATE chat_analytics SET ask_count = ask_count + 1, last_asked = NOW() WHERE id = ?', [existing[0].id]);
    } else {
      await pool.query('INSERT INTO chat_analytics (question_text, question_category, ask_count) VALUES (?, ?, 1)', [questionLower, 'general']);
    }
  } catch (dbError) {
    console.error('Error writing chat analytics:', dbError.message);
  }

  return chatId;
}

router.post('/chat', async (req, res) => {
  try {
    const { query, userId, employeeName } = req.body;

    if (!query?.trim()) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const trimmedQuery = query.trim();

    if (CREATE_TICKET_INTENT.test(trimmedQuery)) {
      return res.json({
        answer: "Sure — I can raise an HR support ticket for you. Please review the details below, edit anything you'd like, and confirm to submit it to the HR team.",
        confidence: 1,
        sources: [],
        citations: [],
        suggestTicket: true,
        isFollowUp: false
      });
    }

    const response = await generateAIResponse(trimmedQuery);

    let chatId = null;
    if (userId) {
      chatId = await saveChatHistory(userId, employeeName, trimmedQuery, response);
    }

    res.json({
      answer: response.answer,
      confidence: response.confidence,
      sources: response.sources,
      citations: response.citations,
      model: response.model,
      suggestTicket: response.suggestTicket || false,
      isFollowUp: response.isFollowUp || false,
      chatId
    });
  } catch (error) {
    console.error('Chat error:', error);
    const status = error.statusCode || 500;
    res.status(status).json({ error: formatApiError(error) });
  }
});

router.post('/ticket', async (req, res) => {
  try {
    const { userId, employeeName, subject, description, category, priority, question, chatHistory } = req.body;

    if (!subject?.trim()) {
      return res.status(400).json({ error: 'A ticket subject is required' });
    }

    const ticketNumber = `TKT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (mongoReady()) {
      const ticket = await Ticket.create({
        ticketNumber,
        employeeId: userId ? String(userId) : null,
        employeeName: employeeName || 'Employee',
        subject: subject.trim(),
        question: question?.trim() || subject.trim(),
        description: description?.trim() || subject.trim(),
        category: category?.trim() || 'General',
        priority: priority || 'medium',
        status: 'open',
        assignedTo: 'HR Team',
        source: 'ai_assistant',
        chatHistory: Array.isArray(chatHistory) ? chatHistory.slice(-20) : []
      });

      return res.status(201).json({
        ticketNumber: ticket.ticketNumber,
        message: 'HR support ticket created successfully'
      });
    }

    // Fallback to the relational/JSON store when MongoDB is unavailable.
    await pool.query(
      `INSERT INTO tickets (ticket_number, employee_id, category, subject, description, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        ticketNumber,
        userId || null,
        category?.trim() || 'General',
        subject.trim(),
        description?.trim() || subject.trim(),
        priority || 'medium',
        'open'
      ]
    );

    res.status(201).json({ ticketNumber, message: 'HR support ticket created successfully' });
  } catch (error) {
    console.error('Create ticket from chatbot error:', error);
    res.status(500).json({ error: 'Could not create the HR support ticket. Please try again.' });
  }
});

router.post('/feedback', async (req, res) => {
  try {
    const { chatId, rating } = req.body;
    const normalized = rating === 'helpful' || rating === 'up' ? 'helpful' : rating === 'not_helpful' || rating === 'down' ? 'not_helpful' : null;

    if (!normalized) {
      return res.status(400).json({ error: 'rating must be helpful or not_helpful' });
    }

    if (!mongoReady()) {
      return res.status(503).json({ error: 'Feedback storage is unavailable right now.' });
    }

    if (!chatId) {
      return res.status(400).json({ error: 'chatId is required' });
    }

    const updated = await ChatHistory.findByIdAndUpdate(chatId, { feedback: normalized }, { new: true });
    if (!updated) {
      return res.status(404).json({ error: 'Conversation not found' });
    }

    res.json({ message: 'Feedback recorded', feedback: normalized });
  } catch (error) {
    console.error('Feedback error:', error);
    res.status(500).json({ error: 'Could not record feedback.' });
  }
});

router.get('/history/:userId', async (req, res) => {
  try {
    if (mongoReady()) {
      const history = await ChatHistory.find({ userId: String(req.params.userId) })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      return res.json(history);
    }

    const [history] = await pool.query(
      'SELECT * FROM chat_history WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.params.userId]
    );
    res.json(history);
  } catch (error) {
    console.error('Get chat history error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const [topQuestions] = await pool.query('SELECT * FROM chat_analytics ORDER BY ask_count DESC LIMIT 10');
    const [byCategory] = await pool.query(
      `SELECT question_category, SUM(ask_count) as total FROM chat_analytics GROUP BY question_category ORDER BY total DESC`
    );
    const [totalChats] = await pool.query(
      'SELECT COUNT(*) as count, DATE(created_at) as date FROM chat_history GROUP BY DATE(created_at) ORDER BY date DESC LIMIT 30'
    );
    res.json({ topQuestions, byCategory, totalChats });
  } catch (error) {
    console.error('Chat analytics error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Suggested starter topics for the AI Assistant.
router.get('/suggestions', async (req, res) => {
  try {
    const policies = await getPolicies();

    // Prefer concrete FAQ questions when available (JSON KB), else build
    // friendly prompts from the available policy categories (Mongo KB).
    const faqQuestions = [];
    policies.forEach((policy) => {
      policy.faqs?.forEach((faq) => faqQuestions.push({ question: faq.question, category: policy.category }));
    });

    if (faqQuestions.length) {
      const shuffled = faqQuestions.sort(() => 0.5 - Math.random());
      return res.json(shuffled.slice(0, 8));
    }

    const categories = [...new Set(policies.map((p) => p.category).filter(Boolean))];
    const suggestions = categories.slice(0, 8).map((category) => ({
      question: `What does the ${category} policy say?`,
      category
    }));
    res.json(suggestions);
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/categories', async (req, res) => {
  try {
    const policies = await getPolicies();
    const categories = [...new Set(policies.map((p) => p.category).filter(Boolean))];
    res.json(categories);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
