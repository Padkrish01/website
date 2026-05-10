import { api } from '../api.js';
import { toast, modal, getLocations, getSelectedLocation } from '../main.js';

const CATEGORIES = ['Produce', 'Dairy', 'Meat', 'Spices', 'Beverages', 'Dry goods'];

export async function renderInventory() {
  const locId = getSelectedLocation();
  const params = locId !== 'all' ? { location_id: locId } : {};
  let items = [];
  try { items = await api.inventory(params); } catch (e) { toast(e.message, 'error'); }

  const locations = getLocations();
  const locMap = Object.fromEntries(locations.map(l => [l.id, l.name]));

  // Stats
  const total = items.length;
  const value = items.reduce((s, i) => s + i.quantity * i.unit_price, 0);
  const alerts = items.filter(i => i.status !== 'ok').length;
  const critical = items.filter(i => i.status === 'critical').length;

  document.getElementById('page-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Total items</div><div class="stat-value">${total}</div><div class="stat-sub stat-green">Active SKUs</div></div>
      <div class="stat-card"><div class="stat-label">Stock value</div><div class="stat-value">₹${formatVal(value)}</div><div class="stat-sub stat-green">Across locations</div></div>
      <div class="stat-card"><div class="stat-label">Low stock</div><div class="stat-value">${alerts - critical}</div><div class="stat-sub stat-amber">Need reorder</div></div>
      <div class="stat-card"><div class="stat-label">Critical</div><div class="stat-value">${critical}</div><div class="stat-sub stat-red">Order immediately</div></div>
    </div>
    <div class="card">
      <div class="card-header">
        <span class="card-title">Items</span>
        <div class="search-bar">
          <input type="text" id="inv-search" placeholder="Search…" />
          <select id="cat-filter"><option value="">All categories</option>${CATEGORIES.map(c => `<option>${c}</option>`).join('')}</select>
        </div>
      </div>
      <table>
        <thead><tr><th>Item</th><th>Category</th><th>Quantity</th><th>Unit price</th><th>Value</th><th>Location</th><th>Status</th><th></th></tr></thead>
        <tbody id="inv-tbody">
          ${renderRows(items)}
        </tbody>
      </table>
    </div>`;

  // Add button
  document.getElementById('topbar-actions').innerHTML = `<button class="btn btn-primary" id="add-inv-btn"><i class="ti ti-plus"></i> Add item</button>`;
  document.getElementById('add-inv-btn').onclick = () => showAddModal(locations);

  // Search/filter
  const search = document.getElementById('inv-search');
  const catFilter = document.getElementById('cat-filter');
  const filter = () => {
    const q = search.value.toLowerCase();
    const cat = catFilter.value;
    const filtered = items.filter(i =>
      (i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)) &&
      (!cat || i.category === cat)
    );
    document.getElementById('inv-tbody').innerHTML = renderRows(filtered);
    bindRowActions(locations);
  };
  search.oninput = filter;
  catFilter.onchange = filter;
  bindRowActions(locations);
}

function renderRows(items) {
  if (!items.length) return `<tr><td colspan="8"><div class="empty"><i class="ti ti-package"></i><p>No items found</p></div></td></tr>`;
  return items.map(i => `
    <tr data-id="${i.id}">
      <td><strong>${i.name}</strong></td>
      <td>${i.category}</td>
      <td>${i.quantity} ${i.unit}</td>
      <td>₹${i.unit_price}</td>
      <td>₹${formatVal(i.quantity * i.unit_price)}</td>
      <td>${i.location_name}</td>
      <td><span class="badge badge-${i.status}">${i.status === 'ok' ? 'In stock' : i.status === 'low' ? 'Low stock' : 'Critical'}</span></td>
      <td><div class="actions">
        <button class="btn btn-sm edit-btn" data-id="${i.id}"><i class="ti ti-edit"></i></button>
        <button class="btn btn-sm btn-danger del-btn" data-id="${i.id}"><i class="ti ti-trash"></i></button>
      </div></td>
    </tr>`).join('');
}

function bindRowActions(locations) {
  document.querySelectorAll('.edit-btn').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.id;
      const items = await api.inventory();
      const item = items.find(i => i.id == id);
      if (!item) return;
      showEditModal(item, locations);
    };
  });
  document.querySelectorAll('.del-btn').forEach(btn => {
    btn.onclick = async () => {
      if (!confirm('Delete this item?')) return;
      try { await api.deleteInventory(btn.dataset.id); toast('Item deleted'); renderInventory(); }
      catch (e) { toast(e.message, 'error'); }
    };
  });
}

function showAddModal(locations) {
  modal({
    title: 'Add inventory item',
    submitLabel: 'Add item',
    fields: [
      { name: 'name', label: 'Item name', placeholder: 'e.g. Basmati Rice' },
      { name: 'category', label: 'Category', type: 'select', options: CATEGORIES.map(c => ({ value: c, label: c })) },
      { name: 'quantity', label: 'Quantity', type: 'number', placeholder: '0' },
      { name: 'unit', label: 'Unit', placeholder: 'kg, L, bottles…' },
      { name: 'unit_price', label: 'Unit price (₹)', type: 'number', placeholder: '0' },
      { name: 'location_id', label: 'Location', type: 'select', options: locations.map(l => ({ value: l.id, label: l.name })) },
    ],
    onSubmit: async (data, close) => {
      try {
        await api.addInventory({ ...data, quantity: +data.quantity, unit_price: +data.unit_price, location_id: +data.location_id });
        toast('Item added successfully');
        close();
        renderInventory();
      } catch (e) { toast(e.message, 'error'); }
    }
  });
}

function showEditModal(item, locations) {
  modal({
    title: 'Edit inventory item',
    submitLabel: 'Save changes',
    fields: [
      { name: 'name', label: 'Item name', value: item.name },
      { name: 'category', label: 'Category', type: 'select', value: item.category, options: CATEGORIES.map(c => ({ value: c, label: c })) },
      { name: 'quantity', label: 'Quantity', type: 'number', value: item.quantity },
      { name: 'unit', label: 'Unit', value: item.unit },
      { name: 'unit_price', label: 'Unit price (₹)', type: 'number', value: item.unit_price },
      { name: 'location_id', label: 'Location', type: 'select', value: item.location_id, options: locations.map(l => ({ value: l.id, label: l.name })) },
    ],
    onSubmit: async (data, close) => {
      try {
        await api.updateInventory(item.id, { ...data, quantity: +data.quantity, unit_price: +data.unit_price, location_id: +data.location_id });
        toast('Item updated');
        close();
        renderInventory();
      } catch (e) { toast(e.message, 'error'); }
    }
  });
}

function formatVal(v) {
  if (v >= 100000) return (v / 100000).toFixed(2) + 'L';
  return v.toLocaleString('en-IN');
}
