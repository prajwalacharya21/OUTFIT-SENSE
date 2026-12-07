import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { StatusAlert } from '../components/ui/StatusAlert';

export function LoginPage() {
  const { isConfigured, session, adminProfile, authError, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (session && adminProfile) {
    const dest = location.state?.from || '/admin';
    return <Navigate to={dest} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Enter both your admin email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
      const dest = location.state?.from || '/admin';
      navigate(dest, { replace: true });
    } catch (err) {
      setError(err.message || 'Sign-in failed. Verify your Supabase credentials.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--os-beige-100)] px-4 py-12">
      <div className="w-full max-w-md rounded-[var(--radius-card)] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-8 shadow-[var(--shadow-soft)]">
        <p className="text-xs font-semibold uppercase tracking-widest text-[var(--os-champagne-700)]">
          OUTFIT SENSE • Udupi
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-[var(--os-charcoal-900)]">
          Admin Operations Sign In
        </h1>
        <p className="mt-2 text-sm text-[var(--os-stone-600)]">
          Sign in with your Supabase-authenticated admin account. Public registration is disabled.
        </p>

        {!isConfigured && (
          <div className="mt-5">
            <StatusAlert
              tone="warning"
              message="Supabase environment variables are not configured yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, execute database_setup.sql in Supabase SQL Editor, create your first Super Admin user in Supabase Authentication, and restart Vite."
            />
          </div>
        )}

        {(error || authError) && (
          <div className="mt-5">
            <StatusAlert tone="error" message={error || authError} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-semibold uppercase tracking-wider"
            >
              Email Address
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              required
              disabled={!isConfigured || submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@outfitsense.in"
              className="mt-1.5 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3.5 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-semibold uppercase tracking-wider"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              disabled={!isConfigured || submitting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={!isConfigured || submitting}
            className="min-h-12 w-full rounded-full bg-[var(--os-charcoal-900)] px-6 text-sm font-semibold text-[var(--os-ivory-50)] transition-colors hover:bg-[var(--os-charcoal-700)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
