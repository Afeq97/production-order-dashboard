import { describe, expect, it } from 'vitest';
import { isOverdue } from '../src/domain/order';

describe('isOverdue', () => {
  const today = '2030-06-15';

  it.each([
    ['an open order due yesterday', 'Pending', '2030-06-14', true],
    ['an in-progress order due last year', 'In Progress', '2029-06-15', true],
    ['an order due today', 'Pending', '2030-06-15', false],
    ['an order due tomorrow', 'In Progress', '2030-06-16', false],
    ['a completed order, however late', 'Completed', '2020-01-01', false],
  ] as const)('%s → %s', (_name, status, dueDate, expected) => {
    expect(isOverdue({ status, dueDate }, today)).toBe(expected);
  });
});
