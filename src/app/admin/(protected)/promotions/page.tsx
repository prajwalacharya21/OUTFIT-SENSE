import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { PromotionsManager } from '@/components/admin/PromotionsManager';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminPromotionsPage() {
  const auth = await requireStaffPage('promotions:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="promotions:read" userRole={auth.user.role} />;
  }

  const promotions = await getDb().promotion.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <PromotionsManager
      promotions={promotions}
      canWrite={hasStaffPermission(auth.user.role, 'promotions:write')}
    />
  );
}
