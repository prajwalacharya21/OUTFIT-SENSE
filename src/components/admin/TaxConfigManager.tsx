'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StatusMessage } from './StatusMessage';

interface TaxConfigProps {
  initialConfig: {
    gstEnabled: boolean;
    legalBusinessName: string | null;
    gstin: string | null;
    stateCode: string | null;
    defaultHsn: string | null;
    notes: string | null;
  };
  canEditSettings: boolean;
}

export function TaxConfigManager({ initialConfig, canEditSettings }: TaxConfigProps) {
  const router = useRouter();
  const [gstEnabled, setGstEnabled] = useState(initialConfig.gstEnabled);
  const [legalBusinessName, setLegalBusinessName] = useState(initialConfig.legalBusinessName ?? '');
  const [gstin, setGstin] = useState(initialConfig.gstin ?? '');
  const [stateCode, setStateCode] = useState(initialConfig.stateCode ?? '');
  const [defaultHsn, setDefaultHsn] = useState(initialConfig.defaultHsn ?? '');
  const [notes, setNotes] = useState(initialConfig.notes ?? '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const res = await fetch('/api/admin/tax-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gstEnabled,
          legalBusinessName: legalBusinessName.trim(),
          gstin: gstin.trim().toUpperCase(),
          stateCode: stateCode.trim(),
          defaultHsn: defaultHsn.trim(),
          notes: notes.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Failed to save tax settings.' });
        return;
      }
      setFeedback({ tone: 'success', text: 'Tax configuration saved.' });
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while saving tax settings.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {!initialConfig.gstEnabled && (
        <StatusMessage
          tone="warning"
          message="GST invoice issuance is currently DISABLED. Confirm business GST registration status, verified GSTIN, state code, and HSN rules before enabling official GST tax invoices."
        />
      )}

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]"
      >
        <h2 className="font-display text-2xl font-semibold">Tax & GST Configuration</h2>

        <label className="inline-flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            disabled={!canEditSettings}
            checked={gstEnabled}
            onChange={(e) => setGstEnabled(e.target.checked)}
          />
          Enable official GST tax invoice generation (requires verified GSTIN & tax setup)
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tax-legal" className="block text-xs font-semibold uppercase">
              Verified Legal Business Name
            </label>
            <input
              id="tax-legal"
              disabled={!canEditSettings}
              value={legalBusinessName}
              onChange={(e) => setLegalBusinessName(e.target.value)}
              placeholder="Unconfirmed"
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="tax-gstin" className="block text-xs font-semibold uppercase">
              Verified 15-Char GSTIN
            </label>
            <input
              id="tax-gstin"
              disabled={!canEditSettings}
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="Do not invent"
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="tax-state" className="block text-xs font-semibold uppercase">
              State Code (e.g., 29 for Karnataka)
            </label>
            <input
              id="tax-state"
              disabled={!canEditSettings}
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div>
            <label htmlFor="tax-hsn" className="block text-xs font-semibold uppercase">
              Default Apparel HSN Code
            </label>
            <input
              id="tax-hsn"
              disabled={!canEditSettings}
              value={defaultHsn}
              onChange={(e) => setDefaultHsn(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="tax-notes" className="block text-xs font-semibold uppercase">
              Verification / Accountant Notes
            </label>
            <input
              id="tax-notes"
              disabled={!canEditSettings}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 min-h-10 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
            />
          </div>
        </div>

        {canEditSettings ? (
          <button
            type="submit"
            disabled={saving}
            className="min-h-11 rounded-full bg-[var(--os-charcoal-900)] px-6 text-sm font-semibold text-[var(--os-ivory-50)]"
          >
            {saving ? 'Saving...' : 'Save Tax Configuration'}
          </button>
        ) : (
          <p className="text-xs text-[var(--os-stone-600)]">
            Only Super Admin may modify verified GST configuration.
          </p>
        )}
      </form>
    </div>
  );
}
