import { defaultPlatformMappings, type PlatformMapping } from "./platform-mappings";
export interface BoundModel {
  name: string;
  children: string[];
  erpCode?: string | string[];
  childErpCodes?: (string | string[])[];
}

export interface ShippingOrderLine {
  source_key: string;
  order_no: string;
  shop: string;
  sku: string;
  product_name: string;
  quantity: string | number;
  total_price: string | number;
  unit_price: string | number;
  region: string;
  tracking_no: string;
  customer_note: string;
  ordered_at: string;
  shipped_at: string;
  order_type: string;
}

export interface ShippingOrderGroup {
  orderNo: string;
  shop: string;
  items: ShippingOrderLine[];
}

export function groupShippingOrders(lines: ShippingOrderLine[]): ShippingOrderGroup[] {
  const groups = new Map<string, ShippingOrderGroup>();
  for (const line of lines) {
    if (!line.order_no || !line.shop) continue;
    const key = JSON.stringify([line.shop, line.order_no]);
    let group = groups.get(key);
    if (!group) {
      group = { orderNo: line.order_no, shop: line.shop, items: [] };
      groups.set(key, group);
    }
    group.items.push(line);
  }
  return [...groups.values()];
}

const codes = (value?: string | string[]) => (Array.isArray(value) ? value : value ? [value] : []).map(code => code.trim()).filter(Boolean);

export function resolveShippingModels(group: ShippingOrderGroup, models: BoundModel[], erpCodes: ShippingErpCode[] = []) {
  const skus = [...new Set(group.items.map(item => item.sku.trim()).filter(Boolean))];
  const bindings = models.flatMap(model => model.children.length
    ? model.children.map((name, index) => ({ name, codes: codes(model.childErpCodes?.[index]) }))
    : [{ name: model.name, codes: codes(model.erpCode) }]);
  const full = bindings.filter(binding => binding.codes.length && binding.codes.every(code => skus.includes(code)));
  // A fully matched combination takes precedence over its individual components.
  // Keep unrelated fully matched products as ambiguous, even if their binding is shorter.
  const maximal = full.filter(binding => !full.some(other => other.codes.length > binding.codes.length && binding.codes.every(code => other.codes.includes(code))));
  const partial = bindings.filter(binding => binding.codes.some(code => skus.includes(code)));
  // Explicitly classified main products determine the model, not gift/accessory bindings.
  const mainCodes = new Set(erpCodes.filter(code => code.product_type === '主品').map(code => code.erp_code.trim()));
  const orderedMain = skus.filter(code => mainCodes.has(code));
  const exactMain = orderedMain.length ? full.filter(binding =>
    binding.codes.length === orderedMain.length && orderedMain.every(code => binding.codes.includes(code))) : [];
  const withMain = (bindings: typeof full) => bindings.filter(binding => binding.codes.some(code => orderedMain.includes(code)));
  const eligible = orderedMain.length ? (exactMain.length ? exactMain : withMain(maximal).length ? withMain(maximal) : withMain(partial)) : (maximal.length ? maximal : partial);
  const candidates = [...new Set(eligible.map(binding => binding.name))];
  return { candidates, automatic: candidates.length === 1 ? candidates[0] : '' };
}

export function resolveShippingPlatform(shop: string, platforms: string[], mappings: PlatformMapping[] = defaultPlatformMappings(platforms)): string {
  const normalized = shop.trim().toLowerCase();
  if (!normalized) return '';
  const mapped = [...new Set(mappings.filter(row => row.shopName.trim().toLowerCase() === normalized).map(row => row.shortName.trim()).filter(Boolean))];
  if (mapped.length === 1) return mapped[0];
  if (mapped.length > 1) return '';
  const exact = platforms.find(platform => platform.trim().toLowerCase() === normalized);
  if (exact) return exact;
  const matches = platforms.filter(platform => platform.trim() && normalized.includes(platform.trim().toLowerCase()));
  const specific = matches.filter(platform => !matches.some(other => other !== platform && other.toLowerCase().includes(platform.toLowerCase())));
  return specific.length === 1 ? specific[0] : '';
}

export function shippingTotal(items: ShippingOrderLine[]): string {
  const cents = items.reduce((sum, item) => sum + Math.round(Number(item.total_price) * 100), 0);
  return (cents / 100).toFixed(2);
}

export function shippingPrefill(group: ShippingOrderGroup, models: BoundModel[], platforms: string[], erpCodes: ShippingErpCode[] = [], mappings?: PlatformMapping[]): Record<string, string> {
  const unique = (values: string[]) => [...new Set(values.filter(Boolean))].join('；');
  const match = resolveShippingModels(group, models, erpCodes);
  return {
    orderNo: group.orderNo,
    platform: resolveShippingPlatform(group.shop, platforms, mappings),
    model: match.automatic,
    price: shippingTotal(group.items),
    address: unique(group.items.map(item => item.region)),
    customerServiceNote: unique(group.items.map(item => item.customer_note)),
  };
}

export interface ShippingErpCode { erp_code: string; short_name: string; product_type?: string }

export function resolveShippingAccessories(group: ShippingOrderGroup, modelName: string, models: BoundModel[], erpCodes: ShippingErpCode[]) {
  const used = new Set<string>();

  for (const model of models) {
    if (!model.children.length && model.name === modelName) codes(model.erpCode).forEach(code => used.add(code));
    model.children.forEach((child, index) => {
      if (child === modelName) codes(model.childErpCodes?.[index]).forEach(code => used.add(code));
    });
  }
  const explicitAccessories = new Set(erpCodes.filter(code => code.product_type === '副品').map(code => code.erp_code.trim()));
  const remaining = [...new Set(group.items.map(item => item.sku.trim()).filter(code => code && !used.has(code) && (modelName || explicitAccessories.has(code))))];
  const byCode = new Map(erpCodes.map(code => [code.erp_code.trim(), code.short_name?.trim() === code.erp_code.trim() ? "" : code.short_name?.trim()]));
  const names = [...new Set(remaining.map(code => byCode.get(code)).filter(Boolean))].join('、');
  return { names: names || (remaining.length || !modelName ? '' : '无'), missing: remaining.filter(code => !byCode.get(code)) };
}
