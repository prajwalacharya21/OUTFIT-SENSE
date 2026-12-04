import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminAuditPage() {
  const auth = await requireStaffPage('audit:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="audit:read" userRole={auth.user.role} />;
  }

  const logs = await getDb().auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      actor: { select: { email: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Immutable Accountability
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Audit History</h1>
      </div>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        {logs.length === 0 ? (
          <p className="text-sm text-[var(--os-stone-600)]">No audit entries recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] uppercase text-[var(--os-stone-600)]">
                  <th className="py-2.5 pr-4">Timestamp</th>
                  <th className="py-2.5 pr-4">Actor</th>
                  <th className="py-2.5 pr-4">Action</th>
                  <th className="py-2.5 pr-4">Target</th>
                  <th className="py-2.5">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 text-[var(--os-stone-600)]">
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 pr-4">
                      {log.actor?.email ?? 'System'}{' '}
                      <span className="text-[var(--os-stone-600)]">({log.actorRole ?? '—'})</span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{log.action}</td>
                    <td className="py-2.5 pr-4">
                      {log.targetType} {log.targetId ? `#${log.targetId.slice(0, 8)}` : ''}
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-[var(--os-stone-600)]">
                      {log.metadataJson ? JSON.stringify(log.metadataJson) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
