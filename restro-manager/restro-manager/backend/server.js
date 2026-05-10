require('dotenv').config();
const express = require('express');
const cors = require('cors');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// ── Auth middleware ──────────────────────────────────────────────────────────
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'restro-secret-change-in-prod';

function auth(req, res, next) {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// ── Auth routes ──────────────────────────────────────────────────────────────
const bcrypt = require('bcryptjs');

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  const hash = bcrypt.hashSync(password, 10);
  try {
    const stmt = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)');
    const result = stmt.run(name, email, hash);
    const token = jwt.sign({ id: result.lastInsertRowid, email }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: result.lastInsertRowid, name, email } });
  } catch {
    res.status(400).json({ error: 'Email already exists' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !bcrypt.compareSync(password, user.password_hash))
    return res.status(401).json({ error: 'Invalid credentials' });
  const token = jwt.sign({ id: user.id, email }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
});

// ── Locations ────────────────────────────────────────────────────────────────
app.get('/api/locations', auth, (req, res) => {
  res.json(db.prepare('SELECT * FROM locations ORDER BY name').all());
});

app.post('/api/locations', auth, (req, res) => {
  const { name, address, phone } = req.body;
  const result = db.prepare('INSERT INTO locations (name, address, phone) VALUES (?, ?, ?)').run(name, address || '', phone || '');
  res.json({ id: result.lastInsertRowid, name, address, phone });
});

// ── Inventory ────────────────────────────────────────────────────────────────
app.get('/api/inventory', auth, (req, res) => {
  const { location_id } = req.query;
  let query = `SELECT i.*, l.name as location_name FROM inventory i
               JOIN locations l ON i.location_id = l.id`;
  const params = [];
  if (location_id && location_id !== 'all') {
    query += ' WHERE i.location_id = ?';
    params.push(location_id);
  }
  query += ' ORDER BY i.name';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/inventory', auth, (req, res) => {
  const { name, category, quantity, unit, unit_price, location_id } = req.body;
  if (!name || !category || quantity == null || !unit || !unit_price || !location_id)
    return res.status(400).json({ error: 'All fields required' });
  const status = quantity <= 5 ? 'critical' : quantity <= 20 ? 'low' : 'ok';
  const result = db.prepare(
    'INSERT INTO inventory (name, category, quantity, unit, unit_price, location_id, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(name, category, quantity, unit, unit_price, location_id, status);
  res.json({ id: result.lastInsertRowid, name, category, quantity, unit, unit_price, location_id, status });
});

app.put('/api/inventory/:id', auth, (req, res) => {
  const { name, category, quantity, unit, unit_price, location_id } = req.body;
  const status = quantity <= 5 ? 'critical' : quantity <= 20 ? 'low' : 'ok';
  db.prepare(
    'UPDATE inventory SET name=?, category=?, quantity=?, unit=?, unit_price=?, location_id=?, status=? WHERE id=?'
  ).run(name, category, quantity, unit, unit_price, location_id, status, req.params.id);
  res.json({ success: true });
});

app.delete('/api/inventory/:id', auth, (req, res) => {
  db.prepare('DELETE FROM inventory WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ── Staff ────────────────────────────────────────────────────────────────────
app.get('/api/staff', auth, (req, res) => {
  const { location_id } = req.query;
  let query = `SELECT s.*, l.name as location_name FROM staff s
               JOIN locations l ON s.location_id = l.id`;
  const params = [];
  if (location_id && location_id !== 'all') {
    query += ' WHERE s.location_id = ?';
    params.push(location_id);
  }
  query += ' ORDER BY s.name';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/staff', auth, (req, res) => {
  const { name, role, location_id, phone } = req.body;
  const result = db.prepare(
    'INSERT INTO staff (name, role, location_id, phone) VALUES (?, ?, ?, ?)'
  ).run(name, role, location_id, phone || '');
  res.json({ id: result.lastInsertRowid, name, role, location_id, phone });
});

app.put('/api/staff/:id', auth, (req, res) => {
  const { name, role, location_id, phone } = req.body;
  db.prepare('UPDATE staff SET name=?, role=?, location_id=?, phone=? WHERE id=?')
    .run(name, role, location_id, phone, req.params.id);
  res.json({ success: true });
});

app.delete('/api/staff/:id', auth, (req, res) => {
  db.prepare('DELETE FROM staff WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ── Attendance ───────────────────────────────────────────────────────────────
app.get('/api/attendance', auth, (req, res) => {
  const { date, location_id } = req.query;
  const d = date || new Date().toISOString().slice(0, 10);
  let query = `SELECT a.*, s.name as staff_name, s.role, l.name as location_name
               FROM attendance a
               JOIN staff s ON a.staff_id = s.id
               JOIN locations l ON s.location_id = l.id
               WHERE a.date = ?`;
  const params = [d];
  if (location_id && location_id !== 'all') {
    query += ' AND s.location_id = ?';
    params.push(location_id);
  }
  res.json(db.prepare(query).all(...params));
});

app.post('/api/attendance', auth, (req, res) => {
  const { staff_id, date, status, check_in } = req.body;
  const d = date || new Date().toISOString().slice(0, 10);
  db.prepare(
    'INSERT OR REPLACE INTO attendance (staff_id, date, status, check_in) VALUES (?, ?, ?, ?)'
  ).run(staff_id, d, status, check_in || null);
  res.json({ success: true });
});

// Bulk mark attendance
app.post('/api/attendance/bulk', auth, (req, res) => {
  const { records } = req.body; // [{staff_id, status, check_in}]
  const d = new Date().toISOString().slice(0, 10);
  const stmt = db.prepare('INSERT OR REPLACE INTO attendance (staff_id, date, status, check_in) VALUES (?, ?, ?, ?)');
  const insertMany = db.transaction((recs) => {
    for (const r of recs) stmt.run(r.staff_id, d, r.status, r.check_in || null);
  });
  insertMany(records);
  res.json({ success: true });
});

// ── Purchase orders ───────────────────────────────────────────────────────────
app.get('/api/purchases', auth, (req, res) => {
  const { location_id } = req.query;
  let query = `SELECT p.*, l.name as location_name FROM purchases p
               LEFT JOIN locations l ON p.location_id = l.id`;
  const params = [];
  if (location_id && location_id !== 'all') {
    query += ' WHERE p.location_id = ?';
    params.push(location_id);
  }
  query += ' ORDER BY p.order_date DESC';
  res.json(db.prepare(query).all(...params));
});

app.post('/api/purchases', auth, (req, res) => {
  const { supplier, items, amount, location_id, status } = req.body;
  const result = db.prepare(
    'INSERT INTO purchases (supplier, items, amount, location_id, status, order_date) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(supplier, items, amount, location_id, status || 'pending', new Date().toISOString().slice(0, 10));
  res.json({ id: result.lastInsertRowid });
});

app.put('/api/purchases/:id', auth, (req, res) => {
  const { status } = req.body;
  db.prepare('UPDATE purchases SET status=? WHERE id=?').run(status, req.params.id);
  res.json({ success: true });
});

// ── Analytics ─────────────────────────────────────────────────────────────────
app.get('/api/analytics/summary', auth, (req, res) => {
  const totalItems = db.prepare('SELECT COUNT(*) as c FROM inventory').get().c;
  const totalValue = db.prepare('SELECT SUM(quantity * unit_price) as v FROM inventory').get().v || 0;
  const lowAlerts = db.prepare("SELECT COUNT(*) as c FROM inventory WHERE status != 'ok'").get().c;
  const today = new Date().toISOString().slice(0, 10);
  const present = db.prepare("SELECT COUNT(*) as c FROM attendance WHERE date=? AND status='present'").get(today).c;
  const total = db.prepare('SELECT COUNT(*) as c FROM staff').get().c;
  const monthSpend = db.prepare(
    "SELECT SUM(amount) as s FROM purchases WHERE order_date >= date('now','start of month')"
  ).get().s || 0;
  res.json({ totalItems, totalValue, lowAlerts, present, total, monthSpend });
});

app.get('/api/analytics/stock-by-location', auth, (req, res) => {
  const locs = db.prepare('SELECT * FROM locations').all();
  const data = locs.map(l => {
    const items = db.prepare('SELECT * FROM inventory WHERE location_id = ?').all(l.id);
    const ok = items.filter(i => i.status === 'ok').length;
    const pct = items.length ? Math.round((ok / items.length) * 100) : 0;
    return { location: l.name, total: items.length, ok, pct };
  });
  res.json(data);
});

// ── Start ──────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`RestroManager API running on port ${PORT}`));
