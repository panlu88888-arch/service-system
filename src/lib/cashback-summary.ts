export interface CashbackSummaryOrder {
  platform: string | null;
  cashback_date: string | null;
  cashback_amount: string | number | null;
}

export interface CashbackPlatformSummary {
  platform: string;
  count: number;
  amountCents: number;
}

export interface CashbackMonthlySummary {
  month: string;
  platforms: CashbackPlatformSummary[];
  totalCount: number;
  totalAmountCents: number;
  invalidAmountCount: number;
}

export function isCashbackMonth(month: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && !month.startsWith('0000');
}

function cashbackMonth(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.trim().replace(/年|月|\//g, '-').replace(/日$/, '');
  const parts = /^(\d{2}|\d{4})-(\d{1,2})-(\d{1,2})(?:[T ]\d{2}:\d{2}.*)?$/.exec(normalized);
  if (!parts) return null;
  const year = Number(parts[1].length === 2 ? `20${parts[1]}` : parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

function amountInCents(value: CashbackSummaryOrder['cashback_amount']): number | null {
  if (value == null) return null;
  const normalized = String(value).trim().replace(/^[¥￥]\s*/, '').replace(/\s*元$/, '').trim();
  const match = /^(-?)((?:\d{1,3}(?:,\d{3})+|\d+)?)(?:\.(\d+))?$/.exec(normalized);
  if (!match || (!match[2] && !match[3])) return null;
  const whole = Number(match[2].replace(/,/g, ''));
  const decimals = (match[3] || '').padEnd(3, '0');
  const cents = whole * 100 + Number(decimals.slice(0, 2)) + (Number(decimals[2]) >= 5 ? 1 : 0);
  return Number.isSafeInteger(cents) ? (match[1] ? -cents : cents) : null;
}

export function summarizeCashbackMonth(month: string, orders: Iterable<CashbackSummaryOrder>): CashbackMonthlySummary {
  const groups = new Map<string, CashbackPlatformSummary>();
  let totalCount = 0;
  let totalAmountCents = 0;
  let invalidAmountCount = 0;
  for (const order of orders) {
    if (cashbackMonth(order.cashback_date) !== month) continue;
    const platform = order.platform?.trim() || '未填写平台';
    const group = groups.get(platform) || { platform, count: 0, amountCents: 0 };
    const amount = amountInCents(order.cashback_amount);
    group.count += 1;
    totalCount += 1;
    if (amount === null) {
      invalidAmountCount += 1;
    } else {
      group.amountCents += amount;
      totalAmountCents += amount;
    }
    groups.set(platform, group);
  }
  const platforms = [...groups.values()].sort((a, b) => b.amountCents - a.amountCents || a.platform.localeCompare(b.platform, 'zh-CN'));
  return { month, platforms, totalCount, totalAmountCents, invalidAmountCount };
}
