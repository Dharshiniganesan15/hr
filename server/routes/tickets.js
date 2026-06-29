const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get all tickets
router.get('/', async (req, res) => {
  try {
    const { status, category, employeeId } = req.query;
    let query = `
      SELECT t.*, e.first_name, e.last_name, e.employee_id as emp_number,
             u.first_name as assigned_first_name, u.last_name as assigned_last_name
      FROM tickets t
      JOIN employees e ON t.employee_id = e.id
      LEFT JOIN users u ON t.assigned_to = u.id
    `;
    const params = [];
    const conditions = [];

    if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }

    if (category) {
      conditions.push('t.category = ?');
      params.push(category);
    }

    if (employeeId) {
      conditions.push('t.employee_id = ?');
      params.push(employeeId);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY t.created_at DESC';

    const [tickets] = await pool.query(query, params);
    res.json(tickets);
  } catch (error) {
    console.error('Get tickets error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get ticket by ID
router.get('/:id', async (req, res) => {
  try {
    const [tickets] = await pool.query(
      `SELECT t.*, e.first_name, e.last_name, e.employee_id as emp_number,
              u.first_name as assigned_first_name, u.last_name as assigned_last_name
       FROM tickets t
       JOIN employees e ON t.employee_id = e.id
       LEFT JOIN users u ON t.assigned_to = u.id
       WHERE t.id = ?`,
      [req.params.id]
    );
    
    if (tickets.length === 0) {
      return res.status(404).json({ error: 'Ticket not found' });
    }
    
    // Get comments
    const [comments] = await pool.query(
      `SELECT tc.*, u.first_name, u.last_name 
       FROM ticket_comments tc
       JOIN users u ON tc.user_id = u.id
       WHERE tc.ticket_id = ?
       ORDER BY tc.created_at ASC`,
      [req.params.id]
    );

    res.json({ ...tickets[0], comments });
  } catch (error) {
    console.error('Get ticket error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new ticket
router.post('/', async (req, res) => {
  try {
    const employeeId = req.body.employeeId ?? req.body.employee_id;
    const subject = req.body.subject ?? req.body.title;
    const { category, description, priority } = req.body;

    if (!subject?.trim()) {
      return res.status(400).json({ error: 'A ticket subject is required' });
    }

    // Generate ticket number
    const ticketNumber = `TKT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const [result] = await pool.query(
      `INSERT INTO tickets (ticket_number, employee_id, category, subject, description, priority, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [ticketNumber, employeeId || null, category || 'General', subject.trim(), description || subject.trim(), priority || 'medium', 'open']
    );

    res.status(201).json({ id: result.insertId, ticketNumber, message: 'Ticket created successfully' });
  } catch (error) {
    console.error('Create ticket error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update ticket
router.put('/:id', async (req, res) => {
  try {
    const { status, assignedTo, priority } = req.body;

    await pool.query(
      'UPDATE tickets SET status = ?, assigned_to = ?, priority = ?, updated_at = NOW() WHERE id = ?',
      [status, assignedTo, priority, req.params.id]
    );

    if (status === 'resolved') {
      await pool.query(
        'UPDATE tickets SET resolved_at = NOW() WHERE id = ?',
        [req.params.id]
      );
    }

    res.json({ message: 'Ticket updated successfully' });
  } catch (error) {
    console.error('Update ticket error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add comment to ticket
router.post('/:id/comments', async (req, res) => {
  try {
    const { userId, comment, isInternal } = req.body;

    const [result] = await pool.query(
      'INSERT INTO ticket_comments (ticket_id, user_id, comment, is_internal) VALUES (?, ?, ?, ?)',
      [req.params.id, userId, comment, isInternal]
    );

    res.status(201).json({ id: result.insertId, message: 'Comment added successfully' });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get ticket statistics
router.get('/stats/summary', async (req, res) => {
  try {
    const [stats] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
        SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed
       FROM tickets`
    );

    const [byCategory] = await pool.query(
      `SELECT category, COUNT(*) as count 
       FROM tickets 
       GROUP BY category`
    );

    res.json({ overall: stats[0], byCategory });
  } catch (error) {
    console.error('Ticket stats error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
