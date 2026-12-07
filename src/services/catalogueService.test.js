import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  removeStorageImage: vi.fn(),
  logAdminActivity: vi.fn(),
  imagesRows: [],
  deleteError: null,
}));

vi.mock('../lib/supabase', () => ({
  requireSupabase: () => ({
    from: (table) => {
      if (table === 'product_images') {
        return {
          select: () => ({
            eq: async () => ({ data: mocks.imagesRows, error: null }),
          }),
        };
      }
      if (table === 'products') {
        return {
          delete: () => ({
            eq: async () => ({ error: mocks.deleteError }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  }),
}));

vi.mock('./storageService', () => ({
  uploadStorageImage: vi.fn(),
  removeStorageImage: mocks.removeStorageImage,
}));

vi.mock('./activityService', () => ({
  logAdminActivity: mocks.logAdminActivity,
}));

import { deleteProduct } from './catalogueService';

describe('deleteProduct', () => {
  beforeEach(() => {
    mocks.removeStorageImage.mockReset();
    mocks.logAdminActivity.mockReset();
    mocks.imagesRows = [];
    mocks.deleteError = null;
  });

  it('deletes product row, cleans up Storage images, and logs admin activity', async () => {
    mocks.imagesRows = [
      { id: 'img-1', storage_bucket: 'product-media', storage_path: 'products/p1/a.jpg' },
    ];

    await deleteProduct({ id: 'p1', title: 'Test Dress', sku: 'OS-TEST-01' });

    expect(mocks.removeStorageImage).toHaveBeenCalledWith('product-media', 'products/p1/a.jpg');
    expect(mocks.logAdminActivity).toHaveBeenCalledWith('product.deleted', 'product', 'p1', {
      title: 'Test Dress',
      sku: 'OS-TEST-01',
    });
  });

  it('aborts Storage deletion and advises Archive when historical orders or stock exist (23503)', async () => {
    mocks.imagesRows = [
      { id: 'img-1', storage_bucket: 'product-media', storage_path: 'products/p1/a.jpg' },
    ];
    mocks.deleteError = { code: '23503', message: 'violates foreign key constraint' };

    await expect(
      deleteProduct({ id: 'p1', title: 'Ordered Dress', sku: 'OS-ORD-01' }),
    ).rejects.toThrow(/Use Archive instead/i);

    expect(mocks.removeStorageImage).not.toHaveBeenCalled();
    expect(mocks.logAdminActivity).not.toHaveBeenCalled();
  });
});
