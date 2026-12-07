import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const sql = readFileSync(path.resolve(process.cwd(), 'database_setup.sql'), 'utf8');

describe('database_setup.sql structural & security audit', () => {
  it('uses UUID, TIMESTAMPTZ, and NUMERIC(12,2) without floating-point currency types', () => {
    expect(sql).toMatch(/PRIMARY KEY DEFAULT gen_random_uuid\(\)/);
    expect(sql).toMatch(/TIMESTAMPTZ NOT NULL DEFAULT now\(\)/);
    expect(sql).toMatch(/NUMERIC\(12, 2\)/);
    expect(sql).not.toMatch(/\b(FLOAT|REAL|DOUBLE PRECISION)\b/i);
  });

  it('does not insert fake auth.users accounts', () => {
    expect(sql).not.toMatch(/INSERT\s+INTO\s+auth\.users/i);
  });

  it('enables RLS on every table, restricts anon, grants authenticated, and includes historical ON DELETE RESTRICT guards', () => {
    expect(sql).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(sql).toMatch(/REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon/);
    expect(sql).toMatch(/GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated/);
    expect(sql).toMatch(/REFERENCES public\.products\(id\) ON DELETE RESTRICT/);
    expect(sql).toMatch(/REFERENCES public\.product_variants\(id\) ON DELETE RESTRICT/);
    expect(sql).toMatch(/FOR UPDATE/);
  });

  it('includes all required categories, subcategories, roles, and storage buckets', () => {
    for (const item of [
      'super_admin',
      'store_manager',
      'fulfillment_support',
      'Casual Wear',
      'Maxi',
      'Midi',
      'Mini',
      'Sundresses',
      'Ethnic & Festive Wear',
      'Anarkalis',
      'Kurtis',
      'Lehengas',
      'Sarees',
      'Indo-Western',
      'Co-ord Sets',
      'Jumpsuits',
      'Tunics',
      'Party & Occasion Wear',
      'Evening Gowns',
      'Cocktail Dresses',
      'Boys Wear',
      'Boys Hoodies',
      'mens-wear',
      'mens-t-shirts',
      'product-media',
      'brand-assets',
      'banners',
      'admin-documents',
    ]) {
      expect(sql).toContain(item);
    }
  });
});
