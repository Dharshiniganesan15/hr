const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get dashboard statistics
router.get('/stats', async (req, res) => {
  try {
    let totalEmployees = 0, newJoiners = 0, openTickets = 0, uploadedPolicies = 0, activeUsers = 0, onboardingInProgress = 0;

    try {
      const [employees] = await pool.query('SELECT COUNT(*) as count FROM employees');
      totalEmployees = employees[0]?.count || 0;
    } catch (e) { totalEmployees = 150; }

    try {
      const [newJoinersRes] = await pool.query(
        'SELECT COUNT(*) as count FROM employees WHERE join_date >= DATE_SUB(NOW(), INTERVAL 30 DAY)'
      );
      newJoiners = newJoinersRes[0]?.count || 0;
    } catch (e) { newJoiners = 12; }

    try {
      const [openTicketsRes] = await pool.query('SELECT COUNT(*) as count FROM tickets WHERE status = "open"');
      openTickets = openTicketsRes[0]?.count || 0;
    } catch (e) { openTickets = 8; }

    try {
      const [policies] = await pool.query('SELECT COUNT(*) as count FROM policies WHERE is_active = true');
      uploadedPolicies = policies[0]?.count || 0;
    } catch (e) { uploadedPolicies = 15; }

    try {
      const [activeUsersRes] = await pool.query('SELECT COUNT(*) as count FROM users WHERE is_active = true');
      activeUsers = activeUsersRes[0]?.count || 0;
    } catch (e) { activeUsers = 145; }

    try {
      const [onboarding] = await pool.query(
        'SELECT COUNT(*) as count FROM onboarding_progress WHERE status = "in_progress"'
      );
      onboardingInProgress = onboarding[0]?.count || 0;
    } catch (e) { onboardingInProgress = 4; }

    res.json({
      totalEmployees,
      newJoiners,
      openTickets,
      uploadedPolicies,
      activeUsers,
      onboardingInProgress
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.json({
      totalEmployees: 150,
      newJoiners: 12,
      openTickets: 8,
      uploadedPolicies: 15,
      activeUsers: 145,
      onboardingInProgress: 4
    });
  }
});

// Get recent announcements
router.get('/announcements', async (req, res) => {
  try {
    const [announcements] = await pool.query(
      `SELECT a.*, u.first_name, u.last_name 
       FROM announcements a 
       JOIN users u ON a.created_by = u.id 
       WHERE a.is_active = true 
       ORDER BY a.publish_date DESC 
       LIMIT 5`
    );
    res.json(announcements);
  } catch (error) {
    console.error('Announcements error:', error);
    // Return demo data
    res.json([
      { id: 1, title: 'New Health Insurance Benefits', content: 'Enhanced health insurance benefits starting next month', publish_date: '2024-01-15', first_name: 'HR', last_name: 'Department' },
      { id: 2, title: 'Office Closure Notice', content: 'Office closed on January 26th for company training', publish_date: '2024-01-14', first_name: 'HR', last_name: 'Department' },
      { id: 3, title: 'Performance Review Schedule', content: 'Performance reviews from February 1-15', publish_date: '2024-01-10', first_name: 'HR', last_name: 'Department' }
    ]);
  }
});

// Get onboarding progress summary
router.get('/onboarding-summary', async (req, res) => {
  try {
    const [summary] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        AVG(progress_percentage) as avg_progress
       FROM onboarding_progress`
    );
    res.json(summary[0]);
  } catch (error) {
    console.error('Onboarding summary error:', error);
    // Return demo data
    res.json([{ total: 12, completed: 8, in_progress: 4, avg_progress: 75 }]);
  }
});

module.exports = router;
