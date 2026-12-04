import { notFound } from 'next/navigation';
import { AccessDeniedCard } from '@/components/admin/AccessDeniedCard';
import { ProductDetailManager } from '@/components/admin/ProductDetailManager';
import { hasStaffPermission } from '@/server/auth/roles';
import { requireStaffPage } from '@/server/auth/session';
import { getDb } from '@/server/repositories/db';

export const dynamic = 'force-dynamic';

export default async function AdminProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireStaffPage('catalogue:read');
  if (!auth.authorized) {
    return <AccessDeniedCard requiredPermission="catalogue:read" userRole={auth.user.role} />;
  }

  const { id } = await params;
  const db = getDb();
  const [product, categories, collections, sizes, colours] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        collections: { select: { collectionId: true } },
        images: { orderBy: { sortOrder: 'asc' }, include: { colour: { select: { name: true } } } },
        variants: {
          orderBy: [{ size: { sortOrder: 'asc' } }, { colour: { sortOrder: 'asc' } }],
          include: {
            size: { select: { code: true, label: true } },
            colour: { select: { name: true } },
            inventory: { select: { onHand: true, reserved: true } },
          },
        },
      },
    }),
    db.category.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, name: true } }),
    db.collection.findMany({ orderBy: { name: 'asc' }, select: { id: true, name: true } }),
    db.size.findMany({
      orderBy: { sortOrder: 'asc' },
      select: { id: true, code: true, label: true },
    }),
    db.colour.findMany({ orderBy: { sortOrder: 'asc' }, select: { id: true, name: true } }),
  ]);

  if (!product) {
    notFound();
  }

  return (
    <ProductDetailManager
      product={product}
      categories={categories}
      collections={collections}
      sizes={sizes}
      colours={colours}
      canWrite={hasStaffPermission(auth.user.role, 'catalogue:write')}
    />
  );
}
