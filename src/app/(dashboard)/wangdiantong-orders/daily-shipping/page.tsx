'use client';

import { usePageState } from '@/hooks/use-page-state';
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronDown, ChevronRight, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import AddShippingDialog from './add-shipping-dialog';
import type { ShippingLine } from '@/lib/wangdiantong-shipping';
import { useSessionFilters } from '@/hooks/use-session-filters';

const today = (offset = 0) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offset * 86400000));
const money = (value: number) => value.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function DailyShipping() {
  const [{ period, date, month, shop }, setFilters] = useSessionFilters('shipping-report', () => ({ period: 'month' as 'day' | 'month', date: today(), month: today().slice(0, 7), shop: '' }));
  const setPeriod = (period: 'day' | 'month') => setFilters(previous => ({ ...previous, period }));
  const setDate = (date: string) => setFilters(previous => ({ ...previous, date }));
  const setMonth = (month: string) => setFilters(previous => ({ ...previous, month }));
  const setShop = (shop: string) => setFilters(previous => ({ ...previous, shop }));
  const selectedDate = period === 'day' ? date : month;
  const [lines, setLines] = useState<ShippingLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [toggled, setToggled] = usePageState<Set<string>>("wangdiantong-orders/daily-shipping/page.tsx:toggled", new Set());

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setLines([]);
    fetch(`/api/wangdiantong-orders/daily-shipping?${new URLSearchParams({ period, date: selectedDate })}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || '加载失败');
        return result.data;
      })
      .then(data => { if (!controller.signal.aborted) setLines(data); })
      .catch(err => { if (!controller.signal.aborted) setError(err.message || '加载失败'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [period, selectedDate, refresh]);

  const shops = [...new Set(lines.map(line => line.shop))];
  const visibleShops = shop ? shops.filter(name => name === shop) : shops;
  const visibleLines = lines.filter(line => !shop || line.shop === shop);
  const grouped = new Map<string, { date: string; shop: string; rows: ShippingLine[] }>();
  for (const line of visibleLines) {
    const key = JSON.stringify([line.date, line.shop]);
    const group = grouped.get(key) ?? { date: line.date, shop: line.shop, rows: [] };
    group.rows.push(line);
    grouped.set(key, group);
  }
  const totalQuantity = visibleLines.reduce((sum, line) => sum + line.quantity, 0);
  const totalAmount = visibleLines.reduce((sum, line) => sum + line.amount, 0);

  return (
    <div className="p-5 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">发货报表</h1>
          <p className="mt-1 text-sm text-gray-500">仅统计网店销售，同日、同店铺、同 ERP 编码、同仓库的明细合并。均价为合计金额除以数量。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/wangdiantong-orders">旺店通订单</Link></Button>
          <Button onClick={() => setAddOpen(true)}><Plus />新增记录</Button>
        </div>
      </header>
      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4">
        <div className="flex rounded-md border overflow-hidden" aria-label="统计周期">
          <Button variant={period === 'day' ? 'default' : 'ghost'} className="rounded-none" onClick={() => { if (period === 'month') setDate(month === today().slice(0, 7) ? today() : `${month}-01`); setPeriod('day'); }}>按日</Button>
          <Button variant={period === 'month' ? 'default' : 'ghost'} className="rounded-none" onClick={() => { if (period === 'day') setMonth(date.slice(0, 7)); setPeriod('month'); }}>按月</Button>
        </div>
        <label className="text-sm text-gray-600">{period === 'day' ? '发货日期' : '发货月份'}<Input className="mt-1 w-44" type={period === 'day' ? 'date' : 'month'} value={selectedDate} onChange={event => { if (event.target.value) { if (period === 'day') setDate(event.target.value); else setMonth(event.target.value); } }}/></label>
        <label className="text-sm text-gray-600"><select aria-label="店铺" className="block h-9 max-w-72 rounded-md border bg-white px-2" value={shop} onChange={event => setShop(event.target.value)} disabled={loading}><option value="">全部店铺</option>{[...new Set([...shops, ...(shop ? [shop] : [])])].map(name => <option key={name}>{name}</option>)}</select></label>
        <div className="flex flex-wrap gap-2" aria-label="快捷日期">
          <Button variant={period === 'day' && date === today() ? 'default' : 'outline'} onClick={() => { setDate(today()); setPeriod('day'); }}>今天</Button>
          <Button variant={period === 'day' && date === today(-1) ? 'default' : 'outline'} onClick={() => { setDate(today(-1)); setPeriod('day'); }}>昨天</Button>
          <Button variant={period === 'month' && month === today().slice(0, 7) ? 'default' : 'outline'} onClick={() => { setMonth(today().slice(0, 7)); setPeriod('month'); }}>本月</Button>
        </div>
        <Button variant="outline" onClick={() => setRefresh(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'animate-spin' : ''}/>刷新</Button>
      </div>
      {loading ? <div className="rounded-lg border bg-white p-10 text-center text-gray-500">正在生成报表…</div> : error ? <div role="alert" className="rounded-lg border bg-white p-6 text-red-600">{error} <Button variant="outline" onClick={() => setRefresh(value => value + 1)}>重试</Button></div> : <>
        <div className="grid gap-3 sm:grid-cols-3">
          {[['发货店铺', visibleShops.length], ['发货数量', totalQuantity.toLocaleString('zh-CN')], ['成交合计（元）', money(totalAmount)]].map(([label, value]) => <section key={label} className="rounded-lg border bg-white p-4"><p className="text-sm text-gray-500">{label}</p><p className="mt-2 text-2xl font-semibold tabular-nums">{value}</p></section>)}
        </div>
        {!visibleShops.length && <div className="rounded-lg border bg-white p-12 text-center text-gray-500">所选周期暂无网店销售发货记录。</div>}
        {visibleShops.length > 0 && <section className="rounded-lg border bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-50 text-gray-600"><tr>
                {['','日期','店铺','规格数','数量','均价（元）','总价（元）','发货仓库'].map((label, index) => <th key={label} className={`px-3 py-3 font-medium whitespace-nowrap ${index >= 3 && index <= 6 ? 'text-right' : ''}`}>{label}</th>)}
              </tr></thead>
              <tbody>
                {[...grouped].map(([key, { date: groupDate, shop: name, rows }]) => {
                  const quantity = rows.reduce((sum, line) => sum + line.quantity, 0);
                  const amount = rows.reduce((sum, line) => sum + line.amount, 0);
                  const warehouses = [...new Set(rows.map(line => line.warehouse).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
                  const expanded = period === 'day' ? !toggled.has(key) : toggled.has(key);
                  return <Fragment key={key}>
                    <tr className="border-t bg-gray-100 font-medium">
                      <td className="p-2 w-10"><button className="rounded p-1 hover:bg-gray-200" aria-label={`${expanded ? '收起' : '展开'}${groupDate} ${name}`} aria-expanded={expanded} onClick={() => setToggled(previous => {
                        const next = new Set(previous);
                        if (next.has(key)) next.delete(key); else next.add(key);
                        return next;
                      })}>{expanded ? <ChevronDown size={16}/> : <ChevronRight size={16}/>}</button></td>
                      <td className="px-3 py-2 whitespace-nowrap">{groupDate}</td>
                      <td className="px-3 py-2">{name}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{new Set(rows.map(line => line.sku)).size}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{quantity}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{quantity === 0 ? '—' : `¥${money(amount / quantity)}`}</td>
                      <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap font-semibold">¥{money(amount)}</td>
                      <td className="px-3 py-2">{warehouses.join('、') || '—'}</td>
                    </tr>
                    {expanded && <tr className="border-t bg-white">
                      <td colSpan={8} className="px-4 py-3 sm:pl-12">
                        <div className="overflow-x-auto rounded-md border">
                          <table className="w-full text-left text-sm">
                            <thead className="bg-gray-50 text-gray-500"><tr>
                              {['ERP编码','规格（简称）','数量','均价（元）','总价（元）','发货仓库'].map((label, index) => <th key={label} scope="col" className={`px-3 py-2 font-medium whitespace-nowrap ${index >= 2 && index <= 4 ? 'text-right' : ''}`}>{label}</th>)}
                            </tr></thead>
                            <tbody>
                              {rows.map(line => <tr key={JSON.stringify([line.sku, line.warehouse])} className="border-t hover:bg-gray-50">
                                <td className="px-3 py-2.5 whitespace-nowrap">{line.sku}</td>
                                <td className="px-3 py-2.5 min-w-36">{line.product_name}{line.missing_short_name && <span className="ml-2 text-xs text-amber-700">未配置简称</span>}</td>
                                <td className="px-3 py-2.5 text-right tabular-nums">{line.quantity}</td>
                                <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{line.unit_price === null ? '—' : `¥${money(line.unit_price)}`}</td>
                                <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">¥{money(line.amount)}</td>
                                <td className="px-3 py-2.5 min-w-32">{line.warehouse || '—'}</td>
                              </tr>)}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>}
                  </Fragment>;
                })}
              </tbody>
            </table>
          </div>
        </section>}
      </>}
      {addOpen && <AddShippingDialog
        initialDate={period === 'day' ? date : month === today().slice(0, 7) ? today() : `${month}-01`}
        initialShop={shop}
        shops={shops}
        warehouses={[...new Set(lines.map(line => line.warehouse).filter(Boolean))]}
        onClose={() => setAddOpen(false)}
        onSaved={(savedDate, savedShop) => {
          setFilters(previous => ({ ...previous, date: savedDate, month: savedDate.slice(0, 7), shop: previous.shop ? savedShop : '' }));
          setRefresh(value => value + 1);
          setAddOpen(false);
          toast.success('发货记录已保存');
        }}
      />}
    </div>
  );
}





