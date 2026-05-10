import { api } from '../api.js';
import { toast, getLocations, getSelectedLocation } from '../main.js';

export async function renderAttendance() {
  const locId = getSelectedLocation();
  const today = new Date().toISOString().slice(0, 10);

  let staffList = [], attList = [];
  try {
    staffList = await api.staff(locId !== 'all' ? { location_id: locId } : {});
    attList = await api.attendance({ date: today, ...(locId !== 'all' ? { location_id: locId } : {}) });
  } catch (e) { toast(e.message, 'error'); }

  const attMap = Object.fromEntries(attList.map(a => [a.staff_id, a]));
  const present = attList.filter(a => a.status === 'present').length;
  const absent = attList.filter(a => a.status === 'absent').length;
  const pct = staffList.length ? Math.round((present / staffList.length) * 100) : 0;

  document.getElementById('topbar-actions').innerHTML = `
    <button class="btn btn-primary" id="bulk-mark-btn"><i class="ti ti-check"></i> Mark all present</button>`;

  document.getElementById('page-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Present today</div><div class="stat-value stat-green">${present}</div><div class="stat-sub">${new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}</div></div>
      <div class="stat-card"><div class="stat-label">Absent</div><div class="stat-value stat-red">${absent}</div><div class="stat-sub">Not checked in</div></div>
      <div class="stat-card"><div class="stat-label">Not marked</div><div class="stat-value stat-amber">${staffList.length - present - absent}</div><div class="stat-sub">Pending</div></div>
      <div class="stat-card"><div class="stat-label">Attendance rate</div><div class="stat-value">${pct}%</div><div class="stat-sub stat-green">Today</div></div>
    </div>
    <div class="card">
      <div class="card-header">
        <span class="card-title">Staff attendance — ${today}</span>
        <input type="date" id="att-date" value="${today}" style="width:160px" />
      </div>
      <div class="att-list">
        <div class="att-row header">
          <div>Name</div><div>Role</div><div>Location</div><div>Check-in</div><div>Status</div>
        </div>
        ${staffList.map(s => {
          const att = attMap[s.id];
          const status = att?.status || 'not-marked';
          const checkin = att?.check_in || '—';
          return `<div class="att-row" data-staff="${s.id}">
            <div><strong>${s.name}</strong></div>
            <div>${s.role}</div>
            <div>${s.location_name}</div>
            <div>${checkin}</div>
            <div>
              <select class="att-status-select" data-staff="${s.id}" style="width:130px;font-size:12px">
                <option value="not-marked" ${status === 'not-marked' ? 'selected' : ''}>Not marked</option>
                <option value="present" ${status === 'present' ? 'selected' : ''}>Present</option>
                <option value="absent" ${status === 'absent' ? 'selected' : ''}>Absent</option>
              </select>
            </div>
          </div>`;
        }).join('') || '<div style="padding:32px;text-align:center;color:var(--text3)">No staff found for this location</div>'}
      </div>
    </div>`;

  // Date change reload
  document.getElementById('att-date').onchange = async (e) => {
    try {
      const newAtt = await api.attendance({ date: e.target.value, ...(locId !== 'all' ? { location_id: locId } : {}) });
      const newMap = Object.fromEntries(newAtt.map(a => [a.staff_id, a]));
      document.querySelectorAll('.att-status-select').forEach(sel => {
        const sid = sel.dataset.staff;
        sel.value = newMap[sid]?.status || 'not-marked';
      });
    } catch {}
  };

  // Individual status change
  document.querySelectorAll('.att-status-select').forEach(sel => {
    sel.onchange = async () => {
      const date = document.getElementById('att-date').value;
      const checkin = sel.value === 'present' ? new Date().toTimeString().slice(0, 5) : null;
      try {
        await api.markAttendance({ staff_id: +sel.dataset.staff, date, status: sel.value, check_in: checkin });
        toast('Attendance updated');
      } catch (e) { toast(e.message, 'error'); }
    };
  });

  // Bulk mark present
  document.getElementById('bulk-mark-btn').onclick = async () => {
    const date = document.getElementById('att-date').value;
    const checkin = new Date().toTimeString().slice(0, 5);
    const records = staffList.map(s => ({ staff_id: s.id, status: 'present', check_in: checkin }));
    try {
      await api.bulkAttendance(records);
      toast('All staff marked present');
      renderAttendance();
    } catch (e) { toast(e.message, 'error'); }
  };
}
