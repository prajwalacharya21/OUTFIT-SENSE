import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { formatInr } from '../lib/format';
import { validateTaxSettings } from '../lib/validators';
import { fetchInvoices, updateSingletonSetting } from '../services/businessService';

export function TaxInvoicesPage() {
  const { adminProfile, hasPermission } = useAuth();
  const canManage = hasPermission('settings.manage');

  const [tax, setTax] = useState(null);
  const [invConfig, setInvConfig] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchInvoices();
      setTax(res.taxSettings);
      setInvConfig(res.invoiceSettings);
      setInvoices(res.invoices);
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveTax(e) {
    e.preventDefault();
    const err = validateTaxSettings({
      isGstRegistered: tax.is_gst_registered,
      gstin: tax.gstin,
      defaultCgstRate: tax.default_cgst_rate,
      defaultSgstRate: tax.default_sgst_rate,
      defaultIgstRate: tax.default_igst_rate,
    });
    if (err) return setFeedback({ tone: 'error', message: err });

    setSaving(true);
    try {
      await updateSingletonSetting(
        'tax_settings',
        {
          is_gst_registered: tax.is_gst_registered,
          is_configured: Boolean(tax.is_gst_registered && tax.gstin),
          legal_business_name: tax.legal_business_name || null,
          gstin: tax.gstin ? tax.gstin.trim().toUpperCase() : null,
          state_code: tax.state_code || null,
          default_cgst_rate: tax.default_cgst_rate === '' ? null : Number(tax.default_cgst_rate),
          default_sgst_rate: tax.default_sgst_rate === '' ? null : Number(tax.default_sgst_rate),
          default_igst_rate: tax.default_igst_rate === '' ? null : Number(tax.default_igst_rate),
          default_hsn: tax.default_hsn || null,
          effective_from: tax.effective_from || null,
          verification_notes: tax.verification_notes || null,
          updated_by: adminProfile?.id || null,
        },
        'tax_settings.updated',
      );
      await updateSingletonSetting(
        'invoice_settings',
        {
          invoice_prefix: invConfig.invoice_prefix.trim() || 'OS-INV',
          next_sequence_number: Number(invConfig.next_sequence_number) || 1,
          financial_year_label: invConfig.financial_year_label.trim() || '2026-27',
          is_gst_invoice_enabled: Boolean(tax.is_gst_registered && invConfig.is_gst_invoice_enabled),
          terms_and_conditions: invConfig.terms_and_conditions || null,
          updated_by: adminProfile?.id || null,
        },
        'invoice_settings.updated',
      );
      setFeedback({ tone: 'success', message: 'Tax & invoice configuration saved.' });
      loadData();
    } catch (saveErr) {
      setFeedback({ tone: 'error', message: saveErr.message });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !tax || !invConfig) return <LoadingState label="Loading tax & invoice settings..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Compliance & Historical Tax Snapshots
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">GST, Tax & Invoices</h1>
      </div>

      {!tax.is_configured && (
        <StatusAlert
          tone="warning"
          message="Tax settings are currently UNCONFIGURED. Do not invent GSTIN, HSN codes, or tax rates—confirm GST registration status with the business owner before enabling GST tax invoices."
        />
      )}

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <form
        onSubmit={handleSaveTax}
        className="space-y-5 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
      >
        <h2 className="font-display text-2xl font-semibold">GST & Invoice Numbering Settings</h2>
        <div className="flex flex-wrap gap-6 text-sm font-medium">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={tax.is_gst_registered}
              onChange={(e) => setTax((p) => ({ ...p, is_gst_registered: e.target.checked }))}
            />
            Business is GST Registered (requires verified GSTIN)
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              disabled={!canManage || !tax.is_gst_registered}
              checked={invConfig.is_gst_invoice_enabled}
              onChange={(e) =>
                setInvConfig((p) => ({ ...p, is_gst_invoice_enabled: e.target.checked }))
              }
            />
            Enable GST Tax Invoice format
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <input
            disabled={!canManage}
            value={tax.legal_business_name || ''}
            onChange={(e) => setTax((p) => ({ ...p, legal_business_name: e.target.value }))}
            placeholder="Legal Business Name"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            disabled={!canManage}
            value={tax.gstin || ''}
            onChange={(e) => setTax((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
            placeholder="15-Char GSTIN (when verified)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 font-mono text-sm"
          />
          <input
            disabled={!canManage}
            value={tax.state_code || ''}
            onChange={(e) => setTax((p) => ({ ...p, state_code: e.target.value }))}
            placeholder="State Code (e.g. 29)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            disabled={!canManage}
            value={tax.default_cgst_rate ?? ''}
            onChange={(e) => setTax((p) => ({ ...p, default_cgst_rate: e.target.value }))}
            placeholder="CGST % (unconfigured)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            disabled={!canManage}
            value={tax.default_sgst_rate ?? ''}
            onChange={(e) => setTax((p) => ({ ...p, default_sgst_rate: e.target.value }))}
            placeholder="SGST % (unconfigured)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            step="0.01"
            disabled={!canManage}
            value={tax.default_igst_rate ?? ''}
            onChange={(e) => setTax((p) => ({ ...p, default_igst_rate: e.target.value }))}
            placeholder="IGST % (unconfigured)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            disabled={!canManage}
            value={tax.default_hsn || ''}
            onChange={(e) => setTax((p) => ({ ...p, default_hsn: e.target.value }))}
            placeholder="Default HSN (if supplied)"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            disabled={!canManage}
            value={invConfig.invoice_prefix || ''}
            onChange={(e) => setInvConfig((p) => ({ ...p, invoice_prefix: e.target.value }))}
            placeholder="Invoice Prefix"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
          <input
            type="number"
            min="1"
            disabled={!canManage}
            value={invConfig.next_sequence_number || 1}
            onChange={(e) => setInvConfig((p) => ({ ...p, next_sequence_number: e.target.value }))}
            placeholder="Next Sequence #"
            className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
          />
        </div>

        {canManage && (
          <button
            type="submit"
            disabled={saving}
            className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold text-[var(--os-ivory-50)]"
          >
            {saving ? 'Saving...' : 'Save Tax & Invoice Configuration'}
          </button>
        )}
      </form>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Prepared Invoices ({invoices.length})</h2>
        {invoices.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--os-stone-600)]">
            No invoices recorded yet. Historical invoice snapshots preserve buyer/seller tax details
            and line prices independently of future product edits.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                  <th className="py-2 pr-4">Invoice #</th>
                  <th className="py-2 pr-4">Order #</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Grand Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--os-sand-200)]">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">{inv.invoice_number}</td>
                    <td className="py-2.5 pr-4">{inv.order?.order_number}</td>
                    <td className="py-2.5 pr-4">{inv.invoice_type}</td>
                    <td className="py-2.5 pr-4">{inv.status}</td>
                    <td className="py-2.5 font-semibold">{formatInr(inv.grand_total)}</td>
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
