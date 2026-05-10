const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'restro.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS locations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    phone TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    quantity REAL NOT NULL DEFAULT 0,
    unit TEXT NOT NULL,
    unit_price REAL NOT NULL DEFAULT 0,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    status TEXT DEFAULT 'ok',
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS staff (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    location_id INTEGER NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    phone TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'absent',
    check_in TEXT,
    UNIQUE(staff_id, date)
  );

  CREATE TABLE IF NOT EXISTS purchases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    supplier TEXT NOT NULL,
    items TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    location_id INTEGER REFERENCES locations(id),
    status TEXT DEFAULT 'pending',
    order_date TEXT NOT NULL
  );
`);

// Seed demo data if empty
const locCount = db.prepare('SELECT COUNT(*) as c FROM locations').get().c;
if (locCount === 0) {
  const locs = ['Downtown', 'Midtown', 'East Side', 'Airport', 'Suburb'];
  const insertLoc = db.prepare('INSERT INTO locations (name, address, phone) VALUES (?, ?, ?)');
  const locIds = locs.map((name, i) => {
    const r = insertLoc.run(name, `${i + 1}00 Main Street`, `9840${i}11111`);
    return r.lastInsertRowid;
  });

  const invItems = [
    ['Tomatoes', 'Produce', 120, 'kg', 40, 0],
    ['Onions', 'Produce', 80, 'kg', 25, 1],
    ['Potatoes', 'Produce', 15, 'kg', 30, 2],
    ['Paneer', 'Dairy', 30, 'kg', 280, 3],
    ['Milk', 'Dairy', 5, 'L', 60, 4],
    ['Butter', 'Dairy', 8, 'kg', 500, 0],
    ['Chicken', 'Meat', 60, 'kg', 220, 1],
    ['Mutton', 'Meat', 4, 'kg', 600, 2],
    ['Cumin', 'Spices', 3, 'kg', 400, 3],
    ['Coriander', 'Spices', 9, 'kg', 150, 4],
    ['Turmeric', 'Spices', 7, 'kg', 200, 0],
    ['Rice', 'Dry goods', 200, 'kg', 65, 1],
    ['Flour', 'Dry goods', 150, 'kg', 45, 2],
    ['Lentils', 'Dry goods', 2, 'kg', 120, 3],
    ['Soft drinks', 'Beverages', 240, 'bottles', 20, 4],
  ];
  const insertInv = db.prepare('INSERT INTO inventory (name, category, quantity, unit, unit_price, location_id, status) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const [name, cat, qty, unit, price, locIdx] of invItems) {
    const status = qty <= 5 ? 'critical' : qty <= 20 ? 'low' : 'ok';
    insertInv.run(name, cat, qty, unit, price, locIds[locIdx], status);
  }

  const staffList = [
    ['Arjun Sharma', 'Chef', 0, '9840011111'],
    ['Priya Nair', 'Manager', 1, '9840022222'],
    ['Ravi Kumar', 'Waiter', 2, '9840033333'],
    ['Meena Pillai', 'Cashier', 3, '9840044444'],
    ['Suresh Babu', 'Chef', 4, '9840055555'],
    ['Deepa Raj', 'Waiter', 0, '9840066666'],
    ['Kiran Menon', 'Sous Chef', 1, '9840077777'],
    ['Latha Iyer', 'Waiter', 2, '9840088888'],
    ['Venkat Rao', 'Dishwasher', 3, '9840099999'],
    ['Ananya S', 'Cashier', 4, '9840010101'],
  ];
  const insertStaff = db.prepare('INSERT INTO staff (name, role, location_id, phone) VALUES (?, ?, ?, ?)');
  const staffIds = staffList.map(([name, role, locIdx, phone]) => {
    const r = insertStaff.run(name, role, locIds[locIdx], phone);
    return r.lastInsertRowid;
  });

  const today = new Date().toISOString().slice(0, 10);
  const statuses = ['present', 'present', 'absent', 'present', 'present', 'absent', 'present', 'present', 'present', 'absent'];
  const insertAtt = db.prepare('INSERT OR IGNORE INTO attendance (staff_id, date, status, check_in) VALUES (?, ?, ?, ?)');
  staffIds.forEach((id, i) => {
    const st = statuses[i];
    const checkin = st === 'present' ? `09:${String(Math.floor(Math.random() * 59)).padStart(2, '0')}` : null;
    insertAtt.run(id, today, st, checkin);
  });

  const insertPurch = db.prepare('INSERT INTO purchases (supplier, items, amount, location_id, status, order_date) VALUES (?, ?, ?, ?, ?, ?)');
  insertPurch.run('Fresh Farms', 'Tomatoes, Onions, Potatoes', 12400, locIds[0], 'delivered', today);
  insertPurch.run('Dairy Direct', 'Milk, Paneer, Butter', 8750, locIds[1], 'delivered', today);
  insertPurch.run('Spice World', 'Cumin, Coriander, Turmeric', 3200, locIds[0], 'delivered', today);
  insertPurch.run('Meat Masters', 'Chicken, Mutton', 24500, locIds[2], 'in-transit', today);
  insertPurch.run('Bev Co', 'Soft drinks, Water', 6100, locIds[3], 'pending', today);
}

module.exports = db;
