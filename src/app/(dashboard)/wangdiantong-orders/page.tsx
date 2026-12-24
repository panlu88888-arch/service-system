'use client';

import { usePageState } from '@/hooks/use-page-state';
import Link from 'next/link';
import { useConfig } from '@/contexts/config-context';
import { useErpCodes } from '@/contexts/erp-code-context';
import AddOrderDialog from '@/app/components/AddOrderDialog';
import type { ShippingOrderGroup } from '@/lib/after-sales-shipping';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Input } from '@/components/ui/input';
import { StickyTableScroll } from '@/components/ui/sticky-table-scroll';
import { Download, Upload, History, Search, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSessionFilters, monthRange } from '@/hooks/use-session-filters';
import { isSalesSource, salesSourceLabels } from '@/lib/wangdiantong-sales-source';

const fields = [
  ['shipped_at','发货时间'], ['shop','店铺'], ['order_no','原始单号'], ['sales_source','订单来源'], ['product_name','货品名称'], ['customer_note','客服备注'],
  ['sku','货品编号'], ['total_price','货品成交总价'], ['order_type','订单类型'], ['quantity','货品数量'],
  ['warehouse','仓库'], ['unit_price','货品成交价'], ['region','收货地区'], ['tracking_no','物流单号'],
  ['ordered_at','下单时间'],
] as const;
type Row = Record<string, string | number>;
const initial = () => ({ search: '', shop: '', type: '', dateField: 'shipped_at', ...monthRange() });
const base = '/api/wangdiantong-orders';
const size = 50;

export default function WangdiantongOrders() {
  const { loading: configLoading } = useConfig();
  const { loading: erpLoading } = useErpCodes();
  const [applied, setApplied] = useSessionFilters('wangdiantong-orders', initial);
  const [filters, setFilters] = usePageState("wangdiantong-orders/page.tsx:filters", () => ({ ...applied }));
  const [page, setPage] = usePageState("wangdiantong-orders/page.tsx:page", 1);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [importing, setImporting] = useState(false);
  const [importSummary, setImportSummary] = useState<{ inserted: number; unchanged: number; skippedOrders: number; duplicateRows: number; summaryRows: number } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [savingSource, setSavingSource] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<{ message: string; failed: boolean } | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [afterSalesSource, setAfterSalesSource] = useState<ShippingOrderGroup | undefined>();
  const [openingAfterSales, setOpeningAfterSales] = useState(false);
  const [history, setHistory] = useState<Row[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pages = Math.max(1, Math.ceil(total / size));
  const pageKeys = rows.map(row => String(row.source_key));
  const allSelected = pageKeys.length > 0 && pageKeys.every(key => selected.has(key));

  async function openAfterSales(row: Row) {
    if (!row.order_no || openingAfterSales) return;
    setOpeningAfterSales(true);
    try {
      const query = new URLSearchParams({ keyword: String(row.order_no), field: 'order_no' });
      const response = await fetch(`/api/after-sales/wangdiantong-lookup?${query}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || '查询来源订单失败');
      const group = (result.data as ShippingOrderGroup[]).find(item => item.shop === row.shop && item.orderNo === row.order_no);
      if (!group) throw new Error('找不到完整的原始订单，请刷新');
      setAfterSalesSource(group);
    } catch (error) { toast.error(error instanceof Error ? error.message : '查询失败'); }
    finally { setOpeningAfterSales(false); }
  }

  function toggleSelected(keys: string[], checked: boolean) {
    const next = new Set(selected);
    for (const key of keys) {
      if (checked) next.add(key); else next.delete(key);
    }
    if (next.size > 500) { toast.error('每次最多选择 500 条订单'); return; }
    setSelected(next);
  }

  async function deleteSelected() {
    if (!selected.size || deleting || loading || importing) return;
    const keys = [...selected];
    setDeleteNotice(null);
    setDeleting(true);
    try {
      const response = await fetch(`${base}/batch-delete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys }) });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) throw new Error(result?.error || '批量删除失败，请重试');
      const message = result.deleted === keys.length
        ? `已删除 ${result.deleted} 条订单明细`
        : `已选 ${keys.length} 条，实际删除 ${result.deleted} 条订单明细`;
      setDeleteNotice({ message, failed: false });
      setSelected(new Set());
      setPage(1);
      setRefresh(value => value + 1);
    } catch (err) {
      setDeleteNotice({ message: err instanceof Error ? err.message : '批量删除失败，请重试', failed: true });
    }
    finally { setDeleting(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const query = new URLSearchParams({ ...applied, page: String(page), size: String(size) });
    fetch(`${base}?${query}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.error); return result; })
      .then(result => { if (!controller.signal.aborted) { setRows(result.data); setTotal(result.total); } })
      .catch(err => { if (!controller.signal.aborted) setError(err.message || '加载失败'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, page, refresh]);

  useEffect(() => {
    if (!showHistory) return;
    const controller = new AbortController();
    setHistoryLoading(true); setHistoryError('');
    fetch(`${base}/history`, { cache: 'no-store', signal: controller.signal })
      .then(async response => { const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.error); return result.data; })
      .then(data => { if (!controller.signal.aborted) setHistory(data); })
      .catch(err => { if (!controller.signal.aborted) setHistoryError(err.message || '加载失败'); })
      .finally(() => { if (!controller.signal.aborted) setHistoryLoading(false); });
    return () => controller.abort();
  }, [showHistory, refresh]);

  async function upload(file: File) {
    setImporting(true);
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch(`${base}/import`, { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || '导入失败');
      const d = result.data;
      setImportSummary(d);
      const skipped = Number(d.unchanged) + Number(d.duplicateRows);
      const message = `本次新增 ${d.inserted} 条明细，跳过 ${d.skippedOrders || 0} 笔已存在订单（共 ${skipped} 条重复明细）`;
      if (skipped) toast.info(message, { duration: 8000 });
      else toast.success(message);
      setSelected(new Set()); setPage(1); setRefresh(value => value + 1);
    } catch (err) { toast.error(err instanceof Error ? err.message : '导入失败'); }
    finally { setImporting(false); if (input.current) input.current.value = ''; }
  }

  async function updateSalesSource(row: Row, salesSource: string) {
    if (savingSource || !isSalesSource(salesSource) || salesSource === row.sales_source) return;
    setSavingSource(true);
    try {
      const response = await fetch(`${base}/sales-source`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceKey: row.source_key, salesSource }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || '保存订单来源失败');
      setRows(current => current.map(detail => {
        const sameOrder = row.order_no
          ? detail.shop === row.shop && detail.order_no === row.order_no && detail.ordered_at === row.ordered_at
          : detail.source_key === row.source_key;
        return sameOrder ? { ...detail, sales_source: salesSource } : detail;
      }));
      setRefresh(value => value + 1);
      toast.success(`订单来源已保存为${salesSourceLabels[salesSource]}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '保存订单来源失败，请重试');
    } finally {
      setSavingSource(false);
    }
  }

  async function exportFile() {
    setExporting(true);
    try {
      const response = await fetch(`${base}/export?${new URLSearchParams(applied)}`);
      if (!response.ok) throw new Error((await response.json()).error || '导出失败');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = '旺店通订单.xlsx'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { toast.error(err instanceof Error ? err.message : '导出失败'); }
    finally { setExporting(false); }
  }

  const filter = (key: keyof ReturnType<typeof initial>, value: string) => setFilters(prev => ({ ...prev, [key]: value }));
  return (
    <div className="p-5 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-gray-900">旺店通订单</h1><p className="text-sm text-gray-500 mt-1">每日导入旺店通商品明细，按店铺、原始单号、下单时间自动跳过已存在的订单。</p></div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/wangdiantong-orders/daily-shipping">发货报表</Link></Button>
          <Button asChild variant="outline"><Link href="/wangdiantong-orders/returns">退换管理</Link></Button>
          <input ref={input} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
          <Button onClick={() => input.current?.click()} disabled={importing}>{importing ? <Loader2 className="animate-spin"/> : <Upload/>}{importing ? '正在导入' : '批量导入'}</Button>
          <Button variant="outline" disabled={exporting} onClick={exportFile}><Download/>导出筛选结果</Button>
          <Button variant="outline" onClick={() => setShowHistory(value => !value)}><History/> {showHistory ? '收起导入记录' : '导入记录'}</Button>
        </div>
      </header>
      {importSummary && <div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
        <strong>本次导入完成</strong>
        <span>新增 {importSummary.inserted} 条</span>
        <span>重复订单 {importSummary.skippedOrders || 0} 笔</span><span>已存在并跳过 {importSummary.unchanged} 条明细</span>
        <span>文件内重复 {importSummary.duplicateRows} 条</span>
        <span>跳过汇总 {importSummary.summaryRows} 行</span>
        <button type="button" onClick={() => setImportSummary(null)} className="ml-auto text-blue-700 hover:underline">关闭</button>
      </div>}
      {showHistory && <section className="rounded-lg border bg-white p-4"><h2 className="font-medium mb-3">最近 100 次导入</h2>
        {historyLoading ? <p>加载中…</p> : historyError ? <p className="text-red-600">{historyError}</p> : <div className="overflow-auto max-h-64"><table className="w-full text-sm text-left"><thead><tr>{['导入时间','文件','操作人','新增','历史更新','重复跳过','汇总行','文件内重复'].map(label => <th key={label} className="p-2 bg-gray-50">{label}</th>)}</tr></thead><tbody>{history.map(item => <tr key={item.id} className="border-t">{['created_at','filename','uploaded_by','inserted','updated','unchanged','summary_rows','duplicate_rows'].map(key => <td key={key} className="p-2 whitespace-nowrap">{key === 'created_at' ? new Date(String(item[key])).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : item[key]}</td>)}</tr>)}</tbody></table>{!history.length && <p className="text-gray-500 p-4">暂无导入记录</p>}</div>}
      </section>}
      <form className="flex flex-wrap items-end gap-3 bg-white border rounded-lg p-4" onSubmit={event => { event.preventDefault(); setSelected(new Set()); setApplied({ ...filters }); setPage(1); }}>
        <label className="text-xs text-gray-600 flex-1 min-w-48">搜索<Input className="mt-1" placeholder="订单号 / 货号 / 商品 / 物流单号" value={filters.search} onChange={event => filter('search',event.target.value)}/></label>
        <label className="text-xs text-gray-600 w-36">店铺<Input className="mt-1" value={filters.shop} onChange={event => filter('shop',event.target.value)}/></label>
        <label className="text-xs text-gray-600">订单类型<select className="block h-9 rounded-md border px-2 mt-1 bg-white" value={filters.type} onChange={event => filter('type',event.target.value)}>{['','网店销售','订单补发','售后换货','维修发出','线下零售'].map(type => <option key={type} value={type}>{type || '全部'}</option>)}</select></label>
        <label className="text-xs text-gray-600">时间类型<select className="block h-9 rounded-md border px-2 mt-1 bg-white" value={filters.dateField} onChange={event => filter('dateField', event.target.value)}><option value="shipped_at">发货时间</option><option value="ordered_at">下单时间</option></select></label>
        <label className="text-xs text-gray-600">月份<Input className="mt-1" type="month" value={filters.start && filters.end && filters.start === monthRange(filters.start.slice(0, 7)).start && filters.end === monthRange(filters.start.slice(0, 7)).end ? filters.start.slice(0, 7) : ''} onChange={event => { if (event.target.value) setFilters(previous => ({ ...previous, ...monthRange(event.target.value) })); }}/></label>
        <label className="text-xs text-gray-600">开始日期<Input className="mt-1" type="date" value={filters.start} onChange={event => filter('start', event.target.value)}/></label>
        <label className="text-xs text-gray-600">结束日期<Input className="mt-1" type="date" value={filters.end} onChange={event => filter('end', event.target.value)}/></label>
        <Button type="submit"><Search/>查询</Button><Button type="button" variant="outline" onClick={() => { setSelected(new Set()); setFilters(initial()); setApplied(initial()); setPage(1); }}>重置</Button>
      </form>
      <section className="rounded-lg border bg-white overflow-clip">
        <div className="p-3 border-b text-sm flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span>商品明细 <strong>{total.toLocaleString()}</strong> 条</span>
            {selected.size > 0 && <span>已选 {selected.size} 条 <button className="ml-1 text-blue-600" onClick={() => setSelected(new Set())} disabled={deleting}>清空选择</button></span>}
            {loading && <span className="text-gray-500">加载中…</span>}
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="destructive" size="sm" disabled={!selected.size || deleting || loading || importing} onClick={() => setDeleteNotice(null)}>
                {deleting ? <Loader2 className="animate-spin" /> : <Trash2 />}
                {deleting ? '正在删除…' : '批量删除'}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>批量删除旺店通订单明细</AlertDialogTitle>
                <AlertDialogDescription>确定删除已选中的 {selected.size} 条明细吗？删除后发货报表也会重新计算。</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>取消</AlertDialogCancel>
                <AlertDialogAction asChild>
                  <Button type="button" variant="destructive" onClick={() => void deleteSelected()}>确认删除</Button>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
        {deleteNotice && <p role={deleteNotice.failed ? 'alert' : 'status'} className={deleteNotice.failed ? 'border-b border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800' : 'border-b border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800'}>{deleteNotice.message}</p>}
        {error ? (
          <div className="p-6 text-red-600">{error} <Button variant="outline" onClick={() => setRefresh(value => value + 1)}>重试</Button></div>
        ) : (
          <StickyTableScroll label="左右滚动旺店通订单表格">
            <table className="text-sm w-full text-left">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="p-3"><input type="checkbox" aria-label="全选当前页" checked={allSelected} disabled={loading || deleting || !pageKeys.length} onChange={event => toggleSelected(pageKeys, event.target.checked)}/></th>
                  <th className="p-3 whitespace-nowrap font-medium">操作</th>
                  {fields.map(([key, label]) => <th key={key} className="p-3 whitespace-nowrap font-medium">{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(row => (
                  <tr key={row.source_key} className="border-t hover:bg-gray-50">
                    <td className="p-3"><input type="checkbox" aria-label={`选择订单 ${row.order_no}`} checked={selected.has(String(row.source_key))} disabled={loading || deleting} onChange={event => toggleSelected([String(row.source_key)], event.target.checked)}/></td>
                    <td className="p-3 whitespace-nowrap"><Button type="button" size="sm" variant="outline" disabled={openingAfterSales || loading || configLoading || erpLoading || !row.order_no} onClick={() => void openAfterSales(row)}>创建售后</Button></td>
                    {fields.map(([key]) => (
                      <td key={key} className={`p-3 ${key === 'product_name' || key === 'customer_note' ? 'min-w-48 max-w-72 break-words' : 'whitespace-nowrap'}`}>
                        {key === 'sales_source' ? (
                          <select
                            className="h-8 rounded-md border bg-white px-2 disabled:opacity-60"
                            aria-label={`订单 ${row.order_no || row.sku} 的来源`}
                            value={row.sales_source}
                            disabled={loading || savingSource || deleting}
                            onChange={event => void updateSalesSource(row, event.target.value)}
                          >
                            {Object.entries(salesSourceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                          </select>
                        ) : row[key] === '' || row[key] == null ? '—' : row[key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && !loading && <div className="p-12 text-center text-gray-500">暂无订单，请批量导入旺店通文件。</div>}
          </StickyTableScroll>
        )}
        <footer className="flex justify-end items-center gap-3 border-t p-3 text-sm"><Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>上一页</Button><span>第 {page} / {pages} 页</span><Button variant="outline" size="sm" disabled={page >= pages || loading} onClick={() => setPage(value => value + 1)}>下一页</Button></footer>
      </section>
      {afterSalesSource && <AddOrderDialog open sourceOrder={afterSalesSource} onOpenChange={open => { if (!open) setAfterSalesSource(undefined); }} onSuccess={() => { toast.success('售后订单已创建'); setAfterSalesSource(undefined); }} />}
    </div>
  );
}



