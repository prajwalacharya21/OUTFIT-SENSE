import { NextResponse } from 'next/server';
import { collectionInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET() {
  const auth = await requireStaffApi('catalogue:read');
  if (!auth.ok) return auth.response;

  const collections = await getDb().collection.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: true } } },
  });
  return NextResponse.json({ collections });
}

export async function POST(request: Request) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const input = collectionInputSchema.parse(await request.json());
    const collection = await getDb().collection.create({
      data: {
        name: input.name,
        slug: input.slug,
        description: input.description || null,
        isActive: input.isActive,
      },
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'COLLECTION_CREATED',
      targetType: 'Collection',
      targetId: collection.id,
      metadata: { name: collection.name, slug: collection.slug },
    });

    return NextResponse.json({ collection }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
