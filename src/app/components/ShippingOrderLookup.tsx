"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search, PackageSearch } from "lucide-react";
import { shippingTotal, type ShippingOrderGroup } from "@/lib/after-sales-shipping";
import { ShippingItemsTable } from "./ShippingItemsTable";

interface Props {
  currentOrderNo: string;
  selected: ShippingOrderGroup | null;
  modelMatches: string[];
  platformMatched: boolean;
  accessoryMissing: string[];
  configLoading: boolean;
  configError: string;
  currentModel: string;
  currentAccessories: string;
  onSelect: (group: ShippingOrderGroup) => void;
  onModelSelect: (model: string) => void;
}

export function ShippingOrderLookup({ currentOrderNo, selected, modelMatches, platformMatched, accessoryMissing, configLoading, configError, currentModel, currentAccessories, onSelect, onModelSelect }: Props) {
  const [keyword, setKeyword] = useState(currentOrderNo);
  const [field, setField] = useState("order_no");
  const [rows, setRows] = useState<ShippingOrderGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function resetResults() {
    request.current?.abort();
    setLoading(false);
    setRows([]);
    setMessage("");
  }

  async function search() {
    const value = keyword.trim();
    if (!value) { setMessage("请输入完整单号"); return; }
    resetResults();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      const params = new URLSearchParams({ keyword: value, field });
      const response = await fetch(`/api/after-sales/wangdiantong-lookup?${params}`, { signal: controller.signal, cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "查询失败");
      if (controller.signal.aborted) return;
      setRows(result.data);
      if (!result.data.length) setMessage("未找到该单号，请核对单号或确认旺店通订单已导入。");
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "查询失败，请重试");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <div className="min-w-0 max-w-full rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-blue-700"><PackageSearch className="h-4 w-4" />旺店通订单查询</div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="查询方式" value={field} onChange={event => { setField(event.target.value); resetResults(); }} className="h-9 rounded-md border bg-white px-2 text-sm">
            <option value="order_no">原始单号</option>
            <option value="tracking_no">发货物流单号</option>
          </select>
          <Input aria-label="旺店通查询单号" className="min-w-0 flex-1 basis-40 bg-white" placeholder="输入旺店通原始订单号" value={keyword} maxLength={200}
            onChange={event => { setKeyword(event.target.value); resetResults(); }} onKeyDown={event => {
              if (event.key === "Enter") { event.preventDefault(); if (!loading) void search(); }
            }} />
          <Button type="button" disabled={loading || !keyword.trim()} onClick={() => void search()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />} 查询
          </Button>
        </div>
        {message && <p role="status" className="text-sm text-gray-600">{message}</p>}
        {rows.length > 0 && <div className="min-w-0 max-w-full max-h-80 space-y-2 overflow-y-auto overflow-x-hidden">
          <p className="text-xs text-gray-600">找到 {rows.length} 笔原始订单，同店铺同单号的商品合并导入。</p>
          {rows.map(group => <div key={JSON.stringify([group.shop, group.orderNo])} className="min-w-0 max-w-full rounded-md border bg-white p-2.5 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1 basis-48"><p className="font-medium break-all">{group.shop} · {group.orderNo}</p><p className="mt-1 text-xs text-gray-500">{group.items.length} 条商品明细 · 合计 ¥{shippingTotal(group.items)}</p></div>
              <Button type="button" size="sm" className="shrink-0" disabled={configLoading} onClick={() => { onSelect(group); resetResults(); }}>导入整单</Button>
            </div>
            <details className="mt-2 min-w-0 max-w-full"><summary className="cursor-pointer text-xs text-blue-700">查看全部商品</summary><ShippingItemsTable items={group.items} /></details>
          </div>)}
        </div>}
      </div>
      {configError ? <p role="alert" className="text-xs text-red-600">{configError}</p> : configLoading ? <p role="status" className="text-xs text-gray-500">正在读取最新型号与 ERP 配置…</p> : null}
      {selected && <div className="min-w-0 max-w-full space-y-2 rounded-md border bg-white p-3 text-sm">
        <p className="font-medium text-blue-700 break-all">已带入 · {selected.shop} · {selected.orderNo}</p>
        <p className="text-xs text-gray-600">{selected.items.length} 条商品明细 · 合计 ¥{shippingTotal(selected.items)} · 将保存为一条售后订单</p>
        <details className="min-w-0 max-w-full"><summary className="cursor-pointer text-xs text-blue-700">展开商品明细</summary><ShippingItemsTable items={selected.items} /></details>
        <p className="text-xs text-gray-500">姓名、电话及完整地址未包含在当前旺店通数据中，请按需补充；发货物流不填入退回物流。</p>
        {accessoryMissing.length > 0 && <p className="text-xs text-amber-700">部分副品尚未设置简称：{accessoryMissing.join("、")}，请补充简称或手动填写副品。</p>}
        {!platformMatched && <p className="text-xs text-amber-700">请在表单中确认购买平台。</p>}
        <p className="text-sm">型号：<span className="font-medium">{currentModel || "待确认"}</span> · 副品：<span className="font-medium">{currentAccessories || "待确认"}</span></p>
        {modelMatches.length === 0 && <p className="text-xs text-amber-700">这些 ERP 编码暂无对应型号，请手动选择。</p>}
        {modelMatches.length > 0 && <div className="space-y-1"><p className="text-xs text-gray-500">ERP 绑定候选型号，请核对实际售后型号。</p><div className="flex flex-wrap gap-1">{modelMatches.map(model => <Button key={model} type="button" size="sm" variant={currentModel === model ? "default" : "outline"} className="h-auto max-w-full whitespace-normal text-left" disabled={configLoading} onClick={() => onModelSelect(model)}>{model}</Button>)}</div></div>}
      </div>}
    </div>
  );
}
