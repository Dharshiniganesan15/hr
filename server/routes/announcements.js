const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get all announcements
router.get('/', async (req, res) => {
  try {
    const { category, targetAudience } = req.query;
    let query = `
      SELECT a.*, u.first_name, u.last_name,
             (SELECT COUNT(*) FROM announcement_views av WHERE av.announcement_id = a.id) as view_count
      FROM announcements a
      JOIN users u ON a.created_by = u.id
      WHERE a.is_active = true
    `;
    const params = [];
    const conditions = [];

    if (category) {
      conditions.push('a.category = ?');
      params.push(category);
    }

    if (targetAudience) {
      conditions.push('a.target_audience IN (?, "all")');
      params.push(targetAudience);
    }

    if (conditions.length > 0) {
      query += ' AND ' + conditions.join(' AND ');
    }

    query += ' ORDER BY a.publish_date DESC';

    const [announcements] = await pool.query(query, params);
    res.json(announcements);
  } catch (error) {
    console.error('Get announcements error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get announcement by ID
router.get('/:id', async (req, res) => {
  try {
    const [announcements] = await pool.query(
      `SELECT a.*, u.first_name, u.last_name 
       FROM announcements a 
       JOIN users u ON a.created_by = u.id 
       WHERE a.id = ?`,
      [req.params.id]
    );
    
    if (announcements.length === 0) {
      return res.status(404).json({ error: 'Announcement not found' });
    }
    
    res.json(announcements[0]);
  } catch (error) {
    console.error('Get announcement error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new announcement
router.post('/', async (req, res) => {
  try {
    const { title, content, category, priority, targetAudience, expiryDate, createdBy } = req.body;

    const [result] = await pool.query(
      `INSERT INTO announcements (title, content, category, priority, target_audience, expiry_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title, content, category, priority, targetAudience, expiryDate, createdBy]
    );

    res.status(201).json({ id: result.insertId, message: 'Announcement created successfully' });
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update announcement
router.put('/:id', async (req, res) => {
  try {
    const { title, content, category, priority, targetAudience, isActive, expiryDate } = req.body;

    await pool.query(
      `UPDATE announcements 
       SET title = ?, content = ?, category = ?, priority = ?, target_audience = ?, is_active = ?, expiry_date = ?
       WHERE id = ?`,
      [title, content, category, priority, targetAudience, isActive, expiryDate, req.params.id]
    );

    res.json({ message: 'Announcement updated successfully' });
  } catch (error) {
    console.error('Update announcement error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete announcement
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM announcements WHERE id = ?', [req.params.id]);
    res.json({ message: 'Announcement deleted successfully' });
  } catch (error) {
    console.error('Delete announcement error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Mark announcement as viewed
router.post('/:id/view', async (req, res) => {
  try {
    const { userId } = req.body;

    await pool.query(
      'INSERT INTO announcement_views (announcement_id, user_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE viewed_at = NOW()',
      [req.params.id, userId]
    );

    res.json({ message: 'View recorded successfully' });
  } catch (error) {
    console.error('Record view error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
