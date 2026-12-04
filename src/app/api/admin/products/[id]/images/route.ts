import { NextResponse } from 'next/server';
import { productImageInputSchema } from '@/contracts/admin';
import { requireStaffApi } from '@/server/auth/session';
import { handleApiError } from '@/server/http/api-handler';
import { getDb } from '@/server/repositories/db';
import { recordAuditLog } from '@/server/services/audit';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const { id: productId } = await context.params;
    const input = productImageInputSchema.parse(await request.json());

    const image = await getDb().$transaction(async (tx) => {
      if (input.isPrimary) {
        await tx.productImage.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
      }

      const created = await tx.productImage.create({
        data: {
          productId,
          url: input.url,
          altText: input.altText,
          colourId: input.colourId || null,
          sortOrder: input.sortOrder,
          isPrimary: input.isPrimary,
        },
      });

      await recordAuditLog(
        {
          actorUserId: auth.user.id,
          actorRole: auth.user.role,
          action: 'PRODUCT_IMAGE_ADDED',
          targetType: 'ProductImage',
          targetId: created.id,
          metadata: { productId, url: created.url, isPrimary: created.isPrimary },
        },
        tx,
      );

      return created;
    });

    return NextResponse.json({ image }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffApi('catalogue:write');
  if (!auth.ok) return auth.response;

  try {
    const { id: productId } = await context.params;
    const { searchParams } = new URL(request.url);
    const imageId = searchParams.get('imageId');
    if (!imageId) {
      return NextResponse.json({ error: 'imageId query parameter is required.' }, { status: 400 });
    }

    await getDb().productImage.deleteMany({
      where: { id: imageId, productId },
    });

    await recordAuditLog({
      actorUserId: auth.user.id,
      actorRole: auth.user.role,
      action: 'PRODUCT_IMAGE_DELETED',
      targetType: 'ProductImage',
      targetId: imageId,
      metadata: { productId },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
