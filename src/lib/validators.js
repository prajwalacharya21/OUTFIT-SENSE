const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const SLUG_REGEX = /^[a-z0-9-]+$/;
const SKU_REGEX = /^[A-Za-z0-9-_]+$/;
const HEX_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateProductPricing({ mrp, sellingPrice, discountPrice }) {
  const m = Number(mrp);
  const s = Number(sellingPrice);
  const d =
    discountPrice === '' || discountPrice === null || discountPrice === undefined
      ? null
      : Number(discountPrice);

  if (!Number.isFinite(m) || m <= 0) {
    return 'MRP must be greater than zero.';
  }
  if (!Number.isFinite(s) || s <= 0) {
    return 'Selling price must be greater than zero.';
  }
  if (s > m) {
    return 'Selling price cannot exceed MRP.';
  }
  if (d !== null) {
    if (!Number.isFinite(d) || d <= 0) {
      return 'Discounted price must be greater than zero.';
    }
    if (d >= s) {
      return 'Discounted price must be strictly lower than selling price.';
    }
  }
  return null;
}

export function validateSlug(slug) {
  if (!slug || !SLUG_REGEX.test(slug)) {
    return 'Slug may only contain lowercase letters, numbers, and hyphens.';
  }
  return null;
}

export function validateSku(sku) {
  if (!sku || !SKU_REGEX.test(sku)) {
    return 'SKU may only contain letters, numbers, hyphens, and underscores.';
  }
  return null;
}

export function validateHexCode(hex) {
  if (!hex) return null;
  if (!HEX_REGEX.test(hex)) {
    return 'Colour hex code must be in #RRGGBB format.';
  }
  return null;
}

export function validateCoupon({ code, discountType, discountValue, startsAt, expiresAt }) {
  if (!code || !/^[A-Z0-9_-]{3,40}$/.test(code.trim().toUpperCase())) {
    return 'Coupon code must be 3–40 uppercase letters, numbers, hyphens, or underscores.';
  }
  const val = Number(discountValue);
  if (!Number.isFinite(val) || val <= 0) {
    return 'Discount value must be greater than zero.';
  }
  if (discountType === 'percentage' && val > 100) {
    return 'Percentage discount cannot exceed 100%.';
  }
  if (startsAt && expiresAt && new Date(expiresAt) <= new Date(startsAt)) {
    return 'Expiry date must be later than start date.';
  }
  return null;
}

export function validateTaxSettings({ isGstRegistered, gstin, defaultCgstRate, defaultSgstRate, defaultIgstRate }) {
  if (isGstRegistered) {
    if (!gstin || !GSTIN_REGEX.test(gstin.trim().toUpperCase())) {
      return 'Enter a valid 15-character GSTIN before marking the business as GST registered.';
    }
  }
  for (const [label, rate] of [
    ['CGST', defaultCgstRate],
    ['SGST', defaultSgstRate],
    ['IGST', defaultIgstRate],
  ]) {
    if (rate !== '' && rate !== null && rate !== undefined) {
      const n = Number(rate);
      if (!Number.isFinite(n) || n < 0 || n > 50) {
        return `${label} rate must be between 0 and 50%.`;
      }
    }
  }
  return null;
}

export function validateImageFile(file) {
  if (!file) return 'No file selected.';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Only JPEG, PNG, WebP, or AVIF images are allowed.';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image file size must be 5 MB or less.';
  }
  return null;
}


export function normalizeIndianMobile(value) {
  const digits = String(value || '').replace(/[\s\-()]/g, '');
  if (digits.startsWith('+91') && digits.length === 13) return digits.slice(3);
  if (digits.startsWith('91') && digits.length === 12) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) return digits.slice(1);
  return digits;
}

export function validateMobileNumber(value) {
  const normalized = normalizeIndianMobile(value);
  if (!normalized) {
    return 'Mobile number is required.';
  }
  if (!/^[6-9]\d{9}$/.test(normalized)) {
    return 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.';
  }
  return null;
}

export function validatePinCode(value) {
  const cleaned = String(value || '').trim();
  if (!cleaned) {
    return 'PIN code is required.';
  }
  if (!/^[1-9]\d{5}$/.test(cleaned)) {
    return 'Enter a valid 6-digit Indian PIN code (cannot start with 0).';
  }
  return null;
}

export function getDeliveryAddressErrors(address = {}) {
  const errors = {};
  const fullName = String(address.fullName ?? address.recipient_name ?? '').trim();
  const mobile = address.mobile ?? address.phone ?? '';
  const houseNo = String(address.houseNo ?? address.line1 ?? '').trim();
  const street = String(address.street ?? address.line2 ?? '').trim();
  const city = String(address.city ?? '').trim();
  const state = String(address.state ?? '').trim();
  const pinCode = address.pinCode ?? address.pin_code ?? '';

  if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  }
  const mobileErr = validateMobileNumber(mobile);
  if (mobileErr) {
    errors.mobile = mobileErr;
  }
  if (!houseNo) {
    errors.houseNo = 'House / Flat / Building number is required.';
  }
  if (!street) {
    errors.street = 'Street / Area / Locality is required.';
  }
  if (!city) {
    errors.city = 'City is required.';
  }
  if (!state) {
    errors.state = 'State is required.';
  }
  const pinErr = validatePinCode(pinCode);
  if (pinErr) {
    errors.pinCode = pinErr;
  }

  return errors;
}

export function validateDeliveryAddress(address) {
  const errors = getDeliveryAddressErrors(address);
  const firstKey = Object.keys(errors)[0];
  return firstKey ? errors[firstKey] : null;
}
