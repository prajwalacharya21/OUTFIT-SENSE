import type { DiscountType, FulfillmentStatus, ReturnStatus } from '@/generated/prisma/client';

export const ALLOWED_FULFILLMENT_TRANSITIONS: Record<
  FulfillmentStatus,
  readonly FulfillmentStatus[]
> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKING', 'CANCELLED'],
  PACKING: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

export function canTransitionFulfillmentStatus(
  from: FulfillmentStatus,
  to: FulfillmentStatus,
): boolean {
  if (from === to) {
    return true;
  }
  return ALLOWED_FULFILLMENT_TRANSITIONS[from].includes(to);
}

export const ALLOWED_RETURN_TRANSITIONS: Record<ReturnStatus, readonly ReturnStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  APPROVED: ['PICKUP_SCHEDULED', 'RECEIVED', 'CLOSED'],
  PICKUP_SCHEDULED: ['RECEIVED', 'CLOSED'],
  RECEIVED: ['EXCHANGE_DISPATCHED', 'REFUNDED', 'CLOSED'],
  EXCHANGE_DISPATCHED: ['CLOSED'],
  REFUNDED: ['CLOSED'],
  REJECTED: ['CLOSED'],
  CLOSED: [],
};

export function canTransitionReturnStatus(from: ReturnStatus, to: ReturnStatus): boolean {
  if (from === to) {
    return true;
  }
  return ALLOWED_RETURN_TRANSITIONS[from].includes(to);
}

export function calculatePromoDiscountPaise(params: {
  subtotalPaise: number;
  discountType: DiscountType;
  value: number;
  minOrderPaise: number;
  maxDiscountPaise: number | null;
}): number {
  if (params.subtotalPaise <= 0 || params.subtotalPaise < params.minOrderPaise) {
    return 0;
  }

  let rawDiscount = 0;
  if (params.discountType === 'PERCENT') {
    const pct = Math.max(0, Math.min(100, params.value));
    rawDiscount = Math.floor((params.subtotalPaise * pct) / 100);
  } else {
    rawDiscount = Math.max(0, params.value);
  }

  const capped =
    params.maxDiscountPaise !== null
      ? Math.min(rawDiscount, Math.max(0, params.maxDiscountPaise))
      : rawDiscount;

  return Math.min(capped, params.subtotalPaise);
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) {
    return '***';
  }
  const prefix = local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 4) {
    return '****';
  }
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}
