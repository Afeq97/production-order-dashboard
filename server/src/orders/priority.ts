/**
 * Mock "AI" priority score for a production order: 0 (can wait) to 100 (act now).
 *
 * This is a transparent, rule-based stand-in for a learned model. It is a pure
 * function: the same order and the same "today" always give the same score,
 * with no I/O, so it is easy to test and to swap for a real model later
 * (see README, "Priority score").
 *
 *   score = round(100 × (URGENCY_WEIGHT × urgency + VOLUME_WEIGHT × volume))
 *
 * Both parts are normalised to 0..1, so the weights say how much each matters.
 */
import type { Order, PriorityLabel } from './order.types.js';

/** How much a close due date matters. Deadlines drive priority on the shop floor. */
export const URGENCY_WEIGHT = 0.7;
/** How much order size matters: bigger orders tie up more capacity and material. */
export const VOLUME_WEIGHT = 0.3;

/**
 * Days ahead at which urgency reaches 0. An order due in 30 days or more gets no
 * urgency points; one due today or overdue gets them all.
 */
export const URGENCY_HORIZON_DAYS = 30;

/**
 * Quantity at which volume reaches 1. Volume grows on a log scale (10 → 0.25,
 * 100 → 0.5, 1,000 → 0.75, 10,000 → 1), so going from 10 to 100 units counts as
 * much as going from 1,000 to 10,000, and one huge order can't swamp the score.
 */
export const VOLUME_CAP_QUANTITY = 10_000;

/** Lowest score for each label, checked from the top. */
export const LABEL_THRESHOLDS: ReadonlyArray<readonly [PriorityLabel, number]> = [
  ['High', 70],
  ['Medium', 40],
  ['Low', 0],
];

export interface Priority {
  score: number;
  label: PriorityLabel;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Whole days from `today` to `dueDate` (both `YYYY-MM-DD`, UTC). Negative when overdue. */
export function daysUntil(dueDate: string, today: string): number {
  return Math.round(
    (Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / MS_PER_DAY,
  );
}

/**
 * 0..1: how soon the order is due. Falls in a straight line from 1 (due today)
 * to 0 (due in URGENCY_HORIZON_DAYS or later). Overdue orders also get 1: like
 * orders due today, they need action now.
 */
export function urgency(daysLeft: number): number {
  return clamp01(1 - daysLeft / URGENCY_HORIZON_DAYS);
}

/** 0..1: how big the order is, on a log scale capped at VOLUME_CAP_QUANTITY. */
export function volume(quantity: number): number {
  if (quantity <= 1) return 0;
  return clamp01(Math.log10(quantity) / Math.log10(VOLUME_CAP_QUANTITY));
}

export function labelFor(score: number): PriorityLabel {
  return LABEL_THRESHOLDS.find(([, min]) => score >= min)?.[0] ?? 'Low';
}

/**
 * Scores an order. Completed orders always score 0: there is nothing left to
 * prioritise. `today` is passed in (UTC `YYYY-MM-DD`) to keep this function pure.
 */
export function calculatePriority(
  order: Pick<Order, 'quantity' | 'dueDate' | 'status'>,
  today: string,
): Priority {
  if (order.status === 'Completed') return { score: 0, label: 'Low' };

  const weighted =
    URGENCY_WEIGHT * urgency(daysUntil(order.dueDate, today)) +
    VOLUME_WEIGHT * volume(order.quantity);
  const score = Math.round(100 * weighted);

  return { score, label: labelFor(score) };
}
