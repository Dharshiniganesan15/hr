const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// JSON-based database fallback
const DATA_DIR = path.join(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

// Initialize JSON database
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

if (!fs.existsSync(DB_FILE)) {
  const initialData = {
    users: [
      { id: 1, email: 'admin@company.com', password_hash: '$2b$10$XIXXxXxXxXxXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxX', first_name: 'Admin', last_name: 'User', role: 'hr_manager', department: 'HR', position: 'HR Manager', employee_id: 'HR001', is_active: true },
      { id: 2, email: 'hr@company.com', password_hash: '$2b$10$XIXXxXxXxXxXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxX', first_name: 'Sarah', last_name: 'Johnson', role: 'hr', department: 'HR', position: 'HR Specialist', employee_id: 'HR002', is_active: true },
      { id: 3, email: 'recruiter@company.com', password_hash: '$2b$10$XIXXxXxXxXxXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxX', first_name: 'Mike', last_name: 'Williams', role: 'recruiter', department: 'HR', position: 'Recruiter', employee_id: 'REC001', is_active: true },
      { id: 4, email: 'john.doe@company.com', password_hash: '$2b$10$XIXXxXxXxXxXxXxXxXxXxeXxXxXxXxXxXxXxXxXxXxXxX', first_name: 'John', last_name: 'Doe', role: 'employee', department: 'Engineering', position: 'Software Engineer', employee_id: 'EMP001', is_active: true }
    ],
    employees: [],
    onboarding_checklist: [],
    onboarding_progress: [],
    policies: [],
    tickets: [],
    announcements: [],
    chat_history: [],
    chat_analytics: []
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
}

// JSON database interface
const nextId = (items) => {
  if (!items.length) return 1;
  return Math.max(...items.map((item) => item.id || 0)) + 1;
};

const jsonDb = {
  query: async (sql, params = []) => {
    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));

    if (sql.includes('SELECT')) {
      if (sql.includes('FROM tickets')) {
        const enrich = (ticket) => {
          const owner = data.users.find((u) => String(u.id) === String(ticket.employee_id));
          return {
            ...ticket,
            first_name: owner?.first_name || null,
            last_name: owner?.last_name || null,
            emp_number: owner?.employee_id || null
          };
        };

        if (sql.includes('COUNT(*)') && sql.includes('status')) {
          const t = data.tickets;
          return [[{
            total: t.length,
            open: t.filter((x) => x.status === 'open').length,
            in_progress: t.filter((x) => x.status === 'in_progress').length,
            resolved: t.filter((x) => x.status === 'resolved').length,
            closed: t.filter((x) => x.status === 'closed').length
          }]];
        }

        if (sql.includes('GROUP BY category')) {
          const counts = {};
          data.tickets.forEach((t) => {
            counts[t.category] = (counts[t.category] || 0) + 1;
          });
          return [Object.entries(counts).map(([category, count]) => ({ category, count }))];
        }

        if (sql.includes('t.id = ?')) {
          const ticket = data.tickets.find((t) => String(t.id) === String(params[params.length - 1]));
          return [ticket ? [enrich(ticket)] : []];
        }

        let list = data.tickets.slice();
        if (sql.includes('t.employee_id = ?')) {
          list = list.filter((t) => String(t.employee_id) === String(params[params.length - 1]));
        }
        list.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        return [list.map(enrich)];
      }
      if (sql.includes('users') && sql.includes('email')) {
        return [data.users.filter((u) => u.email === params[0])];
      }
      if (sql.includes('users') && sql.includes('id')) {
        const user = data.users.find((u) => u.id === params[0]);
        return [user ? [user] : []];
      }
      if (sql.includes('users')) {
        return [data.users];
      }
      if (sql.includes('chat_history') && sql.includes('user_id')) {
        const history = data.chat_history
          .filter((entry) => String(entry.user_id) === String(params[0]))
          .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));
        return [history];
      }
      if (sql.includes('chat_analytics') && sql.includes('question_text')) {
        return [data.chat_analytics.filter((entry) => entry.question_text === params[0])];
      }
      if (sql.includes('chat_analytics')) {
        return [data.chat_analytics];
      }
      if (sql.includes('COUNT(*)')) {
        if (sql.includes('chat_history')) {
          return [[{ count: data.chat_history.length }]];
        }
        return [[{ count: data.users.length }]];
      }
      return [[]];
    }

    if (sql.includes('INSERT')) {
      const table = sql.match(/INSERT INTO (\w+)/)?.[1];
      if (table && data[table]) {
        const newId = nextId(data[table]);
        let record = { id: newId };

        if (table === 'chat_history') {
          record = {
            id: newId,
            user_id: params[0],
            question: params[1],
            answer: params[2],
            context_used: params[3],
            confidence_score: params[4],
            created_at: new Date().toISOString()
          };
        } else if (table === 'chat_analytics') {
          record = {
            id: newId,
            question_text: params[0],
            question_category: params[1],
            ask_count: params[2] ?? 1,
            last_asked: new Date().toISOString()
          };
        } else {
          const columnMatch = sql.match(/INSERT INTO \w+\s*\(([^)]+)\)/i);
          if (columnMatch) {
            const columns = columnMatch[1].split(',').map((c) => c.trim());
            columns.forEach((col, idx) => {
              record[col] = params[idx];
            });
          } else {
            record = { id: newId, ...params };
          }

          if (table === 'tickets') {
            if (record.status === undefined) record.status = 'open';
            record.created_at = new Date().toISOString();
            record.updated_at = new Date().toISOString();
          }
        }

        data[table].push(record);
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
        return [{ insertId: newId }];
      }
    }

    if (sql.includes('UPDATE')) {
      const table = sql.match(/UPDATE (\w+)/)?.[1];
      if (table && data[table]) {
        const id = params[params.length - 1];
        const index = data[table].findIndex((item) => item.id === id);

        if (index !== -1) {
          if (table === 'chat_analytics' && sql.includes('ask_count = ask_count + 1')) {
            data[table][index].ask_count = (data[table][index].ask_count || 0) + 1;
            data[table][index].last_asked = new Date().toISOString();
          } else {
            data[table][index] = { ...data[table][index], ...params.slice(0, -1) };
          }
          fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
        }
      }
      return [];
    }

    return [[]];
  }
};

// Try MySQL connection, fall back to JSON
let pool = jsonDb;

try {
  const mysqlPool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'hr_portal',
    port: process.env.DB_PORT || 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  mysqlPool.getConnection()
    .then(connection => {
      console.log('Database connected successfully (MySQL)');
      connection.release();
      pool = mysqlPool;
    })
    .catch(err => {
      console.log('MySQL not available, using JSON database fallback');
      pool = jsonDb;
    });
} catch (error) {
  console.log('MySQL not available, using JSON database fallback');
  pool = jsonDb;
}

module.exports = pool;
