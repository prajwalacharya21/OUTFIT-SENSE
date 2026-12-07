import { requireSupabase } from '../lib/supabase';

export async function logAdminActivity(action, entityType, entityId = null, metadata = {}) {
  const supabase = requireSupabase();
  const { error } = await supabase.rpc('log_admin_activity', {
    p_action: action,
    p_entity_type: entityType,
    p_entity_id: entityId ? String(entityId) : null,
    p_metadata: metadata,
  });
  if (error) {
    console.warn('Activity log warning:', error.message);
  }
}

export async function fetchActivityLogs({ page = 1, pageSize = 25, entityType = '' } = {}) {
  const supabase = requireSupabase();
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('activity_logs')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })
    .range(from, to);

  if (entityType) {
    query = query.eq('entity_type', entityType);
  }

  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data || [], total: count || 0 };
}

export async function fetchNotifications(limit = 20) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('admin_notifications')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function markNotificationRead(id) {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from('admin_notifications')
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}
