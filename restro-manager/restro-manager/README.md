# RestroManager — Full Stack Restaurant Management System

A complete inventory + attendance management web app for 5-location restaurants.

## Features
- **Inventory** — track stock, prices, value, low/critical alerts per location
- **Attendance** — daily staff attendance with bulk mark and date picker
- **Staff** — directory with roles, contacts, location assignment
- **Purchase orders** — supplier orders with status tracking
- **Analytics** — stock health per location, monthly spend, summary KPIs
- **Auth** — JWT login/register, session persists across refreshes
- **5 locations** — filter everything by branch

---

## Tech stack
| Layer | Tech |
|-------|------|
| Backend | Node.js + Express |
| Database | SQLite (via better-sqlite3) — zero config, single file |
| Auth | JWT + bcrypt |
| Frontend | Vanilla JS + Vite (no framework, fast) |

---

## Quick start (local)

### 1. Backend
```bash
cd backend
cp .env.example .env        # Edit JWT_SECRET for production!
npm install
npm start                   # Starts on http://localhost:4000
```

### 2. Frontend (dev)
```bash
cd frontend
npm install
npm run dev                 # Starts on http://localhost:5173
```

Open http://localhost:5173 — demo login is auto-created:
- **Email:** admin@restro.com
- **Password:** password123

---

## Production deployment

### Option A — VPS (recommended, e.g. DigitalOcean, AWS EC2)

**Backend:**
```bash
cd backend
npm install --production
# Set env vars:
export PORT=4000
export JWT_SECRET=your-long-random-secret-here
export DB_PATH=/var/data/restro.db
node server.js
# Use PM2 to keep it running:
npm install -g pm2
pm2 start server.js --name restro-backend
pm2 save
```

**Frontend (build static files):**
```bash
cd frontend
npm install
npm run build               # Creates frontend/dist/
```
Serve `dist/` with Nginx:
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    root /path/to/frontend/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://localhost:4000/api/;
        proxy_set_header Host $host;
    }
}
```

### Option B — Railway / Render (easiest)
1. Push this repo to GitHub
2. On Railway: New Project → Deploy from GitHub → select `backend/`
3. Add env vars: `JWT_SECRET`, `PORT=4000`
4. For frontend: deploy `frontend/` to Vercel or Netlify
5. In Vite config, change proxy to your Railway backend URL

### Option C — Single server (backend serves frontend)
Add this to `backend/server.js` after building the frontend:
```js
const path = require('path');
app.use(express.static(path.join(__dirname, '../frontend/dist')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, '../frontend/dist/index.html')));
```

---

## Project structure
```
restro-manager/
├── backend/
│   ├── server.js       ← Express API (all routes)
│   ├── db.js           ← SQLite setup + seed data
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── index.html
    ├── vite.config.js
    └── src/
        ├── main.js         ← App shell, router, modal, toast
        ├── api.js          ← All API calls
        ├── style.css       ← All styles
        └── pages/
            ├── inventory.js
            ├── attendance.js
            ├── staff.js
            ├── purchases.js
            └── analytics.js
```

## API endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/login | Login |
| POST | /api/auth/register | Register |
| GET | /api/locations | List locations |
| GET/POST | /api/inventory | List / add items |
| PUT/DELETE | /api/inventory/:id | Edit / delete item |
| GET/POST | /api/staff | List / add staff |
| GET | /api/attendance | Get attendance by date |
| POST | /api/attendance/bulk | Bulk mark attendance |
| GET/POST | /api/purchases | Purchase orders |
| GET | /api/analytics/summary | KPI summary |
| GET | /api/analytics/stock-by-location | Stock health per branch |
