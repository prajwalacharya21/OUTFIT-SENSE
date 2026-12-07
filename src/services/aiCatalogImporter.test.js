import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { AI_DEMO_CATALOG_PRODUCTS, AI_DEMO_PLAN_SUMMARY } from '../data/aiCatalogManifest';
import { validateProductPricing, validateSku, validateSlug } from '../lib/validators';
import { importAiDemoProducts } from './aiCatalogImporter';

function makeLookups() {
  return {
    categories: [
      { id: 'cat-maxi', slug: 'maxi', name: 'Maxi' },
      { id: 'cat-midi', slug: 'midi', name: 'Midi' },
      { id: 'cat-mini', slug: 'mini', name: 'Mini' },
    ],
    collections: [
      { id: 'col-new', slug: 'new-arrivals', name: 'New Arrivals' },
      { id: 'col-best', slug: 'bestsellers', name: 'Bestsellers' },
      { id: 'col-seas', slug: 'seasonal-collections', name: 'Seasonal Collections' },
    ],
    sizes: [
      { id: 'sz-xs', code: 'XS' },
      { id: 'sz-s', code: 'S' },
      { id: 'sz-m', code: 'M' },
      { id: 'sz-l', code: 'L' },
      { id: 'sz-xl', code: 'XL' },
    ],
    colours: [
      { id: 'clr-ivory', name: 'Warm Ivory' },
      { id: 'clr-emerald', name: 'Emerald' },
      { id: 'clr-beige', name: 'Soft Beige' },
      { id: 'clr-rose', name: 'Rosewood' },
      { id: 'clr-char', name: 'Charcoal' },
    ],
    fabrics: [
      { id: 'fab-linen', name: 'Pure Linen' },
      { id: 'fab-geo', name: 'Georgette' },
      { id: 'fab-mul', name: 'Mulmul Cotton' },
    ],
    occasions: [
      { id: 'occ-cas', slug: 'everyday-casual' },
      { id: 'occ-work', slug: 'workwear' },
    ],
  };
}

describe('aiCatalogManifest and public AI/REF asset integrity', () => {
  it('validates all 58 manifest SKUs, slugs, pricing, and non-empty image files on disk', () => {
    expect(AI_DEMO_PLAN_SUMMARY.readyProducts).toBe(58);
    expect(AI_DEMO_PLAN_SUMMARY.readyImages).toBe(66);

    for (const item of AI_DEMO_CATALOG_PRODUCTS) {
      expect(validateSku(item.sku)).toBeNull();
      expect(validateSlug(item.slug)).toBeNull();
      expect(
        validateProductPricing({
          mrp: item.mrp,
          sellingPrice: item.sellingPrice,
          discountPrice: item.discountPrice,
        }),
      ).toBeNull();

      const primaryCount = item.images.filter((img) => img.isPrimary).length;
      expect(primaryCount).toBe(1);

      for (const img of item.images) {
        const rel = img.url
          ? img.url.replace(/^\/+/, '')
          : path.join('ai-catalog', item.slug, img.file);
        const diskPath = path.resolve(process.cwd(), 'public', rel);
        expect(existsSync(diskPath)).toBe(true);
        expect(statSync(diskPath).size).toBeGreaterThan(10_000);
      }
    }
  });
});

describe('importAiDemoProducts', () => {
  it('creates new products, variants, and uploads images while skipping existing SKUs cleanly', async () => {
    const sampleProducts = AI_DEMO_CATALOG_PRODUCTS.slice(0, 2);
    const saveProductMock = vi.fn(async (payload) => ({ id: `prod-${payload.sku}`, ...payload }));
    const createVariantMock = vi.fn(async (payload) => ({ id: `var-${payload.sku}`, ...payload }));
    const uploadProductImageMock = vi.fn(async (arg) => ({ id: `img-${arg.displayOrder}` }));
    const fetchMock = vi.fn(async () => ({
      ok: true,
      headers: { get: () => 'image/jpeg' },
      blob: async () => new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: 'image/jpeg' }),
    }));

    const result = await importAiDemoProducts({
      products: sampleProducts,
      adminProfileId: 'admin-1',
      deps: {
        fetchCatalogueLookups: async () => makeLookups(),
        fetchExistingProductKeys: async () => [
          { id: 'existing-1', sku: sampleProducts[0].sku, slug: sampleProducts[0].slug },
        ],
        saveProduct: saveProductMock,
        createVariant: createVariantMock,
        uploadProductImage: uploadProductImageMock,
        fetch: fetchMock,
      },
    });

    expect(result.skippedProducts).toBe(1);
    expect(result.createdProducts).toBe(1);
    expect(result.createdVariants).toBe(sampleProducts[1].sizes.length);
    expect(result.uploadedImages).toBe(sampleProducts[1].images.length);
    expect(result.errors).toEqual([]);
    expect(uploadProductImageMock).toHaveBeenCalledTimes(sampleProducts[1].images.length);
    expect(uploadProductImageMock.mock.calls[0][0].isPrimary).toBe(true);
  });

  it('rejects HTML fallback responses cleanly instead of uploading corrupted files', async () => {
    const sampleProducts = AI_DEMO_CATALOG_PRODUCTS.slice(0, 1);
    const uploadProductImageMock = vi.fn();

    const result = await importAiDemoProducts({
      products: sampleProducts,
      deps: {
        fetchCatalogueLookups: async () => makeLookups(),
        fetchExistingProductKeys: async () => [],
        saveProduct: async (payload) => ({ id: 'prod-1', ...payload }),
        createVariant: async (payload) => ({ id: 'var-1', ...payload }),
        uploadProductImage: uploadProductImageMock,
        fetch: async () => ({
          ok: true,
          headers: { get: () => 'text/html; charset=utf-8' },
          blob: async () => new Blob(['<html></html>'], { type: 'text/html' }),
        }),
      },
    });

    expect(uploadProductImageMock).not.toHaveBeenCalled();
    expect(result.errors.length).toBe(1);
    expect(result.errors[0]).toMatch(/HTML fallback/i);
  });
});
