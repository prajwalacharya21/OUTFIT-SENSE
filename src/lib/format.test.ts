import { describe, expect, it } from 'vitest';
import { formatInrFromPaise } from './format';

describe('formatInrFromPaise', () => {
  it('formats whole rupee amounts cleanly with Indian grouping', () => {
    expect(formatInrFromPaise(249900)).toBe('₹2,499');
    expect(formatInrFromPaise(12500000)).toBe('₹1,25,000');
  });

  it('preserves paise when non-zero', () => {
    expect(formatInrFromPaise(199950)).toBe('₹1,999.50');
  });

  it('throws on non-integer paise inputs', () => {
    expect(() => formatInrFromPaise(199.5)).toThrow(RangeError);
  });
});
