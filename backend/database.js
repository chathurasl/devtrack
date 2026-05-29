const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to the SQLite database.');

    db.serialize(() => {
      // 1. Create Admins Table
      db.run(`CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        is_super_admin BOOLEAN DEFAULT 0
      )`);

      // 2. Seed Admins
      const superAdmins = [
        'admin@admin.com',
        'kapila.withanage@ebeyonds.com'
      ];
      const regularAdmins = [
        'chathura.perera@ebeyonds.com',
        'dinesh.priyankara@ebeyonds.com',
        'dilani.jayasinghe@ebeyonds.com',
        'shyama.hemachaya@ebeyonds.com',
        'thanuja.chaminda@ebeyonds.com'
      ];

      const stmt = db.prepare(`INSERT OR IGNORE INTO admins (email, password, is_super_admin) VALUES (?, ?, ?)`);
      superAdmins.forEach(email => stmt.run(email, '123456', 1));
      regularAdmins.forEach(email => stmt.run(email, '123456', 0));
      stmt.finalize();

      // 3. Create Developers Table
      db.run(`CREATE TABLE IF NOT EXISTS developers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        score INTEGER DEFAULT 100,
        type TEXT DEFAULT 'Frontend',
        admin_id INTEGER,
        email TEXT UNIQUE,
        password TEXT DEFAULT '12345',
        FOREIGN KEY (admin_id) REFERENCES admins (id)
      )`);

      // Alter table to add type if missing (legacy support)
      db.run("ALTER TABLE developers ADD COLUMN type TEXT DEFAULT 'Frontend'", (err) => { });

      // Alter table to add admin_id if missing (legacy support)
      db.run("ALTER TABLE developers ADD COLUMN admin_id INTEGER", (err) => { });

      // Alter table to add email if missing
      db.run("ALTER TABLE developers ADD COLUMN email TEXT", (err) => {
        if (!err) {
          db.run("UPDATE developers SET email = REPLACE(LOWER(name), ' ', '.') || '@ebeyonds.com', password = '12345' WHERE email IS NULL", (err) => { });
        }
      });

      // Alter table to add password if missing
      db.run("ALTER TABLE developers ADD COLUMN password TEXT DEFAULT '12345'", (err) => { });

      // 4. Assign existing orphaned developers to Chathura
      db.get("SELECT id FROM admins WHERE email = 'chathura.perera@ebeyonds.com'", (err, row) => {
        if (!err && row) {
          db.run("UPDATE developers SET admin_id = ? WHERE admin_id IS NULL", [row.id]);
        }
      });

      // 5. Create Mistakes Table
      db.run(`CREATE TABLE IF NOT EXISTS mistakes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        developer_id INTEGER,
        issue_type TEXT DEFAULT 'General',
        description TEXT NOT NULL,
        deduction INTEGER NOT NULL,
        date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (developer_id) REFERENCES developers (id)
      )`);

      // Alter mistakes table to add issue_type if missing (legacy support)
      db.run("ALTER TABLE mistakes ADD COLUMN issue_type TEXT DEFAULT 'General'", (err) => { });

      // Alter mistakes table to add admin_id if missing (legacy support)
      db.run("ALTER TABLE mistakes ADD COLUMN admin_id INTEGER", (err) => { });

      // 6. Create Developer Admins Table (Many-to-Many)
      db.run(`CREATE TABLE IF NOT EXISTS developer_admins (
        developer_id INTEGER,
        admin_id INTEGER,
        PRIMARY KEY (developer_id, admin_id),
        FOREIGN KEY (developer_id) REFERENCES developers (id),
        FOREIGN KEY (admin_id) REFERENCES admins (id)
      )`);

      // 7. Create Password Reset Requests Table
      db.run(`CREATE TABLE IF NOT EXISTS password_reset_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL,
        user_type TEXT NOT NULL,
        status TEXT DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`);

      // 8. Create Categories Table
      db.run(`CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT UNIQUE NOT NULL,
        deduction INTEGER NOT NULL
      )`, (err) => {
        if (!err) {
          db.get("SELECT COUNT(*) as count FROM categories", (err, row) => {
            if (!err && row && row.count === 0) {
              const defaultCategories = [
                ["Bad Code Quality", 2],
                ["Careless Mistake", 2],
                ["Repeated Same Mistake", 4],
                ["Minor Production Issue", 2],
                ["Critical Production Issue", 5],
                ["Master Branch Conflict", 3],
                ["Master Merge Without Approval", 2],
                ["Release Delay", 5],
                ["Security Vulnerability", 3],
                ["Poor Documentation", 2],
                ["Poor Communication", 2],
                ["Poor Teamwork", 2],
                ["Unresolved QA Feedback", 4],
                ["Not Taking Responsibility", 5],
                ["Uncover Scenarios", 5],
                ["TC documentation issues", 4],
                ["Issue misidentification", 2],
                ["Invalid issue reporting", 2]
              ];
              const stmt = db.prepare("INSERT INTO categories (name, deduction) VALUES (?, ?)");
              defaultCategories.forEach(cat => stmt.run(cat[0], cat[1]));
              stmt.finalize();
            }
          });
        }
      });

    });
  }
});

module.exports = db;
