import { api } from '../api.js';
import { toast, modal, getLocations, getSelectedLocation } from '../main.js';

const STATUSES = ['pending', 'in-transit', 'delivered'];

export async function renderPurchases() {
  const locId = getSelectedLocation();
  const locations = getLocations();
  let purchases = [];
  try { purchases = await api.purchases(locId !== 'all' ? { location_id: locId } : {}); }
  catch (e) { toast(e.message, 'error'); }

  const total = purchases.reduce((s, p) => s + p.amount, 0);
  const pending = purchases.filter(p => p.status === 'pending').length;
  const delivered = purchases.filter(p => p.status === 'delivered').length;

  document.getElementById('topbar-actions').innerHTML = `<button class="btn btn-primary" id="add-po-btn"><i class="ti ti-plus"></i> New order</button>`;

  document.getElementById('page-content').innerHTML = `
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-label">Total orders</div><div class="stat-value">${purchases.length}</div></div>
      <div class="stat-card"><div class="stat-label">Total spend</div><div class="stat-value">₹${(total / 1000).toFixed(1)}K</div></div>
      <div class="stat-card"><div class="stat-label">Pending</div><div class="stat-value stat-amber">${pending}</div></div>
      <div class="stat-card"><div class="stat-label">Delivered</div><div class="stat-value stat-green">${delivered}</div></div>
    </div>
    <div class="card">
      <div class="card-header">
        <span class="card-title">Purchase orders</span>
        <select id="status-filter" style="width:140px"><option value="">All statuses</option>${STATUSES.map(s => `<option>${s}</option>`).join('')}</select>
      </div>
      <table>
        <thead><tr><th>Date</th><th>Supplier</th><th>Items</th><th>Amount</th><th>Location</th><th>Status</th><th></th></tr></thead>
        <tbody id="po-tbody">${renderRows(purchases)}</tbody>
      </table>
    </div>`;

  document.getElementById('add-po-btn').onclick = () => showAddModal(locations);

  document.getElementById('status-filter').onchange = (e) => {
    const filtered = e.target.value ? purchases.filter(p => p.status === e.target.value) : purchases;
    document.getElementById('po-tbody').innerHTML = renderRows(filtered);
    bindStatusChange();
  };

  bindStatusChange();
}

function renderRows(purchases) {
  if (!purchases.length) return `<tr><td colspan="7"><div class="empty"><i class="ti ti-shopping-cart"></i><p>No purchase orders</p></div></td></tr>`;
  return purchases.map(p => `
    <tr>
      <td>${p.order_date}</td>
      <td><strong>${p.supplier}</strong></td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${p.items}</td>
      <td>₹${p.amount.toLocaleString('en-IN')}</td>
      <td>${p.location_name || 'All'}</td>
      <td>
        <select class="status-select" data-id="${p.id}" style="font-size:12px;width:130px">
          ${STATUSES.map(s => `<option value="${s}" ${p.status === s ? 'selected' : ''}>${capitalize(s)}</option>`).join('')}
        </select>
      </td>
      <td><span class="badge badge-${p.status.replace('-', '-')}">${capitalize(p.status)}</span></td>
    </tr>`).join('');
}

function bindStatusChange() {
  document.querySelectorAll('.status-select').forEach(sel => {
    sel.onchange = async () => {
      try {
        await api.updatePurchaseStatus(sel.dataset.id, sel.value);
        toast('Status updated');
        renderPurchases();
      } catch (e) { toast(e.message, 'error'); }
    };
  });
}

function showAddModal(locations) {
  modal({
    title: 'New purchase order',
    submitLabel: 'Create order',
    fields: [
      { name: 'supplier', label: 'Supplier name', placeholder: 'e.g. Fresh Farms' },
      { name: 'items', label: 'Items ordered', placeholder: 'e.g. Tomatoes, Onions, Potatoes' },
      { name: 'amount', label: 'Total amount (₹)', type: 'number', placeholder: '0' },
      { name: 'location_id', label: 'Location', type: 'select', options: [{ value: '', label: 'All locations' }, ...locations.map(l => ({ value: l.id, label: l.name }))] },
      { name: 'status', label: 'Status', type: 'select', options: STATUSES.map(s => ({ value: s, label: capitalize(s) })) },
    ],
    onSubmit: async (data, close) => {
      try {
        await api.addPurchase({ ...data, amount: +data.amount, location_id: data.location_id ? +data.location_id : null });
        toast('Purchase order created');
        close();
        renderPurchases();
      } catch (e) { toast(e.message, 'error'); }
    }
  });
}

function capitalize(s) { return s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }
