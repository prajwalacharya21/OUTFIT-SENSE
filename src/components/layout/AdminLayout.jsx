import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { fetchNotifications } from '../../services/activityService';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AdminLayout() {
  const { adminProfile, hasPermission, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    fetchNotifications(20)
      .then((items) => {
        if (active) setUnreadCount(items.filter((n) => !n.is_read).length);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate('/admin/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[var(--os-ivory-50)] text-[var(--os-charcoal-900)]">
      <Header
        adminProfile={adminProfile}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen((v) => !v)}
        onSignOut={handleSignOut}
        signingOut={signingOut}
        unreadCount={unreadCount}
      />

      <div className="mx-auto grid max-w-[1440px] lg:grid-cols-[248px_1fr]">
        <aside className="hidden border-r border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-4 lg:block">
          <Sidebar hasPermission={hasPermission} />
        </aside>

        {mobileMenuOpen && (
          <div className="border-b border-[var(--os-sand-200)] bg-[var(--os-beige-100)] p-4 lg:hidden">
            <Sidebar
              hasPermission={hasPermission}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        )}

        <main id="main-content" className="min-w-0 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
