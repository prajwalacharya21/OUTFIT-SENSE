import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/AdminShell';
import { getPermissionsForStaffRole } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';

export const metadata: Metadata = {
  title: 'Admin Panel',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const auth = await requireStaffPage();
  const permissions = getPermissionsForStaffRole(auth.user.role);

  return (
    <AdminShell user={auth.user} permissions={permissions}>
      {children}
    </AdminShell>
  );
}
