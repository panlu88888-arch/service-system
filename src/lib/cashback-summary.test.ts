import assert from 'node:assert/strict';
import test from 'node:test';
import { isCashbackMonth, summarizeCashbackMonth } from './cashback-summary';

test('uses the cashback date across month boundaries and totals platform amounts in cents', () => {
  const rows = [
    { date: '2026-11-30', platform: '天猫', cashback_date: '2026-12-01', cashback_amount: '0.10' },
    { date: '2026-12-01', platform: '天猫', cashback_date: '2026-12-31', cashback_amount: '￥1,000.20' },
    { date: '2026-12-01', platform: '抖音', cashback_date: '2026-11-30', cashback_amount: '900' },
    { date: '2026-12-01', platform: '抖音', cashback_date: '', cashback_amount: '999' },
    { date: '2026-12-01', platform: ' 抖音 ', cashback_date: '26年12月8日', cashback_amount: '10.25元' },
    { date: '2026-12-01', platform: '抖音', cashback_date: '2026/12/8', cashback_amount: '' },
    { date: '2026-12-01', platform: '抖音', cashback_date: '2026-12-32', cashback_amount: '999' },
    { date: '2026-12-01', platform: '抖音', cashback_date: '2027-01-01', cashback_amount: '999' },
  ];
  assert.deepEqual(summarizeCashbackMonth('2026-12', rows), {
    month: '2026-12', totalCount: 4, totalAmountCents: 101055, invalidAmountCount: 1,
    platforms: [{ platform: '天猫', count: 2, amountCents: 100030 }, { platform: '抖音', count: 2, amountCents: 1025 }],
  });
});

test('accepts valid months and produces empty totals when no orders belong to the month', () => {
  assert.equal(isCashbackMonth('2026-12'), true);
  assert.equal(isCashbackMonth('2026-13'), false);
  assert.equal(isCashbackMonth('2026-2'), false);
  assert.deepEqual(summarizeCashbackMonth('2026-12', []), {
    month: '2026-12', platforms: [], totalCount: 0, totalAmountCents: 0, invalidAmountCount: 0,
  });
});
