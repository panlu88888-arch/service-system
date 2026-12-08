'use client';

import { usePageState } from '@/hooks/use-page-state';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { manualReviewFilter, manualReviewStatuses, unshippedReviewLabel, unshippedReviewMessage } from '@/lib/wangdiantong-return-review';
import { Input } from '@/components/ui/input';
import { StickyTableScroll } from '@/components/ui/sticky-table-scroll';
import { Download, Upload, History, Search, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useSessionFilters, monthRange, chinaDate } from '@/hooks/use-session-filters';

const fields = [
  [
    "created_time",
    "建单时间"
  ],
  [
    "return_no",
    "退换单号"
  ],
  [
    "shop",
    "店铺"
  ],
  [
    "return_type",
    "类型"
  ],
  [
    "process_status",
    "处理状态"
  ],
  [
    "platform_status",
    "平台状态"
  ],
  [
    "order_no",
    "原始订单"
  ],
  [
    "tracking_no",
    "物流单号"
  ],
  [
    "refund_amount",
    "平台退款金额"
  ],
  [
    "refund_stage",
    "退款阶段"
  ],
  [
    "refund_reason",
    "退款原因"
  ],
  [
    "warehouse",
    "退货仓库"
  ],
  [
    "carrier",
    "物流公司"
  ],
  [
    "system_order_no",
    "系统订单"
  ],
  [
    "note",
    "备注"
  ]
] as const;
type Row = Record<string, string | number | boolean>;
type Overview = { awaitingReceipt: number; anomalies: number; manualReview: number };

const overviewCards = [
  { key: 'awaitingReceipt', label: '待收货', hint: '处理状态为待收货', tone: 'border-sky-200 bg-sky-50 text-sky-900' },
  { key: 'anomalies', label: '异常', hint: '点击核对共享物流单号的订单', tone: 'border-red-200 bg-red-50 text-red-900' },
  { key: 'manualReview', label: '手工核对', hint: '点击查看待核对或待补充的订单', tone: 'border-amber-200 bg-amber-50 text-amber-900' },
] as const;
const initial = () => ({ search: '', shop: '', type: '', status: '', platformStatus: '', stage: '', notice: '', syncFilter: '', ...monthRange() });
const base = '/api/wangdiantong-returns';
const size = 50;
const syncLabels: Record<string, string> = {
  linked: '已同步',
  pending: '待同步',
  review: '待核对',
  needs_details: '已建单·待补充',
  not_applicable: '不自动同步',
  declined: '已确认不同步',
  reviewed: '已核对',
};

function requiresManualDecision(row: Row) {
  return row.sync_status === 'review' && row.sync_message === unshippedReviewMessage;
}

export default function WangdiantongReturns() {
  const [applied, setApplied] = useSessionFilters('wangdiantong-returns', initial);
  const [filters, setFilters] = usePageState("wangdiantong-orders/returns/page.tsx:filters", () => ({ ...applied }));
  const [page, setPage] = usePageState("wangdiantong-orders/returns/page.tsx:page", 1);
  const [reviewOnly, setReviewOnly] = usePageState('wangdiantong-orders/returns:reviewOnly', false);
  const [reviewPage, setReviewPage] = usePageState('wangdiantong-orders/returns:reviewPage', 1);
  const [anomalyOnly, setAnomalyOnly] = usePageState('wangdiantong-orders/returns:anomalyOnly', false);
  const [anomalyPage, setAnomalyPage] = usePageState('wangdiantong-orders/returns:anomalyPage', 1);
  const currentPage = anomalyOnly ? anomalyPage : reviewOnly ? reviewPage : page;
  const setCurrentPage = anomalyOnly ? setAnomalyPage : reviewOnly ? setReviewPage : setPage;
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [overviewError, setOverviewError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [notices,setNotices]=useState({unread:0,pending:0,review:0});
  const [syncing,setSyncing]=useState(false);
  const [decisionRow, setDecisionRow] = useState<Row | null>(null);
  const [reviewRow, setReviewRow] = useState<Row | null>(null);
  const [completingReview, setCompletingReview] = useState(false);
  const [trackingGroup, setTrackingGroup] = useState<{ fingerprint: string; trackingNo: string; decision: string | null; reviewedBy?: string; rows: Row[] } | null>(null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingSaving, setTrackingSaving] = useState(false);
  const [acknowledging,setAcknowledging]=useState(false);
  useEffect(()=>{const controller=new AbortController();fetch(base+'/notices',{cache:'no-store',signal:controller.signal}).then(r=>r.json()).then(r=>{if(!controller.signal.aborted&&r.success)setNotices(r.data);}).catch(()=>{});return ()=>controller.abort();},[refresh]);
  const changed=()=>{setRefresh(v=>v+1);window.dispatchEvent(new Event('wdt-returns-changed'));};
  const syncMessage=(d:{created:number,linked:number,review:number,details:number,remaining:number})=>`已新建 ${d.created} 条售后，关联/更新 ${d.linked} 条，待核对 ${d.review+d.details} 条，剩余待同步 ${d.remaining} 条`;
  async function retrySync(){setSyncing(true);try{const response=await fetch(base+'/sync',{method:'POST'});const result=await response.json();if(!response.ok||!result.success)throw new Error(result.error||'同步失败');toast.success(syncMessage(result.data));}catch(error){toast.error(error instanceof Error?error.message:'同步失败');}finally{setSyncing(false);changed();}}
  async function manualSync(row: Row, decision?: 'sync' | 'decline') {
    if (syncing) return;
    if (!decision) {
      const originalType = String(row.return_type);
      const isRecall = originalType === '退货' && String(row.note || '').includes('在途退');
      const type = isRecall ? '召回' : ['退货', '换货', '维修'].includes(originalType) ? originalType : '退货';
      if (!window.confirm(`将退换单 ${row.return_no} 手动同步为${type}售后？`)) return;
    }
    setSyncing(true);
    try {
      const response = await fetch(base + '/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceKey: row.source_key, decision }),
      });
      const result = await response.json();
      if (response.status === 409) setDecisionRow(null);
      if (!response.ok || !result.success) throw new Error(result.error || '手动同步失败');
      setDecisionRow(null);
      toast.success(decision === 'decline' ? '已确认不同步' : syncMessage(result.data));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '操作失败');
    } finally {
      setSyncing(false);
      changed();
    }
  }
  async function acknowledge(){setAcknowledging(true);try{const response=await fetch(base+'/notices',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({acknowledge:true})});const result=await response.json();if(!response.ok||!result.success)throw new Error(result.error||'标记已读失败');toast.success('已标记所有申请为已读');}catch(error){toast.error(error instanceof Error?error.message:'标记已读失败');}finally{setAcknowledging(false);changed();}}
  async function completeReview() {
    if (!reviewRow || completingReview) return;
    setCompletingReview(true);
    try {
      const response = await fetch(base + '/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceKey: reviewRow.source_key, status: reviewRow.sync_status, message: reviewRow.sync_message, updatedAt: reviewRow.updated_at }),
      });
      const result = await response.json();
      if (response.status === 409) setReviewRow(null);
      if (!response.ok || !result.success) throw new Error(result.error || '保存核对结果失败');
      setReviewRow(null);
      setSelected(previous => { const next = new Set(previous); next.delete(String(reviewRow.source_key)); return next; });
      toast.success('已完成核对');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '保存核对结果失败');
    } finally {
      setCompletingReview(false);
      changed();
    }
  }

  function toggleAnomalyOnly() {
    setSelected(new Set());
    setRows([]); setTotal(0); setLoading(true);
    setAnomalyPage(1); setReviewOnly(false); setAnomalyOnly(value => !value);
    if (!anomalyOnly) requestAnimationFrame(() => document.getElementById('wdt-tracking-view')?.scrollIntoView({ block: 'start' }));
  }
  async function openTrackingReview(row: Row) {
    if (trackingLoading) return;
    setTrackingLoading(true);
    try {
      const response = await fetch(`${base}/tracking-review?${new URLSearchParams({ fingerprint: String(row.tracking_fingerprint) })}`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || '加载关联订单失败');
      setTrackingGroup(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '加载关联订单失败');
      changed();
    } finally { setTrackingLoading(false); }
  }
  async function submitTrackingReview(decision: 'normal' | 'abnormal') {
    if (!trackingGroup || trackingSaving) return;
    setTrackingSaving(true);
    try {
      const response = await fetch(`${base}/tracking-review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fingerprint: trackingGroup.fingerprint, decision }),
      });
      const result = await response.json();
      if (response.status === 409) setTrackingGroup(null);
      if (!response.ok || !result.success) throw new Error(result.error || '核对失败');
      setTrackingGroup(null);
      if (decision === 'normal') {
        const reviewedKeys = new Set(trackingGroup.rows.map(row => String(row.source_key)));
        setSelected(previous => new Set([...previous].filter(key => !reviewedKeys.has(key))));
      }
      toast.success(decision === 'normal' ? '已确认正常合并退回' : '已确认异常');
    } catch (error) { toast.error(error instanceof Error ? error.message : '核对失败'); }
    finally { setTrackingSaving(false); changed(); }
  }
  function toggleReviewOnly() {
    setAnomalyOnly(false);
    setSelected(new Set());
    setRows([]);
    setTotal(0);
    setLoading(true);
    setReviewPage(1);
    setReviewOnly(value => !value);
  }

  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<Row[]>([]);
  const [historyError, setHistoryError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pages = Math.max(1, Math.ceil(total / size));
  const pageKeys = rows.map(row => String(row.source_key));
  const allSelected = pageKeys.length > 0 && pageKeys.every(key => selected.has(key));

  function toggleSelected(keys: string[], checked: boolean) {
    const next = new Set(selected);
    for (const key of keys) {
      if (checked) next.add(key); else next.delete(key);
    }
    if (next.size > 500) { toast.error('每次最多选择 500 条订单'); return; }
    setSelected(next);
  }

  async function deleteSelected() {
    if (!selected.size || deleting || !window.confirm(`确定删除已选中的 ${selected.size} 条退换记录吗？此操作不会删除旺店通发货订单或售后订单。`)) return;
    setDeleting(true);
    try {
      const response = await fetch(`${base}/batch-delete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys: [...selected] }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || '删除失败');
      toast.success(`成功删除 ${result.deleted} 条退换记录`);
      setSelected(new Set());
      setCurrentPage(1);
      changed();
    } catch (err) { toast.error(err instanceof Error ? err.message : '删除失败'); }
    finally { setDeleting(false); }
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const query = new URLSearchParams(anomalyOnly ? { anomaly: "1" } : reviewOnly ? { syncFilter: manualReviewFilter } : applied);
    query.set('page', String(currentPage));
    query.set('size', String(size));
    fetch(`${base}?${query}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => { const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.error); return result; })
      .then(result => {
        if (controller.signal.aborted) return;
        const lastPage = Math.max(1, Math.ceil(result.total / size));
        if (anomalyOnly && currentPage > lastPage) setAnomalyPage(lastPage);
        else if (reviewOnly && currentPage > lastPage) setReviewPage(lastPage);
        setRows(result.data);
        setTotal(result.total);
      })
      .catch(err => { if (!controller.signal.aborted) setError(err.message || '加载失败'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [applied, currentPage, refresh, reviewOnly, anomalyOnly, setReviewPage, setAnomalyPage]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`${base}/overview`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error('统计加载失败');
        if (!controller.signal.aborted) {
          setOverview(result.data);
          setOverviewError(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setOverviewError(true);
      });
    return () => controller.abort();
  }, [refresh]);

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
      toast.success(`导入成功：新增 ${d.inserted} 条，更新 ${d.updated} 条，已存在 ${d.unchanged} 条，跳过汇总 ${d.summaryRows} 行，文件重复 ${d.duplicateRows} 行`);
      if(d.sync) toast.success(syncMessage(d.sync));
      if(d.syncError) toast.warning(d.syncError);
      setSelected(new Set()); setCurrentPage(1); changed();
    } catch (err) { toast.error(err instanceof Error ? err.message : '导入失败'); }
    finally { setImporting(false); if (input.current) input.current.value = ''; }
  }

  async function exportFile() {
    setExporting(true);
    try {
      const response = await fetch(`${base}/export?${new URLSearchParams(anomalyOnly ? { anomaly: "1" } : reviewOnly ? { syncFilter: manualReviewFilter } : applied)}`);
      if (!response.ok) throw new Error((await response.json()).error || '导出失败');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = '退换管理.xlsx'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) { toast.error(err instanceof Error ? err.message : '导出失败'); }
    finally { setExporting(false); }
  }

  const filter = (key: keyof ReturnType<typeof initial>, value: string) => setFilters(prev => ({ ...prev, [key]: value }));
  return (
    <div className="p-5 space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-semibold text-gray-900">退换管理</h1><p className="text-sm text-gray-500 mt-1">导入旺店通退换管理原始表格，按退换单号自动新增或更新记录。</p></div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href="/wangdiantong-orders">旺店通订单</Link></Button>
          <input ref={input} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
          <Button onClick={() => input.current?.click()} disabled={importing}>{importing ? <Loader2 className="animate-spin"/> : <Upload/>}{importing ? '正在导入' : '批量导入'}</Button>
          <Button variant="outline" disabled={exporting} onClick={exportFile}><Download/>导出筛选结果</Button>
          <Button variant="outline" onClick={() => setShowHistory(value => !value)}><History/> {showHistory ? '收起导入记录' : '导入记录'}</Button>
        </div>
      </header>
      <section className="rounded-lg border bg-white p-3 flex flex-wrap gap-3 items-center justify-between">
        <div className="flex flex-wrap items-center gap-4 text-sm"><span className="font-medium text-amber-700">🔔 新申请 {notices.unread} 条</span><span>待同步 {notices.pending} 条</span><span>待核对 {notices.review} 条</span><span className="text-xs text-gray-500">仅退货、换货、维修自动建立售后；仅退款不处理。</span></div>
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={acknowledging||!notices.unread} onClick={acknowledge}>全部标记已读</Button><Button size="sm" variant="outline" disabled={syncing||importing||(!notices.pending&&!notices.review)} onClick={retrySync}>{syncing?'同步中…':'重试待同步 / 核对'}</Button></div>
      </section>
      <section aria-label="退换数据概览">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
          <h2 className="font-medium text-gray-900">退换数据概览</h2>
          <span className={overviewError ? 'text-red-700' : 'text-gray-500'}>{overviewError ? '统计暂时无法加载' : '全部退换记录'}</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {overviewCards.map(({ key, label, hint, tone }) => {
            const classes = `rounded-lg border px-4 py-3 ${tone}`;
            const count = !overviewError && overview ? overview[key].toLocaleString() : '—';
            if (key === 'anomalies') return (
              <button key={key} type="button" aria-pressed={anomalyOnly} aria-controls="wdt-return-list"
                className={`${classes} cursor-pointer text-left hover:border-red-500 focus-visible:ring-2 focus-visible:ring-red-500 ${anomalyOnly ? 'ring-2 ring-red-500' : ''}`}
                onClick={toggleAnomalyOnly}>
                <span className="block text-sm font-medium">{label}</span>
                <span className="my-1 block text-2xl font-semibold tabular-nums" aria-live="polite">{count}</span>
                <span className="block text-xs">{anomalyOnly ? '正显示异常订单 · 再点击退出' : hint}</span>
              </button>
            );
            if (key === 'manualReview') return (
              <button key={key} type="button" aria-pressed={reviewOnly} aria-controls="wdt-return-list"
                className={`${classes} cursor-pointer text-left hover:border-amber-500 focus-visible:ring-2 focus-visible:ring-amber-500 ${reviewOnly ? 'ring-2 ring-amber-500' : ''}`}
                onClick={toggleReviewOnly}>
                <span className="block text-sm font-medium">{label}</span>
                <span className="my-1 block text-2xl font-semibold tabular-nums" aria-live="polite">{count}</span>
                <span className="block text-xs">{reviewOnly ? '正显示待核对订单 · 再点击退出' : hint}</span>
              </button>
            );
            return (
              <div key={key} className={classes}>
                <h3 className="text-sm font-medium">{label}</h3>
                <p className="my-1 text-2xl font-semibold tabular-nums">{count}</p>
                <p className="text-xs">{hint}</p>
              </div>
            );
          })}
        </div>
      </section>
      {showHistory && <section className="rounded-lg border bg-white p-4"><h2 className="font-medium mb-3">最近 100 次导入</h2>
        {historyLoading ? <p>加载中…</p> : historyError ? <p className="text-red-600">{historyError}</p> : <div className="overflow-auto max-h-64"><table className="w-full text-sm text-left"><thead><tr>{['导入时间','文件','操作人','新增','更新','已存在','汇总行','重复行'].map(label => <th key={label} className="p-2 bg-gray-50">{label}</th>)}</tr></thead><tbody>{history.map(item => <tr key={String(item.id)} className="border-t">{['created_at','filename','uploaded_by','inserted','updated','unchanged','summary_rows','duplicate_rows'].map(key => <td key={key} className="p-2 whitespace-nowrap">{key === 'created_at' ? new Date(String(item[key])).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) : item[key]}</td>)}</tr>)}</tbody></table>{!history.length && <p className="text-gray-500 p-4">暂无导入记录</p>}</div>}
      </section>}
      {!reviewOnly && !anomalyOnly && <form className="flex flex-wrap items-end gap-3 bg-white border rounded-lg p-4" onSubmit={event => { event.preventDefault(); setSelected(new Set()); setApplied({ ...filters }); setPage(1); }}>
        <label className="text-xs text-gray-600 flex-1 min-w-48">搜索<Input className="mt-1" placeholder="退换单号 / 原始订单 / 物流单号" value={filters.search} onChange={event => filter('search',event.target.value)}/></label>
        <label className="text-xs text-gray-600 w-36">店铺<Input className="mt-1" value={filters.shop} onChange={event => filter('shop',event.target.value)}/></label>
        <label className="text-xs text-gray-600">退换类型<select className="block h-9 rounded-md border px-2 mt-1 bg-white" value={filters.type} onChange={event => filter('type',event.target.value)}>{['','退货','换货','维修','退款','退款不退货'].map(type => <option key={type} value={type}>{type || '全部'}</option>)}</select></label>
        <label className="text-xs text-gray-600">处理状态<select className="block h-9 rounded-md border px-2 mt-1 bg-white" value={filters.status} onChange={event => filter('status',event.target.value)}>{['','部分到货','待结算','待审核','待收货','已取消','已完成'].map(value => <option key={value} value={value}>{value || '全部'}</option>)}</select></label>
        <label className="text-xs text-gray-600">平台状态<Input className="mt-1 w-32" placeholder="全部" value={filters.platformStatus} onChange={event => filter('platformStatus',event.target.value)}/></label>
        <label className="text-xs text-gray-600">退款阶段<select className="block h-9 rounded-md border px-2 mt-1 bg-white" value={filters.stage} onChange={event => filter('stage',event.target.value)}>{['','售中','售后'].map(value => <option key={value} value={value}>{value || '全部'}</option>)}</select></label>
        <label className="text-xs text-gray-600">月份<Input className="mt-1" type="month" value={filters.start && filters.end && filters.start === monthRange(filters.start.slice(0, 7)).start && filters.end === monthRange(filters.start.slice(0, 7)).end ? filters.start.slice(0, 7) : ''} onChange={event => { if (event.target.value) setFilters(previous => ({ ...previous, ...monthRange(event.target.value) })); }}/></label>
        <label className="text-xs text-gray-600">建单开始日期<Input className="mt-1" type="date" value={filters.start} onChange={event => filter('start', event.target.value)}/></label>
        <label className="text-xs text-gray-600">建单结束日期<Input className="mt-1" type="date" value={filters.end} onChange={event => filter('end', event.target.value)}/></label>
        {[['今天',0],['昨天',-1]].map(([label,offset]) => <Button key={label} type="button" variant={applied.start === chinaDate(Number(offset)) && applied.end === chinaDate(Number(offset)) ? 'default' : 'outline'} onClick={() => { const date = chinaDate(Number(offset)); const next={...filters,start:date,end:date};setFilters(next);setApplied(next);setSelected(new Set());setPage(1); }}>{label}</Button>)}
        <label className="text-xs text-gray-600 flex items-center gap-1"><input type="checkbox" checked={filters.notice==='1'} onChange={e=>filter('notice',e.target.checked?'1':'')}/>仅新申请</label><label className="text-xs text-gray-600 flex items-center gap-1"><input type="checkbox" checked={filters.syncFilter==='review'} onChange={e=>filter('syncFilter',e.target.checked?'review':'')}/>仅待同步/核对</label>
        <Button type="submit"><Search/>查询</Button><Button type="button" variant="outline" onClick={() => { setSelected(new Set()); setFilters(initial()); setApplied(initial()); setPage(1); }}>重置</Button>
      </form>}
      {anomalyOnly && (
        <div id="wdt-tracking-view" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          <span><strong>仅显示物流异常订单</strong> · 同单号关联订单集中核对，正常合并退回确认后移出列表</span>
          <Button type="button" size="sm" variant="outline" onClick={toggleAnomalyOnly}>返回原筛选</Button>
        </div>
      )}
      {reviewOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <span><strong>仅显示手工核对订单</strong> · 不限日期或店铺</span>
          <Button type="button" size="sm" variant="outline" onClick={toggleReviewOnly}>返回原筛选</Button>
        </div>
      )}
      <section id="wdt-return-list" aria-busy={loading} className="rounded-lg border bg-white overflow-clip">
        <div className="p-3 border-b text-sm flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-3"><span>{anomalyOnly ? '异常订单' : reviewOnly ? '待核对' : '退换记录'} <strong>{total.toLocaleString()}</strong> 条</span>{selected.size > 0 && <span>已选 {selected.size} 条 <button className="ml-1 text-blue-600" onClick={() => setSelected(new Set())} disabled={deleting}>清空选择</button></span>}{loading && <span className="text-gray-500">加载中…</span>}</div><Button variant="destructive" size="sm" disabled={!selected.size || deleting || loading || importing} onClick={deleteSelected}><Trash2/>批量删除</Button></div>
        {error ? (
          <div className="p-6 text-red-600">{error} <Button variant="outline" onClick={() => setRefresh(value => value + 1)}>重试</Button></div>
        ) : (
          <StickyTableScroll label="左右滚动退换管理表格">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="p-3"><input type="checkbox" aria-label="全选当前页" checked={allSelected} disabled={loading || deleting || !pageKeys.length} onChange={event => toggleSelected(pageKeys, event.target.checked)} /></th>
                  <th className="whitespace-nowrap p-3 font-medium">售后同步</th>
                  {fields.map(([key, label]) => <th key={key} className="whitespace-nowrap p-3 font-medium">{label}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map(row => {
                  const needsDecision = requiresManualDecision(row);
                  const trackingAnomaly = row.tracking_anomaly === true;
                  const status = String(row.sync_status);
                  const canCompleteReview = !needsDecision && manualReviewStatuses.some(value => value === status);
                  const statusColor = status === 'linked' ? 'text-green-700'
                    : status === 'review' || status === 'needs_details' ? 'text-amber-700' : 'text-gray-500';
                  return (
                    <tr key={String(row.source_key)} className={`border-t ${trackingAnomaly ? "bg-red-50/50 hover:bg-red-50" : "hover:bg-gray-50"}`}>
                      <td className="p-3"><input type="checkbox" aria-label={`选择退换单 ${row.return_no}`} checked={selected.has(String(row.source_key))} disabled={loading || deleting} onChange={event => toggleSelected([String(row.source_key)], event.target.checked)} /></td>
                      <td className="min-w-36 max-w-56 p-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {row.notice_pending && <span className="rounded bg-red-100 px-1 text-xs text-red-700">新申请</span>}
                          <span className={statusColor}>{needsDecision ? unshippedReviewLabel : syncLabels[status] || '—'}</span>
                        </div>
                        {row.sync_message && !needsDecision && status !== 'reviewed' && <p className="mt-1 break-words text-xs text-gray-500">{row.sync_message}</p>}
                        {row.manual_sync && <span className="block text-xs text-violet-700">手动同步</span>}
                        <div className="flex flex-wrap gap-x-2 gap-y-1">
                          {(needsDecision || (!row.after_sales_id && status !== 'declined' && status !== 'reviewed')) && (
                            <button type="button" className="text-xs text-blue-600 hover:underline disabled:text-gray-400" disabled={syncing || importing || loading || completingReview}
                              onClick={() => needsDecision ? setDecisionRow(row) : void manualSync(row)}>
                              {needsDecision ? '手动确认' : '手动同步'}
                            </button>
                          )}
                          {canCompleteReview && (
                            <button type="button" className="text-xs text-blue-600 hover:underline disabled:text-gray-400"
                              disabled={loading || syncing || importing || completingReview} onClick={() => setReviewRow(row)}>核对完成</button>
                          )}
                          {row.tracking_fingerprint && <button type="button" className={`text-xs hover:underline ${row.tracking_review === 'normal' ? 'text-green-700' : 'text-red-700'}`} disabled={trackingLoading || loading} onClick={() => void openTrackingReview(row)}>{row.tracking_review === 'normal' ? '已确认合并退回' : row.tracking_review === 'abnormal' ? '已确认异常 · 查看' : '物流异常 · 人工确认'}</button>}
                          {row.after_sales_id && <Link className="text-xs text-blue-600" href={`/after-sales?focusId=${encodeURIComponent(String(row.after_sales_id))}`}>查看售后订单</Link>}
                        </div>
                      </td>
                      {fields.map(([key]) => (
                        <td key={key} className={`p-3 ${key === 'refund_reason' || key === 'note' ? 'min-w-48 max-w-72 break-words' : 'whitespace-nowrap'}`}>
                          {row[key] === '' || row[key] == null ? '—' : row[key]}
                          {key === 'tracking_no' && row.tracking_fingerprint && (
                            <button type="button" disabled={trackingLoading || loading} onClick={() => void openTrackingReview(row)} className={`ml-2 inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${row.tracking_review === "normal" ? "border-green-200 bg-green-100 text-green-800" : "border-red-200 bg-red-100 text-red-800"}`}>{row.tracking_review === "normal" ? "合并退回" : row.tracking_review === "abnormal" ? "确认异常" : "待确认异常"}</button>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!rows.length && !loading && <div className="p-12 text-center text-gray-500">{anomalyOnly ? '没有异常订单。' : reviewOnly ? '没有需要手工核对的订单。' : '暂无退换记录，请批量导入旺店通退换管理文件。'}</div>}
          </StickyTableScroll>
        )}
        <footer className="flex justify-end items-center gap-3 border-t p-3 text-sm"><Button variant="outline" size="sm" disabled={currentPage <= 1 || loading} onClick={() => setCurrentPage(value => value - 1)}>上一页</Button><span>第 {currentPage} / {pages} 页</span><Button variant="outline" size="sm" disabled={currentPage >= pages || loading} onClick={() => setCurrentPage(value => value + 1)}>下一页</Button></footer>
      </section>
      <Dialog open={trackingGroup !== null} onOpenChange={open => { if (!open && !trackingSaving) setTrackingGroup(null); }}>
        <DialogContent className="bg-white sm:max-w-3xl" showCloseButton={!trackingSaving}>
          <DialogHeader>
            <DialogTitle>核对退回物流异常</DialogTitle>
            <DialogDescription>物流单号 {trackingGroup?.trackingNo} · 共 {trackingGroup?.rows.length} 条关联记录。请确认这些订单是否为客户合并退回。</DialogDescription>
          </DialogHeader>
          {trackingGroup?.decision && <p className="text-sm text-gray-600">上次核对：{trackingGroup.decision === 'normal' ? '正常合并退回' : '确认异常'} · {trackingGroup.reviewedBy}</p>}
          <div className="max-h-[45vh] overflow-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50"><tr>{['退换单号','原始订单号','店铺','类型'].map(label => <th key={label} className="p-2 whitespace-nowrap">{label}</th>)}</tr></thead>
              <tbody>{trackingGroup?.rows.map(row => <tr key={String(row.source_key)} className="border-t"><td className="p-2 whitespace-nowrap">{row.return_no}</td><td className="p-2 whitespace-nowrap">{row.order_no}</td><td className="p-2">{row.shop}</td><td className="p-2 whitespace-nowrap">{row.return_type}</td></tr>)}</tbody>
            </table>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={trackingSaving} onClick={() => setTrackingGroup(null)}>取消</Button>
            <Button variant="destructive" disabled={trackingSaving} onClick={() => void submitTrackingReview('abnormal')}>确认异常</Button>
            <Button disabled={trackingSaving} onClick={() => void submitTrackingReview('normal')}>正常合并退回</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={reviewRow !== null} onOpenChange={open => { if (!open && !completingReview) setReviewRow(null); }}>
        <DialogContent className="bg-white" showCloseButton={!completingReview}>
          <DialogHeader>
            <DialogTitle>确认已完成核对？</DialogTitle>
            <DialogDescription>退换单 {reviewRow?.return_no} · {reviewRow?.sync_message || '请确认该订单无需继续核对。'} 核对完成后将移出待核对列表，不会修改或新建售后订单。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={completingReview} onClick={() => setReviewRow(null)}>取消</Button>
            <Button disabled={completingReview} onClick={() => void completeReview()}>{completingReview ? '保存中…' : '确认完成'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={decisionRow !== null} onOpenChange={open => { if (!open && !syncing) setDecisionRow(null); }}>
        <DialogContent className="bg-white" showCloseButton={!syncing}>
          <DialogHeader>
            <DialogTitle>是否同步售后单？</DialogTitle>
            <DialogDescription>订单 {decisionRow?.order_no} 疑似未发出仅退款，请核实后选择。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={syncing} onClick={() => { if (decisionRow) void manualSync(decisionRow, 'decline'); }}>否</Button>
            <Button disabled={syncing} onClick={() => { if (decisionRow) void manualSync(decisionRow, 'sync'); }}>是</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
