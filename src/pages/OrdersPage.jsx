import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '../components/ui/DataTable';
import { SearchFilterBar } from '../components/ui/SearchFilterBar';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatDateTime, formatInr } from '../lib/format';
import { fetchOrders } from '../services/businessService';

export function OrdersPage() {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOrders({ page, pageSize: 20, status: statusFilter, search });
      setRows(res.rows);
      setTotal(res.total);
    } catch (err) {
      setError(err.message || 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const columns = [
    {
      key: 'order_number',
      header: 'Order #',
      render: (row) => <span className="font-mono text-xs font-semibold">{row.order_number}</span>,
    },
    {
      key: 'customer',
      header: 'Customer Snapshot',
      render: (row) => (
        <div>
          <p className="font-semibold">{row.customer_name_snapshot}</p>
          <p className="text-xs text-[var(--os-stone-600)]">{row.customer_email_snapshot}</p>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total (INR)',
      render: (row) => <span className="font-semibold">{formatInr(row.total_amount)}</span>,
    },
    {
      key: 'payment_status',
      header: 'Payment Status',
      render: (row) => (
        <span className="rounded-full border border-[var(--os-sand-200)] px-2.5 py-0.5 text-xs font-semibold uppercase">
          {row.payment_status}
        </span>
      ),
    },
    {
      key: 'order_status',
      header: 'Order Status',
      render: (row) => (
        <span className="rounded-full bg-[var(--os-beige-100)] px-2.5 py-0.5 text-xs font-semibold uppercase">
          {row.order_status}
        </span>
      ),
    },
    {
      key: 'placed_at',
      header: 'Placed',
      render: (row) => <span className="text-xs">{formatDateTime(row.placed_at)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      className: 'text-right',
      render: (row) => (
        <Link to={`/admin/orders/${row.id}`} className="text-xs font-semibold underline">
          View Details
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Order Management
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Orders</h1>
      </div>

      <StatusAlert tone="error" message={error} onDismiss={() => setError('')} />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setPage(1);
          setSearch(val);
        }}
        searchPlaceholder="Search by order #, customer name, or email..."
        filters={
          <select
            aria-label="Filter by order status"
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="min-h-10 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3 text-xs font-semibold"
          >
            <option value="">All Order Statuses</option>
            {[
              'pending',
              'confirmed',
              'packing',
              'dispatched',
              'out_for_delivery',
              'delivered',
              'cancelled',
              'return_requested',
              'returned',
            ].map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        }
      />

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        page={page}
        pageSize={20}
        total={total}
        onPageChange={setPage}
        emptyTitle="No orders recorded"
        emptyDescription="Customer orders placed through the storefront checkout will appear here."
      />
    </div>
  );
}
