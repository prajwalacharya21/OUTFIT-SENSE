import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { StaffManager } from '@/components/admin/StaffManager';
import type { StaffRole } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminStaffPage() {
  const auth = await requireStaffPage('staff:manage');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="staff:manage" userRole={auth.user.role} />;
  }

  const staff = await getDb().user.findMany({
    where: { role: { not: 'CUSTOMER' } },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
      staffProfile: { select: { fullName: true, employeeCode: true } },
    },
  });

  return (
    <StaffManager
      staff={staff.map((s) => ({ ...s, role: s.role as StaffRole }))}
      currentUserId={auth.user.id}
    />
  );
}
