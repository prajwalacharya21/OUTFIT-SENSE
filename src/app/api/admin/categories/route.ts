import { NextResponse } from 'next/server';
import { categoryInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET() {
  const auth = await requireStaffApi('catalogue:read');
  if (!auth.ok) return auth.response;

  const categories = await getDb().category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const input = categoryInputSchema.parse(await request.json());
    const category = await getDb().category.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description || null,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
      },
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'CATEGORY_CREATED',
      targetType: 'Category',
      targetId: category.id,
      metadata: { name: category.name, slug: category.slug },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
