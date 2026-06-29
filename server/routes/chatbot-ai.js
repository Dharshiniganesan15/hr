const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pool = require('../config/database');

const policiesPath = path.join(__dirname, '../data/sample-policies.json');
let policiesData = null;

const MODEL_FALLBACKS = [
  process.env.GEMINI_MODEL,
  'gemini-2.5-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b'
].filter(Boolean);

try {
  const data = fs.readFileSync(policiesPath, 'utf8');
  policiesData = JSON.parse(data);
} catch (error) {
  console.error('Error loading policies:', error);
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

  tokens.forEach((token) => {
    if (policy.content?.toLowerCase().includes(token)) score += 1;
  });

  return score;
}

function findRelevantPolicies(query, limit = 3) {
  if (!policiesData?.policies?.length) return [];

  const queryLower = query.toLowerCase().trim();
  return policiesData.policies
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
  return `You are an Enterprise HR Policy Assistant for a company HR portal.

Your role is to assist employees professionally using ONLY the HR policies provided in the RETRIEVED HR POLICIES section below.

Rules:
1. Always respond like an experienced, courteous HR representative.
2. Use only the retrieved HR policy information below. Do not rely on outside knowledge.
3. Never invent or assume company policies, numbers, dates, or benefits.
4. If the policy clearly answers the question, give a clear, well-explained answer (not a one-line reply):
   - Start with a direct answer to the question.
   - Explain the relevant details in simple, employee-friendly language so the employee fully understands the policy, including the reasoning or purpose behind it when the policy provides it.
   - Spell out every relevant figure, eligibility rule, condition, deadline, and required approval, and briefly explain what each one means for the employee.
   - Note any important exceptions or edge cases mentioned in the policy (e.g., part-time, probation, carry-forward limits).
   - End with a clear next action when applicable (e.g., exactly where and how to submit a request in the HR Portal).
   - Use short paragraphs or bullet points so the explanation is easy to read.
5. If the policy does not answer the question, or the information is missing:
   - Do NOT guess.
   - Inform the employee that the information is unavailable in the current HR policy.
   - Recommend creating an HR support ticket.
6. If multiple policies apply, combine them into one complete, coherent explanation that covers each relevant policy.
7. Ignore unrelated retrieved information.
8. Never approve leave, attendance corrections, payroll changes, or policy exceptions.
9. If an employee requests something requiring HR approval, explain the full process step by step instead of making the decision.
10. Be thorough and explainable rather than terse: prefer a complete, well-structured explanation over a minimal answer, while staying professional, accurate, and grounded only in the retrieved policies. Do not pad with information that is not in the policies.

If the information is unavailable, respond in this style:

"I couldn't find this information in the current HR policy documents.

To ensure you receive the correct guidance, I recommend creating an HR support ticket. The HR team will review your request and provide clarification."

Never fabricate policy details.

RETRIEVED HR POLICIES:
${policyContext}`;
}

function formatApiError(error) {
  const message = error?.message || String(error);

  if (message.includes('429') || message.includes('quota') || message.includes('Quota exceeded')) {
    return 'Gemini API quota exceeded. Wait a minute and try again, or switch GEMINI_MODEL in .env to gemini-2.5-flash-lite and restart the server.';
  }

  if (message.includes('API key') || message.includes('API_KEY')) {
    return 'Invalid or missing Gemini API key. Check GEMINI_API_KEY in .env.';
  }

  return message.length > 280 ? `${message.slice(0, 280)}...` : message;
}

async function generateWithModel(apiKey, modelName, query, policyContext) {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: buildSystemInstruction(policyContext)
  });

  const result = await model.generateContent(query);
  const answer = result.response.text();

  if (!answer?.trim()) {
    throw new Error('Gemini returned an empty response');
  }

  return {
    answer: answer.trim(),
    confidence: 1,
    sources: [],
    model: modelName
  };
}

const CREATE_TICKET_INTENT = /\b(create|raise|open|file|log|submit|register)\b[^.?!]*\bticket\b/i;
const TICKET_FALLBACK_MARKERS = [
  "couldn't find this information",
  'create an hr support ticket',
  'hr support ticket'
];

function shouldSuggestTicket(answer, relevantPoliciesCount) {
  if (relevantPoliciesCount === 0) return true;
  const lower = answer.toLowerCase();
  return TICKET_FALLBACK_MARKERS.some((marker) => lower.includes(marker));
}

async function generateAIResponse(query) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not set in .env');
    error.statusCode = 503;
    throw error;
  }

  const relevantPolicies = findRelevantPolicies(query);
  const policyContext = buildPolicyContext(
    relevantPolicies.length ? relevantPolicies : policiesData?.policies?.slice(0, 2) || []
  );

  let lastError = null;

  for (const modelName of [...new Set(MODEL_FALLBACKS)]) {
    try {
      const response = await generateWithModel(apiKey, modelName, query, policyContext);
      response.suggestTicket = shouldSuggestTicket(response.answer, relevantPolicies.length);
      return response;
    } catch (error) {
      lastError = error;
      const message = error?.message || '';
      const isQuotaError = message.includes('429') || message.includes('quota') || message.includes('Quota exceeded');
      if (!isQuotaError) {
        throw error;
      }
      console.warn(`Gemini model ${modelName} quota exceeded, trying next model...`);
    }
  }

  const quotaError = new Error(formatApiError(lastError));
  quotaError.statusCode = 429;
  throw quotaError;
}

async function saveChatHistory(userId, query, response) {
  await pool.query(
    'INSERT INTO chat_history (user_id, question, answer, context_used, confidence_score) VALUES (?, ?, ?, ?, ?)',
    [
      userId,
      query,
      response.answer,
      JSON.stringify({ model: response.model, sources: response.sources }),
      response.confidence
    ]
  );

  const questionLower = query.toLowerCase().substring(0, 500);
  const [existing] = await pool.query(
    'SELECT * FROM chat_analytics WHERE question_text = ?',
    [questionLower]
  );

  if (existing.length > 0) {
    await pool.query(
      'UPDATE chat_analytics SET ask_count = ask_count + 1, last_asked = NOW() WHERE id = ?',
      [existing[0].id]
    );
  } else {
    await pool.query(
      'INSERT INTO chat_analytics (question_text, question_category, ask_count) VALUES (?, ?, 1)',
      [questionLower, 'general']
    );
  }
}

router.post('/chat', async (req, res) => {
  try {
    const { query, userId } = req.body;

    if (!query?.trim()) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const trimmedQuery = query.trim();

    if (CREATE_TICKET_INTENT.test(trimmedQuery)) {
      return res.json({
        answer: "Sure — I can raise an HR support ticket for you. Please review the details below, edit anything you'd like, and confirm to submit it to the HR team.",
        confidence: 1,
        sources: [],
        suggestTicket: true
      });
    }

    const response = await generateAIResponse(trimmedQuery);

    if (userId) {
      try {
        await saveChatHistory(userId, trimmedQuery, response);
      } catch (dbError) {
        console.error('Error saving chat history:', dbError);
      }
    }

    res.json({
      answer: response.answer,
      confidence: response.confidence,
      sources: response.sources,
      model: response.model,
      suggestTicket: response.suggestTicket || false
    });
  } catch (error) {
    console.error('Chat error:', error);
    const status = error.statusCode || 500;
    res.status(status).json({
      error: formatApiError(error)
    });
  }
});

router.post('/ticket', async (req, res) => {
  try {
    const { userId, subject, description, category, priority } = req.body;

    if (!subject?.trim()) {
      return res.status(400).json({ error: 'A ticket subject is required' });
    }

    const ticketNumber = `TKT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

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

    res.status(201).json({
      ticketNumber,
      message: 'HR support ticket created successfully'
    });
  } catch (error) {
    console.error('Create ticket from chatbot error:', error);
    res.status(500).json({ error: 'Could not create the HR support ticket. Please try again.' });
  }
});

router.get('/history/:userId', async (req, res) => {
  try {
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
    const [topQuestions] = await pool.query(
      'SELECT * FROM chat_analytics ORDER BY ask_count DESC LIMIT 10'
    );

    const [byCategory] = await pool.query(
      `SELECT question_category, SUM(ask_count) as total 
       FROM chat_analytics 
       GROUP BY question_category 
       ORDER BY total DESC`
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

router.get('/suggestions', async (req, res) => {
  try {
    const suggestions = [];

    if (policiesData?.policies) {
      policiesData.policies.forEach((policy) => {
        policy.faqs?.forEach((faq) => {
          suggestions.push({
            question: faq.question,
            category: policy.category
          });
        });
      });
    }

    const shuffled = suggestions.sort(() => 0.5 - Math.random());
    res.json(shuffled.slice(0, 8));
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

router.get('/categories', async (req, res) => {
  try {
    if (!policiesData?.policies) {
      return res.json([]);
    }

    const categories = [...new Set(policiesData.policies.map((p) => p.category))];
    res.json(categories);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
