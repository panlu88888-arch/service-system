"use client";

import { useErpCodes } from "@/contexts/erp-code-context";
import type { ShippingOrderLine } from "@/lib/after-sales-shipping";

export function ShippingItemsTable({ items }: { items: ShippingOrderLine[] }) {
  const { erpCodes } = useErpCodes();
  const codeMap = new Map(erpCodes.map(item => [item.erp_code, item]));
  return <div className="mt-2 w-full min-w-0 max-w-full overflow-x-auto rounded-md border bg-white">
    <table className="w-full min-w-[700px] text-left text-xs">
      <thead className="bg-gray-100 text-gray-600"><tr>{["ERP 编码", "商品简称 / 名称", "类型", "数量", "单价", "金额", "发货物流"].map(label => <th key={label} className="px-3 py-2 whitespace-nowrap">{label}</th>)}</tr></thead>
      <tbody>{items.map(item => {
        const erp = codeMap.get(item.sku);
        return <tr key={item.source_key} className="border-t"><td className="px-3 py-2 whitespace-nowrap font-mono">{item.sku}</td><td className="px-3 py-2 min-w-32" title={item.product_name}>{(erp?.short_name && erp.short_name !== item.sku ? erp.short_name : item.product_name)}</td><td className="px-3 py-2 whitespace-nowrap">{erp?.product_type || "未分类"}</td><td className="px-3 py-2">{item.quantity}</td><td className="px-3 py-2 whitespace-nowrap">¥{item.unit_price}</td><td className="px-3 py-2 whitespace-nowrap">¥{item.total_price}</td><td className="px-3 py-2 whitespace-nowrap">{item.tracking_no || "—"}</td></tr>;
      })}</tbody>
    </table>
  </div>;
}
