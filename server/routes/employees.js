const express = require('express');
const router = express.Router();
const pool = require('../config/database');

// Get all employees
router.get('/', async (req, res) => {
  try {
    const [employees] = await pool.query(
      `SELECT e.*, u.email, u.phone 
       FROM employees e 
       LEFT JOIN users u ON e.user_id = u.id 
       ORDER BY e.created_at DESC`
    );
    res.json(employees);
  } catch (error) {
    console.error('Get employees error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get employee by ID
router.get('/:id', async (req, res) => {
  try {
    const [employees] = await pool.query(
      `SELECT e.*, u.email, u.phone, u.profile_picture 
       FROM employees e 
       LEFT JOIN users u ON e.user_id = u.id 
       WHERE e.id = ?`,
      [req.params.id]
    );
    
    if (employees.length === 0) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    
    res.json(employees[0]);
  } catch (error) {
    console.error('Get employee error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create new employee
router.post('/', async (req, res) => {
  try {
    const {
      employeeId, firstName, lastName, email, department, position,
      managerId, joinDate, salary, employmentType, phone, address,
      emergencyContactName, emergencyContactPhone
    } = req.body;

    const [result] = await pool.query(
      `INSERT INTO employees 
       (employee_id, first_name, last_name, email, department, position, manager_id, 
        join_date, salary, employment_type, phone, address, emergency_contact_name, emergency_contact_phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [employeeId, firstName, lastName, email, department, position, managerId,
       joinDate, salary, employmentType, phone, address, emergencyContactName, emergencyContactPhone]
    );

    // Create onboarding progress
    await pool.query(
      'INSERT INTO onboarding_progress (employee_id, start_date, estimated_completion_date) VALUES (?, ?, DATE_ADD(?, INTERVAL 30 DAY))',
      [result.insertId, joinDate, joinDate]
    );

    // Create default onboarding checklist
    const checklistItems = [
      { task: 'Upload ID Proof', category: 'document' },
      { task: 'Upload Educational Certificates', category: 'document' },
      { task: 'Sign NDA', category: 'document' },
      { task: 'Complete HR Orientation', category: 'orientation' },
      { task: 'Complete Security Training', category: 'training' },
      { task: 'Receive Laptop', category: 'provisioning' },
      { task: 'Complete Team Introduction', category: 'orientation' }
    ];

    for (const item of checklistItems) {
      await pool.query(
        'INSERT INTO onboarding_checklist (employee_id, task_name, category, due_date) VALUES (?, ?, ?, DATE_ADD(CURDATE(), INTERVAL 7 DAY))',
        [result.insertId, item.task, item.category]
      );
    }

    // Update onboarding progress total tasks
    await pool.query(
      'UPDATE onboarding_progress SET total_tasks = ? WHERE employee_id = ?',
      [checklistItems.length, result.insertId]
    );

    res.status(201).json({ id: result.insertId, message: 'Employee created successfully' });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update employee
router.put('/:id', async (req, res) => {
  try {
    const {
      firstName, lastName, email, department, position, managerId,
      salary, employmentType, phone, address, status
    } = req.body;

    await pool.query(
      `UPDATE employees 
       SET first_name = ?, last_name = ?, email = ?, department = ?, position = ?, 
           manager_id = ?, salary = ?, employment_type = ?, phone = ?, address = ?, status = ?
       WHERE id = ?`,
      [firstName, lastName, email, department, position, managerId,
       salary, employmentType, phone, address, status, req.params.id]
    );

    res.json({ message: 'Employee updated successfully' });
  } catch (error) {
    console.error('Update employee error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete employee
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM employees WHERE id = ?', [req.params.id]);
    res.json({ message: 'Employee deleted successfully' });
  } catch (error) {
    console.error('Delete employee error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
