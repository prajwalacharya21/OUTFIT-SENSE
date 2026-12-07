import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [adminProfile, setAdminProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const loadAdminContext = useCallback(async (activeSession) => {
    if (!activeSession || !supabase) {
      setAdminProfile(null);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc('get_my_admin_context');
      if (error) {
        setAuthError(error.message);
        setAdminProfile(null);
      } else if (!data || data.length === 0) {
        setAuthError('This account does not have an active OUTFIT SENSE admin profile.');
        setAdminProfile(null);
      } else {
        setAuthError(null);
        setAdminProfile(data[0]);
      }
    } catch (err) {
      setAuthError(err.message || 'Failed to verify admin permissions.');
      setAdminProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      loadAdminContext(data.session);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setLoading(true);
      loadAdminContext(nextSession);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadAdminContext]);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw error;
    }
    // Verify active admin profile before confirming login
    const { data: ctx, error: ctxErr } = await supabase.rpc('get_my_admin_context');
    if (ctxErr) {
      await supabase.auth.signOut();
      throw new Error(ctxErr.message);
    }
    if (!ctx || ctx.length === 0) {
      await supabase.auth.signOut();
      throw new Error('Access denied: no active admin profile assigned to this user.');
    }
    await supabase.rpc('record_admin_login');
    setAdminProfile(ctx[0]);
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (supabase) {
      try {
        await supabase.rpc('log_admin_activity', {
          p_action: 'auth.logout',
          p_entity_type: 'admin_profile',
          p_entity_id: adminProfile?.id || null,
          p_metadata: {},
        });
      } catch {
        // Proceed with signOut even if audit RPC fails
      }
      await supabase.auth.signOut();
    }
    setSession(null);
    setAdminProfile(null);
  }, [adminProfile?.id]);

  const hasPermission = useCallback(
    (permissionCode) => {
      if (!permissionCode) return true;
      if (!adminProfile) return false;
      if (adminProfile.role_code === 'super_admin') return true;
      return Array.isArray(adminProfile.permissions) && adminProfile.permissions.includes(permissionCode);
    },
    [adminProfile],
  );

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        session,
        adminProfile,
        loading,
        authError,
        signIn,
        signOut,
        hasPermission,
        refreshContext: () => loadAdminContext(session),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
