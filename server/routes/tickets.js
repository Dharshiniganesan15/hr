const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const pool = require('../config/database');
const Ticket = require('../models/Ticket');

function mongoReady() {
  return mongoose.connection?.readyState === 1;
}

// Tickets may have either ObjectId _ids (created by the app) or legacy numeric
// _ids (seeded data). Find/update by whichever matches.
async function findTicketById(id) {
  if (mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id) {
    return Ticket.findById(id).lean();
  }
  return Ticket.collection.findOne({ _id: isNaN(Number(id)) ? id : Number(id) });
}

async function updateTicketById(id, update) {
  if (mongoose.Types.ObjectId.isValid(id) && String(new mongoose.Types.ObjectId(id)) === id) {
    return Ticket.findByIdAndUpdate(id, update, { new: true }).lean();
  }
  const key = isNaN(Number(id)) ? id : Number(id);
  const result = await Ticket.collection.findOneAndUpdate(
    { _id: key },
    { $set: update },
    { returnDocument: 'after' }
  );
  return result?.value || result;
}

function normalizeTicket(t) {
  const name = (t.employeeName || '').trim();
  const [firstName, ...rest] = name.split(' ');
  return {
    id: t._id.toString(),
    ticket_number: t.ticketNumber,
    employee_id: t.employeeId,
    employeeName: t.employeeName,
    first_name: firstName || t.employeeName || null,
    last_name: rest.join(' ') || null,
    subject: t.subject,
    title: t.subject,
    question: t.question,
    description: t.description,
    category: t.category,
    priority: t.priority,
    status: t.status,
    assigned_to: t.assignedTo,
    assignedTo: t.assignedTo,
    source: t.source,
    created_at: t.createdAt,
    updated_at: t.updatedAt,
    resolved_at: t.resolvedAt
  };
}

// Get all tickets
router.get('/', async (req, res) => {
  try {
    const { status, category, employeeId } = req.query;

    if (mongoReady()) {
      const filter = {};
      if (status) filter.status = status;
      if (category) filter.category = category;
      if (employeeId) filter.employeeId = String(employeeId);
      const tickets = await Ticket.find(filter).sort({ createdAt: -1 }).lean();
      return res.json(tickets.map(normalizeTicket));
    }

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

// Get ticket statistics
router.get('/stats/summary', async (req, res) => {
  try {
    if (mongoReady()) {
      const tickets = await Ticket.find().lean();
      const overall = {
        total: tickets.length,
        open: tickets.filter((t) => t.status === 'open').length,
        in_progress: tickets.filter((t) => t.status === 'in_progress').length,
        resolved: tickets.filter((t) => t.status === 'resolved').length,
        closed: tickets.filter((t) => t.status === 'closed').length
      };
      const counts = {};
      tickets.forEach((t) => {
        counts[t.category] = (counts[t.category] || 0) + 1;
      });
      const byCategory = Object.entries(counts).map(([category, count]) => ({ category, count }));
      return res.json({ overall, byCategory });
    }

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
      `SELECT category, COUNT(*) as count FROM tickets GROUP BY category`
    );
    res.json({ overall: stats[0], byCategory });
  } catch (error) {
    console.error('Ticket stats error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get ticket by ID
router.get('/:id', async (req, res) => {
  try {
    if (mongoReady()) {
      const ticket = await findTicketById(req.params.id);
      if (!ticket) {
        return res.status(404).json({ error: 'Ticket not found' });
      }
      return res.json({ ...normalizeTicket(ticket), chatHistory: ticket.chatHistory || [], comments: [] });
    }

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
    const { category, description, priority, employeeName, question } = req.body;

    if (!subject?.trim()) {
      return res.status(400).json({ error: 'A ticket subject is required' });
    }

    const ticketNumber = `TKT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (mongoReady()) {
      const ticket = await Ticket.create({
        ticketNumber,
        employeeId: employeeId ? String(employeeId) : null,
        employeeName: employeeName || 'Employee',
        subject: subject.trim(),
        question: question?.trim() || subject.trim(),
        description: description || subject.trim(),
        category: category || 'General',
        priority: priority || 'medium',
        status: 'open',
        assignedTo: 'HR Team',
        source: 'portal'
      });
      return res.status(201).json({ id: ticket._id.toString(), ticketNumber, message: 'Ticket created successfully' });
    }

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

    if (mongoReady()) {
      const update = { updatedAt: new Date() };
      if (status !== undefined) update.status = status;
      if (priority !== undefined) update.priority = priority;
      if (assignedTo !== undefined) update.assignedTo = assignedTo;
      if (status === 'resolved') update.resolvedAt = new Date();

      const ticket = await updateTicketById(req.params.id, update);
      if (!ticket) {
        return res.status(404).json({ error: 'Ticket not found' });
      }
      return res.json({ message: 'Ticket updated successfully' });
    }

    await pool.query(
      'UPDATE tickets SET status = ?, assigned_to = ?, priority = ?, updated_at = NOW() WHERE id = ?',
      [status, assignedTo, priority, req.params.id]
    );
    if (status === 'resolved') {
      await pool.query('UPDATE tickets SET resolved_at = NOW() WHERE id = ?', [req.params.id]);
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

module.exports = router;
