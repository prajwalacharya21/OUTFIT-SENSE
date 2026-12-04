import { NextResponse } from 'next/server';
import { productInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('catalogue:read');
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const product = await getDb().product.findUnique({
    where: { id },
    include: {
      category: true,
      collections: { include: { collection: true } },
      images: { orderBy: { sortOrder: 'asc' }, include: { colour: true } },
      variants: {
        orderBy: [{ size: { sortOrder: 'asc' } }, { colour: { sortOrder: 'asc' } }],
        include: { size: true, colour: true, inventory: true },
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
  }

  return NextResponse.json({ product });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const input = productInputSchema.parse(await request.json());

    if (input.discountPricePaise && input.discountPricePaise >= input.basePricePaise) {
      return NextResponse.json(
        { error: 'Discount price must be strictly lower than base price.' },
        { status: 400 },
      );
    }

    const updated = await getDb().$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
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
            deleteMany: {},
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
          action: 'PRODUCT_UPDATED',
          targetType: 'Product',
          targetId: product.id,
          metadata: { name: product.name, status: product.status },
        },
        tx,
      );

      return product;
    });

    return NextResponse.json({ product: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    const db = getDb();

    // Safeguard: never hard-delete a product whose variants have order history; archive instead
    const linkedOrders = await db.orderItem.count({
      where: { variant: { productId: id } },
    });

    if (linkedOrders > 0) {
      const archived = await db.product.update({
        where: { id },
        data: { status: 'ARCHIVED' },
      });
      await recordAuditLog({
        actorUserId: auth.user.id,
        actorRole: auth.user.role,
        action: 'PRODUCT_ARCHIVED_SAFEGUARD',
        targetType: 'Product',
        targetId: id,
        metadata: { reason: 'Product has linked order history; archived instead of deleted.' },
      });
      return NextResponse.json({ product: archived, archivedOnly: true });
    }

    await db.product.delete({ where: { id } });
    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'PRODUCT_DELETED',
      targetType: 'Product',
      targetId: id,
    });

    return NextResponse.json({ ok: true, archivedOnly: false });
  } catch (error) {
    return handleApiError(error);
  }
}
