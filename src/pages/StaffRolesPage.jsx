import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { LoadingState } from '../components/ui/LoadingState';
import { StatusAlert } from '../components/ui/StatusAlert';
import { assignAdminProfile, fetchStaffAndRoles } from '../services/businessService';

export function StaffRolesPage() {
  const { adminProfile } = useAuth();
  const [data, setData] = useState({ staff: [], roles: [], permissions: [], rolePermissions: [] });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ tone: 'info', message: '' });

  const [newForm, setNewForm] = useState({
    id: '',
    email: '',
    fullName: '',
    employeeCode: '',
    roleId: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchStaffAndRoles();
      setData(res);
      setNewForm((p) => ({ ...p, roleId: p.roleId || res.roles[1]?.id || res.roles[0]?.id || '' }));
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleAssign(e) {
    e.preventDefault();
    try {
      await assignAdminProfile(
        {
          id: newForm.id.trim(),
          email: newForm.email,
          fullName: newForm.fullName,
          employeeCode: newForm.employeeCode,
          roleId: newForm.roleId,
          isActive: true,
        },
        true,
      );
      setNewForm((p) => ({ ...p, id: '', email: '', fullName: '', employeeCode: '' }));
      setFeedback({ tone: 'success', message: 'Staff profile assigned cleanly.' });
      loadData();
    } catch (err) {
      setFeedback({ tone: 'error', message: err.message });
    }
  }

  if (loading) return <LoadingState label="Loading staff and role permissions..." />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          RBAC Foundation (Database-Enforced)
        </p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Staff & Role Management</h1>
      </div>

      <StatusAlert
        tone="info"
        message="For security, auth users are created manually in Supabase Dashboard -> Authentication -> Users (no public admin signup). Paste the Auth User UUID below to assign an administrative role."
      />

      <StatusAlert
        tone={feedback.tone}
        message={feedback.message}
        onDismiss={() => setFeedback({ tone: 'info', message: '' })}
      />

      <form
        onSubmit={handleAssign}
        className="grid gap-4 rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)] sm:grid-cols-3"
      >
        <h2 className="font-display text-2xl font-semibold sm:col-span-3">
          Assign Role to Existing Supabase Auth User
        </h2>
        <input
          required
          value={newForm.id}
          onChange={(e) => setNewForm((p) => ({ ...p, id: e.target.value }))}
          placeholder="Supabase Auth User UUID"
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 font-mono text-xs"
        />
        <input
          required
          type="email"
          value={newForm.email}
          onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))}
          placeholder="Email Address"
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <input
          required
          value={newForm.fullName}
          onChange={(e) => setNewForm((p) => ({ ...p, fullName: e.target.value }))}
          placeholder="Full Name"
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <input
          value={newForm.employeeCode}
          onChange={(e) => setNewForm((p) => ({ ...p, employeeCode: e.target.value.toUpperCase() }))}
          placeholder="Employee Code (e.g. OS-002)"
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        />
        <select
          value={newForm.roleId}
          onChange={(e) => setNewForm((p) => ({ ...p, roleId: e.target.value }))}
          className="min-h-10 rounded-[var(--radius-control)] border border-[var(--os-sand-200)] px-3 text-sm"
        >
          {data.roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.code})
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="min-h-10 rounded-full bg-[var(--os-charcoal-900)] px-5 text-xs font-semibold text-[var(--os-ivory-50)]"
        >
          Assign Staff Profile
        </button>
      </form>

      <section className="rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 shadow-[var(--shadow-card)]">
        <h2 className="font-display text-2xl font-semibold">Admin Directory</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--os-sand-200)] text-xs uppercase text-[var(--os-stone-600)]">
                <th className="py-2 pr-4">Staff Member</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--os-sand-200)]">
              {data.staff.map((m) => (
                <tr key={m.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold">{m.full_name}</p>
                    <p className="text-xs text-[var(--os-stone-600)]">{m.email}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <select
                      disabled={m.id === adminProfile?.id}
                      value={m.role_id}
                      onChange={(e) =>
                        assignAdminProfile({
                          id: m.id,
                          fullName: m.full_name,
                          employeeCode: m.employee_code,
                          roleId: e.target.value,
                          isActive: m.is_active,
                        }).then(loadData)
                      }
                      className="rounded border border-[var(--os-sand-200)] px-2 py-1 text-xs"
                    >
                      {data.roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="py-3 pr-4 text-xs font-semibold">
                    {m.is_active ? 'Active' : 'Inactive'}
                  </td>
                  <td className="py-3 text-right text-xs font-semibold">
                    {m.id === adminProfile?.id ? (
                      <span className="text-[var(--os-stone-600)]">Current Session</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          assignAdminProfile({
                            id: m.id,
                            fullName: m.full_name,
                            employeeCode: m.employee_code,
                            roleId: m.role_id,
                            isActive: !m.is_active,
                          }).then(loadData)
                        }
                        className="underline"
                      >
                        {m.is_active ? 'Deactivate' : 'Reactivate'}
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
