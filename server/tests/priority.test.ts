import { describe, expect, it } from 'vitest';
import type { OrderStatus } from '../src/orders/order.types.js';
import {
  calculatePriority,
  daysUntil,
  labelFor,
  urgency,
  volume,
  URGENCY_HORIZON_DAYS,
  VOLUME_CAP_QUANTITY,
} from '../src/orders/priority.js';

const TODAY = '2026-06-15';
/** The date `days` after TODAY (negative for before), as `YYYY-MM-DD`. */
const inDays = (days: number) =>
  new Date(Date.parse(`${TODAY}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const score = (quantity: number, dueDate: string, status: OrderStatus = 'Pending') =>
  calculatePriority({ quantity, dueDate, status }, TODAY);

describe('calculatePriority', () => {
  it('gives full urgency to an order due today', () => {
    // Urgency 1 × 0.7 = 70, and a single unit adds no volume points.
    expect(score(1, TODAY)).toEqual({ score: 70, label: 'High' });
  });

  it('treats overdue orders as at least as urgent as ones due today', () => {
    expect(score(1, '2026-06-14')).toEqual(score(1, TODAY));
    expect(score(500, '2025-01-01')).toEqual(score(500, TODAY));
  });

  it('caps very large quantities instead of overflowing', () => {
    const huge = score(Number.MAX_SAFE_INTEGER, TODAY);
    expect(huge).toEqual({ score: 100, label: 'High' });
    expect(score(VOLUME_CAP_QUANTITY, TODAY)).toEqual(huge);
    expect(score(VOLUME_CAP_QUANTITY * 1000, '2026-08-01')).toEqual(
      score(VOLUME_CAP_QUANTITY, '2026-08-01'),
    );
  });

  it('gives 0 to an order with no urgency and a single unit', () => {
    expect(score(1, '2026-07-15')).toEqual({ score: 0, label: 'Low' }); // exactly 30 days out
    expect(score(1, '2027-06-15')).toEqual({ score: 0, label: 'Low' });
  });

  it('always scores Completed orders 0, however urgent or large', () => {
    expect(score(Number.MAX_SAFE_INTEGER, '2020-01-01', 'Completed')).toEqual({
      score: 0,
      label: 'Low',
    });
  });

  it('matches the documented formula for a typical order', () => {
    // Due in 2 days, 40 units: 100 × (0.7 × 28/30 + 0.3 × log10(40)/4) = 77.4.
    expect(score(40, '2026-06-17')).toEqual({ score: 77, label: 'High' });
    // Due in 14 days, 750 units: 100 × (0.7 × 16/30 + 0.3 × log10(750)/4) = 58.9.
    expect(score(750, '2026-06-29')).toEqual({ score: 59, label: 'Medium' });
  });

  it('rises as the due date gets closer and as the quantity grows', () => {
    const byDays = [29, 20, 10, 5, 1, 0].map((days) => score(100, inDays(days)).score);
    const byQuantity = [1, 10, 100, 1_000, 10_000].map((q) => score(q, inDays(10)).score);

    for (const series of [byDays, byQuantity]) {
      for (let i = 1; i < series.length; i++) expect(series[i]).toBeGreaterThan(series[i - 1]!);
    }
  });

  it('always returns a whole number from 0 to 100', () => {
    for (const quantity of [1, 2, 7, 99, 5_000, 1e9]) {
      for (const days of [-400, -1, 0, 1, 15, 29, 30, 400]) {
        const { score: s } = score(quantity, inDays(days));
        expect(Number.isInteger(s)).toBe(true);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(100);
      }
    }
  });

  it('is pure: the same input always gives the same score', () => {
    expect(score(333, '2026-06-20')).toEqual(score(333, '2026-06-20'));
  });
});

describe('parts of the formula', () => {
  it('counts days between calendar dates in UTC, across months and leap days', () => {
    expect(daysUntil('2026-06-15', TODAY)).toBe(0);
    expect(daysUntil('2026-06-10', TODAY)).toBe(-5);
    expect(daysUntil('2028-03-01', '2028-02-28')).toBe(2);
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });

  it('falls linearly from 1 today to 0 at the horizon', () => {
    expect(urgency(-10)).toBe(1);
    expect(urgency(0)).toBe(1);
    expect(urgency(URGENCY_HORIZON_DAYS / 2)).toBeCloseTo(0.5);
    expect(urgency(URGENCY_HORIZON_DAYS)).toBe(0);
    expect(urgency(365)).toBe(0);
  });

  it('grows on a log scale, from 0 for one unit to 1 at the cap', () => {
    expect(volume(1)).toBe(0);
    expect(volume(10)).toBeCloseTo(0.25);
    expect(volume(100)).toBeCloseTo(0.5);
    expect(volume(VOLUME_CAP_QUANTITY)).toBe(1);
  });

  it('labels 70+ High, 40–69 Medium, below 40 Low', () => {
    expect([100, 70, 69, 40, 39, 0].map(labelFor)).toEqual([
      'High',
      'High',
      'Medium',
      'Medium',
      'Low',
      'Low',
    ]);
  });
});
