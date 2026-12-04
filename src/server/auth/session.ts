import { createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import type { AccountRole } from '@/generated/prisma/client';
import { getServerEnv } from '@/lib/env';
import { getDb } from '@/server/repositories/db';
import { hasStaffPermission, type Permission } from './roles';

export const SESSION_COOKIE_NAME = 'os_session';
const SESSION_TTL_HOURS = 12;

export interface AuthenticatedStaffUser {
  id: string;
  email: string;
  role: Exclude<AccountRole, 'CUSTOMER'>;
  fullName: string;
  employeeCode: string;
}

export function hashSessionToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

export async function createStaffSession(userId: string): Promise<void> {
  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000);

  await getDb().session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  const env = getServerEnv();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: env.NODE_ENV === 'production',
    expires: expiresAt,
  });
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    await getDb().session.deleteMany({ where: { tokenHash } });
  }

  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentStaffUser(): Promise<AuthenticatedStaffUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const session = await getDb().session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          staffProfile: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await getDb()
        .session.delete({ where: { id: session.id } })
        .catch(() => {});
    }
    return null;
  }

  const { user } = session;
  if (!user.isActive || user.role === 'CUSTOMER') {
    return null;
  }

  if (user.staffProfile && !user.staffProfile.isActive) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.staffProfile?.fullName ?? user.email,
    employeeCode: user.staffProfile?.employeeCode ?? 'STAFF',
  };
}

export async function requireStaffPage(
  requiredPermission?: Permission,
): Promise<
  | { authorized: true; user: AuthenticatedStaffUser }
  | { authorized: false; user: AuthenticatedStaffUser }
> {
  const user = await getCurrentStaffUser();
  if (!user) {
    redirect('/admin/login');
  }

  if (requiredPermission && !hasStaffPermission(user.role, requiredPermission)) {
    return { authorized: false, user };
  }

  return { authorized: true, user };
}

export async function requireStaffApi(
  requiredPermission?: Permission,
): Promise<{ ok: true; user: AuthenticatedStaffUser } | { ok: false; response: NextResponse }> {
  const user = await getCurrentStaffUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }

  if (requiredPermission && !hasStaffPermission(user.role, requiredPermission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden: missing permission '${requiredPermission}'.` },
        { status: 403 },
      ),
    };
  }

  return { ok: true, user };
}
