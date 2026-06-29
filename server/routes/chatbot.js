const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get chat history for user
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

// Save chat message
router.post('/save', async (req, res) => {
  try {
    const { userId, question, answer, contextUsed, confidenceScore } = req.body;

    const [result] = await pool.query(
      'INSERT INTO chat_history (user_id, question, answer, context_used, confidence_score) VALUES (?, ?, ?, ?, ?)',
      [userId, question, answer, contextUsed, confidenceScore]
    );

    // Update analytics
    const questionLower = question.toLowerCase().substring(0, 500);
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
      // Determine category
      let category = 'general';
      if (questionLower.includes('leave') || questionLower.includes('vacation')) category = 'leave';
      else if (questionLower.includes('policy')) category = 'policy';
      else if (questionLower.includes('payroll') || questionLower.includes('salary')) category = 'payroll';
      else if (questionLower.includes('insurance')) category = 'insurance';
      else if (questionLower.includes('wfh') || questionLower.includes('remote')) category = 'wfh';
      else if (questionLower.includes('travel')) category = 'travel';

      await pool.query(
        'INSERT INTO chat_analytics (question_text, question_category, ask_count) VALUES (?, ?, 1)',
        [questionLower, category]
      );
    }

    res.status(201).json({ id: result.insertId, message: 'Chat saved successfully' });
  } catch (error) {
    console.error('Save chat error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get chat analytics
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

// Get suggested questions
router.get('/suggestions', async (req, res) => {
  try {
    const suggestions = [
      'How many casual leaves do I have?',
      'What is the maternity leave policy?',
      'How can I claim medical insurance?',
      'What are the work from home guidelines?',
      'How do I request annual leave?',
      'What is the notice period for resignation?',
      'How is payroll processed?',
      'What are the company holidays?'
    ];

    res.json(suggestions);
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
