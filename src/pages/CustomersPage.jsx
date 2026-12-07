import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { SearchFilterBar } from '../components/ui/SearchFilterBar';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatDateTime, formatInr } from '../lib/format';
import { fetchCustomers, updateCustomerAdmin } from '../services/businessService';

export function CustomersPage() {
  const { hasPermission } = useAuth();
  const canWrite = hasPermission('customers.write');

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('active');
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchCustomers({ page, pageSize: 20, search });
      setRows(res.rows);
      setTotal(res.total);
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveCustomer(e) {
    e.preventDefault();
    try {
      await updateCustomerAdmin(selected.id, { status, admin_notes: notes });
      setFeedback({ tone: 'success', message: 'Customer record updated.' });
      setSelected(null);
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      render: (r) => (
        <div>
          <p className="font-semibold">{r.full_name}</p>
          <p className="text-xs text-[var(--os-stone-600)]">{r.email}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (r) => r.phone || '—' },
    {
      key: 'orders',
      header: 'Orders',
      render: (r) => `${(r.orders || []).length} order(s)`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (r) => <span className="text-xs font-semibold uppercase">{r.status}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      className: 'text-right',
      render: (r) => (
        <button
          type="button"
          onClick={() => {
            setSelected(r);
            setStatus(r.status);
            setNotes(r.admin_notes || '');
          }}
          className="text-xs font-semibold underline"
        >
          Inspect
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Protected by Database RLS
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Customers</h1>
      </div>

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => {
          setPage(1);
          setSearch(v);
        }}
        searchPlaceholder="Search by name, email, or phone..."
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        page={page}
        pageSize={20}
        total={total}
        onPageChange={setPage}
        emptyTitle="No customers yet"
        emptyDescription="Customer records appear here once customers place orders in a future storefront phase."
      />

      <Modal
        open={Boolean(selected)}
        title={selected?.full_name || 'Customer Details'}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div>
              <p className="font-semibold">{selected.email}</p>
              <p className="text-xs text-[var(--os-stone-600)]">{selected.phone || 'No phone'}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-[var(--os-stone-600)]">
                Saved Addresses
              </h3>
              {(selected.customer_addresses || []).length === 0 ? (
                <p className="mt-1 text-xs text-[var(--os-stone-600)]">No addresses saved.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-xs">
                  {selected.customer_addresses.map((a) => (
                    <li key={a.id}>
                      <strong>{a.label}:</strong> {a.line1}, {a.city}, {a.state} — {a.pin_code}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase text-[var(--os-stone-600)]">
                Order History
              </h3>
              {(selected.orders || []).length === 0 ? (
                <p className="mt-1 text-xs text-[var(--os-stone-600)]">No orders yet.</p>
              ) : (
                <ul className="mt-1 space-y-1 text-xs">
                  {selected.orders.map((o) => (
                    <li key={o.id}>
                      {o.order_number} — {formatInr(o.total_amount)} ({o.order_status}) on{' '}
                      {formatDateTime(o.placed_at)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {canWrite && (
              <form onSubmit={handleSaveCustomer} className="space-y-3 border-t pt-3">
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="blocked">Blocked</option>
                </select>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Admin-only notes"
                  className="w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
                >
                  Update Customer
                </button>
              </form>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
