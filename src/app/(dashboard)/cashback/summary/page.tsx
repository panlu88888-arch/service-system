'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { chinaDate, useSessionFilters } from '@/hooks/use-session-filters';
import type { CashbackMonthlySummary } from '@/lib/cashback-summary';

function money(cents: number) {
  return (cents / 100).toLocaleString('zh-CN', { style: 'currency', currency: 'CNY' });
}

function previousMonth(month: string) {
  const [year, value] = month.split('-').map(Number);
  return `${value === 1 ? year - 1 : year}-${String(value === 1 ? 12 : value - 1).padStart(2, '0')}`;
}

export default function CashbackSummaryPage() {
  const currentMonth = chinaDate().slice(0, 7);
  const lastMonth = previousMonth(currentMonth);
  const [{ month }, setFilters] = useSessionFilters('cashback-summary', () => ({ month: currentMonth }));
  const [summary, setSummary] = useState<CashbackMonthlySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    setSummary(null);
    async function load() {
      try {
        const response = await fetch(`/api/cashback/summary?month=${encodeURIComponent(month)}`, {
          cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
        });
        if (!response.ok) throw new Error(response.status === 401 ? '登录已失效，请重新登录' : '返现汇总加载失败，请重试');
        const data: CashbackMonthlySummary = await response.json();
        if (!controller.signal.aborted) setSummary(data);
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof Error && err.message.startsWith('登录') ? err.message : '返现汇总加载失败，请重试');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [month, refresh]);

  return (
    <div className="p-5 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">返现汇总</h1>
          <p className="mt-1 text-sm text-gray-500">按返现日期统计各平台月度返现金额，未填写返现日期的订单不计入。</p>
        </div>
        <Button asChild variant="outline"><Link href="/cashback">返现订单</Link></Button>
      </header>
      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-white p-4">
        <label className="text-sm text-gray-600">返现月份
          <Input className="mt-1 w-44" type="month" value={month} onChange={event => { if (event.target.value) setFilters({ month: event.target.value }); }} />
        </label>
        <Button variant={month === currentMonth ? 'default' : 'outline'} onClick={() => setFilters({ month: currentMonth })}>本月</Button>
        <Button variant={month === lastMonth ? 'default' : 'outline'} onClick={() => setFilters({ month: lastMonth })}>上月</Button>
        <Button variant="outline" onClick={() => setRefresh(value => value + 1)} disabled={loading}><RefreshCw className={loading ? 'animate-spin' : ''} />刷新</Button>
      </div>
      {loading ? <div role="status" className="rounded-lg border bg-white p-10 text-center text-gray-500">正在统计返现金额…</div> : error ? (
        <div role="alert" className="rounded-lg border bg-white p-6 text-red-600">{error} <Button variant="outline" onClick={() => setRefresh(value => value + 1)}>重试</Button></div>
      ) : summary && <>
        <div className="grid gap-3 sm:grid-cols-3">
          <section className="rounded-lg border bg-white p-4"><p className="text-sm text-gray-500">返现金额合计</p><p className="mt-2 text-2xl font-semibold tabular-nums text-blue-600">{money(summary.totalAmountCents)}</p></section>
          <section className="rounded-lg border bg-white p-4"><p className="text-sm text-gray-500">返现记录数</p><p className="mt-2 text-2xl font-semibold tabular-nums">{summary.totalCount.toLocaleString('zh-CN')}</p></section>
          <section className="rounded-lg border bg-white p-4"><p className="text-sm text-gray-500">返现平台数</p><p className="mt-2 text-2xl font-semibold tabular-nums">{summary.platforms.length}</p></section>
        </div>
        {summary.invalidAmountCount > 0 && <p role="status" className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">有 {summary.invalidAmountCount} 条记录的返现金额为空或格式异常，请核对原订单。</p>}
        <section className="overflow-hidden rounded-lg border bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600"><tr>
                <th scope="col" className="px-4 py-3 text-left font-medium">平台</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">返现记录数</th>
                <th scope="col" className="px-4 py-3 text-right font-medium">返现金额（元）</th>
              </tr></thead>
              <tbody>
                {summary.platforms.map(row => <tr key={row.platform} className="border-t hover:bg-gray-50">
                  <td className="px-4 py-3">{row.platform}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{row.count}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums">{money(row.amountCents)}</td>
                </tr>)}
                {!summary.platforms.length && <tr><td colSpan={3} className="px-4 py-12 text-center text-gray-500">所选月份暂无返现记录</td></tr>}
              </tbody>
              <tfoot className="border-t bg-gray-50 font-semibold"><tr>
                <td className="px-4 py-3">合计</td>
                <td className="px-4 py-3 text-right tabular-nums">{summary.totalCount}</td>
                <td className="px-4 py-3 text-right tabular-nums text-blue-600">{money(summary.totalAmountCents)}</td>
              </tr></tfoot>
            </table>
          </div>
        </section>
      </>}
    </div>
  );
}
