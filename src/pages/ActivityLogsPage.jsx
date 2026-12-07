import { useCallback, useEffect, useState } from 'react';
import { DataTable } from '../components/ui/DataTable';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatDateTime } from '../lib/format';
import {
  fetchActivityLogs,
  fetchNotifications,
  markNotificationRead,
} from '../services/activityService';

export function ActivityLogsPage() {
  const [logs, setLogs] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [entityFilter, setEntityFilter] = useState('');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [logRes, notifRes] = await Promise.all([
        fetchActivityLogs({ page, pageSize: 25, entityType: entityFilter }),
        fetchNotifications(20),
      ]);
      setLogs(logRes.rows);
      setTotal(logRes.total);
      setNotifications(notifRes);
    } catch (err) {
      setError(err.message || 'Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, [page, entityFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const columns = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (r) => <span className="text-xs">{formatDateTime(r.created_at)}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (r) => (
        <span className="text-xs">
          {r.actor_email || 'System'} ({r.actor_role || '—'})
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.action}</span>,
    },
    {
      key: 'entity',
      header: 'Entity',
      render: (r) => <span className="text-xs">{r.entity_type}</span>,
    },
    {
      key: 'metadata',
      header: 'Metadata',
      render: (r) => (
        <span className="font-mono text-[11px] text-[var(--os-stone-600)]">
          {JSON.stringify(r.metadata || {})}
        </span>
      ),
    },
  ];

  if (loading && logs.length === 0) return <LoadingState label="Loading activity logs..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Audit Trail & Alerts (Credentials Never Logged)
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">
          Notifications & Activity Logs
        </h1>
      </div>

      <StatusAlert tone="error" message={error} onDismiss={() => setError('')} />

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Admin Notifications</h2>
        {notifications.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--os-stone-600)]">No notifications yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[var(--os-sand-200)] text-sm">
            {notifications.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-semibold">
                    {n.title}{' '}
                    {!n.is_read && (
                      <span className="ml-2 rounded-full bg-[var(--os-beige-100)] px-2 py-0.5 text-[11px]">
                        Unread
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-[var(--os-stone-600)]">{n.message}</p>
                </div>
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(n.id).then(loadData)}
                    className="text-xs font-semibold underline"
                  >
                    Mark Read
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-2xl font-semibold">Activity Logs</h2>
        <select
          aria-label="Filter logs by entity"
          value={entityFilter}
          onChange={(e) => {
            setPage(1);
            setEntityFilter(e.target.value);
          }}
          className="min-h-10 rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 text-xs font-semibold"
        >
          <option value="">All Entities</option>
          <option value="product">Product</option>
          <option value="category">Category</option>
          <option value="product_variant">Variant / Stock</option>
          <option value="order">Order</option>
          <option value="coupon">Coupon</option>
          <option value="admin_profile">Staff</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        rows={logs}
        loading={loading}
        page={page}
        pageSize={25}
        total={total}
        onPageChange={setPage}
        emptyTitle="No activity recorded"
        emptyDescription="Administrative mutations and logins appear here automatically."
      />
    </div>
  );
}
