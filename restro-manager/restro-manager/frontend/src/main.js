import { api, getToken, setToken, setUser, clearToken, getUser } from './api.js';
import { renderInventory } from './pages/inventory.js';
import { renderAttendance } from './pages/attendance.js';
import { renderStaff } from './pages/staff.js';
import { renderPurchases } from './pages/purchases.js';
import { renderAnalytics } from './pages/analytics.js';

// ── Toast ─────────────────────────────────────────────────────────────────────
let toastWrap;
export function toast(msg, type = 'success') {
  if (!toastWrap) { toastWrap = document.createElement('div'); toastWrap.className = 'toast-wrap'; document.body.appendChild(toastWrap); }
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<i class="ti ti-${type === 'success' ? 'check' : 'alert-circle'}"></i> ${msg}`;
  toastWrap.appendChild(t);
  setTimeout(() => t.remove(), 3000);
}

// ── Modal ─────────────────────────────────────────────────────────────────────
export function modal({ title, fields, onSubmit, submitLabel = 'Save' }) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `
    <div class="modal">
      <div class="modal-header">
        <span class="modal-title">${title}</span>
        <button class="modal-close">&times;</button>
      </div>
      <div class="modal-body">
        ${fields.map(f => `
          <div class="form-group">
            <label class="form-label">${f.label}</label>
            ${f.type === 'select'
              ? `<select name="${f.name}">${f.options.map(o => `<option value="${o.value}"${f.value == o.value ? ' selected' : ''}>${o.label}</option>`).join('')}</select>`
              : `<input type="${f.type || 'text'}" name="${f.name}" value="${f.value || ''}" placeholder="${f.placeholder || ''}" />`
            }
          </div>
        `).join('')}
      </div>
      <div class="modal-footer">
        <button class="btn" id="modal-cancel">Cancel</button>
        <button class="btn btn-primary" id="modal-submit">${submitLabel}</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  const close = () => overlay.remove();
  overlay.querySelector('.modal-close').onclick = close;
  overlay.querySelector('#modal-cancel').onclick = close;
  overlay.querySelector('#modal-submit').onclick = async () => {
    const data = {};
    overlay.querySelectorAll('[name]').forEach(el => { data[el.name] = el.value; });
    await onSubmit(data, close);
  };
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
}

// ── App state ─────────────────────────────────────────────────────────────────
let currentTab = 'inventory';
let selectedLocation = 'all';
let locations = [];

export function getLocations() { return locations; }
export function getSelectedLocation() { return selectedLocation; }

// ── Auth screen ───────────────────────────────────────────────────────────────
function renderAuth() {
  document.getElementById('app').innerHTML = `
    <div class="auth-wrap">
      <div class="auth-card">
        <div class="auth-logo"><i class="ti ti-building-store"></i> RestroManager</div>
        <div class="auth-sub">Multi-location restaurant management</div>
        <div class="auth-tabs">
          <div class="auth-tab active" data-tab="login">Login</div>
          <div class="auth-tab" data-tab="register">Register</div>
        </div>
        <div id="auth-form">
          <div id="login-fields" style="display:flex;flex-direction:column;gap:12px">
            <input type="email" id="auth-email" placeholder="Email address" />
            <input type="password" id="auth-password" placeholder="Password" />
            <button class="btn btn-primary" id="auth-submit" style="width:100%;justify-content:center">
              <i class="ti ti-login"></i> Login
            </button>
            <p style="font-size:12px;color:var(--text3);text-align:center">Demo: admin@restro.com / password123</p>
          </div>
        </div>
      </div>
    </div>`;

  let mode = 'login';
  document.querySelectorAll('.auth-tab').forEach(tab => {
    tab.onclick = () => {
      document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      mode = tab.dataset.tab;
      const loginFields = document.getElementById('login-fields');
      if (mode === 'register') {
        loginFields.innerHTML = `
          <input type="text" id="auth-name" placeholder="Full name" />
          <input type="email" id="auth-email" placeholder="Email address" />
          <input type="password" id="auth-password" placeholder="Password" />
          <button class="btn btn-primary" id="auth-submit" style="width:100%;justify-content:center">
            <i class="ti ti-user-plus"></i> Create account
          </button>`;
      } else {
        loginFields.innerHTML = `
          <input type="email" id="auth-email" placeholder="Email address" />
          <input type="password" id="auth-password" placeholder="Password" />
          <button class="btn btn-primary" id="auth-submit" style="width:100%;justify-content:center">
            <i class="ti ti-login"></i> Login
          </button>
          <p style="font-size:12px;color:var(--text3);text-align:center">Demo: admin@restro.com / password123</p>`;
      }
      document.getElementById('auth-submit').onclick = handleAuth;
    };
  });

  const handleAuth = async () => {
    const email = document.getElementById('auth-email').value;
    const password = document.getElementById('auth-password').value;
    try {
      let res;
      if (mode === 'register') {
        const name = document.getElementById('auth-name').value;
        res = await api.register(name, email, password);
      } else {
        res = await api.login(email, password);
      }
      setToken(res.token);
      setUser(res.user);
      renderApp();
    } catch (e) {
      toast(e.message, 'error');
    }
  };
  document.getElementById('auth-submit').onclick = handleAuth;
}

// ── Main app ──────────────────────────────────────────────────────────────────
async function renderApp() {
  const user = getUser();
  try { locations = await api.locations(); } catch {}

  const locOptions = `<option value="all">All locations</option>` +
    locations.map(l => `<option value="${l.id}">${l.name}</option>`).join('');

  const tabs = [
    { id: 'inventory', label: 'Stock', icon: 'ti-package' },
    { id: 'purchases', label: 'Purchases', icon: 'ti-shopping-cart' },
    { id: 'attendance', label: 'Attendance', icon: 'ti-calendar-check' },
    { id: 'staff', label: 'Staff', icon: 'ti-users' },
    { id: 'analytics', label: 'Analytics', icon: 'ti-chart-bar' },
  ];

  document.getElementById('app').innerHTML = `
    <div class="layout">
      <aside class="sidebar">
        <div class="sidebar-logo">
          <div class="logo-mark"><i class="ti ti-building-store"></i> RestroManager</div>
          <div class="logo-sub">Multi-location system</div>
        </div>
        <div class="location-picker">
          <select id="loc-select">${locOptions}</select>
        </div>
        <div class="nav-group-label">Inventory</div>
        <div class="nav-item active" data-tab="inventory"><i class="ti ti-package"></i> Stock</div>
        <div class="nav-item" data-tab="purchases"><i class="ti ti-shopping-cart"></i> Purchases</div>
        <div class="nav-group-label">People</div>
        <div class="nav-item" data-tab="attendance"><i class="ti ti-calendar-check"></i> Attendance</div>
        <div class="nav-item" data-tab="staff"><i class="ti ti-users"></i> Staff</div>
        <div class="nav-group-label">Reports</div>
        <div class="nav-item" data-tab="analytics"><i class="ti ti-chart-bar"></i> Analytics</div>
        <div class="sidebar-footer">
          <span>${user?.name || 'Admin'}</span>
          <span class="logout-btn" id="logout-btn"><i class="ti ti-logout"></i> Logout</span>
        </div>
      </aside>
      <div class="main">
        <div class="topbar">
          <div class="topbar-left">
            <span class="page-title" id="page-title">Stock inventory</span>
          </div>
          <div class="topbar-right" id="topbar-actions"></div>
        </div>
        <div class="content" id="page-content"><div class="loading">Loading…</div></div>
      </div>
    </div>`;

  document.querySelectorAll('.nav-item[data-tab]').forEach(item => {
    item.onclick = () => switchTab(item.dataset.tab);
  });

  document.getElementById('loc-select').onchange = (e) => {
    selectedLocation = e.target.value;
    switchTab(currentTab);
  };

  document.getElementById('logout-btn').onclick = () => {
    clearToken();
    renderAuth();
  };

  switchTab('inventory');
}

const pageTitles = {
  inventory: 'Stock inventory',
  purchases: 'Purchase orders',
  attendance: "Today's attendance",
  staff: 'Staff directory',
  analytics: 'Analytics & reports',
};

async function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.nav-item[data-tab]').forEach(el => {
    el.classList.toggle('active', el.dataset.tab === tab);
  });
  document.getElementById('page-title').textContent = pageTitles[tab];
  document.getElementById('page-content').innerHTML = '<div class="loading">Loading…</div>';
  document.getElementById('topbar-actions').innerHTML = '';

  if (tab === 'inventory') await renderInventory();
  else if (tab === 'attendance') await renderAttendance();
  else if (tab === 'staff') await renderStaff();
  else if (tab === 'purchases') await renderPurchases();
  else if (tab === 'analytics') await renderAnalytics();
}

// ── Boot ──────────────────────────────────────────────────────────────────────
if (getToken()) {
  renderApp();
} else {
  // Create demo account automatically
  api.register('Admin', 'admin@restro.com', 'password123')
    .then(res => { setToken(res.token); setUser(res.user); renderApp(); })
    .catch(() => {
      api.login('admin@restro.com', 'password123')
        .then(res => { setToken(res.token); setUser(res.user); renderApp(); })
        .catch(() => renderAuth());
    });
}
