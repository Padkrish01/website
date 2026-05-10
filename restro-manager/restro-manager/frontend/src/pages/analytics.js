import { api } from '../api.js';
import { toast } from '../main.js';

export async function renderAnalytics() {
  let summary = {}, stockByLoc = [];
  try {
    [summary, stockByLoc] = await Promise.all([api.summary(), api.stockByLocation()]);
  } catch (e) { toast(e.message, 'error'); }

  const attPct = summary.total ? Math.round((summary.present / summary.total) * 100) : 0;

  document.getElementById('topbar-actions').innerHTML = '';
  document.getElementById('page-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Total inventory items</div><div class="stat-value">${summary.totalItems || 0}</div><div class="stat-sub stat-green">All locations</div></div>
      <div class="stat-card"><div class="stat-label">Total stock value</div><div class="stat-value">₹${formatVal(summary.totalValue || 0)}</div><div class="stat-sub stat-green">Current stock</div></div>
      <div class="stat-card"><div class="stat-label">Stock alerts</div><div class="stat-value">${summary.lowAlerts || 0}</div><div class="stat-sub stat-amber">Need attention</div></div>
      <div class="stat-card"><div class="stat-label">Today's attendance</div><div class="stat-value">${attPct}%</div><div class="stat-sub">${summary.present || 0} / ${summary.total || 0} present</div></div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
      <div class="card">
        <div class="card-header"><span class="card-title">Stock levels by location</span></div>
        <div style="padding:16px 18px">
          <div class="bar-chart" id="stock-bars">
            ${stockByLoc.map(l => `
              <div class="bar-row">
                <span class="bar-label">${l.location}</span>
                <div class="bar-track">
                  <div class="bar-fill" style="width:${l.pct}%">${l.pct}%</div>
                </div>
              </div>`).join('') || '<p style="color:var(--text3);font-size:13px">No data</p>'}
        </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title">Monthly spend</span></div>
        <div style="padding:24px 18px;display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:160px">
          <div style="font-size:36px;font-weight:600;color:var(--accent)">₹${formatVal(summary.monthSpend || 0)}</div>
          <div style="font-size:13px;color:var(--text3);margin-top:6px">Total purchases this month</div>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-header"><span class="card-title">Location summary</span></div>
      <table>
        <thead><tr><th>Location</th><th>Total items</th><th>Items OK</th><th>Stock health</th></tr></thead>
        <tbody>
          ${stockByLoc.map(l => `
            <tr>
              <td><strong>${l.location}</strong></td>
              <td>${l.total}</td>
              <td>${l.ok}</td>
              <td>
                <div class="progress"><div class="progress-fill" style="width:${l.pct}%;background:${l.pct > 80 ? 'var(--green)' : l.pct > 50 ? 'var(--accent)' : 'var(--red)'}"></div></div>
                <span style="font-size:12px;color:var(--text2)">${l.pct}%</span>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function formatVal(v) {
  if (v >= 100000) return (v / 100000).toFixed(2) + 'L';
  if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
  return v.toLocaleString('en-IN');
}
