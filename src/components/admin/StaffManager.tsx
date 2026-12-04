'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { StaffRole } from '@/server/auth/roles';
import { StatusMessage } from './StatusMessage';

interface StaffRow {
  id: string;
  email: string;
  role: StaffRole;
  isActive: boolean;
  staffProfile: { fullName: string; employeeCode: string } | null;
}

export function StaffManager({
  staff,
  currentUserId,
}: {
  staff: StaffRow[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [role, setRole] = useState<StaffRole>('FULFILLMENT_SUPPORT');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'error' | 'success'; text: string } | null>(
    null,
  );

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          fullName: fullName.trim(),
          employeeCode: employeeCode.trim().toUpperCase(),
          role,
          password,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({ tone: 'error', text: data.error ?? 'Failed to create staff account.' });
        return;
      }
      setFeedback({ tone: 'success', text: `Staff account created for ${email.trim()}.` });
      setEmail('');
      setFullName('');
      setEmployeeCode('');
      setPassword('');
      router.refresh();
    } catch {
      setFeedback({ tone: 'error', text: 'Network error while creating staff account.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateStaff(member: StaffRow, nextRole: StaffRole, nextActive: boolean) {
    setFeedback(null);
    const res = await fetch(`/api/admin/staff/${member.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: nextRole, isActive: nextActive }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setFeedback({ tone: 'error', text: data.error ?? 'Could not update staff account.' });
      return;
    }
    setFeedback({ tone: 'success', text: `Updated access for ${member.email}.` });
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          Super Admin Access Control
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">
          Staff Accounts & Role Permissions
        </h1>
      </div>

      {feedback && <StatusMessage tone={feedback.tone} message={feedback.text} />}

      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:grid-cols-3"
      >
        <h2 className="font-display text-2xl font-semibold sm:col-span-3">Create Staff Account</h2>
        <input
          aria-label="Staff full name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Full Name"
          required
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <input
          aria-label="Staff email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email address"
          required
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <input
          aria-label="Employee code"
          value={employeeCode}
          onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
          placeholder="Code (e.g. OS-EMP-004)"
          required
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <select
          aria-label="Staff role"
          value={role}
          onChange={(e) => setRole(e.target.value as StaffRole)}
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        >
          <option value="FULFILLMENT_SUPPORT">FULFILLMENT_SUPPORT</option>
          <option value="STORE_MANAGER">STORE_MANAGER</option>
          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
        </select>
        <input
          aria-label="Initial password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password (min 10 chars)"
          required
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <button
          type="submit"
          disabled={submitting}
          className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-sm font-semibold text-[var(--os-ivory-50)]"
        >
          {submitting ? 'Creating...' : 'Add Staff Member'}
        </button>
      </form>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Staff Directory ({staff.length})</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[660px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                <th className="py-2.5 pr-4">Staff Member</th>
                <th className="py-2.5 pr-4">Employee Code</th>
                <th className="py-2.5 pr-4">Role</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--os-sand-200)]">
              {staff.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{m.staffProfile?.fullName ?? m.email}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">{m.email}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono text-xs">
                    {m.staffProfile?.employeeCode ?? '—'}
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      aria-label={`Role for ${m.email}`}
                      disabled={m.id === currentUserId}
                      value={m.role}
                      onChange={(e) =>
                        void handleUpdateStaff(m, e.target.value as StaffRole, m.isActive)
                      }
                      className="rounded border border-[var(--os-sand-200)] px-2 py-1 text-xs"
                    >
                      <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                      <option value="STORE_MANAGER">STORE_MANAGER</option>
                      <option value="FULFILLMENT_SUPPORT">FULFILLMENT_SUPPORT</option>
                    </select>
                  </td>
                  <td className="py-3 pr-4 text-xs font-semibold">
                    {m.isActive ? 'ACTIVE' : 'DEACTIVATED'}
                  </td>
                  <td className="py-3 text-right">
                    {m.id === currentUserId ? (
                      <span className="text-xs text-[var(--os-stone-600)]">Current session</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleUpdateStaff(m, m.role, !m.isActive)}
                        className="text-xs font-semibold underline"
                      >
                        {m.isActive ? 'Deactivate' : 'Reactivate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
