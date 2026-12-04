import { NextResponse } from 'next/server';
import { productInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET(request: Request) {
  const auth = await requireStaffApi('catalogue:read');
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q')?.trim();

  const products = await getDb().product.findMany({
    where: query
      ? {
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { slug: { contains: query, mode: 'insensitive' } },
            { fabric: { contains: query, mode: 'insensitive' } },
          ],
        }
      : undefined,
    orderBy: { updatedAt: 'desc' },
    include: {
      category: true,
      variants: { include: { inventory: true, size: true, colour: true } },
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
    },
  });

  return NextResponse.json({ products });
}

export async function POST(request: Request) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const input = productInputSchema.parse(await request.json());

    if (input.discountPricePaise && input.discountPricePaise >= input.basePricePaise) {
      return NextResponse.json(
        { error: 'Discount price must be strictly lower than base price.' },
        { status: 400 },
      );
    }

    const product = await getDb().$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          categoryId: input.categoryId,
          name: input.name,
          slug: input.slug,
          description: input.description,
          fabric: input.fabric || null,
          careInstructions: input.careInstructions || null,
          occasionTags: input.occasionTags,
          basePricePaise: input.basePricePaise,
          discountPricePaise: input.discountPricePaise ?? null,
          status: input.status,
          seoTitle: input.seoTitle || null,
          seoDescription: input.seoDescription || null,
          collections: {
            create: input.collectionIds.map((collectionId, idx) => ({
              collectionId,
              sortOrder: idx,
            })),
          },
        },
      });

      await recordAuditLog(
        {
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'PRODUCT_CREATED',
          targetType: 'Product',
          targetId: created.id,
          metadata: { name: created.name, slug: created.slug, status: created.status },
        },
        tx,
      );

      return created;
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
