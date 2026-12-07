import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from './AuthContext';
import { LoadingState } from '../components/ui/LoadingState';

export function ProtectedRoute({ children, requiredPermission }) {
  const { loading, session, adminProfile, hasPermission } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--os-ivory-50)] p-6">
        <LoadingState label="Verifying admin session and permissions..." />
      </div>
    );
  }

  if (!session || !adminProfile) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (requiredPermission && !hasPermission(requiredPermission)) {
    return (
      <section
        aria-labelledby="forbidden-heading"
        className="mx-auto max-w-xl rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-8 shadow-[var(--shadow-card)]"
      >
        <div className="flex items-center gap-2 text-[var(--os-error)]">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-widest">403 — Restricted</span>
        </div>
        <h1 id="forbidden-heading" className="mt-3 font-display text-3xl font-semibold">
          Permission Required
        </h1>
        <p className="mt-2 text-sm text-[var(--os-stone-600)]">
          Your role (<strong>{adminProfile.role_name}</strong>) does not have the{' '}
          <code>{requiredPermission}</code> permission required for this module. Access is also
          enforced at the database level via Supabase Row Level Security.
        </p>
      </section>
    );
  }

  return children;
}
