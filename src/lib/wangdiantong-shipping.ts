export interface ShippingDetail {
  shipped_at: string;
  shop: string;
  sku: string;
  product_name: string;
  warehouse: string;
  unit_price: number | string;
  total_price: number | string;
  quantity: number | string;
}

export interface ShippingLine {
  date: string;
  shop: string;
  sku: string;
  product_name: string;
  warehouse: string;
  unit_price: number | null;
  amount: number;
  quantity: number;
  missing_short_name: boolean;
  product_type?: string;
}

export function summarizeShipping(details: ShippingDetail[], shortNames: ReadonlyMap<string, string> = new Map()): ShippingLine[] {
  const groups = new Map<string, { line: ShippingLine; warehouses: Set<string> }>();
  for (const detail of details) {
    const { shop, sku, product_name, warehouse } = detail;
    const date = detail.shipped_at.slice(0, 10);
    const key = JSON.stringify([date, shop, sku]);
    const shortName = shortNames.get(sku)?.trim();
    const hasShortName = !!shortName && shortName !== sku;
    const group = groups.get(key) ?? {
      line: { date, shop, sku, product_name: hasShortName ? shortName : product_name, warehouse: '', unit_price: null, amount: 0, quantity: 0, missing_short_name: !hasShortName },
      warehouses: new Set<string>(),
    };
    group.line.quantity += Number(detail.quantity);
    group.line.amount += Number(detail.total_price);
    if (warehouse.trim()) group.warehouses.add(warehouse.trim());
    groups.set(key, group);
  }
  return [...groups.values()].map(({ line, warehouses }) => ({
    ...line,
    unit_price: line.quantity === 0 ? null : line.amount / line.quantity,
    warehouse: [...warehouses].sort((a, b) => a.localeCompare(b, 'zh-CN')).join('、'),
  })).sort((a, b) => b.date.localeCompare(a.date) || a.shop.localeCompare(b.shop, 'zh-CN') || a.sku.localeCompare(b.sku));
}

export function shippingDateRange(period: string, value: string): { start: string; end: string } | null {
  if (period !== 'day' && period !== 'month') return null;
  if (!(period === 'month' ? /^\d{4}-\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/).test(value)) return null;
  const start = period === 'month' ? `${value}-01` : value;
  const timestamp = new Date(`${start}T00:00:00Z`);
  if (!Number.isFinite(timestamp.getTime()) || timestamp.toISOString().slice(0, 10) !== start) return null;
  if (period === 'month') timestamp.setUTCMonth(timestamp.getUTCMonth() + 1);
  else timestamp.setUTCDate(timestamp.getUTCDate() + 1);
  return { start, end: timestamp.toISOString().slice(0, 10) };
}
