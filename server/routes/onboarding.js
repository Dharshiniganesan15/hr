const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get onboarding checklist for employee
router.get('/checklist/:employeeId', async (req, res) => {
  try {
    const [checklist] = await pool.query(
      'SELECT * FROM onboarding_checklist WHERE employee_id = ? ORDER BY created_at',
      [req.params.employeeId]
    );
    res.json(checklist);
  } catch (error) {
    console.error('Get checklist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update checklist item
router.put('/checklist/:id', async (req, res) => {
  try {
    const { isCompleted, completedBy } = req.body;
    
    await pool.query(
      'UPDATE onboarding_checklist SET is_completed = ?, completed_by = ?, completed_at = NOW() WHERE id = ?',
      [isCompleted, completedBy, req.params.id]
    );

    // Update progress
    const [checklist] = await pool.query(
      'SELECT employee_id, is_completed FROM onboarding_checklist WHERE id = ?',
      [req.params.id]
    );
    
    const employeeId = checklist[0].employee_id;
    const [progress] = await pool.query(
      'SELECT * FROM onboarding_progress WHERE employee_id = ?',
      [employeeId]
    );

    const [completedCount] = await pool.query(
      'SELECT COUNT(*) as count FROM onboarding_checklist WHERE employee_id = ? AND is_completed = true',
      [employeeId]
    );

    const newProgress = (completedCount[0].count / progress[0].total_tasks) * 100;
    const newStatus = newProgress === 100 ? 'completed' : 'in_progress';

    await pool.query(
      'UPDATE onboarding_progress SET completed_tasks = ?, progress_percentage = ?, status = ? WHERE employee_id = ?',
      [completedCount[0].count, newProgress, newStatus, employeeId]
    );

    res.json({ message: 'Checklist item updated successfully' });
  } catch (error) {
    console.error('Update checklist error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get onboarding progress
router.get('/progress/:employeeId', async (req, res) => {
  try {
    const [progress] = await pool.query(
      'SELECT * FROM onboarding_progress WHERE employee_id = ?',
      [req.params.employeeId]
    );
    
    if (progress.length === 0) {
      return res.status(404).json({ error: 'Progress not found' });
    }
    
    res.json(progress[0]);
  } catch (error) {
    console.error('Get progress error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all onboarding progress (for HR)
router.get('/progress', async (req, res) => {
  try {
    const [progress] = await pool.query(
      `SELECT op.*, e.first_name, e.last_name, e.employee_id 
       FROM onboarding_progress op 
       JOIN employees e ON op.employee_id = e.id 
       ORDER BY op.start_date DESC`
    );
    res.json(progress);
  } catch (error) {
    console.error('Get all progress error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
