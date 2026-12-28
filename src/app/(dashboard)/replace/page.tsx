"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Search, Trash2, Edit2, ChevronLeft, ChevronRight, Plus, Download, Upload, ArrowDownFromLine, ArrowUpFromLine, Sparkles, TableIcon, BarChart3, ScanLine, Clipboard, X, Image as ImageIcon, FileText, Copy } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { CopyableCell } from "@/components/ui/copyable-cell";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { ImportFromAfterSalesDialog } from "@/components/ui/import-from-after-sales-dialog";
import { TruncatedCell } from "@/components/ui/truncated-cell";
import { ReasonSelect } from "@/components/ui/reason-select";
import { ModelSelect } from "@/components/ui/model-select";
import { DefectiveSelect } from "@/components/ui/defective-select";
import { useConfig } from "@/contexts/config-context";

import { convertDefectivesToOptions } from "@/config/options";
import { AfterSalesOrder } from "@/types";

// 默认每页条数
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_AFTER_SALES_TYPES = ["退款", "换货", "维修", "拒收退回"];

function getReplaceOrderTypes(configuredTypes?: string[], currentType?: string) {
  const types = new Set([...(configuredTypes ?? DEFAULT_AFTER_SALES_TYPES), "补发"]);
  if (currentType) types.add(currentType);
  return Array.from(types);
}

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
  afterSalesType: string;
  afterSalesReason: string;
  deliveryNo: string; // 寄出快递单号
  deliveryDate: string; // 出库日期
  specialNote: string;
  snCode: string;
  returnLogisticsNo: string; // 退回单号
  createdAt: string;
}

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
  defective: String(record.defective || ""),
  afterSalesType: String(record.after_sales_type || ""),
  afterSalesReason: String(record.replace_reason || ""),
  deliveryNo: String(record.new_logistics_no || ""),
  deliveryDate: String(record.delivery_date || ""),
  specialNote: String(record.special_note || ""),
  snCode: String(record.sn_code || ""),
  returnLogisticsNo: String(record.old_logistics_no || ""),
  createdAt: String(record.created_at || ""),
});

function getOrderParams(filters: Record<string, string>) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.platform) params.set("platform", filters.platform);
  if (filters.afterSalesType) params.set("afterSalesType", filters.afterSalesType);
  if (filters.startDate) params.set("startDeliveryDate", filters.startDate);
  if (filters.endDate) params.set("endDeliveryDate", filters.endDate);
  return params;
}

export default function ReplacePage() {
  const { config } = useConfig();
  const [orders, setOrders] = useState<ReplaceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [total, setTotal] = useState(0);
  const [countsByType, setCountsByType] = useState<Record<string, number>>({});
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const refreshOrders = () => setRefreshVersion((version) => version + 1);
  const [searchInput, setSearchInput] = usePageState("replace/page.tsx:searchInput", "");
  const [filters, setFilters] = usePageState<Record<string, string>>("replace/page.tsx:filters", {});
  const [currentPage, setCurrentPage] = usePageState("replace/page.tsx:currentPage", 1);
  const [pageSize, setPageSize] = usePageState("replace/page.tsx:pageSize", DEFAULT_PAGE_SIZE);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<ReplaceOrder | null>(null);
  const [importing, setImporting] = useState(false);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const supplementFileInputRef = useRef<HTMLInputElement>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importData, setImportData] = useState<Record<string, string> | null>(null);
  const [supplementDialogOpen, setSupplementDialogOpen] = useState(false);
  const [supplementing, setSupplementing] = useState(false);
  const [supplementResult, setSupplementResult] = useState<{
    updateCount: number;
    successCount: number;
    skipCount: number;
    successList: { orderNo: string; message: string }[];
    errorList: { orderNo: string; message: string }[];
  } | null>(null);
  const [activeTab, setActiveTab] = usePageState("replace/page.tsx:activeTab", "orders");
  const [timeRange, setTimeRange] = usePageState("replace/page.tsx:timeRange", "all");
  const [showDatePickers, setShowDatePickers] = usePageState("replace/page.tsx:showDatePickers", false);
  const activeTimeRange = showDatePickers ? "custom" : filters.startDate || filters.endDate ? timeRange : "all";
  const [batchSetDialogOpen, setBatchSetDialogOpen] = useState(false);
  const [batchSetDeliveryDate, setBatchSetDeliveryDate] = useState("");
  const [batchSetting, setBatchSetting] = useState(false);

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map((child: { name: string; children?: (string | { name: string })[] }) => {
      // 检查是否有三级分类
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map((subChild) => ({
            // 兼容字符串和对象两种格式
            label: typeof subChild === 'string' ? subChild : subChild.name,
            value: typeof subChild === 'string' ? subChild : subChild.name
          }))
        };
      } else {
        // 兼容旧的二级分类结构
        return {
          label: child.name,
          value: child.name
        };
      }
    })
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
        setCurrentPage(1);
        setTimeRange("");
        // 显示调试信息
        if (data.debug) {
          console.log("原始数据:", JSON.stringify(data.debug.rawFirstRow, null, 2));
          console.log("处理后:", JSON.stringify(data.debug.processedFirstOrder, null, 2));
          alert(`${data.message || `成功导入 ${data.imported} 条订单`}\n\n调试信息:\n原始副品: "${data.debug.rawFirstRow['副品']}"\n原始售后类型: "${data.debug.rawFirstRow['售后类型']}"\n处理后副品: "${data.debug.processedFirstOrder.defective}"\n处理后售后类型: "${data.debug.processedFirstOrder.after_sales_type}"`);
        } else {
          alert(data.message || `成功导入 ${data.imported} 条订单`);
        }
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

  // 批量补充处理
  const handleSupplement = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("文件大小不能超过10MB");
      if (supplementFileInputRef.current) supplementFileInputRef.current.value = "";
      return;
    }

    setSupplementing(true);
    setSupplementResult(null);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/replace/supplement", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        setSupplementResult(data.data);
        refreshOrders();
      } else {
        alert(data.error || "批量补充失败");
      }
    } catch (error) {
      alert("批量补充失败，请检查文件格式");
    } finally {
      setSupplementing(false);
      if (supplementFileInputRef.current) {
        supplementFileInputRef.current.value = "";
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
      setCurrentPage(1);
    }
  };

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
      orderNo: afterSalesOrder.order_no || afterSalesOrder.orderNo || "",
      customerName: afterSalesOrder.customer_name || afterSalesOrder.customerName || "",
      phone: afterSalesOrder.phone || "",
      address: afterSalesOrder.address || "",
      price: extractPrice(afterSalesOrder.price),
      model: afterSalesOrder.model || "",
      afterSalesReason: afterSalesOrder.after_sales_reason || afterSalesOrder.afterSalesReason || "",
      specialNote: afterSalesOrder.special_note || afterSalesOrder.specialNote || "",
      remark: afterSalesOrder.special_note || afterSalesOrder.specialNote || "",
      afterSalesType: afterSalesOrder.after_sales_type || afterSalesOrder.afterSalesType || "",
      deliveryNo: "",
      deliveryDate: "",
      refundAmount: "",
      defective: afterSalesOrder.defective || "",
      snCode: "",
      returnLogisticsNo: afterSalesOrder.return_logistics_no || "",
    };
    setImportData(importDataObj);
    setImportDialogOpen(false);
    setAddDialogOpen(true);
  };

  const query = getOrderParams(filters).toString();

  useEffect(() => {
    const controller = new AbortController();
    async function loadOrders() {
      setLoading(true);
      setLoadError('');
      setOrders([]);
      try {
        const params = new URLSearchParams(query);
        params.set('page', String(currentPage));
        params.set('pageSize', String(pageSize));
        const response = await fetch('/api/replace?' + params, { signal: controller.signal });
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok || !result.success) throw new Error('补发订单加载失败');
        setOrders(result.data.map(mapDbToFrontend));
        setTotal(result.total);
        setCountsByType(result.countsByType);
        if (result.page !== currentPage) setCurrentPage(result.page);
      } catch {
        if (!controller.signal.aborted) setLoadError('加载失败，请重试');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadOrders();
    return () => controller.abort();
  }, [query, currentPage, pageSize, refreshVersion, setCurrentPage]);

  useEffect(() => {
    setSelectedRows(new Set());
  }, [query]);

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, search: searchInput.trim() }));
    setCurrentPage(1);
  };

  // 一键复制姓名、电话、地址
  const handleCopyInfo = async (order: { customerName?: string; phone?: string; address?: string }) => {
    const info = [
      order.customerName || "",
      order.phone || "",
      order.address || "",
    ].filter(Boolean).join("\n");
    
    if (!info) {
      alert("该订单没有可复制的信息");
      return;
    }
    
    try {
      await navigator.clipboard.writeText(info);
      alert("已复制到剪贴板");
    } catch {
      // 降级处理
      const textarea = document.createElement("textarea");
      textarea.value = info;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      alert("已复制到剪贴板");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条订单吗？")) return;
    await fetch(`/api/replace/${id}`, { method: "DELETE" });
    refreshOrders();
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
        refreshOrders();
      } else {
        alert(data.error || "删除失败");
      }
    } finally {
      setBatchDeleting(false);
    }
  };

  // 批量设置出库日期
  const handleBatchSetDeliveryDate = async () => {
    if (selectedRows.size === 0) return;
    if (!batchSetDeliveryDate) {
      alert("请选择出库日期");
      return;
    }
    if (!confirm(`确定要为选中的 ${selectedRows.size} 条订单设置出库日期为 ${batchSetDeliveryDate} 吗？`)) return;

    setBatchSetting(true);
    try {
      const ids = Array.from(selectedRows);
      const res = await fetch("/api/replace/batch-update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids, delivery_date: batchSetDeliveryDate }),
      });
      const data = await res.json();

      if (data.success) {
        setSelectedRows(new Set());
        setBatchSetDialogOpen(false);
        setBatchSetDeliveryDate("");
        alert(data.message || `成功更新 ${ids.length} 条订单的出库日期`);
        refreshOrders();
      } else {
        alert(data.error || "批量设置失败");
      }
    } catch (error) {
      alert("批量设置失败，请重试");
    } finally {
      setBatchSetting(false);
    }
  };

  const allOnPageSelected = orders.length > 0 && orders.every((order) => selectedRows.has(order.id));
  const handleSelectAll = () => {
    setSelectedRows((previous) => {
      const next = new Set(previous);
      for (const order of orders) {
        if (allOnPageSelected) next.delete(order.id);
        else next.add(order.id);
      }
      return next;
    });
  };

  const handleSelectRow = (id: string) => {
    const newSet = new Set(selectedRows);
    if (newSet.has(id)) newSet.delete(id);
    else newSet.add(id);
    setSelectedRows(newSet);
  };

  // CSV转义函数
  const escapeCSV = (value: string): string => {
    if (value.includes(",") || value.includes('"') || value.includes("\n") || value.includes("\r")) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const response = await fetch('/api/replace?' + query);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error('导出失败');
      const headers = ["平台", "订单编号", "姓名", "电话", "地址", "型号", "副品", "售后类型", "售后原因", "寄出快递单号", "出库日期", "特殊备注", "SN码", "退回单号"];
      const matchingOrders: ReplaceOrder[] = result.data.map(mapDbToFrontend);
      const rows = matchingOrders.map((order) => [
        order.platform || "",
        order.orderNo || "",
        order.customerName || "",
        order.phone || "",
        order.address || "",
        order.model || "",
        order.defective || "",
        order.afterSalesType || "",
        order.afterSalesReason || "",
        order.deliveryNo || "",
        order.deliveryDate || "",
        order.specialNote || "",
        order.snCode || "",
        order.returnLogisticsNo || "",
      ].map(cell => escapeCSV(cell)));

      const csvContent = [headers.join(","), ...rows.map(row => row.join(","))].join("\n");
      const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `补发订单_${new Date().toISOString().split("T")[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('导出失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  // 导出选中
  const handleExportSelected = async () => {
    if (selectedRows.size === 0) {
      alert("请先选择要导出的订单");
      return;
    }
    try {
      const res = await fetch("/api/replace/export-selected", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedRows) }),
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
        a.download = result.filename || `补发订单选中_${new Date().toISOString().split("T")[0]}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        alert(result.error || "导出失败");
      }
    } catch (error) {
      console.error("导出选中失败:", error);
      alert("导出失败，请重试");
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // 切换页码时滚动到顶部
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [currentPage]);

  return (
    <div className="bg-gray-50 min-h-[calc(100vh-64px)]">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <h1 className="text-lg font-semibold">补发订单</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => setImportDialogOpen(true)}
            >
              <ArrowDownFromLine className="w-4 h-4 mr-1" /> 从售后导入
            </Button>
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => {
                setEditOrder(null);
                setAddDialogOpen(true);
              }}
            >
              <Plus className="w-4 h-4 mr-1" /> 新增订单
            </Button>
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => importFileInputRef.current?.click()}
              disabled={importing}
            >
              {importing ? (
                <span className="mr-1">导入中...</span>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-1" /> 批量导入
                </>
              )}
            </Button>
            <input
              type="file"
              ref={importFileInputRef}
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleImport}
            />
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => {
                setSupplementResult(null);
                setSupplementDialogOpen(true);
              }}
              disabled={supplementing}
            >
              {supplementing ? (
                <span className="mr-1">补充中...</span>
              ) : (
                <>
                  <FileText className="w-4 h-4 mr-1" /> 批量补充
                </>
              )}
            </Button>
            <input
              type="file"
              ref={supplementFileInputRef}
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleSupplement}
            />
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={handleExport}
              disabled={exporting}
            >
              <Download className="w-4 h-4 mr-1" /> {exporting ? "导出中..." : "导出汇总"}
            </Button>
            {selectedRows.size > 0 && (
              <Button
                variant="outline"
                className="bg-green-500/80 border-green-400 text-white hover:bg-green-500"
                onClick={handleExportSelected}
              >
                <Download className="w-4 h-4 mr-1" /> 导出选中({selectedRows.size})
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="bg-white border-b border-gray-200 px-6 py-2">
        <div className="flex gap-6">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">总订单:</span>
            <span className="text-[#1E3A5F] font-semibold">{total}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">补发:</span>
            <span className="text-blue-500 font-semibold">{countsByType["补发"] ?? 0}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">换货:</span>
            <span className="text-green-500 font-semibold">{countsByType["换货"] ?? 0}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">维修:</span>
            <span className="text-orange-500 font-semibold">{countsByType["维修"] ?? 0}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">赠送:</span>
            <span className="text-purple-500 font-semibold">{countsByType["赠送"] ?? 0}</span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-gray-200 px-6 py-2">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                placeholder="搜索订单号、手机号、退回或寄出物流单号"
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
                variant={activeTimeRange === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("all")}
                className={activeTimeRange === "all" ? "bg-blue-500" : ""}
              >
                全部
              </Button>
              <Button
                variant={activeTimeRange === "today" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("today")}
                className={activeTimeRange === "today" ? "bg-blue-500" : ""}
              >
                今日
              </Button>
              <Button
                variant={activeTimeRange === "yesterday" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("yesterday")}
                className={activeTimeRange === "yesterday" ? "bg-blue-500" : ""}
              >
                昨日
              </Button>
              <Button
                variant={activeTimeRange === "thisMonth" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("thisMonth")}
                className={activeTimeRange === "thisMonth" ? "bg-blue-500" : ""}
              >
                本月
              </Button>
              <Button
                variant={activeTimeRange === "custom" ? "default" : "outline"}
                size="sm"
                onClick={() => handleTimeRangeChange("custom")}
                className={activeTimeRange === "custom" ? "bg-blue-500" : ""}
              >
                自定义
              </Button>
            </div>
            {showDatePickers && (
              <>
                <input
                  type="date"
                  value={filters.startDate || ""}
                  onChange={(e) => { setFilters((p) => ({ ...p, startDate: e.target.value })); setCurrentPage(1); }}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                />
                <span className="text-gray-400">至</span>
                <input
                  type="date"
                  value={filters.endDate || ""}
                  onChange={(e) => { setFilters((p) => ({ ...p, endDate: e.target.value })); setCurrentPage(1); }}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                />
              </>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
              <select
                value={filters.afterSalesType || ""}
                onChange={(e) => { setFilters((p) => ({ ...p, afterSalesType: e.target.value })); setCurrentPage(1); }}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option value="">全部类型</option>
                {getReplaceOrderTypes(config?.afterSalesTypes, filters.afterSalesType).map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <Button
                variant="ghost"
                onClick={() => {
                  setFilters({});
                  setSearchInput("");
                  setTimeRange("all");
                  setShowDatePickers(false);
                  setCurrentPage(1);
                }}
                className="text-gray-500"
              >
                清除筛选
              </Button>
              {selectedRows.size > 0 && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setBatchSetDialogOpen(true)}
                    className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 ml-2"
                  >
                    <span className="mr-1">设置出库日期</span>
                    ({selectedRows.size})
                  </Button>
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
                </>
              )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="p-4">
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-10">
                  <input type="checkbox" checked={allOnPageSelected} disabled={orders.length === 0} aria-label="选择当前页全部订单" onChange={handleSelectAll} className="rounded" />
                </TableHead>
                <TableHead>平台</TableHead>
                <TableHead className="w-[320px]">订单编号</TableHead>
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
                <TableHead>SN码</TableHead>
                <TableHead>退回单号</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={16} className="text-center py-8 text-gray-500">
                    {loading ? "加载中..." : loadError ? (
                      <Button variant="ghost" onClick={refreshOrders}>{loadError}</Button>
                    ) : "暂无数据"}
                  </TableCell>
                </TableRow>
              ) : (
                orders.map((order, index) => (
                  <TableRow key={order.id} className={index % 2 === 1 ? "bg-gray-50/50" : ""}>
                    <TableCell>
                      <input type="checkbox" checked={selectedRows.has(order.id)} onChange={() => handleSelectRow(order.id)} className="rounded" />
                    </TableCell>
                    <TableCell>{order.platform}</TableCell>
                    <TableCell className="whitespace-nowrap"><CopyableCell value={order.orderNo} maxLength={999} /></TableCell>
                    <TableCell><CopyableCell value={order.customerName} /></TableCell>
                    <TableCell><CopyableCell value={order.phone} /></TableCell>
                    <TableCell className="max-w-[150px] truncate">
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">{order.address}</span>
                          </TooltipTrigger>
                          <TooltipContent side="top" className="max-w-md break-all">
                            <p className="whitespace-pre-wrap">{order.address}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </TableCell>
                    <TableCell>{order.model}</TableCell>
                    <TableCell>{order.defective || "-"}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded text-xs ${
                        order.afterSalesType === "换货" ? "bg-blue-100 text-blue-700" :
                        (order.afterSalesType === "补发" || order.afterSalesType === "补寄") ? "bg-green-100 text-green-700" :
                        order.afterSalesType === "维修" ? "bg-orange-100 text-orange-700" :
                        "bg-purple-100 text-purple-700"
                      }`}>
                        {order.afterSalesType}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[120px]"><CopyableCell value={order.afterSalesReason} /></TableCell>
                    <TableCell className="font-mono text-sm"><CopyableCell value={order.deliveryNo} /></TableCell>
                    <TableCell>{order.deliveryDate || "-"}</TableCell>
                    <TableCell className="whitespace-pre-wrap break-words min-w-[200px]">
                      <div className="max-w-none">
                        {order.specialNote || "-"}
                      </div>
                    </TableCell>
                    <TableCell className="min-w-[100px]">
                      <CopyableCell value={order.snCode || ""} />
                    </TableCell>
                    <TableCell className="font-mono text-sm"><CopyableCell value={order.returnLogisticsNo} /></TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <button onClick={() => { setEditOrder(order); setEditDialogOpen(true); }} className="p-1 hover:bg-gray-200 rounded">
                          <Edit2 className="w-4 h-4 text-gray-600" />
                        </button>
                        <button 
                          onClick={() => handleCopyInfo(order)}
                          className="p-1 hover:bg-green-100 rounded" 
                          title="复制姓名电话地址"
                        >
                          <Copy className="w-4 h-4 text-green-500" />
                        </button>
                        <button 
                          onClick={() => {
                            // 复制订单信息到新增表单（排除日期、寄出快递单号、出库日期）
                            setImportData({
                              orderNo: order.orderNo || "",
                              customerName: order.customerName || "",
                              phone: order.phone || "",
                              address: order.address || "",
                              model: order.model || "",
                              defective: order.defective || "",
                              afterSalesReason: order.afterSalesReason || "",
                              specialNote: order.specialNote || "",
                              platform: order.platform || "",
                              afterSalesType: order.afterSalesType || "",
                              returnLogisticsNo: order.returnLogisticsNo || "",
                              snCode: order.snCode || "",
                            });
                            setAddDialogOpen(true);
                          }} 
                          className="p-1 hover:bg-blue-100 rounded" 
                          title="复制新增"
                        >
                          <Clipboard className="w-4 h-4 text-blue-500" />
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
            <span className="text-sm text-gray-600">共 {total} 条记录</span>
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
            <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.max(1, p - 1))} disabled={loading || currentPage <= 1}>
              <ChevronLeft className="w-4 h-4" /> 上一页
            </Button>
            <span className="px-3 py-2 text-sm">第 {currentPage}/{totalPages} 页</span>
            <Button variant="outline" size="sm" onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))} disabled={loading || currentPage >= totalPages}>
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
        onSuccess={() => {
          refreshOrders();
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
        onSuccess={() => {
          refreshOrders();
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
      {/* 批量补充对话框 */}
      <Dialog open={supplementDialogOpen} onOpenChange={setSupplementDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>批量补充寄出快递信息</DialogTitle>
            <DialogDescription>
              上传模板文件，为已有订单补充寄出快递单号和出库时间。
              <br />
              <span className="text-amber-600 font-medium">注意：只会更新现有订单，不会新增订单。</span>
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-4">
              <Button
                variant="outline"
                onClick={() => supplementFileInputRef.current?.click()}
                disabled={supplementing}
                className="flex-1"
              >
                <Upload className="w-4 h-4 mr-2" />
                {supplementing ? "处理中..." : "选择文件"}
              </Button>
              <input
                type="file"
                ref={supplementFileInputRef}
                className="hidden"
                accept=".xlsx,.xls,.csv"
                onChange={handleSupplement}
              />
              <a
                href="/补发订单批量补充模板.xlsx"
                download
                className="text-blue-600 hover:text-blue-800 text-sm flex items-center gap-1"
              >
                <FileText className="w-4 h-4" />
                下载模板
              </a>
            </div>
            
            {/* 补充结果 */}
            {supplementResult && (
              <div className="space-y-3 border rounded-lg p-4 bg-gray-50">
                <div className="flex gap-4 text-sm">
                  <div className="text-green-600">
                    <span className="font-medium">{supplementResult.updateCount}</span> 条已更新
                  </div>
                  <div className="text-gray-500">
                    <span className="font-medium">{supplementResult.skipCount}</span> 条无需更新
                  </div>
                  <div className="text-red-500">
                    <span className="font-medium">{supplementResult.errorList.length}</span> 条失败
                  </div>
                </div>
                
                {/* 失败列表 */}
                {supplementResult.errorList.length > 0 && (
                  <div className="text-sm">
                    <div className="font-medium text-red-600 mb-1">失败列表：</div>
                    <div className="max-h-32 overflow-y-auto text-red-500 text-xs space-y-1">
                      {supplementResult.errorList.slice(0, 10).map((item, idx) => (
                        <div key={idx}>
                          <span className="font-mono">{item.orderNo}</span>: {item.message}
                        </div>
                      ))}
                      {supplementResult.errorList.length > 10 && (
                        <div className="text-gray-500">...还有 {supplementResult.errorList.length - 10} 条</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 批量设置出库日期对话框 */}
      <Dialog open={batchSetDialogOpen} onOpenChange={setBatchSetDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>批量设置出库日期</DialogTitle>
            <DialogDescription>
              将为选中的 {selectedRows.size} 条订单设置出库日期
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">出库日期</label>
              <input
                type="date"
                value={batchSetDeliveryDate}
                onChange={(e) => setBatchSetDeliveryDate(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setBatchSetDialogOpen(false)} disabled={batchSetting}>
              取消
            </Button>
            <Button onClick={handleBatchSetDeliveryDate} disabled={batchSetting || !batchSetDeliveryDate}>
              {batchSetting ? "设置中..." : "确定"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
    afterSalesType: config?.afterSalesTypes?.includes("换货") ? "换货" : (config?.afterSalesTypes?.[0] || ""),
  });
  const [saving, setSaving] = useState(false);
  // 智能识别状态
  const [smartInputText, setSmartInputText] = useState("");
  const [smartInputImage, setSmartInputImage] = useState("");
  const [smartInputLoading, setSmartInputLoading] = useState(false);
  const [smartInputOpen, setSmartInputOpen] = useState(false);
  const [smartInputLocalImage, setSmartInputLocalImage] = useState("");
  const smartInputFileRef = useRef<HTMLInputElement>(null);
  const [smartInputDragging, setSmartInputDragging] = useState(false);

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map((child: { name: string; children?: (string | { name: string })[] }) => {
      // 检查是否有三级分类
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map((subChild) => ({
            // 兼容字符串和对象两种格式
            label: typeof subChild === 'string' ? subChild : subChild.name,
            value: typeof subChild === 'string' ? subChild : subChild.name
          }))
        };
      } else {
        // 兼容旧的二级分类结构
        return {
          label: child.name,
          value: child.name
        };
      }
    })
  })) || [];

  // 将 config.defectives 转换为 DefectiveSelect 需要的格式
  const defectiveOptions = convertDefectivesToOptions(config?.defectives || []);

  // 将 config.models 转换为 ModelSelect 需要的格式
  const modelOptions = config?.models?.map(item => ({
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
        defective: order.defective,
        afterSalesType: order.afterSalesType,
        afterSalesReason: order.afterSalesReason,
        deliveryNo: order.deliveryNo,
        deliveryDate: order.deliveryDate,
        specialNote: order.specialNote,
        snCode: order.snCode,
        returnLogisticsNo: order.returnLogisticsNo,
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
        defective: initialData.defective || "",
        afterSalesType: initialData.afterSalesType || "换货",
        afterSalesReason: initialData.afterSalesReason || "",
        deliveryNo: "",
        deliveryDate: "",
        specialNote: initialData.specialNote || initialData.remark || "",
        snCode: initialData.snCode || "",
        returnLogisticsNo: initialData.returnLogisticsNo || "",
      });
    } else {
      setFormData({ 
        date: new Date().toISOString().split("T")[0], 
        afterSalesType: config?.afterSalesTypes?.includes("换货") ? "换货" : (config?.afterSalesTypes?.[0] || ""),
        defective: "",
        snCode: "",
      });
    }
  }, [order, initialData, open]);

  // 智能识别 - 处理图片文件
  const handleSmartInputImageFile = async (file: File) => {
    setSmartInputLoading(true);
    const formDataImg = new FormData();
    formDataImg.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: formDataImg });
      const result = await res.json();
      if (result.success) {
        // API 现在返回公网可访问的签名 URL，直接使用
        setSmartInputImage(result.url);
        setSmartInputLocalImage(result.url);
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

  // 智能识别 - 拖拽处理
  const handleSmartInputDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setSmartInputDragging(true);
  };
  const handleSmartInputDragLeave = () => {
    setSmartInputDragging(false);
  };
  const handleSmartInputDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setSmartInputDragging(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) {
      await handleSmartInputImageFile(file);
    }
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


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    // 字段名映射：前端字段名 -> 数据库字段名
    const fieldMapping: Record<string, string> = {
      afterSalesType: "after_sales_type",
      afterSalesReason: "replace_reason",
      deliveryNo: "new_logistics_no",
      deliveryDate: "delivery_date",
      returnLogisticsNo: "old_logistics_no",
    };

    // 将驼峰格式转换为下划线格式，并做字段名映射
    const formatKey = (key: string) => {
      if (fieldMapping[key]) {
        return fieldMapping[key];
      }
      return key.replace(/([A-Z])/g, "_$1").toLowerCase();
    };

    const submitData: Record<string, string> = {};
    Object.keys(formData).forEach((key) => {
      submitData[formatKey(key)] = formData[key];
    });

    const url = order ? `/api/replace/${order.id}` : "/api/replace";
    const method = order ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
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
          <DialogTitle>{order ? "编辑补发订单" : "新增补发订单"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 智能识别区域 - 仅新增时显示 */}
          {!order && (
            <div className="border rounded-lg p-3 bg-gray-50">
              <button
                type="button"
                onClick={() => setSmartInputOpen(!smartInputOpen)}
                className="flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700"
              >
                <ScanLine className="w-4 h-4" />
                {smartInputOpen ? "收起智能识别" : "智能识别"}
              </button>
              {smartInputOpen && (
                <div className="mt-3 space-y-3">
                  <div className="flex gap-2">
                    <Input
                      value={smartInputText}
                      onChange={(e) => setSmartInputText(e.target.value)}
                      placeholder="粘贴订单文本内容..."
                      className="flex-1"
                    />
                    <Input
                      value={smartInputImage}
                      onChange={(e) => setSmartInputImage(e.target.value)}
                      placeholder="或输入图片URL"
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      onClick={handleSmartInput}
                      disabled={smartInputLoading}
                      size="sm"
                    >
                      {smartInputLoading ? "识别中..." : "开始识别"}
                    </Button>
                  </div>
                  <div
                    onDragOver={handleSmartInputDragOver}
                    onDragLeave={handleSmartInputDragLeave}
                    onDrop={handleSmartInputDrop}
                    onClick={() => smartInputFileRef.current?.click()}
                    className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer ${
                      smartInputDragging ? "border-blue-500 bg-blue-50" : "border-gray-300 hover:border-blue-400"
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      ref={smartInputFileRef}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) await handleSmartInputImageFile(file);
                        e.target.value = "";
                      }}
                    />
                    {smartInputLocalImage ? (
                      <div className="relative inline-block">
                        <img src={smartInputLocalImage} alt="Preview" className="max-h-32 mx-auto rounded" />
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setSmartInputLocalImage(""); setSmartInputImage(""); }}
                          className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-1">
                        <div className="flex gap-3 justify-center">
                          <Upload className="w-8 h-8 text-gray-400" />
                          <Clipboard className="w-8 h-8 text-gray-400" />
                        </div>
                        <p className="text-xs text-gray-500">点击上传、拖拽或直接粘贴图片 (Ctrl+V)</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {/* 第一行：平台、订单编号、姓名 */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">平台</label>
              <select
                value={formData.platform || ""}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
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
          </div>

          {/* 第二行：电话、地址 */}
          <div className="grid grid-cols-2 gap-4">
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
              <label className="text-sm font-medium text-gray-700">地址</label>
              <Input
                value={formData.address || ""}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="地址"
                required
              />
            </div>
          </div>

          {/* 第三行：型号、副品 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">型号</label>
              <ModelSelect
                value={formData.model || ""}
                onChange={(val) => setFormData({ ...formData, model: val })}
                options={modelOptions}
                placeholder="选择型号"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">副品</label>
              <DefectiveSelect
                value={formData.defective || ""}
                onChange={(val) => setFormData({ ...formData, defective: val })}
                options={defectiveOptions}
                placeholder="选择副品"
              />
            </div>
          </div>

          {/* 第四行：售后类型、售后原因 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">售后类型</label>
              <select
                value={formData.afterSalesType || ""}
                onChange={(e) => setFormData({ ...formData, afterSalesType: e.target.value })}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
                required
              >
                <option value="">请选择</option>
                {getReplaceOrderTypes(config?.afterSalesTypes, formData.afterSalesType).map((type) => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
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
          </div>

          {/* 第五行：寄出快递单号、出库日期 */}
          <div className="grid grid-cols-2 gap-4">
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

          {/* 第六行：特殊备注、SN码、退回单号 */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">特殊备注</label>
              <Input
                value={formData.specialNote || ""}
                onChange={(e) => setFormData({ ...formData, specialNote: e.target.value })}
                placeholder="特殊备注"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">SN码</label>
              <Input
                value={formData.snCode || ""}
                onChange={(e) => setFormData({ ...formData, snCode: e.target.value })}
                placeholder="SN码"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退回单号</label>
              <Input
                value={formData.returnLogisticsNo || ""}
                onChange={(e) => setFormData({ ...formData, returnLogisticsNo: e.target.value })}
                placeholder="退回单号"
              />
            </div>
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

