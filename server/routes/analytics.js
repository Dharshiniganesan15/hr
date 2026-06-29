const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get comprehensive analytics
router.get('/overview', async (req, res) => {
  try {
    // Employee statistics
    const [employeeStats] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active,
        SUM(CASE WHEN status = 'onboarding' THEN 1 ELSE 0 END) as onboarding,
        SUM(CASE WHEN employment_type = 'full_time' THEN 1 ELSE 0 END) as full_time,
        SUM(CASE WHEN employment_type = 'part_time' THEN 1 ELSE 0 END) as part_time,
        SUM(CASE WHEN employment_type = 'contract' THEN 1 ELSE 0 END) as contract
       FROM employees`
    );

    // Department distribution
    const [departmentStats] = await pool.query(
      `SELECT department, COUNT(*) as count 
       FROM employees 
       WHERE department IS NOT NULL 
       GROUP BY department 
       ORDER BY count DESC`
    );

    // Onboarding progress
    const [onboardingStats] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        AVG(progress_percentage) as avg_progress,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress
       FROM onboarding_progress`
    );

    // Monthly new joiners (last 6 months)
    const [monthlyJoiners] = await pool.query(
      `SELECT 
        DATE_FORMAT(join_date, '%Y-%m') as month,
        COUNT(*) as count
       FROM employees
       WHERE join_date >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(join_date, '%Y-%m')
       ORDER BY month ASC`
    );

    // Ticket statistics
    const [ticketStats] = await pool.query(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) as open,
        SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) as resolved,
        AVG(DATEDIFF(resolved_at, created_at)) as avg_resolution_days
       FROM tickets`
    );

    // Policy usage
    const [policyStats] = await pool.query(
      `SELECT category, COUNT(*) as count 
       FROM policies 
       WHERE is_active = true 
       GROUP BY category`
    );

    // Chat analytics
    const [chatStats] = await pool.query(
      `SELECT 
        COUNT(*) as total_questions,
        COUNT(DISTINCT user_id) as unique_users,
        AVG(confidence_score) as avg_confidence
       FROM chat_history
       WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)`
    );

    res.json({
      employees: employeeStats[0],
      departments: departmentStats,
      onboarding: onboardingStats[0],
      monthlyJoiners,
      tickets: ticketStats[0],
      policies: policyStats,
      chat: chatStats[0]
    });
  } catch (error) {
    console.error('Analytics overview error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get HR response metrics
router.get('/hr-metrics', async (req, res) => {
  try {
    const [metrics] = await pool.query(
      `SELECT 
        (SELECT COUNT(*) FROM tickets WHERE status = 'resolved') as resolved_tickets,
        (SELECT AVG(DATEDIFF(resolved_at, created_at)) FROM tickets WHERE resolved_at IS NOT NULL) as avg_resolution_time,
        (SELECT COUNT(*) FROM announcements WHERE created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as announcements_this_month,
        (SELECT COUNT(*) FROM onboarding_progress WHERE status = 'completed' AND actual_completion_date >= DATE_SUB(NOW(), INTERVAL 30 DAY)) as onboardings_completed`
    );

    res.json(metrics[0]);
  } catch (error) {
    console.error('HR metrics error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
