import { describe, expect, it } from 'vitest';
import { todayUtcIsoDate, validateOrderForm } from '../src/domain/orderValidation';

const valid = { productName: 'Gearbox', quantity: 5, dueDate: '2026-06-15' };

describe('due date rule (dates only, UTC, today allowed)', () => {
  it('takes today from the UTC calendar, not the local one', () => {
    // 23:30 in New York on 15 June is already 16 June in UTC.
    expect(todayUtcIsoDate(new Date('2026-06-15T23:30:00-04:00'))).toBe('2026-06-16');
    // 07:00 in Singapore on 16 June is still 15 June in UTC.
    expect(todayUtcIsoDate(new Date('2026-06-16T07:00:00+08:00'))).toBe('2026-06-15');
  });

  it('accepts today and rejects yesterday', () => {
    expect(validateOrderForm(valid, '2026-06-15')).toEqual({});
    expect(validateOrderForm({ ...valid, dueDate: '2026-06-14' }, '2026-06-15')).toEqual({
      dueDate: 'Due date can’t be in the past.',
    });
  });
});
