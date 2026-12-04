import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { TaxConfigManager } from '@/components/admin/TaxConfigManager';
import { formatInrFromPaise } from '@/lib/format';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminInvoicesPage() {
  const auth = await requireStaffPage('invoices:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="invoices:read" userRole={auth.user.role} />;
  }

  const db = getDb();
  const [taxConfig, invoices] = await Promise.all([
    db.taxConfiguration.findUnique({ where: { id: 'default' } }),
    db.invoice.findMany({
      orderBy: { createdAt: 'desc' },
      include: { order: { select: { orderNumber: true, customerName: true } } },
    }),
  ]);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Tax & Billing Compliance
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">GST & Invoice Administration</h1>
      </div>

      <TaxConfigManager
        initialConfig={
          taxConfig ?? {
            gstEnabled: false,
            legalBusinessName: null,
            gstin: null,
            stateCode: null,
            defaultHsn: null,
            notes:
              'GST invoicing disabled until verified GSTIN and tax configuration are confirmed.',
          }
        }
        canEditSettings={hasStaffPermission(auth.user.role, 'settings:manage')}
      />

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Invoices ({invoices.length})</h2>
        {invoices.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">
            No invoices issued. Official GST PDF invoices will be enabled in Phase 5 after tax
            registration details are confirmed.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2.5 pr-4">Invoice #</th>
                  <th className="py-2.5 pr-4">Order</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-3 pr-4 font-mono text-xs">{inv.invoiceNumber}</td>
                    <td className="py-3 pr-4">
                      {inv.order.orderNumber} ({inv.order.customerName})
                    </td>
                    <td className="py-3 pr-4">{inv.status}</td>
                    <td className="py-3">{formatInrFromPaise(inv.totalPaise)}</td>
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
