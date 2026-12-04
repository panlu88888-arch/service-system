"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback, useRef, Fragment, Suspense } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Statistics } from "@/types";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Trash2, Edit2, ChevronLeft, ChevronRight, Upload, Download, Plus, Columns, ChevronDown } from "lucide-react";
import { ShippingItemsTable } from "@/app/components/ShippingItemsTable";
import type { ShippingOrderLine } from "@/lib/after-sales-shipping";
import AddOrderDialog from "@/app/components/AddOrderDialog";
import EditOrderDialog from "@/app/components/EditOrderDialog";
import { CopyableCell } from "@/components/ui/copyable-cell";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";

// 默认每页条数
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

interface Order {
  id: string;
  date: string;
  platform: string;
  sourceShop: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  afterSalesType: string;
  afterSalesReason: string;
  returnLogisticsNo: string;
  specialNote: string;
  model: string;
  defective: string;
  deliveryTime: string;
  recorder: string;
  customerServiceNote: string;
  createdAt: string;
  updatedAt: string;
  shippingItems: ShippingOrderLine[];
}

export default function AfterSalesPage() {
  return <Suspense fallback={<div className="p-4">正在加载售后订单…</div>}><AfterSalesContent /></Suspense>;
}
function AfterSalesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryFocusId = searchParams.get("focusId") || "";
  const [savedFocusId, setSavedFocusId] = usePageState("after-sales:focus", "");
  const focusId = queryFocusId || savedFocusId;
  useEffect(() => { if (queryFocusId) setSavedFocusId(queryFocusId); }, [queryFocusId, setSavedFocusId]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalRows, setTotalRows] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refreshOrders = () => setRefreshVersion((version) => version + 1);
  const [statistics, setStatistics] = useState<Statistics>({
    totalOrders: 0,
    exchange: 0,
    repair: 0,
    returnCount: 0,
    returnOrderCount: 0,
  });
  const [filters, setFilters] = usePageState<Record<string, string>>("after-sales/page.tsx:filters", {});
  const [searchInput, setSearchInput] = usePageState("after-sales/page.tsx:searchInput", "");
  const [currentPage, setCurrentPage] = usePageState("after-sales/page.tsx:currentPage", 1);
  const [pageSize, setPageSize] = usePageState("after-sales/page.tsx:pageSize", DEFAULT_PAGE_SIZE);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [expandedOrders, setExpandedOrders] = usePageState<Set<string>>("after-sales/page.tsx:expandedOrders", new Set());
  const [addOrderOpen, setAddOrderOpen] = useState(false);
  const [addOrderDefaultData, setAddOrderDefaultData] = useState<Record<string, string>>({});
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [importing, setImporting] = useState(false);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importProgress = useRef({ current: 0, total: 1 });

  // 自定义列状态
  const ALL_COLUMNS = [
    { key: "date", label: "登记日期" },
    { key: "source", label: "来源" },
    { key: "platform", label: "平台" },
    { key: "orderNo", label: "订单编号" },
    { key: "customerName", label: "客户姓名" },
    { key: "phone", label: "电话" },
    { key: "address", label: "地址" },
    { key: "price", label: "订单金额" },
    { key: "afterSalesType", label: "售后类型" },
    { key: "afterSalesReason", label: "售后原因" },
    { key: "specialNote", label: "备注" },
    { key: "returnLogisticsNo", label: "退回物流" },
    { key: "model", label: "型号" },
    { key: "defective", label: "副品" },
    { key: "customerServiceNote", label: "客服备注" },
    { key: "recorder", label: "录入员" },
  ];

  const [visibleColumns, setVisibleColumns] = usePageState<Set<string>>("after-sales/page.tsx:visibleColumns", () => {
    return new Set(ALL_COLUMNS.map((col) => col.key));
  });
  const [columnSelectorOpen, setColumnSelectorOpen] = useState(false);

  const toggleColumn = (key: string) => {
    setVisibleColumns((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(key)) {
        if (newSet.size > 1) newSet.delete(key);
      } else {
        newSet.add(key);
      }
      return newSet;
    });
  };

  const showAllColumns = () => {
    setVisibleColumns(new Set(ALL_COLUMNS.map((col) => col.key)));
  };

  // 数据库字段映射到前端字段
  const mapDbToFrontend = (record: Record<string, unknown>): Order => ({
    id: String(record.id || ""),
    shippingItems: Array.isArray(record.shipping_items) ? record.shipping_items as ShippingOrderLine[] : [],
    date: String(record.date || ""),
    platform: String(record.platform || ""),
    sourceShop: String(record.shipping_source_shop || ""),
    orderNo: String(record.order_no || ""),
    customerName: String(record.customer_name || ""),
    phone: String(record.phone || ""),
    address: String(record.address || ""),
    price: String(record.price || ""),
    afterSalesType: String(record.after_sales_type || ""),
    afterSalesReason: String(record.after_sales_reason || ""),
    returnLogisticsNo: String(record.return_logistics_no || ""),
    specialNote: String(record.special_note || ""),
    model: String(record.model || ""),
    defective: String(record.defective || ""),
    deliveryTime: String(record.delivery_time || ""),
    recorder: String(record.recorder || ""),
    customerServiceNote: String(record.customer_service_note || ""),
    createdAt: String(record.created_at || ""),
    updatedAt: String(record.updated_at || ""),
  });

  const fetchOrders = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setLoading(true);
    setLoadError(null);
    const params = new URLSearchParams({ page: String(currentPage), pageSize: String(pageSize) });
    if (focusId) { params.set("focusId", focusId); params.set("page", "1"); } else {
    if (filters.search) params.set("search", filters.search);
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.afterSalesType) params.set("afterSalesType", filters.afterSalesType);
    if (filters.recorder) params.set("recorder", filters.recorder);
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);
    }

    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(`/api/after-sales?${params.toString()}`, { signal: controller.signal, cache: "no-store" });
      if (requestRef.current !== controller) return;
      if (res.status === 401) throw new Error("登录已失效，请重新登录后再试");
      if (res.status === 403) throw new Error("当前账号没有查看售后订单的权限");
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.data) || !Number.isSafeInteger(data.total)) {
        throw new Error("订单加载失败，请重试");
      }
      if (requestRef.current !== controller || controller.signal.aborted) return;
      setOrders(data.data.map(mapDbToFrontend));
      setTotalRows(data.total);
      setStatistics(data.statistics);
      const lastPage = Math.max(1, Math.ceil(data.total / pageSize));
      if (!focusId && currentPage > lastPage) setCurrentPage(lastPage);
    } catch (error) {
      if (requestRef.current === controller) {
        setLoadError(controller.signal.aborted ? "订单加载超时，请重试" :
          error instanceof Error && /^(登录|当前账号|订单)/.test(error.message) ? error.message : "订单加载失败，请重试");
      }
    } finally {
      window.clearTimeout(timeout);
      if (requestRef.current === controller) setLoading(false);
    }
  }, [currentPage, filters, pageSize, focusId]);

  useEffect(() => {
    void fetchOrders();
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [fetchOrders, refreshVersion]);

  const handleSearch = () => {
    if (focusId) { setSavedFocusId(""); router.replace("/after-sales"); }
    setFilters((prev) => ({ ...prev, search: searchInput }));
    setCurrentPage(1);
  };

  // 分页大小改变时重置到第一页
  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    setCurrentPage(1);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条订单吗？")) return;
    await fetch(`/api/after-sales/${id}`, { method: "DELETE" });
    refreshOrders();
  };

  const handleBatchDelete = async () => {
    if (selectedRows.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedRows.size} 条订单吗？`)) return;
    
    setBatchDeleting(true);
    try {
      const ids = Array.from(selectedRows);
      const res = await fetch("/api/after-sales/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      
      if (data.success) {
        setSelectedRows(new Set());
        refreshOrders();
      } else {
        alert(data.error || "删除失败");
      }
    } finally {
      setBatchDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch("/api/after-sales/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderIds: selectedRows.size > 0 ? Array.from(selectedRows) : [],
        }),
      });
      const result = await res.json();
      
      if (result.success && result.data) {
        // Convert base64 to blob and download
        const binaryString = atob(result.data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = result.filename || `售后订单_${new Date().toISOString().split("T")[0]}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        alert(result.error || "导出失败");
      }
    } catch (error) {
      console.error("Export error:", error);
      alert("导出失败，请重试");
    }
  };

  const handleSelectAll = () => {
    if (selectedRows.size === paginatedOrders.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(paginatedOrders.map((o) => o.id)));
    }
  };

  const handleSelectRow = (id: string) => {
    const newSet = new Set(selectedRows);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSelectedRows(newSet);
  };
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 检查文件大小
    if (file.size > 10 * 1024 * 1024) {
      alert("文件大小不能超过10MB");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setImporting(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/after-sales/import", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (data.success) {
        alert(data.message || `成功导入 ${data.imported} 条订单`);
        refreshOrders();
      } else {
        alert(data.error || "导入失败");
      }
    } catch (error) {
      alert("导入失败，请检查文件格式");
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const paginatedOrders = loading || loadError ? [] : orders;
  const totalPages = Math.max(1, Math.ceil((totalRows ?? 0) / pageSize));

  return (
    <div className="bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-orange-400" fill="currentColor" viewBox="0 0 20 20">
              <path d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 0v12h8V4H6z" />
            </svg>
            <h1 className="text-lg font-semibold">售后订单</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => setAddOrderOpen(true)}
            >
              <Plus className="w-4 h-4 mr-1" />
              新增售后订单
            </Button>
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              {importing ? (
                <span>导入中 {Math.round(importProgress.current.current / importProgress.current.total * 100)}%</span>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-1" />
                  批量导入
                </>
              )}
            </Button>
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={handleExport}
            >
              <Download className="w-4 h-4 mr-1" />
              导出
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleImport}
            />
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="bg-blue-600 text-white px-5 py-3">
        <div className="flex gap-8 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-white/80">总订单:</span>
            <span className="text-white font-bold text-lg">{totalRows === null ? "—" : (statistics.totalOrders)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-white/80">退货:</span>
            <span className="text-white font-bold text-lg">{totalRows === null ? "—" : (statistics.returnOrderCount || 0)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-white/80">换货:</span>
            <span className="text-white font-bold text-lg">{totalRows === null ? "—" : (statistics.exchange)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-white/80">维修:</span>
            <span className="text-white font-bold text-lg">{totalRows === null ? "—" : (statistics.repair)}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-white/80">召回:</span>
            <span className="text-white font-bold text-lg">{totalRows === null ? "—" : (statistics.returnCount || 0)}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white/80 backdrop-blur-xl border-b border-gray-200/50 px-4 py-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="搜索..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="pl-8 border-gray-300 h-8 text-sm"
              />
            </div>
            <Button onClick={handleSearch} variant="outline" size="sm" className="border-gray-300 h-8">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
              </svg>
            </Button>
            <Popover open={columnSelectorOpen} onOpenChange={setColumnSelectorOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 text-xs">
                  <Columns className="w-4 h-4 mr-1" /> 列
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-4" align="start">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-medium">选择显示列</h3>
                    <Button variant="ghost" size="sm" onClick={showAllColumns} className="text-xs h-6">
                      显示全部
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {ALL_COLUMNS.map((col) => (
                      <label
                        key={col.key}
                        className="flex items-center gap-2 text-sm cursor-pointer hover:bg-gray-50 px-2 py-1 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={visibleColumns.has(col.key)}
                          onChange={() => toggleColumn(col.key)}
                          className="rounded"
                        />
                        <span className="truncate">{col.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            <select
              value={filters.platform || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, platform: e.target.value }));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-2 py-1 text-sm h-8"
            >
              <option value="">平台</option>
              <option value="天猫">天猫</option>
              <option value="京东POP">京东POP</option>
              <option value="京东自营">京东自营</option>
              <option value="抖音">抖音</option>
              <option value="抖音企业店">抖音企业店</option>
              <option value="拼多多视感店">拼多多视感店</option>
              <option value="拼多多旗舰店">拼多多旗舰店</option>
              <option value="小红书">小红书</option>
              <option value="快手">快手</option>
              <option value="得物格势">得物格势</option>
              <option value="得物视感">得物视感</option>
              <option value="B站">B站</option>
              <option value="视频号格势店">视频号格势店</option>
              <option value="视频号视感店">视频号视感店</option>
              <option value="闲鱼">闲鱼</option>
              <option value="荣耀">荣耀</option>
              <option value="有品">有品</option>
              <option value="微信商店">微信商店</option>
            </select>
            <select
              value={filters.afterSalesType || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, afterSalesType: e.target.value }));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">全部售后类型</option>
              <option value="退款">退款</option>
              <option value="换货">换货</option>
              <option value="维修">维修</option>
              <option value="召回">召回</option>
            </select>
            <input
              type="date"
              value={filters.startDate || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, startDate: e.target.value }));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              value={filters.endDate || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, endDate: e.target.value }));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            />
            <Button
              variant="ghost"
              onClick={() => {
                if (focusId) { setSavedFocusId(""); router.replace("/after-sales"); }
                setFilters({});
                setSearchInput("");
                setCurrentPage(1);
              }}
              className="text-gray-500 hover:text-gray-700"
            >
              清除筛选
            </Button>
            {selectedRows.size > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBatchDelete}
                disabled={batchDeleting}
                className="text-red-600 hover:text-red-700 hover:bg-red-50 ml-2"
              >
                <Trash2 className="w-4 h-4 mr-1" />
                {batchDeleting ? "删除中..." : `批量删除(${selectedRows.size})`}
              </Button>
            )}
          </div>
        </div>
      </div>

      {focusId && <div role="status" className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-amber-900">
        <div className="font-medium">{loading ? "正在定位关联售后订单…" : orders.some(order => order.id === focusId) ? `已定位售后订单 ${orders.find(order => order.id === focusId)?.orderNo || ""}` : "未找到关联售后订单，请核对记录"}</div>
        <Button variant="outline" size="sm" onClick={() => { setSavedFocusId(""); router.replace("/after-sales"); setCurrentPage(1); }}>返回全部订单</Button>
      </div>}
      {/* Table */}
      <div className="p-4">
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={paginatedOrders.length > 0 && selectedRows.size === paginatedOrders.length}
                    onChange={handleSelectAll}
                    className="rounded"
                  />
                </TableHead>
                {visibleColumns.has("date") && <TableHead>登记日期</TableHead>}
                {visibleColumns.has("source") && <TableHead>来源</TableHead>}
                {visibleColumns.has("platform") && <TableHead>平台</TableHead>}
                {visibleColumns.has("orderNo") && <TableHead>订单编号</TableHead>}
                {visibleColumns.has("customerName") && <TableHead>姓名</TableHead>}
                {visibleColumns.has("phone") && <TableHead>电话</TableHead>}
                {visibleColumns.has("address") && <TableHead>地址</TableHead>}
                {visibleColumns.has("price") && <TableHead>订单金额</TableHead>}
                {visibleColumns.has("afterSalesType") && <TableHead>售后类型</TableHead>}
                {visibleColumns.has("afterSalesReason") && <TableHead>售后原因</TableHead>}
                {visibleColumns.has("specialNote") && <TableHead>备注</TableHead>}
                {visibleColumns.has("returnLogisticsNo") && <TableHead>退回物流</TableHead>}
                {visibleColumns.has("model") && <TableHead>型号</TableHead>}
                {visibleColumns.has("defective") && <TableHead>副品</TableHead>}
                {visibleColumns.has("customerServiceNote") && <TableHead>客服备注</TableHead>}
                {visibleColumns.has("recorder") && <TableHead>录入员</TableHead>}
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={visibleColumns.size + 2} className="text-center py-8 text-gray-500">
                    {loading ? <span role="status">正在加载订单…</span> : loadError ? (
                      <div role="alert" className="flex items-center justify-center gap-3">
                        <span>{loadError}</span>
                        <Button variant="outline" size="sm" onClick={refreshOrders}>重试</Button>
                      </div>
                    ) : "暂无数据"}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedOrders.map((order, index) => (
                  <Fragment key={order.id}>
                  <TableRow className={order.id === focusId ? "bg-amber-100 hover:bg-amber-200 border-l-4 border-amber-500" : index % 2 === 1 ? "bg-gray-50/50" : ""}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedRows.has(order.id)}
                        onChange={() => handleSelectRow(order.id)}
                        className="rounded"
                      />
                    </TableCell>
                                        {visibleColumns.has("date") && <TableCell>{order.date}</TableCell>}
                    {visibleColumns.has("source") && <TableCell className="whitespace-nowrap"><span className={`rounded px-1.5 py-0.5 text-xs ${order.recorder === "旺店通自动导入" ? "bg-blue-100 text-blue-700" : order.recorder === "旺店通手动同步" ? "bg-violet-100 text-violet-700" : "bg-gray-100 text-gray-600"}`}>{order.recorder === "旺店通自动导入" ? "自动同步" : order.recorder === "旺店通手动同步" ? "手动同步" : "手动录入"}</span></TableCell>}
                    {visibleColumns.has("platform") && <TableCell>{order.platform || order.sourceShop || "—"}</TableCell>}
                    {visibleColumns.has("orderNo") && <TableCell className="font-mono text-sm whitespace-nowrap"><div className="flex items-center gap-1">{order.shippingItems.length > 0 && <button type="button" aria-label={`${expandedOrders.has(order.id) ? "收起" : "展开"}商品明细`} aria-expanded={expandedOrders.has(order.id)} className="rounded p-1 hover:bg-gray-200 text-blue-600" onClick={() => setExpandedOrders(previous => { const next = new Set(previous); if (next.has(order.id)) next.delete(order.id); else next.add(order.id); return next; })}>{expandedOrders.has(order.id) ? <ChevronDown className="w-4 h-4"/> : <ChevronRight className="w-4 h-4"/>}</button>}{order.id === focusId && <span className="rounded bg-amber-500 px-1.5 py-0.5 text-xs font-medium text-white">已定位</span>}<CopyableCell value={order.orderNo} maxLength={999} />{order.shippingItems.length > 0 && <span className="text-xs font-sans text-blue-600">{order.shippingItems.length}项</span>}</div></TableCell>}
                    {visibleColumns.has("customerName") && <TableCell><CopyableCell value={order.customerName} /></TableCell>}
                    {visibleColumns.has("phone") && <TableCell><CopyableCell value={order.phone} /></TableCell>}
                    {visibleColumns.has("address") && <TableCell className="max-w-[120px] truncate"><CopyableCell value={order.address} /></TableCell>}
                    {visibleColumns.has("price") && <TableCell>{order.price}</TableCell>}
                    {visibleColumns.has("afterSalesType") && <TableCell>
                      {order.afterSalesType && (
                        <span
                          className={`px-2 py-1 rounded text-xs ${
                            order.afterSalesType === "退款"
                              ? "bg-red-100 text-red-700"
                              : order.afterSalesType === "换货"
                              ? "bg-blue-100 text-blue-700"
                              : order.afterSalesType === "召回"
                              ? "bg-orange-100 text-orange-700"
                              : "bg-green-100 text-green-700"
                          }`}
                        >
                          {order.afterSalesType}
                        </span>
                      )}
                    </TableCell>}
                    {visibleColumns.has("afterSalesReason") && <TableCell className="max-w-[150px] truncate">{order.afterSalesReason}</TableCell>}
                    {visibleColumns.has("specialNote") && (
                      <TableCell className="max-w-[150px]">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="truncate block cursor-default">{order.specialNote}</span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="max-w-xs">{order.specialNote}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                    )}
                    {visibleColumns.has("returnLogisticsNo") && <TableCell className="font-mono text-sm"><CopyableCell value={order.returnLogisticsNo} /></TableCell>}
                    {visibleColumns.has("model") && <TableCell>{order.model}</TableCell>}
                    {visibleColumns.has("defective") && <TableCell>
                      {order.defective ? (
                        <span className="px-2 py-1 rounded text-xs bg-orange-100 text-orange-700">{order.defective}</span>
                      ) : (
                        <span className="text-gray-400">-</span>
                      )}
                    </TableCell>}
                    {visibleColumns.has("customerServiceNote") && (
                      <TableCell className="max-w-[150px]">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="truncate block cursor-default">{order.customerServiceNote}</span>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="max-w-xs">{order.customerServiceNote}</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </TableCell>
                    )}
                    {visibleColumns.has("recorder") && <TableCell>{order.recorder}</TableCell>}
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setEditOrder(order)}
                          className="p-1 hover:bg-gray-200 rounded"
                        >
                          <Edit2 className="w-4 h-4 text-gray-600" />
                        </button>
                        <button
                          onClick={() => handleDelete(order.id)}
                          className="p-1 hover:bg-red-100 rounded"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                  {expandedOrders.has(order.id) && order.shippingItems.length > 0 && <TableRow className="bg-blue-50/40"><TableCell colSpan={visibleColumns.size + 2} className="px-6 py-3"><div className="max-w-full"><p className="text-sm font-medium text-gray-700">旺店通商品明细（{order.shippingItems.length} 项）</p><ShippingItemsTable items={order.shippingItems} /></div></TableCell></TableRow>}
                  </Fragment>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4 flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-600">
              {totalRows === null ? "—" : `共 ${totalRows} 条记录`}
            </span>
            <select
              value={pageSize}
              onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              className="border border-gray-300 rounded px-2 py-1 text-sm"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}条/页
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">
              第 {currentPage}/{totalPages} 页
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
              上一页
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                return (
                  <Button
                    key={pageNum}
                    variant={currentPage === pageNum ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(pageNum)}
                    className={currentPage === pageNum ? "bg-blue-600" : ""}
                  >
                    {pageNum}
                  </Button>
                );
              })}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={loading || currentPage >= totalPages}
            >
              下一页
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <AddOrderDialog
        open={addOrderOpen}
        onOpenChange={setAddOrderOpen}
        onSuccess={() => {
          refreshOrders();
          setAddOrderOpen(false);
        }}
      />
      <EditOrderDialog
        order={editOrder}
        onOpenChange={(open) => !open && setEditOrder(null)}
        onSuccess={async () => {
          refreshOrders();
          setEditOrder(null);
        }}
      />
    </div>
  );
}
