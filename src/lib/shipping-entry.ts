export const maxShippingEntryLines = 100;

export function shippingPriceCents(value: string): number | null {
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

export function shippingEntryAmountCents(quantity: string, unitPrice: string): number | null {
  const count = Number(quantity);
  const cents = shippingPriceCents(unitPrice);
  if (!/^\d+$/.test(quantity.trim()) || !Number.isSafeInteger(count) || count < 1 || cents === null) return null;
  const amount = count * cents;
  return Number.isSafeInteger(amount) ? amount : null;
}
