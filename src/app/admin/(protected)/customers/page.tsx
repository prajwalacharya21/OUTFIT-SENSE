import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { maskEmail, maskPhone } from '@/server/domain/orders';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminCustomersPage() {
  const auth = await requireStaffPage('customers:read_ops');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="customers:read_ops" userRole={auth.user.role} />;
  }

  const canReadFull = hasStaffPermission(auth.user.role, 'customers:read_full');

  const customers = await getDb().customerProfile.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      user: { select: { email: true, phone: true, createdAt: true } },
      addresses: {
        where: { isDefault: true },
        take: 1,
        select: { city: true, state: true, pinCode: true },
      },
      _count: { select: { orders: true } },
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
            Least-Privilege Customer Directory
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold">
            Customers ({customers.length})
          </h1>
        </div>
        <span className="rounded-full border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3 py-1 text-xs font-semibold">
          PII Access: {canReadFull ? 'Full (Super Admin)' : 'Masked Operational View'}
        </span>
      </div>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        {customers.length === 0 ? (
          <p className="text-sm text-[var(--os-stone-600)]">No customer records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-3 pr-4">Customer</th>
                  <th className="py-3 pr-4">Email</th>
                  <th className="py-3 pr-4">Phone</th>
                  <th className="py-3 pr-4">Default City</th>
                  <th className="py-3">Orders</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3.5 pr-4 font-semibold">{c.fullName}</td>
                    <td className="py-3.5 pr-4">
                      {canReadFull ? c.user.email : maskEmail(c.user.email)}
                    </td>
                    <td className="py-3.5 pr-4">
                      {c.user.phone ? (canReadFull ? c.user.phone : maskPhone(c.user.phone)) : '—'}
                    </td>
                    <td className="py-3.5 pr-4">
                      {c.addresses[0]
                        ? `${c.addresses[0].city}, ${c.addresses[0].state} (${c.addresses[0].pinCode})`
                        : 'No address'}
                    </td>
                    <td className="py-3.5">{c._count.orders}</td>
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
