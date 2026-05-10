import { api } from '../api.js';
import { toast, modal, getLocations, getSelectedLocation } from '../main.js';

const ROLES = ['Manager', 'Chef', 'Sous Chef', 'Waiter', 'Cashier', 'Dishwasher', 'Host', 'Bartender', 'Delivery'];

export async function renderStaff() {
  const locId = getSelectedLocation();
  const locations = getLocations();
  let staff = [];
  try { staff = await api.staff(locId !== 'all' ? { location_id: locId } : {}); }
  catch (e) { toast(e.message, 'error'); }

  document.getElementById('topbar-actions').innerHTML = `<button class="btn btn-primary" id="add-staff-btn"><i class="ti ti-user-plus"></i> Add staff</button>`;

  document.getElementById('page-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Total staff</div><div class="stat-value">${staff.length}</div><div class="stat-sub stat-green">All roles</div></div>
      ${ROLES.slice(0, 3).map(role => {
        const count = staff.filter(s => s.role === role).length;
        return `<div class="stat-card"><div class="stat-label">${role}s</div><div class="stat-value">${count}</div></div>`;
      }).join('')}
    </div>
    <div class="card">
      <div class="card-header">
        <span class="card-title">Staff directory</span>
        <div class="search-bar">
          <input type="text" id="staff-search" placeholder="Search staff…" />
          <select id="role-filter"><option value="">All roles</option>${ROLES.map(r => `<option>${r}</option>`).join('')}</select>
        </div>
      </div>
      <table>
        <thead><tr><th>Name</th><th>Role</th><th>Location</th><th>Phone</th><th></th></tr></thead>
        <tbody id="staff-tbody">${renderRows(staff)}</tbody>
      </table>
    </div>`;

  document.getElementById('add-staff-btn').onclick = () => showAddModal(locations);

  const search = document.getElementById('staff-search');
  const roleFilter = document.getElementById('role-filter');
  const filter = () => {
    const q = search.value.toLowerCase();
    const role = roleFilter.value;
    const filtered = staff.filter(s =>
      (s.name.toLowerCase().includes(q) || s.role.toLowerCase().includes(q)) &&
      (!role || s.role === role)
    );
    document.getElementById('staff-tbody').innerHTML = renderRows(filtered);
    bindRowActions(locations);
  };
  search.oninput = filter;
  roleFilter.onchange = filter;
  bindRowActions(locations);
}

function renderRows(staff) {
  if (!staff.length) return `<tr><td colspan="5"><div class="empty"><i class="ti ti-users"></i><p>No staff found</p></div></td></tr>`;
  return staff.map(s => `
    <tr>
      <td><strong>${s.name}</strong></td>
      <td>${s.role}</td>
      <td>${s.location_name}</td>
      <td>${s.phone || '—'}</td>
      <td><div class="actions">
        <button class="btn btn-sm edit-btn" data-id="${s.id}"><i class="ti ti-edit"></i></button>
        <button class="btn btn-sm btn-danger del-btn" data-id="${s.id}"><i class="ti ti-trash"></i></button>
      </div></td>
    </tr>`).join('');
}

function bindRowActions(locations) {
  document.querySelectorAll('.edit-btn').forEach(btn => {
    btn.onclick = async () => {
      const all = await api.staff();
      const s = all.find(x => x.id == btn.dataset.id);
      if (s) showEditModal(s, locations);
    };
  });
  document.querySelectorAll('.del-btn').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Remove this staff member?')) return;
      try { await api.deleteStaff(btn.dataset.id); renderStaff(); toast('Staff removed'); }
      catch (e) { toast(e.message, 'error'); }
    };
  });
}

function showAddModal(locations) {
  modal({
    title: 'Add staff member',
    submitLabel: 'Add staff',
    fields: [
      { name: 'name', label: 'Full name', placeholder: 'e.g. Arjun Sharma' },
      { name: 'role', label: 'Role', type: 'select', options: ROLES.map(r => ({ value: r, label: r })) },
      { name: 'location_id', label: 'Location', type: 'select', options: locations.map(l => ({ value: l.id, label: l.name })) },
      { name: 'phone', label: 'Phone number', placeholder: '98400 XXXXX' },
    ],
    onSubmit: async (data, close) => {
      try {
        await api.addStaff({ ...data, location_id: +data.location_id });
        toast('Staff member added');
        close();
        renderStaff();
      } catch (e) { toast(e.message, 'error'); }
    }
  });
}

function showEditModal(s, locations) {
  modal({
    title: 'Edit staff member',
    submitLabel: 'Save changes',
    fields: [
      { name: 'name', label: 'Full name', value: s.name },
      { name: 'role', label: 'Role', type: 'select', value: s.role, options: ROLES.map(r => ({ value: r, label: r })) },
      { name: 'location_id', label: 'Location', type: 'select', value: s.location_id, options: locations.map(l => ({ value: l.id, label: l.name })) },
      { name: 'phone', label: 'Phone number', value: s.phone },
    ],
    onSubmit: async (data, close) => {
      try {
        await api.updateStaff(s.id, { ...data, location_id: +data.location_id });
        toast('Staff updated');
        close();
        renderStaff();
      } catch (e) { toast(e.message, 'error'); }
    }
  });
}
