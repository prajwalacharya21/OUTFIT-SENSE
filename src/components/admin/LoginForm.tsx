'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StatusMessage } from './StatusMessage';

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your staff email and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(payload.error ?? 'Sign-in failed. Please verify your credentials.');
        return;
      }

      router.push('/admin');
      router.refresh();
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
      {error && <StatusMessage tone="error" message={error} />}

      <div>
        <label
          htmlFor="staff-email"
          className="block text-sm font-semibold text-[var(--os-charcoal-900)]"
        >
          Staff Email
        </label>
        <input
          id="staff-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="staff@outfitsense.in"
          className="mt-1.5 block min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3.5 py-2.5 text-sm text-[var(--os-charcoal-900)]"
        />
      </div>

      <div>
        <label
          htmlFor="staff-password"
          className="block text-sm font-semibold text-[var(--os-charcoal-900)]"
        >
          Password
        </label>
        <input
          id="staff-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mt-1.5 block min-h-11 w-full rounded-[var(--radius-control)] border border-[var(--os-sand-200)] bg-[var(--os-ivory-50)] px-3.5 py-2.5 text-sm text-[var(--os-charcoal-900)]"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[var(--os-charcoal-900)] px-6 py-3 text-sm font-semibold text-[var(--os-ivory-50)] transition-colors hover:bg-[var(--os-charcoal-700)] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? 'Signing in...' : 'Sign in to Admin'}
      </button>
    </form>
  );
}
