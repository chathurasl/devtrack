const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const db = require('./database'); const app = express();
const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretdevqa_key_9999';

app.use(cors());
app.use(express.json());

// Auth Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) return res.status(401).json({ error: 'Access denied' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

// Admin login
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;

  db.get('SELECT * FROM admins WHERE email = ? AND password = ?', [email, password], (err, admin) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!admin) return res.status(401).json({ error: 'Invalid email or password' });

    const tokenPayload = { id: admin.id, email: admin.email, is_super_admin: admin.is_super_admin };
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '24h' });

    res.json({ token, user: tokenPayload });
  });
});

// Developer login
app.post('/api/dev/login', (req, res) => {
  const { email, password } = req.body;

  db.get('SELECT * FROM developers WHERE email = ? AND password = ?', [email, password], (err, dev) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!dev) return res.status(401).json({ error: 'Invalid email or password' });

    const tokenPayload = { id: dev.id, email: dev.email, role: 'developer', name: dev.name };
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '24h' });

    res.json({ token, user: tokenPayload });
  });
});

// Change Password
app.put('/api/password', authenticateToken, (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  db.run('UPDATE admins SET password = ? WHERE id = ?', [newPassword, req.user.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// Developer Change Password
app.put('/api/dev/password', authenticateToken, (req, res) => {
  if (req.user.role !== 'developer') return res.status(403).json({ error: 'Only developers can access this' });
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  db.run('UPDATE developers SET password = ? WHERE id = ?', [newPassword, req.user.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

// Get developer own profile and stats
app.get('/api/dev/me', authenticateToken, (req, res) => {
  if (req.user.role !== 'developer') return res.status(403).json({ error: 'Only developers can access this' });

  db.get('SELECT id, name, score, type, email FROM developers WHERE id = ?', [req.user.id], (err, dev) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!dev) return res.status(404).json({ error: 'Developer not found' });

    db.all(`
      SELECT m.*, a.email as reporter_email 
      FROM mistakes m 
      LEFT JOIN admins a ON m.admin_id = a.id 
      WHERE m.developer_id = ? 
      ORDER BY m.date DESC
    `, [req.user.id], (err, mistakes) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ developer: dev, mistakes });
    });
  });
});

// Get developers based on role
app.get('/api/developers', authenticateToken, (req, res) => {
  if (req.user.is_super_admin) {
    db.all(`
      SELECT d.*, GROUP_CONCAT(da.admin_id) as admin_ids 
      FROM developers d 
      LEFT JOIN developer_admins da ON d.id = da.developer_id 
      GROUP BY d.id 
      ORDER BY d.name ASC`, [], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  } else {
    db.all(`
      SELECT d.*, GROUP_CONCAT(da2.admin_id) as admin_ids 
      FROM developers d 
      JOIN developer_admins da ON d.id = da.developer_id 
      LEFT JOIN developer_admins da2 ON d.id = da2.developer_id
      WHERE da.admin_id = ? 
      GROUP BY d.id
      ORDER BY d.name ASC`, [req.user.id], (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });
  }
});

// Get all admins
app.get('/api/admins', authenticateToken, (req, res) => {
  db.all('SELECT id, email, is_super_admin FROM admins ORDER BY email ASC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// Get statistics
app.get('/api/statistics', authenticateToken, (req, res) => {
  const isAdmin = req.user.is_super_admin;
  const adminId = req.user.id;
  const requestedPeriod = req.query.period;

  const devQuery = isAdmin ? '' : 'JOIN developer_admins da ON developers.id = da.developer_id WHERE da.admin_id = ?';
  const devParams = isAdmin ? [] : [adminId];

  db.all(`SELECT developers.* FROM developers ${devQuery}`, devParams, (err, developers) => {
    if (err) return res.status(500).json({ error: err.message });

    const mistakeQuery = isAdmin
      ? 'SELECT m.* FROM mistakes m'
      : 'SELECT m.* FROM mistakes m JOIN developer_admins da ON m.developer_id = da.developer_id WHERE da.admin_id = ?';
    const mistakeParams = isAdmin ? [] : [adminId];

    db.all(mistakeQuery, mistakeParams, (err, mistakes) => {
      if (err) return res.status(500).json({ error: err.message });

      const getEvaluationPeriod = (dateStr) => {
        const d = new Date(dateStr);
        let evalMonth = d.getMonth();
        let evalYear = d.getFullYear();
        if (d.getDate() >= 21) {
          evalMonth += 1;
          if (evalMonth > 11) {
            evalMonth = 0;
            evalYear += 1;
          }
        }
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        return `${monthNames[evalMonth]} ${evalYear}`;
      };

      let filteredMistakes = mistakes;
      if (requestedPeriod && requestedPeriod !== 'All Time') {
        filteredMistakes = mistakes.filter(m => getEvaluationPeriod(m.date) === requestedPeriod);
      }

      const devScores = developers.map(dev => {
        const devMistakes = filteredMistakes.filter(m => m.developer_id === dev.id);
        const dynamicScore = 100 - devMistakes.reduce((sum, m) => sum + m.deduction, 0);
        return { ...dev, dynamicScore };
      });

      const totalDevs = devScores.length;
      const avgScore = totalDevs > 0 ? devScores.reduce((sum, dev) => sum + dev.dynamicScore, 0) / totalDevs : 0;

      const sortedDevs = [...devScores].sort((a, b) => b.dynamicScore - a.dynamicScore);
      const topPerformers = sortedDevs.slice(0, 5).map(d => ({ ...d, score: d.dynamicScore }));

      const sortedDevsAsc = [...devScores].sort((a, b) => a.dynamicScore - b.dynamicScore);
      const needsImprovement = sortedDevsAsc.slice(0, 5).map(d => ({ ...d, score: d.dynamicScore }));

      const issueCounts = {};
      filteredMistakes.forEach(m => {
        const type = m.issue_type || 'General';
        issueCounts[type] = (issueCounts[type] || 0) + 1;
      });
      const issueBreakdown = Object.keys(issueCounts).map(key => ({
        issue_type: key,
        count: issueCounts[key]
      }));

      res.json({
        totalDevs,
        avgScore: Math.round(avgScore * 10) / 10,
        topPerformers,
        needsImprovement,
        issueBreakdown
      });
    });
  });
});

// Add a new developer
app.post('/api/developers', authenticateToken, (req, res) => {
  const { name, type, admin_ids, email } = req.body;
  if (!name) return res.status(400).json({ error: 'Name is required' });
  const devType = type || 'Frontend';
  const defaultPassword = '12345';

  db.run('INSERT INTO developers (name, score, type, admin_id, email, password) VALUES (?, 100, ?, ?, ?, ?)', [name, devType, req.user.id, email || null, defaultPassword], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    const newDevId = this.lastID;

    const adminsToAssign = admin_ids && Array.isArray(admin_ids) && admin_ids.length > 0 ? admin_ids : [req.user.id];

    const stmt = db.prepare('INSERT OR IGNORE INTO developer_admins (developer_id, admin_id) VALUES (?, ?)');
    adminsToAssign.forEach(id => stmt.run(newDevId, id));
    stmt.finalize();

    res.status(201).json({ id: newDevId, name, score: 100, type: devType, admin_id: req.user.id, admin_ids: adminsToAssign.join(','), email });
  });
});

// Edit a developer
app.put('/api/developers/:id', authenticateToken, (req, res) => {
  const devId = req.params.id;
  const { name, type, admin_ids, email } = req.body;
  if (!name || !type) return res.status(400).json({ error: 'Name and type are required' });

  // Optional: Check if user owns this developer or is super admin
  db.run('UPDATE developers SET name = ?, type = ?, email = ? WHERE id = ?', [name, type, email || null, devId], function (err) {
    if (err) return res.status(500).json({ error: err.message });

    if (admin_ids && Array.isArray(admin_ids)) {
      db.run('DELETE FROM developer_admins WHERE developer_id = ?', [devId], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        if (admin_ids.length > 0) {
          const stmt = db.prepare('INSERT INTO developer_admins (developer_id, admin_id) VALUES (?, ?)');
          admin_ids.forEach(id => stmt.run(devId, id));
          stmt.finalize();
        }
        res.json({ id: devId, name, type, email, admin_ids: admin_ids.join(',') });
      });
    } else {
      res.json({ id: devId, name, type, email });
    }
  });
});

// Delete a developer
app.delete('/api/developers/:id', authenticateToken, (req, res) => {
  const devId = req.params.id;
  db.run('DELETE FROM mistakes WHERE developer_id = ?', [devId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    db.run('DELETE FROM developer_admins WHERE developer_id = ?', [devId], (err) => {
      if (err) return res.status(500).json({ error: err.message });
      db.run('DELETE FROM developers WHERE id = ?', [devId], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
      });
    });
  });
});

// Log a mistake for a developer
app.post('/api/mistakes', authenticateToken, (req, res) => {
  const { developer_id, issue_type, description, deduction, date } = req.body;
  if (!developer_id || !description || deduction === undefined) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const deductAmount = parseInt(deduction, 10);
  const insertDate = date ? new Date(date).toISOString() : new Date().toISOString();
  const insertIssueType = issue_type || 'General';

  db.run(
    'INSERT INTO mistakes (developer_id, issue_type, description, deduction, date, admin_id) VALUES (?, ?, ?, ?, ?, ?)',
    [developer_id, insertIssueType, description, deductAmount, insertDate, req.user.id],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      const mistakeId = this.lastID;

      db.run('UPDATE developers SET score = score - ? WHERE id = ?', [deductAmount, developer_id], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        db.get('SELECT score FROM developers WHERE id = ?', [developer_id], (err, row) => {
          if (err) return res.status(500).json({ error: err.message });
          res.status(201).json({ id: mistakeId, developer_id, issue_type: insertIssueType, description, deduction: deductAmount, date: insertDate, reporter_email: req.user.email, newScore: row.score });
        });
      });
    }
  );
});

// Edit a mistake
app.put('/api/mistakes/:id', authenticateToken, (req, res) => {
  const mistakeId = req.params.id;
  const { issue_type, description, deduction, date } = req.body;

  if (!description || deduction === undefined) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const deductAmount = parseInt(deduction, 10);
  const updateIssueType = issue_type || 'General';

  db.get('SELECT developer_id, date FROM mistakes WHERE id = ?', [mistakeId], (err, mistake) => {
    if (err || !mistake) return res.status(404).json({ error: 'Mistake not found' });

    const updateDate = date ? new Date(date).toISOString() : mistake.date;

    db.run(
      'UPDATE mistakes SET issue_type = ?, description = ?, deduction = ?, date = ? WHERE id = ?',
      [updateIssueType, description, deductAmount, updateDate, mistakeId],
      function (err) {
        if (err) return res.status(500).json({ error: err.message });

        const devId = mistake.developer_id;
        db.run(
          'UPDATE developers SET score = 100 - (SELECT COALESCE(SUM(deduction), 0) FROM mistakes WHERE developer_id = ?) WHERE id = ?',
          [devId, devId],
          function (err) {
            if (err) return res.status(500).json({ error: err.message });

            db.get('SELECT score FROM developers WHERE id = ?', [devId], (err, row) => {
              if (err) return res.status(500).json({ error: err.message });
              res.json({ id: mistakeId, issue_type: updateIssueType, description, deduction: deductAmount, date: updateDate, newScore: row.score });
            });
          }
        );
      }
    );
  });
});

// Delete a mistake
app.delete('/api/mistakes/:id', authenticateToken, (req, res) => {
  const mistakeId = req.params.id;

  db.get('SELECT developer_id FROM mistakes WHERE id = ?', [mistakeId], (err, mistake) => {
    if (err || !mistake) return res.status(404).json({ error: 'Mistake not found' });
    const devId = mistake.developer_id;

    db.run('DELETE FROM mistakes WHERE id = ?', [mistakeId], function (err) {
      if (err) return res.status(500).json({ error: err.message });

      db.run(
        'UPDATE developers SET score = 100 - (SELECT COALESCE(SUM(deduction), 0) FROM mistakes WHERE developer_id = ?) WHERE id = ?',
        [devId, devId],
        function (err) {
          if (err) return res.status(500).json({ error: err.message });

          db.get('SELECT score FROM developers WHERE id = ?', [devId], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: mistakeId, newScore: row.score });
          });
        }
      );
    });
  });
});

// Get mistakes for a developer
app.get('/api/developers/:id/mistakes', authenticateToken, (req, res) => {
  const developer_id = req.params.id;
  db.all(`
    SELECT m.*, a.email as reporter_email 
    FROM mistakes m 
    LEFT JOIN admins a ON m.admin_id = a.id 
    WHERE m.developer_id = ? 
    ORDER BY m.date DESC
  `, [developer_id], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ── Password Reset Request (public — no auth needed) ──────────────────────────
app.post('/api/request-password-reset', (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  // Figure out whether this is an admin or developer account
  db.get('SELECT id FROM admins WHERE email = ?', [email], (err, admin) => {
    if (err) return res.status(500).json({ error: 'Database error' });

    if (admin) {
      db.run(
        "INSERT INTO password_reset_requests (email, user_type, status) VALUES (?, 'admin', 'pending')",
        [email],
        (err) => {
          if (err) return res.status(500).json({ error: 'Database error' });
          res.json({ success: true, message: 'Your request has been sent to the super admin.' });
        }
      );
    } else {
      db.get('SELECT id FROM developers WHERE email = ?', [email], (err, dev) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (!dev) return res.status(404).json({ error: 'No account found with that email.' });

        db.run(
          "INSERT INTO password_reset_requests (email, user_type, status) VALUES (?, 'developer', 'pending')",
          [email],
          (err) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            res.json({ success: true, message: 'Your request has been sent to the super admin.' });
          }
        );
      });
    }
  });
});

// ── Get pending password reset requests (super admin only) ────────────────────
app.get('/api/admin/password-reset-requests', authenticateToken, (req, res) => {
  if (!req.user.is_super_admin) return res.status(403).json({ error: 'Super admin access required' });

  db.all(
    "SELECT * FROM password_reset_requests WHERE status = 'pending' ORDER BY created_at DESC",
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    }
  );
});

// ── Reset a user's password to default (super admin only) ─────────────────────
app.post('/api/admin/reset-user-password/:id', authenticateToken, (req, res) => {
  if (!req.user.is_super_admin) return res.status(403).json({ error: 'Super admin access required' });

  const requestId = req.params.id;

  db.get('SELECT * FROM password_reset_requests WHERE id = ?', [requestId], (err, record) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!record) return res.status(404).json({ error: 'Request not found' });

    const defaultPassword = record.user_type === 'admin' ? '123456' : '12345';
    const table = record.user_type === 'admin' ? 'admins' : 'developers';

    db.run(`UPDATE ${table} SET password = ? WHERE email = ?`, [defaultPassword, record.email], (err) => {
      if (err) return res.status(500).json({ error: 'Database error' });

      db.run("UPDATE password_reset_requests SET status = 'done' WHERE id = ?", [requestId], (err) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        res.json({ success: true, message: `Password reset to default for ${record.email}` });
      });
    });
  });
});

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
