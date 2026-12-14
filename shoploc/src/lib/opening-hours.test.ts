import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeStoreOpenStatus, formatReopeningDelay } from './opening-hours.ts';

describe('formatReopeningDelay', () => {
  it('formats minutes only when less than 1 hour', () => {
    assert.equal(formatReopeningDelay(25 * 60_000), 'Ouvre dans 25 min');
    assert.equal(formatReopeningDelay(1 * 60_000), 'Ouvre dans 1 min');
    assert.equal(formatReopeningDelay(10_000), 'Ouvre dans 1 min');
  });

  it('formats hours and minutes when 1 hour or more', () => {
    assert.equal(formatReopeningDelay(85 * 60_000), 'Ouvre dans 1 h 25 min');
    assert.equal(formatReopeningDelay(120 * 60_000), 'Ouvre dans 2 h');
  });
});

describe('computeStoreOpenStatus reopening delay', () => {
  const hours = 'Lun-Ven : 09:00 - 19:00, Sam : 10:00 - 18:00, Dim : Fermé';

  it('shows hours and minutes before opening on the same day', () => {
    // Monday 2026-12-14 at 07:35 -> opens at 09:00 (1 h 25 min)
    const now = new Date(2026, 11, 14, 7, 35, 0);
    const status = computeStoreOpenStatus(hours, null, null, null, now);
    assert.equal(status.isOpen, false);
    assert.equal(status.badgeVariant, 'closed');
    assert.equal(status.statusText, 'Ouvre dans 1 h 25 min');
  });

  it('shows minutes only when under 1 hour before opening', () => {
    // Monday 2026-12-14 at 08:35 -> opens at 09:00 (25 min)
    const now = new Date(2026, 11, 14, 8, 35, 0);
    const status = computeStoreOpenStatus(hours, null, null, null, now);
    assert.equal(status.isOpen, false);
    assert.equal(status.statusText, 'Ouvre dans 25 min');
  });

  it('shows open status while within opening hours', () => {
    // Monday 2026-12-14 at 14:00 -> open until 19:00
    const now = new Date(2026, 11, 14, 14, 0, 0);
    const status = computeStoreOpenStatus(hours, null, null, null, now);
    assert.equal(status.isOpen, true);
    assert.equal(status.badgeVariant, 'open');
    assert.equal(status.statusText, "Jusqu'à 19:00");
  });

  it('computes delay until next day after closing time', () => {
    // Monday 2026-12-14 at 20:00 -> Tuesday 09:00 (13 h)
    const now = new Date(2026, 11, 14, 20, 0, 0);
    const status = computeStoreOpenStatus(hours, null, null, null, now);
    assert.equal(status.isOpen, false);
    assert.equal(status.statusText, 'Ouvre dans 13 h');
  });

  it('skips closed Sunday to compute Monday opening delay', () => {
    // Sunday 2026-12-13 at 12:30 -> Monday 09:00 (20 h 30 min)
    const now = new Date(2026, 11, 13, 12, 30, 0);
    const status = computeStoreOpenStatus(hours, null, null, null, now);
    assert.equal(status.isOpen, false);
    assert.equal(status.statusText, 'Ouvre dans 20 h 30 min');
  });
});
