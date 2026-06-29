const express = require('express');
const router = express.Router();
const pool = require('../config/database');
const upload = require('../middleware/upload');
const pdfParse = require('pdf-parse');

// Get all policies
router.get('/', async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT * FROM policies WHERE is_active = true';
    const params = [];

    if (category) {
      query += ' AND category = ?';
      params.push(category);
    }

    query += ' ORDER BY created_at DESC';

    const [policies] = await pool.query(query, params);
    res.json(policies);
  } catch (error) {
    console.error('Get policies error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get policy by ID
router.get('/:id', async (req, res) => {
  try {
    const [policies] = await pool.query('SELECT * FROM policies WHERE id = ?', [req.params.id]);
    
    if (policies.length === 0) {
      return res.status(404).json({ error: 'Policy not found' });
    }
    
    res.json(policies[0]);
  } catch (error) {
    console.error('Get policy error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload new policy
router.post('/', upload.single('file'), async (req, res) => {
  try {
    const { title, category, description, effectiveDate, expiryDate, uploadedBy } = req.body;

    let aiSummary = '';
    let filePath = '';
    let fileName = '';

    if (req.file) {
      filePath = req.file.path;
      fileName = req.file.originalname;

      // Parse PDF and generate AI summary
      try {
        const dataBuffer = require('fs').readFileSync(filePath);
        const data = await pdfParse(dataBuffer);
        const text = data.text;
        
        // Simple AI summary generation (in production, use actual AI service)
        aiSummary = generateSummary(text, category);
      } catch (pdfError) {
        console.error('PDF parsing error:', pdfError);
      }
    }

    const [result] = await pool.query(
      `INSERT INTO policies (title, category, description, file_path, file_name, effective_date, expiry_date, uploaded_by, ai_summary)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [title, category, description, filePath, fileName, effectiveDate, expiryDate, uploadedBy, aiSummary]
    );

    res.status(201).json({ id: result.insertId, message: 'Policy uploaded successfully', aiSummary });
  } catch (error) {
    console.error('Upload policy error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update policy
router.put('/:id', upload.single('file'), async (req, res) => {
  try {
    const { title, category, description, effectiveDate, expiryDate, isActive } = req.body;
    
    let updateQuery = `UPDATE policies SET title = ?, category = ?, description = ?, effective_date = ?, expiry_date = ?, is_active = ?`;
    const params = [title, category, description, effectiveDate, expiryDate, isActive];

    if (req.file) {
      updateQuery += `, file_path = ?, file_name = ?`;
      params.push(req.file.path, req.file.originalname);
    }

    updateQuery += ` WHERE id = ?`;
    params.push(req.params.id);

    await pool.query(updateQuery, params);
    res.json({ message: 'Policy updated successfully' });
  } catch (error) {
    console.error('Update policy error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete policy
router.delete('/:id', async (req, res) => {
  try {
    await pool.query('DELETE FROM policies WHERE id = ?', [req.params.id]);
    res.json({ message: 'Policy deleted successfully' });
  } catch (error) {
    console.error('Delete policy error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Helper function to generate summary (simplified - use actual AI in production)
function generateSummary(text, category) {
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const keyPoints = sentences.slice(0, 3).map(s => s.trim()).join('. ');
  
  return `This ${category} policy covers key guidelines and procedures. Main points: ${keyPoints}. For complete details, please refer to the full document.`;
}

module.exports = router;
