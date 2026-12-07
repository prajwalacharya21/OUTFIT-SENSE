import { describe, expect, it } from 'vitest';
import {
  getDeliveryAddressErrors,
  normalizeIndianMobile,
  validateCoupon,
  validateDeliveryAddress,
  validateHexCode,
  validateImageFile,
  validateMobileNumber,
  validatePinCode,
  validateProductPricing,
  validateSku,
  validateSlug,
  validateTaxSettings,
} from './validators';

describe('pricing and catalogue validators', () => {
  it('validates MRP >= selling price > discounted price', () => {
    expect(
      validateProductPricing({ mrp: 2999, sellingPrice: 2499, discountPrice: 1999 }),
    ).toBeNull();
    expect(validateProductPricing({ mrp: 2000, sellingPrice: 2500 })).toMatch(/exceed MRP/i);
    expect(
      validateProductPricing({ mrp: 2000, sellingPrice: 1800, discountPrice: 1800 }),
    ).toMatch(/lower than selling price/i);
  });

  it('validates slugs, SKUs, and hex codes', () => {
    expect(validateSlug('anarkali-silk-dress')).toBeNull();
    expect(validateSlug('Bad Slug!')).toBeTruthy();
    expect(validateSku('OS-ANR-S-IVR')).toBeNull();
    expect(validateSku('OS BAD SKU')).toBeTruthy();
    expect(validateHexCode('#C5A46D')).toBeNull();
    expect(validateHexCode('gold')).toBeTruthy();
  });

  it('validates coupons and GSTIN rules', () => {
    expect(
      validateCoupon({
        code: 'FESTIVE15',
        discountType: 'percentage',
        discountValue: 15,
      }),
    ).toBeNull();
    expect(
      validateCoupon({
        code: 'OVER100',
        discountType: 'percentage',
        discountValue: 120,
      }),
    ).toMatch(/100%/);

    expect(
      validateTaxSettings({ isGstRegistered: false, gstin: '' }),
    ).toBeNull();
    expect(
      validateTaxSettings({ isGstRegistered: true, gstin: 'INVALID' }),
    ).toMatch(/15-character GSTIN/i);
    expect(
      validateTaxSettings({
        isGstRegistered: true,
        gstin: '29ABCDE1234F1Z5',
        defaultCgstRate: 6,
        defaultSgstRate: 6,
      }),
    ).toBeNull();
  });

  it('validates uploaded image MIME types and 5 MB limit', () => {
    expect(validateImageFile({ type: 'image/webp', size: 1024 * 1024 })).toBeNull();
    expect(validateImageFile({ type: 'application/pdf', size: 1024 })).toMatch(/JPEG, PNG, WebP/i);
    expect(validateImageFile({ type: 'image/jpeg', size: 6 * 1024 * 1024 })).toMatch(/5 MB/i);
  });

  it('validates Indian mobile numbers, PIN codes, and complete delivery addresses', () => {
    expect(normalizeIndianMobile('+91 98765-43210')).toBe('9876543210');
    expect(validateMobileNumber('9876543210')).toBeNull();
    expect(validateMobileNumber('+91 8123456789')).toBeNull();
    expect(validateMobileNumber('1234567890')).toMatch(/starting with 6, 7, 8, or 9/i);
    expect(validateMobileNumber('98765')).toMatch(/10-digit Indian mobile/i);

    expect(validatePinCode('576101')).toBeNull();
    expect(validatePinCode('012345')).toMatch(/cannot start with 0/i);
    expect(validatePinCode('57610')).toMatch(/6-digit/i);

    expect(
      validateDeliveryAddress({
        fullName: 'Ananya Rao',
        mobile: '9876543210',
        houseNo: 'Flat 402, Sea Breeze',
        street: 'Car Street, Brahmagiri',
        landmark: 'Near Krishna Temple',
        city: 'Udupi',
        state: 'Karnataka',
        pinCode: '576101',
        addressType: 'Home',
      }),
    ).toBeNull();

    const errs = getDeliveryAddressErrors({
      fullName: 'A',
      mobile: '55512',
      houseNo: '',
      street: '',
      city: '',
      state: '',
      pinCode: '057610',
    });
    expect(errs.fullName).toBeTruthy();
    expect(errs.mobile).toBeTruthy();
    expect(errs.houseNo).toBeTruthy();
    expect(errs.street).toBeTruthy();
    expect(errs.city).toBeTruthy();
    expect(errs.state).toBeTruthy();
    expect(errs.pinCode).toBeTruthy();
  });
});
