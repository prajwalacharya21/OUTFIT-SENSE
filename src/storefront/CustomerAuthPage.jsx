import { LogOut, Package, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  getCustomerSession,
  registerCustomer,
  sendCustomerPasswordReset,
  signInCustomer,
  signInWithGoogle,
  signOutCustomer,
  updateCustomerPassword,
} from '../services/checkoutService';
import { GoogleSignInButton } from './GoogleSignInButton';
import { StorefrontNavbar } from './StorefrontNavbar';
import { useStorefrontState } from './useStorefrontState';

export function CustomerAuthPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const isResetPasswordRoute = location.pathname === '/account/reset-password';
  const redirectTarget = searchParams.get('redirect') || '/account/orders';
  const initialTab = searchParams.get('tab') === 'register' ? 'register' : 'login';

  const [mode, setMode] = useState(isResetPasswordRoute ? 'update-password' : initialTab);
  const [sessionState, setSessionState] = useState({ loading: true, user: null, customer: null });

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState({ tone: '', text: '' });

  const { wishlistIds, totalBagUnits } = useStorefrontState();

  useEffect(() => {
    const oauthErr = searchParams.get('error_description') || searchParams.get('error');
    if (oauthErr) {
      setStatusMessage({ tone: 'error', text: oauthErr });
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    getCustomerSession()
      .then((sess) => {
        if (!active) return;
        setSessionState({ loading: false, user: sess.user, customer: sess.customer });
        if (sess.user && searchParams.get('redirect') && !isResetPasswordRoute) {
          navigate(redirectTarget, { replace: true });
        }
      })
      .catch(() => {
        if (active) setSessionState({ loading: false, user: null, customer: null });
      });
    return () => {
      active = false;
    };
  }, [isResetPasswordRoute, navigate, redirectTarget, searchParams]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage({ tone: '', text: '' });

    try {
      if (mode === 'login') {
        await signInCustomer({ email, password });
        navigate(redirectTarget, { replace: true });
      } else if (mode === 'register') {
        const res = await registerCustomer({ fullName, email, phone, password });
        if (res.needsEmailConfirmation) {
          setStatusMessage({
            tone: 'info',
            text: 'Account created. Please verify your email inbox, then sign in.',
          });
          setMode('login');
        } else {
          navigate(redirectTarget, { replace: true });
        }
      } else if (mode === 'forgot') {
        await sendCustomerPasswordReset(email);
        setStatusMessage({
          tone: 'info',
          text: 'If an account exists for that email, a password reset link has been sent.',
        });
      } else if (mode === 'update-password') {
        if (password !== confirmNewPassword) {
          throw new Error('Passwords do not match.');
        }
        await updateCustomerPassword(password);
        setStatusMessage({
          tone: 'info',
          text: 'Your password has been updated. You can now continue shopping or sign in.',
        });
        setMode('login');
      }
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err.message || 'Authentication failed. Please check your details.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignOut() {
    await signOutCustomer();
    setSessionState({ loading: false, user: null, customer: null });
    setStatusMessage({ tone: 'info', text: 'You have been signed out.' });
  }

  async function handleGoogleSignIn() {
    if (submitting || googleSubmitting) return;
    setGoogleSubmitting(true);
    setStatusMessage({ tone: '', text: '' });
    try {
      await signInWithGoogle(redirectTarget);
    } catch (err) {
      setStatusMessage({
        tone: 'error',
        text: err.message || 'Unable to start Google Sign-In.',
      });
      setGoogleSubmitting(false);
    }
  }

  const headingTitle =
    mode === 'register'
      ? 'Create Account'
      : mode === 'forgot'
        ? 'Forgot Your Password?'
        : mode === 'update-password'
          ? 'Set New Password'
          : 'Customer Sign In';

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <StorefrontNavbar
        activeMode="collections"
        onSelectMode={(m) => navigate(m === 'mens' ? '/#mens-section' : '/#spatial-carousel')}
        bagCount={totalBagUnits}
        wishlistCount={wishlistIds.length}
        wishlistOnly={false}
        onFilterWishlistOnly={() => navigate('/')}
        onOpenBag={() => navigate('/cart')}
      />

      <main className="mx-auto flex max-w-lg flex-col items-center px-4 py-12 sm:px-6 sm:py-16">
        {sessionState.user && !isResetPasswordRoute ? (
          <section className="w-full rounded-[1.75rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-8 text-center shadow-[var(--shadow-card)]">
            <span className="inline-flex rounded-full bg-[var(--os-beige-100)] px-3.5 py-1 text-xs font-semibold text-[var(--os-stone-600)]">
              Customer Account
            </span>
            <h1 className="mt-3 font-display text-3xl font-semibold">
              {sessionState.customer?.full_name || 'Welcome Back'}
            </h1>
            <p className="mt-1 text-xs text-[var(--os-stone-600)]">{sessionState.user.email}</p>

            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                to="/account/orders"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold uppercase tracking-wider text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
              >
                <Package className="h-4 w-4" aria-hidden="true" />
                View My Orders
              </Link>
              <Link
                to="/cart"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[var(--os-sand-200)] px-6 text-xs font-semibold uppercase tracking-wider hover:border-[var(--os-charcoal-900)]"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Shopping Bag ({totalBagUnits})
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full text-xs font-semibold text-[var(--os-stone-600)] hover:text-[var(--os-error)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            </div>
          </section>
        ) : (
          <div className="w-full text-center">
            <span className="inline-flex rounded-full bg-[var(--os-beige-100)] px-3.5 py-1 text-xs font-semibold text-[var(--os-stone-600)]">
              Customer Account
            </span>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight">
              {headingTitle}
            </h1>
            <p className="mt-1.5 text-xs text-[var(--os-stone-600)]">
              <Link to="/checkout?guest=1" className="hover:underline">
                Guest checkout is also available without creating an account.
              </Link>
            </p>

            <section className="mt-7 rounded-[1.5rem] border border-[var(--os-sand-200)] bg-[var(--os-white)] p-6 text-left shadow-[var(--shadow-card)] sm:p-8">
              {(mode === 'login' || mode === 'register') && (
                <div className="grid grid-cols-2 rounded-full bg-[var(--os-ivory-50)] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setStatusMessage({ tone: '', text: '' });
                    }}
                    className={`min-h-10 rounded-full text-xs font-semibold transition-colors ${
                      mode === 'login'
                        ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)] shadow-xs'
                        : 'text-[var(--os-stone-600)] hover:text-[var(--os-charcoal-900)]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setStatusMessage({ tone: '', text: '' });
                    }}
                    className={`min-h-10 rounded-full text-xs font-semibold transition-colors ${
                      mode === 'register'
                        ? 'bg-[var(--os-charcoal-900)] text-[var(--os-ivory-50)] shadow-xs'
                        : 'text-[var(--os-stone-600)] hover:text-[var(--os-charcoal-900)]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {!isSupabaseConfigured && (
                <div className="mt-4 rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-3 text-xs text-[var(--os-stone-600)]">
                  Supabase is not configured in <code>.env.local</code>. You can still continue with guest checkout.
                </div>
              )}

              {statusMessage.text && (
                <div
                  role={statusMessage.tone === 'error' ? 'alert' : 'status'}
                  className={`mt-4 space-y-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    statusMessage.tone === 'error'
                      ? 'border-[var(--os-error)] bg-[#fdf3f2] text-[var(--os-error)]'
                      : 'border-[var(--os-champagne-500)] bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]'
                  }`}
                >
                  <p>{statusMessage.text}</p>
                  {statusMessage.tone === 'error' && /rate limit/i.test(statusMessage.text) && (
                    <Link
                      to={totalBagUnits > 0 ? '/checkout?guest=1' : '/'}
                      className="inline-flex min-h-8 items-center rounded-full bg-[var(--os-charcoal-900)] px-3.5 text-[11px] font-semibold text-[var(--os-ivory-50)] hover:bg-[var(--os-charcoal-700)]"
                    >
                      {totalBagUnits > 0 ? 'Continue with Guest Checkout →' : 'Continue Shopping as Guest →'}
                    </Link>
                  )}
                </div>
              )}

              {(mode === 'login' || mode === 'register') && (
                <div className="mt-5 space-y-4">
                  <GoogleSignInButton
                    onClick={handleGoogleSignIn}
                    disabled={submitting || !isSupabaseConfigured}
                    loading={googleSubmitting}
                    className="w-full"
                  />
                  <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--os-stone-600)]">
                    <span className="h-px flex-1 bg-[var(--os-sand-200)]" />
                    <span>or continue with email</span>
                    <span className="h-px flex-1 bg-[var(--os-sand-200)]" />
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label htmlFor="customer-full-name" className="block text-xs font-semibold text-[var(--os-charcoal-900)]">
                        Full Name <span className="text-[var(--os-error)]">*</span>
                      </label>
                      <input
                        id="customer-full-name"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3.5 text-sm focus:border-[var(--os-charcoal-900)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="customer-phone" className="block text-xs font-semibold text-[var(--os-charcoal-900)]">
                        Mobile Number <span className="text-[var(--os-error)]">*</span>
                      </label>
                      <input
                        id="customer-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3.5 text-sm focus:border-[var(--os-charcoal-900)] focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {mode !== 'update-password' && (
                  <div>
                    <label htmlFor="customer-email" className="block text-xs font-semibold text-[var(--os-charcoal-900)]">
                      Email <span className="text-[var(--os-error)]">*</span>
                    </label>
                    <input
                      id="customer-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3.5 text-sm focus:border-[var(--os-charcoal-900)] focus:outline-none"
                    />
                  </div>
                )}

                {mode !== 'forgot' && (
                  <div>
                    <label htmlFor="customer-password" className="block text-xs font-semibold text-[var(--os-charcoal-900)]">
                      {mode === 'update-password' ? 'New Password' : 'Password'}{' '}
                      <span className="text-[var(--os-error)]">*</span>
                    </label>
                    <input
                      id="customer-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3.5 text-sm focus:border-[var(--os-charcoal-900)] focus:outline-none"
                    />
                  </div>
                )}

                {mode === 'update-password' && (
                  <div>
                    <label htmlFor="customer-confirm-password" className="block text-xs font-semibold text-[var(--os-charcoal-900)]">
                      Confirm Password <span className="text-[var(--os-error)]">*</span>
                    </label>
                    <input
                      id="customer-confirm-password"
                      type="password"
                      required
                      minLength={6}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--os-sand-200)] bg-[var(--os-white)] px-3.5 text-sm focus:border-[var(--os-charcoal-900)] focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || !isSupabaseConfigured}
                  className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-[var(--os-charcoal-900)] px-6 text-xs font-semibold text-[var(--os-ivory-50)] transition-colors hover:bg-[var(--os-charcoal-700)] disabled:opacity-50"
                >
                  {submitting
                    ? 'Please wait...'
                    : mode === 'register'
                      ? 'Create Account'
                      : mode === 'forgot'
                        ? 'Send Reset Link'
                        : mode === 'update-password'
                          ? 'Update Password'
                          : 'Sign In'}
                </button>
              </form>

              <div className="mt-4 text-center">
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setStatusMessage({ tone: '', text: '' });
                    }}
                    className="text-xs font-medium text-[var(--os-stone-600)] hover:text-[var(--os-charcoal-900)] hover:underline"
                  >
                    Forgot your password?
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setStatusMessage({ tone: '', text: '' });
                    }}
                    className="text-xs font-medium text-[var(--os-stone-600)] hover:text-[var(--os-charcoal-900)] hover:underline"
                  >
                    ← Back to Sign In
                  </button>
                )}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
