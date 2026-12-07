import { describe, expect, it } from 'vitest';
import { formatDateTime, formatInr, slugify } from './format';

describe('format helpers', () => {
  it('formats INR numeric values cleanly', () => {
    expect(formatInr(1499)).toBe('₹1,499.00');
    expect(formatInr('2499.50')).toBe('₹2,499.50');
  });

  it('generates URL-safe slugs', () => {
    expect(slugify('Chanderi Festive Anarkali Set!')).toBe('chanderi-festive-anarkali-set');
  });

  it('handles invalid dates safely', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('not-a-date')).toBe('—');
  });
});
