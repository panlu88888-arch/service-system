export const salesSourceLabels = {
  self_sold: '店铺自卖',
  influencer: '达人带货',
} as const;

export type SalesSource = keyof typeof salesSourceLabels;

export function isSalesSource(value: unknown): value is SalesSource {
  return value === 'self_sold' || value === 'influencer';
}
