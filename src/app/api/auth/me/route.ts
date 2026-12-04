import { NextResponse } from 'next/server';
import { getCurrentStaffUser } from '@/server/auth/session';

export async function GET() {
  const user = await getCurrentStaffUser();
  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }
  return NextResponse.json({ user });
}
