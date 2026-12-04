import { describe, expect, it } from 'vitest';
import {
  calculatePromoDiscountPaise,
  canTransitionFulfillmentStatus,
  canTransitionReturnStatus,
  maskEmail,
  maskPhone,
} from './orders';

describe('fulfillment and return state machines', () => {
  it('enforces valid order fulfillment transitions', () => {
    expect(canTransitionFulfillmentStatus('PENDING', 'CONFIRMED')).toBe(true);
    expect(canTransitionFulfillmentStatus('PENDING', 'DELIVERED')).toBe(false);
    expect(canTransitionFulfillmentStatus('DELIVERED', 'CANCELLED')).toBe(false);
    expect(canTransitionFulfillmentStatus('CANCELLED', 'CONFIRMED')).toBe(false);
  });

  it('enforces valid return and size exchange transitions', () => {
    expect(canTransitionReturnStatus('REQUESTED', 'APPROVED')).toBe(true);
    expect(canTransitionReturnStatus('RECEIVED', 'EXCHANGE_DISPATCHED')).toBe(true);
    expect(canTransitionReturnStatus('REJECTED', 'REFUNDED')).toBe(false);
    expect(canTransitionReturnStatus('CLOSED', 'APPROVED')).toBe(false);
  });
});

describe('promo discount calculation', () => {
  it('applies percentage discount with minOrder and maxDiscount cap', () => {
    expect(
      calculatePromoDiscountPaise({
        subtotalPaise: 100000,
        discountType: 'PERCENT',
        value: 15,
        minOrderPaise: 150000,
        maxDiscountPaise: 50000,
      }),
    ).toBe(0);

    expect(
      calculatePromoDiscountPaise({
        subtotalPaise: 500000,
        discountType: 'PERCENT',
        value: 20,
        minOrderPaise: 150000,
        maxDiscountPaise: 50000,
      }),
    ).toBe(50000);
  });

  it('never exceeds order subtotal on fixed discount', () => {
    expect(
      calculatePromoDiscountPaise({
        subtotalPaise: 40000,
        discountType: 'FIXED_PAISE',
        value: 50000,
        minOrderPaise: 0,
        maxDiscountPaise: null,
      }),
    ).toBe(40000);
  });
});

describe('least-privilege masking helpers', () => {
  it('masks customer email and phone for operational roles', () => {
    expect(maskEmail('ananya.rao@example.com')).toBe('an***@example.com');
    expect(maskPhone('+919876543210')).toBe('*********3210');
  });
});
