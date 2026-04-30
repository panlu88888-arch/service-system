"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Search, Trash2, Edit2, ChevronLeft, ChevronRight, Plus, Download, Upload, ArrowDownFromLine, Sparkles, TableIcon, BarChart3, ScanLine, Clipboard, X, Image as ImageIcon } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImportFromAfterSalesDialog } from "@/components/ui/import-from-after-sales-dialog";
import { CopyableCell } from "@/components/ui/copyable-cell";
import { ReasonSelect } from "@/components/ui/reason-select";
import { useConfig } from "@/contexts/config-context";
import { AfterSalesOrder } from "@/types";

// 默认每页条数
const DEFAULT_PAGE_SIZE = 20;
const PAGE_SIZE_OPTIONS = [20, 50, 100];

// 时间工具函数
const getDateRange = (type: string) => {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  const formatDate = (d: Date) => d.toISOString().split("T")[0];
  
  switch (type) {
    case "today":
      return { startDate: formatDate(today), endDate: formatDate(today) };
    case "yesterday":
      return { startDate: formatDate(yesterday), endDate: formatDate(yesterday) };
    case "week":
      const weekStart = new Date(today);
      weekStart.setDate(weekStart.getDate() - 7);
      return { startDate: formatDate(weekStart), endDate: formatDate(today) };
    case "month":
      const monthStart = new Date(today);
      monthStart.setDate(monthStart.getDate() - 30);
      return { startDate: formatDate(monthStart), endDate: formatDate(today) };
    case "thisMonth":
      const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startDate: formatDate(thisMonthStart), endDate: formatDate(today) };
    case "lastMonth":
      const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
      return { startDate: formatDate(lastMonthStart), endDate: formatDate(lastMonthEnd) };
    default:
      return { startDate: "", endDate: "" };
  }
};

interface ReplaceOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  refundAmount: string;
  model: string;
  defective: string;
  afterSalesType: string; // 换货、补寄、维修、赠送
  afterSalesReason: string;
  deliveryNo: string; // 寄出快递单号
  deliveryDate: string; // 出库日期
  specialNote: string;
  recorder: string;
  createdAt: string;
}

export default function ReplacePage() {
  const { config } = useConfig();
  const [orders, setOrders] = useState<ReplaceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<ReplaceOrder | null>(null);
  const [importing, setImporting] = useState(false);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importData, setImportData] = useState<Record<string, string> | null>(null);
  const [activeTab, setActiveTab] = useState("orders");
  const [activePlatformTab, setActivePlatformTab] = useState("all");
  const [timeRange, setTimeRange] = useState("today");
  const [showDatePickers, setShowDatePickers] = useState(false);
  const [smartInputOpen, setSmartInputOpen] = useState(false);
  const [smartInputText, setSmartInputText] = useState("");
  const [smartInputImage, setSmartInputImage] = useState("");
  const [smartInputLoading, setSmartInputLoading] = useState(false);
  const [smartInputLocalImage, setSmartInputLocalImage] = useState("");
  const smartInputFileRef = useRef<HTMLInputElement>(null);
  const smartInputPasteRef = useRef<HTMLDivElement>(null);
  const [smartInputDragging, setSmartInputDragging] = useState(false);

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  // 初始化时不清除时间筛选，保持"全部"状态
  useEffect(() => {
    // 不设置默认时间范围，显示全部数据
  }, []);

  // 批量导入
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("文件大小不能超过10MB");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setImporting(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/replace/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        // 导入成功后清除时间筛选，显示全部数据
        setFilters({});
        setTimeRange("");
        alert(data.message || `成功导入 ${data.imported} 条订单`);
        fetchOrders();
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

  // 时间范围切换
  const handleTimeRangeChange = (range: string) => {
    setTimeRange(range);
    if (range === "custom") {
      setShowDatePickers(true);
    } else {
      setShowDatePickers(false);
      const { startDate, endDate } = getDateRange(range);
      setFilters((prev) => ({ ...prev, startDate, endDate }));
    }
  };

  // 统计每个平台的订单数量
  const platformStats = useMemo(() => {
    const stats: Record<string, number> = {};
    orders.forEach((order) => {
      const platform = order.platform || "未知";
      stats[platform] = (stats[platform] || 0) + 1;
    });
    return Object.entries(stats)
      .map(([platform, count]) => ({ platform, count }))
      .sort((a, b) => b.count - a.count);
  }, [orders]);

  // 根据选中平台过滤订单
  const filteredOrders = useMemo(() => {
    if (activePlatformTab === "all") {
      return orders;
    }
    return orders.filter(order => order.platform === activePlatformTab);
  }, [orders, activePlatformTab]);

  // 切换平台时重置页码
  useEffect(() => {
    setCurrentPage(1);
  }, [activePlatformTab]);

  // 从售后订单导入
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleImportFromAfterSales = (afterSalesOrder: any) => {
    // 提取价格数字（去除 ¥ 符号）
    const extractPrice = (priceStr: string | null | undefined): string => {
      if (!priceStr) return "";
      const match = priceStr.toString().match(/[\d.]+/);
      return match ? match[0] : "";
    };

    // 构建导入数据
    const importDataObj: Record<string, string> = {
      date: afterSalesOrder.date || "",
      platform: afterSalesOrder.platform || "",
      orderNo: afterSalesOrder.orderNo || "",
      customerName: afterSalesOrder.customerName || "",
      phone: afterSalesOrder.phone || "",
      address: afterSalesOrder.address || "",
      price: extractPrice(afterSalesOrder.price),
      model: afterSalesOrder.model || "",
      afterSalesReason: afterSalesOrder.afterSalesReason || "",
      specialNote: afterSalesOrder.specialNote || "",
      afterSalesType: "换货",
      deliveryNo: "",
      deliveryDate: "",
      refundAmount: "",
      defective: "",
      recorder: afterSalesOrder.recorder || "",
    };
    setImportData(importDataObj);
    setImportDialogOpen(false);
    setAddDialogOpen(true);
  };

  // 数据库字段映射到前端字段
  const mapDbToFrontend = (record: Record<string, unknown>): ReplaceOrder => ({
    id: String(record.id || ""),
    date: String(record.date || ""),
    platform: String(record.platform || ""),
    orderNo: String(record.order_no || ""),
    customerName: String(record.customer_name || ""),
    phone: String(record.phone || ""),
    address: String(record.address || ""),
    price: String(record.price || ""),
    refundAmount: "",
    model: String(record.model || ""),
    defective: "",
    afterSalesType: String(record.replace_status || ""),
    afterSalesReason: String(record.replace_reason || ""),
    deliveryNo: String(record.new_logistics_no || ""),
    deliveryDate: "",
    specialNote: String(record.special_note || ""),
    recorder: String(record.recorder || ""),
    createdAt: String(record.created_at || ""),
  });

  // 智能识别 - 处理图片文件
  const handleSmartInputImageFile = async (file: File) => {
    setSmartInputLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const result = await res.json();
      if (result.success) {
        const fullUrl = `${window.location.origin}${result.url}`;
        setSmartInputImage(fullUrl);
        setSmartInputLocalImage(fullUrl);
      }
    } catch (error) {
      console.error("Upload failed:", error);
    }
    setSmartInputLoading(false);
  };

  // 智能识别 - 粘贴事件
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!smartInputOpen) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) await handleSmartInputImageFile(file);
          return;
        }
      }
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [smartInputOpen]);

  // 智能识别 - 拖拽事件
  const handleSmartInputDragOver = (e: React.DragEvent) => { e.preventDefault(); setSmartInputDragging(true); };
  const handleSmartInputDragLeave = () => setSmartInputDragging(false);
  const handleSmartInputDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setSmartInputDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith("image/")) await handleSmartInputImageFile(file);
  };

  // 智能识别处理
  const handleSmartInput = async () => {
    if (!smartInputText.trim() && !smartInputImage.trim()) {
      alert("请输入订单文本或上传图片");
      return;
    }
    setSmartInputLoading(true);
    try {
      const res = await fetch("/api/smart-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: smartInputText || null, imageUrl: smartInputImage || null }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setImportData(data.data);
        setImportDialogOpen(false);
        setAddDialogOpen(true);
        setSmartInputText("");
        setSmartInputImage("");
        setSmartInputLocalImage("");
        setSmartInputOpen(false);
      } else {
        alert(data.error || "识别失败");
      }
    } catch (error) {
      console.error("识别失败:", error);
      alert("识别失败，请重试");
    }
    setSmartInputLoading(false);
  };

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.afterSalesType) params.set("afterSalesType", filters.afterSalesType);
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);

    const res = await fetch(`/api/replace?${params.toString()}`);
    const data = await res.json();
    // 将数据库字段名映射到前端字段名
    setOrders(Array.isArray(data.data) ? data.data.map(mapDbToFrontend) : []);
    setLoading(false);
  }, [filters]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, search: searchInput }));
    setCurrentPage(1);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条订单吗？")) return;
    await fetch(`/api/replace/${id}`, { method: "DELETE" });
    fetchOrders();
  };

  const handleBatchDelete = async () => {
    if (selectedRows.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedRows.size} 条订单吗？`)) return;
    
    setBatchDeleting(true);
    try {
      const ids = Array.from(selectedRows);
      const res = await fetch("/api/replace/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      
      if (data.success) {
        setSelectedRows(new Set());
        setOrders([]);
        await fetchOrders();
      } else {
        alert(data.error || "删除失败");
      }
    } finally {
      setBatchDeleting(false);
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
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedRows(newSet);
  };

  const handleExport = () => {
    const headers = ["日期", "平台", "订单编号", "姓名", "电话", "地址", "型号", "售后类型", "售后原因", "寄出快递单号", "出库日期", "特殊备注", "录入员"];
    const rows = orders.map(order => [
      order.date,
      order.platform,
      order.orderNo,
      order.customerName,
      order.phone,
      order.address,
      order.model,
      order.afterSalesType,
      order.afterSalesReason,
      order.deliveryNo,
      order.deliveryDate,
      order.specialNote,
      order.recorder,
    ]);

    const csvContent = [headers.join(","), ...rows.map(row => row.map(cell => `"${cell || ""}"`).join(","))].join("\n");
    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `补寄换货订单_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  // 统计数据
  const stats = {
    total: orders.length,
    exchange: orders.filter(o => o.afterSalesType === "换货").length,
    replace: orders.filter(o => o.afterSalesType === "补寄").length,
    repair: orders.filter(o => o.afterSalesType === "维修").length,
    gift: orders.filter(o => o.afterSalesType === "赠送").length,
  };

  // 计算分页
  const paginatedOrders = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  // 切换页码时滚动到顶部
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage]);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-6 h-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <h1 className="text-xl font-semibold">补寄换货订单管理</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => fileInputRef.current?.click()}
              disabled={importing}
            >
              {importing ? "导入中..." : <><Upload className="w-4 h-4 mr-1" /> 批量导入</>}
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleImport}
            />
            <Button
              variant="outline"
              className="bg-white text-[#1E3A5F] border-white hover:bg-gray-100"
              onClick={handleExport}
            >
              <Download className="w-4 h-4 mr-1" /> 导出
            </Button>
            <Button
              variant="outline"
              className="bg-white text-[#1E3A5F] border-white hover:bg-gray-100"
              onClick={() => setImportDialogOpen(true)}
            >
              <ArrowDownFromLine className="w-4 h-4 mr-1" /> 从售后导入
            </Button>
            <Button
              variant="outline"
              className="bg-white text-[#1E3A5F] border-white hover:bg-gray-100"
              onClick={() => {
                setImportData(null);
                setSmartInputOpen(true);
              }}
            >
              <Sparkles className="w-4 h-4 mr-1" /> 智能录入
            </Button>
            {smartInputOpen ? (
              <div className="flex items-center gap-2 bg-blue-50 rounded px-3 py-1">
                <Input
                  value={smartInputText}
                  onChange={(e) => setSmartInputText(e.target.value)}
                  placeholder="粘贴订单文本..."
                  className="w-48 h-8"
                />
                <Button size="sm" onClick={handleSmartInput} disabled={smartInputLoading}>
                  {smartInputLoading ? "识别中..." : "识别"}
                </Button>
                <button onClick={() => setSmartInputOpen(false)} className="text-gray-500 hover:text-gray-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Button
                variant="outline"
                className="bg-white text-blue-600 border-blue-300 hover:bg-blue-50"
                onClick={() => setSmartInputOpen(true)}
              >
                <ScanLine className="w-4 h-4 mr-1" /> 智能识别
              </Button>
            )}
            <Button
              variant="outline"
              className="bg-white text-[#1E3A5F] border-white hover:bg-gray-100"
              onClick={() => setAddDialogOpen(true)}
            >
              <Plus className="w-4 h-4 mr-1" /> 新增订单
            </Button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex gap-8">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">总订单:</span>
            <span className="text-[#1E3A5F] font-semibold text-lg">{stats.total}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">换货:</span>
            <span className="text-blue-500 font-semibold text-lg">{stats.exchange}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">补寄:</span>
            <span className="text-green-500 font-semibold text-lg">{stats.replace}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">维修:</span>
            <span className="text-orange-500 font-semibold text-lg">{stats.repair}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">赠送:</span>
            <span className="text-purple-500 font-semibold text-lg">{stats.gift}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="搜索订单号、手机号、退回物流单号..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                className="pl-10 border-gray-300"
              />
            </div>
            <Button onClick={handleSearch} variant="outline" className="border-gray-300">
              搜索
            </Button>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-sm text-gray-600">时间范围:</span>
            <div className="flex gap-1">
              <Button
                variant={timeRange === "today" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("today")}
                className={timeRange === "today" ? "bg-blue-500" : ""}
              >
                今日
              </Button>
              <Button
                variant={timeRange === "yesterday" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("yesterday")}
                className={timeRange === "yesterday" ? "bg-blue-500" : ""}
              >
                昨天
              </Button>
              <Button
                variant={timeRange === "week" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("week")}
                className={timeRange === "week" ? "bg-blue-500" : ""}
              >
                最近一周
              </Button>
              <Button
                variant={timeRange === "month" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("month")}
                className={timeRange === "month" ? "bg-blue-500" : ""}
              >
                最近一月
              </Button>
              <Button
                variant={timeRange === "thisMonth" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("thisMonth")}
                className={timeRange === "thisMonth" ? "bg-blue-500" : ""}
              >
                本月
              </Button>
              <Button
                variant={timeRange === "lastMonth" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("lastMonth")}
                className={timeRange === "lastMonth" ? "bg-blue-500" : ""}
              >
                上月
              </Button>
              <Button
                variant={timeRange === "custom" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("custom")}
                className={timeRange === "custom" ? "bg-blue-500" : ""}
              >
                自定义
              </Button>
            </div>
            {showDatePickers && (
              <>
                <input
                  type="date"
                  value={filters.startDate || ""}
                  onChange={(e) => setFilters((p) => ({ ...p, startDate: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                />
                <span className="text-gray-400">至</span>
                <input
                  type="date"
                  value={filters.endDate || ""}
                  onChange={(e) => setFilters((p) => ({ ...p, endDate: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                />
              </>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <select
              value={filters.platform || ""}
              onChange={(e) => { setFilters((p) => ({ ...p, platform: e.target.value })); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">全部平台</option>
              {config?.platforms?.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select
              value={filters.afterSalesType || ""}
              onChange={(e) => { setFilters((p) => ({ ...p, afterSalesType: e.target.value })); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">全部类型</option>
              {config?.afterSalesTypes?.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <Button
              variant="ghost"
              onClick={() => { setFilters({}); setSearchInput(""); setCurrentPage(1); }}
              className="text-gray-500"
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

      {/* Table */}
      <div className="p-6">
        {/* 平台快速切换 */}
        <div className="mb-4 flex items-center gap-2 flex-wrap">
          <span className="text-sm text-gray-500">平台:</span>
          <div className="flex gap-1 flex-wrap">
            <Button
              variant={activePlatformTab === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setActivePlatformTab("all")}
              className={activePlatformTab === "all" ? "bg-blue-500" : ""}
            >
              全部 ({orders.length})
            </Button>
            {platformStats.map((s) => (
              <Button
                key={s.platform}
                variant={activePlatformTab === s.platform ? "default" : "outline"}
                size="sm"
                onClick={() => setActivePlatformTab(s.platform)}
                className={activePlatformTab === s.platform ? "bg-blue-500" : ""}
              >
                {s.platform} ({s.count})
              </Button>
            ))}
          </div>
        </div>
        
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-10">
                  <input type="checkbox" checked={filteredOrders.length > 0 && selectedRows.size === filteredOrders.length} onChange={handleSelectAll} className="rounded" />
                </TableHead>
                <TableHead className="w-12">#</TableHead>
                <TableHead>日期</TableHead>
                <TableHead>平台</TableHead>
                <TableHead>订单编号</TableHead>
                <TableHead>姓名</TableHead>
                <TableHead>电话</TableHead>
                <TableHead>地址</TableHead>
                <TableHead>型号</TableHead>
                <TableHead>副品</TableHead>
                <TableHead>售后类型</TableHead>
                <TableHead>售后原因</TableHead>
                <TableHead>寄出快递单号</TableHead>
                <TableHead>出库日期</TableHead>
                <TableHead>特殊备注</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedOrders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={15} className="text-center py-8 text-gray-500">
                    {loading ? "加载中..." : "暂无数据"}
                  </TableCell>
                </TableRow>
              ) : (
                paginatedOrders.map((order, index) => (
                  <TableRow key={order.id} className={index % 2 === 1 ? "bg-gray-50/50" : ""}>
                    <TableCell>
                      <input type="checkbox" checked={selectedRows.has(order.id)} onChange={() => handleSelectRow(order.id)} className="rounded" />
                    </TableCell>
                    <TableCell>{(currentPage - 1) * pageSize + index + 1}</TableCell>
                    <TableCell>{order.date}</TableCell>
                    <TableCell>{order.platform}</TableCell>
                    <TableCell className="font-mono text-sm"><CopyableCell value={order.orderNo} /></TableCell>
                    <TableCell><CopyableCell value={order.customerName} /></TableCell>
                    <TableCell><CopyableCell value={order.phone} /></TableCell>
                    <TableCell className="max-w-[150px] truncate"><CopyableCell value={order.address} /></TableCell>
                    <TableCell>{order.model}</TableCell>
                    <TableCell>{order.defective || "-"}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded text-xs ${
                        order.afterSalesType === "换货" ? "bg-blue-100 text-blue-700" :
                        order.afterSalesType === "补寄" ? "bg-green-100 text-green-700" :
                        order.afterSalesType === "维修" ? "bg-orange-100 text-orange-700" :
                        "bg-purple-100 text-purple-700"
                      }`}>
                        {order.afterSalesType}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[120px] truncate">{order.afterSalesReason}</TableCell>
                    <TableCell className="font-mono text-sm"><CopyableCell value={order.deliveryNo} /></TableCell>
                    <TableCell>{order.deliveryDate || "-"}</TableCell>
                    <TableCell className="max-w-[100px] truncate text-sm text-gray-500">{order.specialNote}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <button onClick={() => { setEditOrder(order); setEditDialogOpen(true); }} className="p-1 hover:bg-gray-200 rounded">
                          <Edit2 className="w-4 h-4 text-gray-600" />
                        </button>
                        <button onClick={() => handleDelete(order.id)} className="p-1 hover:bg-red-100 rounded">
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4 flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-600">共 {filteredOrders.length} 条记录 (总 {orders.length} 条)</span>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-2 py-1 text-sm"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}条/页
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={currentPage === 1}>
              <ChevronLeft className="w-4 h-4" /> 上一页
            </Button>
            <span className="px-3 py-2 text-sm">第 {currentPage}/{totalPages} 页</span>
            <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
              下一页 <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      <ReplaceOrderDialog
        open={addDialogOpen}
        onOpenChange={(open) => {
          setAddDialogOpen(open);
          if (!open) setImportData(null);
        }}
        onSuccess={async () => { 
          await fetchOrders(); 
          setAddDialogOpen(false); 
          setImportData(null); 
        }}
        initialData={importData || undefined}
      />
      <ReplaceOrderDialog
        open={editDialogOpen}
        onOpenChange={(open) => {
          setEditDialogOpen(open);
          if (!open) setEditOrder(null);
        }}
        order={editOrder}
        onSuccess={async () => { 
          await fetchOrders(); 
          setEditDialogOpen(false); 
          setEditOrder(null); 
        }}
      />
      {/* 从售后订单导入对话框 */}
      <ImportFromAfterSalesDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        onImport={handleImportFromAfterSales}
      />
    </div>
  );
}

type ReplaceOrderFormData = Record<string, string>;

function ReplaceOrderDialog({ open, onOpenChange, order, onSuccess, initialData }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order?: ReplaceOrder | null;
  onSuccess: () => void;
  initialData?: ReplaceOrderFormData;
}) {
  const { config } = useConfig();
  const [formData, setFormData] = useState<Record<string, string>>({
    date: new Date().toISOString().split("T")[0],
    afterSalesType: "换货",
  });
  const [saving, setSaving] = useState(false);
  // 智能识别状态
  const [smartInputText, setSmartInputText] = useState("");
  const [smartInputImage, setSmartInputImage] = useState("");
  const [smartInputLoading, setSmartInputLoading] = useState(false);
  const [smartInputOpen, setSmartInputOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const smartInputFileRef = useRef<HTMLInputElement>(null);

  // 粘贴图片处理
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => setSmartInputImage(ev.target?.result as string);
            reader.readAsDataURL(file);
          }
          break;
        }
      }
    };
    if (open) {
      document.addEventListener("paste", handlePaste);
    }
    return () => document.removeEventListener("paste", handlePaste);
  }, [open]);

  // 拖拽处理
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = (ev) => setSmartInputImage(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  useEffect(() => {
    if (order) {
      setFormData({
        date: order.date,
        platform: order.platform,
        orderNo: order.orderNo,
        customerName: order.customerName,
        phone: order.phone,
        address: order.address,
        price: order.price,
        model: order.model,
        afterSalesType: order.afterSalesType,
        afterSalesReason: order.afterSalesReason,
        deliveryNo: order.deliveryNo,
        deliveryDate: order.deliveryDate,
        specialNote: order.specialNote,
        recorder: order.recorder,
      });
    } else if (initialData) {
      // 从售后订单导入模式
      setFormData({
        date: initialData.date || new Date().toISOString().split("T")[0],
        platform: initialData.platform || "",
        orderNo: initialData.orderNo || "",
        customerName: initialData.customerName || "",
        phone: initialData.phone || "",
        address: initialData.address || "",
        price: initialData.price || "",
        model: initialData.model || "",
        afterSalesType: initialData.afterSalesType || "换货",
        afterSalesReason: initialData.afterSalesReason || "",
        deliveryNo: "",
        deliveryDate: "",
        specialNote: initialData.specialNote || "",
        recorder: initialData.recorder || "",
      });
    } else {
      setFormData({ date: new Date().toISOString().split("T")[0], afterSalesType: "换货" });
    }
  }, [order, initialData, open]);

  // 智能识别处理
  const handleSmartInput = async () => {
    if (!smartInputText.trim() && !smartInputImage.trim()) {
      alert("请输入订单文本或上传图片");
      return;
    }
    setSmartInputLoading(true);
    try {
      const res = await fetch("/api/smart-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: smartInputText || null,
          imageUrl: smartInputImage || null,
        }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        setFormData(prev => ({ ...prev, ...data.data }));
        setSmartInputText("");
        setSmartInputImage("");
        setSmartInputOpen(false);
      } else {
        alert(data.error || "识别失败");
      }
    } catch (error) {
      console.error("识别失败:", error);
      alert("识别失败，请重试");
    }
    setSmartInputLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const url = order ? `/api/replace/${order.id}` : "/api/replace";
    const method = order ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (res.ok) {
        onSuccess();
      } else {
        const data = await res.json();
        alert(data.error || "保存失败");
      }
    } catch (error) {
      alert("保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{order ? "编辑补寄换货订单" : "新增补寄换货订单"}</DialogTitle>
        </DialogHeader>
        {/* 智能识别输入区域 */}
        <div
          className={`border-2 border-dashed rounded-lg p-4 transition-colors ${
            isDragging ? "border-blue-500 bg-blue-50" : "border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50"
          }`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <div className="flex items-center gap-2 mb-3">
            <ScanLine className="w-5 h-5 text-blue-600" />
            <span className="font-medium text-blue-900">智能识别</span>
            <span className="text-xs text-blue-500 ml-auto">支持粘贴截图 (Ctrl+V)</span>
          </div>
          <div className="space-y-2">
            <Textarea
              placeholder="粘贴订单文本或图片URL"
              value={smartInputText}
              onChange={(e) => setSmartInputText(e.target.value)}
              className="min-h-[60px] bg-white"
            />
            <div className="flex items-center gap-2">
              <input
                ref={smartInputFileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (ev) => setSmartInputImage(ev.target?.result as string);
                    reader.readAsDataURL(file);
                  }
                  e.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => smartInputFileRef.current?.click()}
                className="flex-shrink-0"
              >
                <ImageIcon className="w-4 h-4 mr-1" />
                上传图片
              </Button>
              <Button type="button" onClick={handleSmartInput} disabled={smartInputLoading}>
                {smartInputLoading ? "识别中..." : "开始识别"}
              </Button>
            </div>
            {smartInputImage && (
              <div className="relative inline-block">
                <img src={smartInputImage} alt="预览" className="h-16 rounded border" />
                <button
                  type="button"
                  onClick={() => setSmartInputImage("")}
                  className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center"
                >
                  ×
                </button>
              </div>
            )}
          </div>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">日期</label>
              <Input
                type="date"
                value={formData.date || ""}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">平台</label>
              <select
                value={formData.platform || ""}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                className="w-full border border-gray-300 rounded px-3 py-2"
                required
              >
                <option value="">请选择</option>
                {config?.platforms?.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">订单编号</label>
              <Input
                value={formData.orderNo || ""}
                onChange={(e) => setFormData({ ...formData, orderNo: e.target.value })}
                placeholder="订单编号"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">姓名</label>
              <Input
                value={formData.customerName || ""}
                onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                placeholder="姓名"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">电话</label>
              <Input
                value={formData.phone || ""}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="电话"
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">售后类型</label>
              <select
                value={formData.afterSalesType || ""}
                onChange={(e) => setFormData({ ...formData, afterSalesType: e.target.value })}
                className="w-full border border-gray-300 rounded px-3 py-2"
                required
              >
                {config?.afterSalesTypes?.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">型号</label>
              <Input
                value={formData.model || ""}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                placeholder="型号"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">寄出快递单号</label>
              <Input
                value={formData.deliveryNo || ""}
                onChange={(e) => setFormData({ ...formData, deliveryNo: e.target.value })}
                placeholder="快递单号"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">出库日期</label>
              <Input
                type="date"
                value={formData.deliveryDate || ""}
                onChange={(e) => setFormData({ ...formData, deliveryDate: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700">地址</label>
            <Input
              value={formData.address || ""}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder="地址"
              required
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700">售后原因</label>
            <ReasonSelect
              value={formData.afterSalesReason || ""}
              onChange={(val) => setFormData({ ...formData, afterSalesReason: val })}
              options={reasonOptions}
              placeholder="选择或输入售后原因"
            />
          </div>
          <div>
            <label className="text-sm font-medium text-gray-700">特殊备注</label>
            <Input
              value={formData.specialNote || ""}
              onChange={(e) => setFormData({ ...formData, specialNote: e.target.value })}
              placeholder="特殊备注"
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "保存中..." : "保存"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
