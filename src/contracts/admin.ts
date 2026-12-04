import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid staff email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens.'),
  description: z.string().trim().max(400).optional().or(z.literal('')),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
  isActive: z.boolean().default(true),
});

export const collectionInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens.'),
  description: z.string().trim().max(400).optional().or(z.literal('')),
  isActive: z.boolean().default(true),
});

export const productInputSchema = z.object({
  categoryId: z.string().min(1, 'Category is required.'),
  name: z.string().trim().min(2, 'Product name is required.').max(140),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens.'),
  description: z.string().trim().min(5, 'Description is required.').max(4000),
  fabric: z.string().trim().max(200).optional().or(z.literal('')),
  careInstructions: z.string().trim().max(400).optional().or(z.literal('')),
  occasionTags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  basePricePaise: z.coerce.number().int().positive('Base price must be greater than zero.'),
  discountPricePaise: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
  seoTitle: z.string().trim().max(120).optional().or(z.literal('')),
  seoDescription: z.string().trim().max(260).optional().or(z.literal('')),
  collectionIds: z.array(z.string()).default([]),
});

export const productVariantInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[A-Za-z0-9-_]+$/, 'SKU may only contain letters, numbers, hyphens, and underscores.'),
  sizeId: z.string().min(1, 'Size is required.'),
  colourId: z.string().min(1, 'Colour is required.'),
  priceOverridePaise: z.coerce.number().int().positive().nullable().optional(),
  initialOnHand: z.coerce.number().int().min(0).max(100000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(1000).default(3),
  isActive: z.boolean().default(true),
});

export const productImageInputSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Image URL is required.')
    .refine(
      (val) => val.startsWith('https://') || val.startsWith('/'),
      'Image URL must start with https:// or /.',
    ),
  altText: z.string().trim().min(2, 'Descriptive alt text is required for accessibility.').max(200),
  colourId: z.string().nullable().optional(),
  sortOrder: z.coerce.number().int().min(0).max(100).default(0),
  isPrimary: z.boolean().default(false),
});

export const inventoryAdjustmentSchema = z.object({
  variantId: z.string().min(1),
  delta: z.coerce
    .number()
    .int()
    .refine((v) => v !== 0, 'Adjustment delta cannot be zero.'),
  reason: z.enum(['RESTOCK', 'ADJUSTMENT']),
  note: z.string().trim().min(2, 'Reason note is required.').max(240),
});

export const orderStatusUpdateSchema = z.object({
  fulfillmentStatus: z.enum([
    'PENDING',
    'CONFIRMED',
    'PACKING',
    'DISPATCHED',
    'DELIVERED',
    'CANCELLED',
  ]),
  courierName: z.string().trim().max(100).optional().or(z.literal('')),
  trackingNumber: z.string().trim().max(100).optional().or(z.literal('')),
  note: z.string().trim().max(300).optional().or(z.literal('')),
  releaseStockOnCancel: z.boolean().default(true),
});

export const returnActionSchema = z.object({
  status: z.enum([
    'REQUESTED',
    'APPROVED',
    'REJECTED',
    'PICKUP_SCHEDULED',
    'RECEIVED',
    'EXCHANGE_DISPATCHED',
    'REFUNDED',
    'CLOSED',
  ]),
  staffNotes: z.string().trim().max(400).optional().or(z.literal('')),
  restockReturnedItems: z.boolean().default(false),
  dispatchExchangeVariant: z.boolean().default(false),
});

export const promotionInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(3)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, 'Promo code must be uppercase alphanumeric, hyphen, or underscore.'),
    title: z.string().trim().min(2).max(120),
    description: z.string().trim().max(400).optional().or(z.literal('')),
    discountType: z.enum(['PERCENT', 'FIXED_PAISE']),
    value: z.coerce.number().int().positive(),
    minOrderPaise: z.coerce.number().int().min(0).default(0),
    maxDiscountPaise: z.coerce.number().int().positive().nullable().optional(),
    usageLimit: z.coerce.number().int().positive().nullable().optional(),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) => !(data.discountType === 'PERCENT' && data.value > 100),
    'Percentage discount cannot exceed 100%.',
  );

export const staffCreateSchema = z.object({
  email: z.string().trim().email(),
  fullName: z.string().trim().min(2).max(100),
  employeeCode: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Z0-9-]+$/),
  role: z.enum(['SUPER_ADMIN', 'STORE_MANAGER', 'FULFILLMENT_SUPPORT']),
  password: z.string().min(10, 'Staff password must be at least 10 characters.'),
});

export const staffUpdateSchema = z.object({
  role: z.enum(['SUPER_ADMIN', 'STORE_MANAGER', 'FULFILLMENT_SUPPORT']),
  isActive: z.boolean(),
});

export const taxConfigSchema = z
  .object({
    gstEnabled: z.boolean(),
    legalBusinessName: z.string().trim().max(160).optional().or(z.literal('')),
    gstin: z.string().trim().max(15).optional().or(z.literal('')),
    stateCode: z.string().trim().max(2).optional().or(z.literal('')),
    defaultHsn: z.string().trim().max(12).optional().or(z.literal('')),
    notes: z.string().trim().max(400).optional().or(z.literal('')),
  })
  .refine((data) => {
    if (!data.gstEnabled) return true;
    return Boolean(
      data.legalBusinessName &&
      data.gstin &&
      /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(data.gstin) &&
      data.stateCode &&
      data.defaultHsn,
    );
  }, 'Enabling GST requires Legal Business Name, valid 15-character GSTIN, State Code, and Default HSN.');
