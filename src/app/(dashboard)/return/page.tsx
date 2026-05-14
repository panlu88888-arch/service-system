"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Trash2, Edit2, ChevronLeft, ChevronRight, Plus, Download, BarChart3, TableIcon, ArrowDownFromLine, Sparkles, Upload, FileText, Loader2, ScanLine, ImageIcon, Clipboard, X } from "lucide-react";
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
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ImportFromAfterSalesDialog } from "@/components/ui/import-from-after-sales-dialog";
import SmartInputDialog from "@/app/components/SmartInputDialog";

import { CopyableCell } from "@/components/ui/copyable-cell";
import { ReasonSelect } from "@/components/ui/reason-select";
import { ModelSelect } from "@/components/ui/model-select";
import { DefectiveSelect } from "@/components/ui/defective-select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useConfig } from "@/contexts/config-context";
import { convertDefectivesToOptions } from "@/config/options";
import { AfterSalesOrder } from "@/types";

// 列定义
const ALL_COLUMNS = [
  { key: "refundDate", label: "退款日期", default: true },
  { key: "platform", label: "平台", default: true },
  { key: "orderNo", label: "订单编号", default: true },
  { key: "customerName", label: "客户姓名", default: true },
  { key: "phone", label: "电话", default: true },
  { key: "address", label: "地址", default: false },
  { key: "refundAmount", label: "退款金额", default: false },
  { key: "afterSalesType", label: "售后类型", default: false },
  { key: "returnReason", label: "售后原因", default: false },
  { key: "remark", label: "备注", default: false },
  { key: "returnLogisticsNo", label: "退回物流单号", default: false },
  { key: "arrivalDate", label: "到仓日期", default: false },
  { key: "model", label: "型号", default: false },
  { key: "snCode", label: "SN码", default: false },
  { key: "defective", label: "副品", default: false },
  { key: "customerServiceNote", label: "客服备注", default: true },
  { key: "refundStatus", label: "退款状态", default: false },
] as const;

type ColumnKey = typeof ALL_COLUMNS[number]["key"];

// 默认每页条数
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

interface ReturnOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  returnReason: string;
  afterSalesReason: string;
  remark: string;
  special_note: string;
  returnLogisticsNo: string;
  refundAmount: string;
  refundStatus: string;
  specialNote: string;
  model: string;
  defective: string;
  recorder: string;
  refundDate: string;
  arrivalDate: string;
  snCode: string;
  afterSalesType: string;
  customerServiceNote: string;
  createdAt: string;
}

const refundStatuses = ["待处理", "处理中", "已完成", "已拒绝"];

// 时间工具函数
const getDateRange = (type: string) => {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  
  // 使用本地时间格式化日期
  const formatDate = (d: Date) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };
  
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
      // 本月1日到今天
      const thisMonthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      return { startDate: formatDate(thisMonthStart), endDate: formatDate(today) };
    case "lastMonth":
      // 上月1日到上月最后一天
      const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
      return { startDate: formatDate(lastMonthStart), endDate: formatDate(lastMonthEnd) };
    default:
      return { startDate: "", endDate: "" };
  }
};

export default function ReturnPage() {
  const { config } = useConfig();
  const [orders, setOrders] = useState<ReturnOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>(() => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const thisMonthStart = new Date(year, month, 1);
    const thisMonthEnd = new Date(year, month + 1, 0); // 本月最后一天
    return {
      startDate: formatDate(thisMonthStart),
      endDate: formatDate(thisMonthEnd),
      models: "双键盘,双键盘+音箱",
    };
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<ReturnOrder | null>(null);
  const [activeTab, setActiveTab] = useState("orders");
  const [activePlatformTab, setActivePlatformTab] = useState("all");
  const [activeStatusTab, setActiveStatusTab] = useState("all");
  const [timeRange, setTimeRange] = useState("thisMonth");
  const [customRange, setCustomRange] = useState({ start: "", end: "" });
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importData, setImportData] = useState<Record<string, string> | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [analysisTimeType, setAnalysisTimeType] = useState("thisMonth");
  const [analysisStartDate, setAnalysisStartDate] = useState("");
  const [analysisEndDate, setAnalysisEndDate] = useState("");
  const [analysisData, setAnalysisData] = useState<{ total: number; reasons: Array<{ reason: string; count: number; percentage: string }> } | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [returnRateData, setReturnRateData] = useState<{ data: Array<{ platform: string; salesCount: number; returnCount: number; returnRate: string }>; totals: { salesCount: number; returnCount: number; returnRate: string } } | null>(null);
  const [returnRateLoading, setReturnRateLoading] = useState(false);
  const [returnRateTimeType, setReturnRateTimeType] = useState("thisMonth");
  const [returnRateStartDate, setReturnRateStartDate] = useState("");
  const [returnRateEndDate, setReturnRateEndDate] = useState("");
  const [columnSelectorOpen, setColumnSelectorOpen] = useState(false);
  const [reasonsExpanded, setReasonsExpanded] = useState(false);
  
  // 列可见性状态 - 默认全部显示
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("return_columns");
      if (saved) {
        return new Set(JSON.parse(saved));
      }
    }
    return new Set(ALL_COLUMNS.filter(c => c.default).map(c => c.key));
  });

  // 保存列配置到 localStorage
  const saveColumnConfig = (columns: Set<string>) => {
    localStorage.setItem("return_columns", JSON.stringify([...columns]));
    setVisibleColumns(columns);
  };

  // 切换列可见性
  const toggleColumn = (key: string) => {
    const newColumns = new Set(visibleColumns);
    if (newColumns.has(key)) {
      if (newColumns.size > 1) { // 至少保留一列
        newColumns.delete(key);
      }
    } else {
      newColumns.add(key);
    }
    saveColumnConfig(newColumns);
  };

  // 显示全部列
  const showAllColumns = () => {
    saveColumnConfig(new Set(ALL_COLUMNS.map(c => c.key)));
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 获取分析日期范围
  const fetchAnalysis = useCallback(async () => {
    if (activeTab !== "analysis") return;
    setAnalysisLoading(true);
    try {
      const range = getAnalysisDateRange(analysisTimeType);
      const params = new URLSearchParams();
      if (range.start) params.append("startDate", range.start);
      if (range.end) params.append("endDate", range.end);

      const res = await fetch(`/api/return/analytics?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setAnalysisData(data.data);
      }
    } catch (error) {
      console.error("获取分析数据失败:", error);
    } finally {
      setAnalysisLoading(false);
    }
  }, [activeTab, analysisTimeType, analysisStartDate, analysisEndDate]);

  // 获取分析日期范围（统一版本）
  const getAnalysisDateRange = (type: string) => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    const startOfMonth = `${year}-${String(month + 1).padStart(2, '0')}-01`;
    const endOfMonth = `${year}-${String(month + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    switch (type) {
      case "thisMonth":
        return { start: startOfMonth, end: todayStr };
      case "custom":
        return { start: analysisStartDate, end: analysisEndDate };
      default:
        return { start: "", end: "" };
    }
  };

  // 获取退货率汇总数据
  const fetchReturnRate = useCallback(async () => {
    if (activeTab !== "analysis") return;
    setReturnRateLoading(true);
    try {
      const today = new Date();
      // 使用本地时间格式，避免时区偏移
      const formatDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      let startDate = "", endDate = formatDate(today);
      
      if (returnRateTimeType === "thisMonth") {
        startDate = formatDate(new Date(today.getFullYear(), today.getMonth(), 1));
      } else if (returnRateTimeType === "custom") {
        startDate = returnRateStartDate;
        endDate = returnRateEndDate;
      }
      
      const params = new URLSearchParams();
      if (startDate) params.append("startDate", startDate);
      if (endDate) params.append("endDate", endDate);
      // 只统计双键盘/双键盘+音箱型号
      params.append("models", "双键盘,双键盘+音箱");

      const res = await fetch(`/api/return/return-rate?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setReturnRateData(data);
      }
    } catch (error) {
      console.error("获取退货率数据失败:", error);
    } finally {
      setReturnRateLoading(false);
    }
  }, [activeTab, returnRateTimeType, returnRateStartDate, returnRateEndDate]);

  useEffect(() => {
    if (activeTab === "analysis") {
      fetchAnalysis();
      fetchReturnRate();
    }
  }, [activeTab, fetchAnalysis, fetchReturnRate]);

  // 将 config.models 转换为 ModelSelect 需要的格式
  const modelOptions = config?.models?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map((child: { name: string; children?: (string | { name: string })[] }) => {
      // 检查 child 是否有 children 属性（三级分类）
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map((grandChild) => ({
            // 兼容字符串和对象两种格式
            label: typeof grandChild === 'string' ? grandChild : grandChild.name,
            value: typeof grandChild === 'string' ? grandChild : grandChild.name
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
  const defectiveOptions = convertDefectivesToOptions(config?.defectives);

  // 从售后订单导入
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleImportFromAfterSales = (afterSalesOrder: any) => {
    // 提取价格数字（去除 ¥ 符号）
    const extractPrice = (priceStr: string | null | undefined): string => {
      if (!priceStr) return "";
      const match = priceStr.toString().match(/[\d.]+/);
      return match ? match[0] : "";
    };

    // 匹配平台名称（忽略大小写）
    const matchPlatform = (platform: string | null | undefined): string => {
      if (!platform) return "";
      const platforms = config?.platforms || [];
      // 先尝试精确匹配
      if (platforms.includes(platform)) return platform;
      // 再尝试忽略大小写匹配
      const lowerPlatform = platform.toLowerCase();
      const matched = platforms.find(p => p.toLowerCase() === lowerPlatform);
      return matched || platform; // 如果没匹配到，返回原值
    };

    // 设置导入数据并打开新增对话框
    // 退款金额默认原订单价格，售后类型和售后原因默认原订单数据（可手动修改）
    const importDataObj: Record<string, string> = {
      date: afterSalesOrder.date || "",
      platform: matchPlatform(afterSalesOrder.platform),
      orderNo: afterSalesOrder.order_no || "",
      customerName: afterSalesOrder.customer_name || "",
      phone: afterSalesOrder.phone || "",
      address: afterSalesOrder.address || "",
      price: afterSalesOrder.price || "",
      refundAmount: extractPrice(afterSalesOrder.price),
      afterSalesReason: afterSalesOrder.after_sales_reason || "",
      afterSalesType: "退货", // 强制设为"退货"
      returnLogisticsNo: afterSalesOrder.return_logistics_no || "",
      specialNote: afterSalesOrder.special_note || "",
      remark: afterSalesOrder.special_note || "", // 备注使用特殊备注的值
      model: afterSalesOrder.model || "",
      defective: afterSalesOrder.defective || "",
      recorder: afterSalesOrder.recorder || "",
      customerServiceNote: afterSalesOrder.customer_service_note || "",
    };
    setImportData(importDataObj);
    setImportDialogOpen(false);
    setAddDialogOpen(true);
  };

  // 智能录入成功回调
  const handleSmartInputSuccess = (data: Record<string, string>) => {
    // 匹配平台名称（忽略大小写）
    const matchPlatform = (platform: string | null | undefined): string => {
      if (!platform) return "";
      const platforms = config?.platforms || [];
      // 先尝试精确匹配
      if (platforms.includes(platform)) return platform;
      // 再尝试忽略大小写匹配
      const lowerPlatform = platform.toLowerCase();
      const matched = platforms.find(p => p.toLowerCase() === lowerPlatform);
      return matched || platform; // 如果没匹配到，返回原值
    };

    setImportData({
      date: data.date || new Date().toISOString().split("T")[0],
      platform: matchPlatform(data.platform),
      orderNo: data.orderNo || "",
      customerName: data.customerName || "",
      phone: data.phone || "",
      address: data.address || "",
      refundAmount: data.price || "",
      afterSalesReason: data.afterSalesReason || "",
      note: data.note || "",
      returnLogisticsNo: data.returnLogisticsNo || "",
      warehouseDate: data.warehouseDate || data.到仓日期 || data.仓库日期 || data.arrivalDate || "",
      refundStatus: data.refundStatus || "待处理",
      model: data.model || "",
      defective: data.defective || data.defectiveProduct || data.副品 || "",
      snCode: data.snCode || data.SN码 || data.serialNumber || "",
      afterSalesType: data.afterSalesType || "退货",
    });
    setAddDialogOpen(true);
  };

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
      const res = await fetch("/api/return/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      
      // 清空文件输入
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      
      if (data.success) {
        // 导入成功后清除时间筛选，显示全部数据
        setFilters({});
        setTimeRange("");
        // 重新获取数据
        await fetchOrders();
        alert(data.message || `成功导入 ${data.imported} 条订单`);
      } else {
        alert(data.error || "导入失败");
      }
    } catch (error) {
      alert("导入失败，请检查文件格式");
    } finally {
      setImporting(false);
    }
  };

  // 初始化时间范围和分析日期为到仓时间范围
  useEffect(() => {
    // 列表时间范围默认"本月"
    const range = getDateRange("thisMonth");
    setFilters((prev) => ({ ...prev, startDate: range.startDate, endDate: range.endDate }));
    setTimeRange("thisMonth");
    
    // 分析时间范围默认到仓时间范围
    const fetchArrivalDateRange = async () => {
      try {
        const res = await fetch("/api/return/arrival-date-range");
        const data = await res.json();
        if (data.success && data.data.minDate && data.data.maxDate) {
          setAnalysisStartDate(data.data.minDate);
          setAnalysisEndDate(data.data.maxDate);
        }
      } catch (error) {
        console.error("获取到仓时间范围失败:", error);
      }
    };
    fetchArrivalDateRange();
  }, []);

  // 数据库字段映射到前端字段
  const mapDbToFrontend = (record: Record<string, unknown>): ReturnOrder => ({
    id: String(record.id || ""),
    date: String(record.date || ""),
    platform: String(record.platform || ""),
    orderNo: String(record.order_no || ""),
    customerName: String(record.customer_name || ""),
    phone: String(record.phone || ""),
    address: String(record.address || ""),
    price: String(record.price || ""),
    returnReason: String(record.return_reason || ""),
    afterSalesReason: String(record.return_reason || ""),
    remark: String(record.remark || ""),
    special_note: String(record.special_note || ""),
    returnLogisticsNo: String(record.return_logistics_no || ""),
    refundAmount: String(record.refund_amount || record.price || ""),
    refundStatus: String(record.refund_status || "待处理"),
    specialNote: String(record.remark || ""),
    model: String(record.model || ""),
    defective: String(record.defective || ""),
    recorder: String(record.recorder || ""),
    refundDate: String(record.refund_date || record.date || ""),  // 退款日期
    arrivalDate: String(record.arrival_date || ""),
    snCode: String(record.sn_code || ""),
    afterSalesType: String(record.after_sales_type || "退货"),
    customerServiceNote: String(record.customer_service_note || ""),
    createdAt: String(record.created_at || ""),
  });

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.platform) params.set("platform", filters.platform);
      if (filters.refundStatus) params.set("refundStatus", filters.refundStatus);
      if (filters.startDate) params.set("startDate", filters.startDate);
      if (filters.endDate) params.set("endDate", filters.endDate);

      const res = await fetch(`/api/return?${params.toString()}`);
      const data = await res.json();
      // 将数据库字段名映射到前端字段名
      const orders = Array.isArray(data.data) ? data.data.map(mapDbToFrontend) : [];
      setOrders(orders);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // 处理时间范围切换
  const handleTimeRangeChange = (type: string) => {
    setTimeRange(type);
    if (type === "custom") {
      setFilters((prev) => ({ ...prev, startDate: customRange.start, endDate: customRange.end }));
    } else if (type !== "") {
      const range = getDateRange(type);
      setFilters((prev) => ({ ...prev, startDate: range.startDate, endDate: range.endDate }));
    }
  };

  // 处理自定义日期变化
  const handleCustomDateChange = () => {
    if (customRange.start && customRange.end) {
      setFilters((prev) => ({ ...prev, startDate: customRange.start, endDate: customRange.end }));
    }
  };

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, search: searchInput }));
    setCurrentPage(1);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条订单吗？")) return;
    await fetch(`/api/return/${id}`, { method: "DELETE" });
    fetchOrders();
  };

  const handleBatchDelete = async () => {
    if (selectedRows.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedRows.size} 条订单吗？`)) return;
    
    setBatchDeleting(true);
    try {
      const ids = Array.from(selectedRows);
      
      // 调用批量删除API
      const res = await fetch("/api/return/batch-delete", {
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

  // CSV转义函数：处理包含逗号、引号或换行符的内容
  const escapeCSV = (value: string): string => {
    if (value.includes(",") || value.includes('"') || value.includes("\n") || value.includes("\r")) {
      return `"${value.replace(/"/g, '""')}"`;
    }
    return value;
  };

  const [exportLoading, setExportLoading] = useState(false);
  const [exportSelectedLoading, setExportSelectedLoading] = useState(false);

  // 导出全部
  const handleExport = async () => {
    setExportLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchInput) params.append("search", searchInput);
      if (filters.platform && filters.platform !== "all") params.append("platform", filters.platform);
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);

      const response = await fetch(`/api/return/export?${params.toString()}`);
      
      // 检查响应类型，处理错误情况
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        // API返回了JSON错误
        const result = await response.json();
        alert(result.error || "导出失败");
        return;
      }
      
      if (!response.ok) throw new Error("导出失败");

      const blob = await response.blob();
      
      // 检查blob大小，防止空白文件
      if (blob.size < 100) {
        alert("导出文件异常，请重试");
        return;
      }
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `退货订单汇总_${new Date().toISOString().split("T")[0]}.xlsx`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("导出失败:", error);
      alert("导出失败，请重试");
    } finally {
      setExportLoading(false);
    }
  };

  // 导出选中
  const handleExportSelected = async () => {
    if (selectedRows.size === 0) {
      alert("请先选择要导出的订单");
      return;
    }
    setExportSelectedLoading(true);
    try {
      const res = await fetch("/api/return/export-selected", {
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
        a.download = result.filename || `退货订单选中_${new Date().toISOString().split("T")[0]}.xlsx`;
        a.click();
        window.URL.revokeObjectURL(url);
      } else {
        alert(result.error || "导出失败");
      }
    } catch (error) {
      console.error("导出选中失败:", error);
      alert("导出失败，请重试");
    } finally {
      setExportSelectedLoading(false);
    }
  };

  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.refundStatus === "待处理").length,
    completed: orders.filter(o => o.refundStatus === "已完成").length,
    platformStats: (config?.platforms || []).map(p => ({
      platform: p,
      count: orders.filter(o => o.platform === p).length
    })).filter(s => s.count > 0),
    reasonStats: orders.reduce((acc, o) => {
      const reason = o.returnReason || "未知";
      acc[reason] = (acc[reason] || 0) + 1;
      return acc;
    }, {} as Record<string, number>),
    totalRefund: orders.reduce((sum, o) => sum + (parseFloat(o.refundAmount) || 0), 0),
  };

  // 平台退款金额汇总
  const platformRefundStats = useMemo(() => {
    const statsMap: Record<string, number> = {};
    orders.forEach(order => {
      const platform = order.platform || "未知";
      const amount = parseFloat(order.refundAmount) || 0;
      statsMap[platform] = (statsMap[platform] || 0) + amount;
    });
    return Object.entries(statsMap)
      .map(([platform, amount]) => ({ platform, amount }))
      .sort((a, b) => b.amount - a.amount);
  }, [orders]);

  // 根据选中平台和状态过滤订单
  const filteredOrders = useMemo(() => {
    let result = orders;
    
    // 按平台过滤
    if (activePlatformTab !== "all") {
      result = result.filter(order => order.platform === activePlatformTab);
    }
    
    // 按状态过滤
    if (activeStatusTab !== "all") {
      result = result.filter(order => order.refundStatus === activeStatusTab);
    }
    
    return result;
  }, [orders, activePlatformTab, activeStatusTab]);

  const paginatedOrders = filteredOrders.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  // 当平台或状态切换时重置页码
  useEffect(() => {
    setCurrentPage(1);
  }, [activePlatformTab, activeStatusTab]);

  return (
    <div className="bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-5 h-5 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z" />
            </svg>
            <h1 className="text-lg font-semibold">退货订单</h1>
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
              onClick={() => setAddDialogOpen(true)}
            >
              <Plus className="w-4 h-4 mr-1" /> 新增订单
            </Button>
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => fileInputRef.current?.click()}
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
              ref={fileInputRef}
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={handleImport}
            />
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={handleExport}
              disabled={exportLoading}
            >
              <Download className="w-4 h-4 mr-1" /> {exportLoading ? "导出中..." : "导出汇总"}
            </Button>
            {selectedRows.size > 0 && (
              <Button
                variant="outline"
                className="bg-green-500/80 border-green-400 text-white hover:bg-green-500"
                onClick={handleExportSelected}
                disabled={exportSelectedLoading}
              >
                <Download className="w-4 h-4 mr-1" /> {exportSelectedLoading ? "导出中..." : `导出选中(${selectedRows.size})`}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Time Range Filter */}
      <div className="bg-white border-b border-gray-200 px-4 py-2">
        <div className="flex items-center gap-3 text-sm">
          <span className="text-gray-600 whitespace-nowrap">时间:</span>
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
            {timeRange === "custom" && (
              <div className="flex items-center gap-1 ml-1">
                <Input
                  type="date"
                  value={customRange.start}
                  onChange={(e) => setCustomRange({ ...customRange, start: e.target.value })}
                  className="w-28 text-sm h-8"
                />
                <span className="text-gray-400">-</span>
                <Input
                  type="date"
                  value={customRange.end}
                  onChange={(e) => setCustomRange({ ...customRange, end: e.target.value })}
                  className="w-28 text-sm h-8"
                />
                <Button size="sm" onClick={handleCustomDateChange} className="h-8">确定</Button>
              </div>
            )}
          </div>
          <span className="text-gray-500 ml-2 whitespace-nowrap">
            {filters.startDate} 至 {filters.endDate}
          </span>
        </div>
      </div>

      {/* Tab 切换 */}
      <div className="bg-white border-b border-gray-200 px-4 py-2">
        <div className="flex gap-2">
          <Button
            variant={activeTab === "orders" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("orders")}
            className={activeTab === "orders" ? "bg-blue-500" : ""}
          >
            <TableIcon className="w-4 h-4 mr-1" /> 订单列表
          </Button>
          <Button
            variant={activeTab === "analysis" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("analysis")}
            className={activeTab === "analysis" ? "bg-blue-500" : ""}
          >
            <BarChart3 className="w-4 h-4 mr-1" /> 退货分析
          </Button>
        </div>
      </div>

      {/* 订单列表 */}
      {activeTab === "orders" && (
        <>
          {/* 搜索和筛选 */}
          <div className="bg-white border-b border-gray-200 px-4 py-2">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1">
                <Input
                  placeholder="搜索..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                  className="w-48 text-sm h-8"
                />
                <Button variant="outline" size="sm" onClick={handleSearch} className="h-8">
                  <Search className="w-4 h-4" />
                </Button>
                <Popover open={columnSelectorOpen} onOpenChange={setColumnSelectorOpen}>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="h-8 text-xs">
                      <TableIcon className="w-4 h-4 mr-1" /> 列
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
              <div className="flex items-center gap-1">
                <select
                  value={filters.platform || ""}
                  onChange={(e) => setFilters((prev) => ({ ...prev, platform: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm h-8"
                >
                  <option value="">平台</option>
                  {config?.platforms?.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
                <select
                  value={filters.refundStatus || ""}
                  onChange={(e) => setFilters((prev) => ({ ...prev, refundStatus: e.target.value }))}
                  className="border border-gray-300 rounded px-2 py-1 text-sm h-8"
                >
                  <option value="">状态</option>
                  {refundStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <select
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                  className="border border-gray-300 rounded px-2 py-1 text-sm h-8"
                >
                  {PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>{size}条</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 统计信息 */}
          <div className="bg-gray-50 px-4 py-1 flex items-center gap-4 text-xs text-gray-600">
            <span>共 <span className="font-semibold text-blue-600">{filteredOrders.length}</span> 条</span>
            <span className="text-gray-300">|</span>
            <span>待处理: <span className="font-semibold text-orange-500">{stats.pending}</span></span>
            <span className="text-gray-300">|</span>
            <span>已完成: <span className="font-semibold text-green-500">{stats.completed}</span></span>
            <span className="text-gray-300">|</span>
            <span>退款: <span className="font-semibold text-red-500">¥{stats.totalRefund.toFixed(2)}</span></span>
          </div>

          {/* 批量操作 */}
          {selectedRows.size > 0 && (
            <div className="bg-blue-50 px-4 py-2 flex items-center gap-4">
              <span className="text-sm text-blue-700">已选择 <span className="font-semibold">{selectedRows.size}</span> 条订单</span>
              <Button variant="destructive" size="sm" onClick={handleBatchDelete} disabled={batchDeleting}>
                <Trash2 className="w-4 h-4 mr-1" /> 批量删除
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSelectedRows(new Set())}>
                取消选择
              </Button>
            </div>
          )}

          {/* 表格 - 固定高度支持滚动 */}
          <div className="bg-white mx-4 mt-2 rounded shadow-sm">
            <div className="overflow-auto" style={{ maxHeight: 'calc(100vh - 320px)' }}>
              <table className="w-full">
                <thead className="bg-gray-100 border-b border-gray-200 sticky top-0 z-10">
                  <tr>
                    <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 w-10 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={paginatedOrders.length > 0 && selectedRows.size === paginatedOrders.length}
                        onChange={handleSelectAll}
                        className="rounded"
                      />
                    </th>
                    {visibleColumns.has("refundDate") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">退款日期</th>}
                    {visibleColumns.has("platform") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">平台</th>}
                    {visibleColumns.has("orderNo") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">订单编号</th>}
                    {visibleColumns.has("customerName") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">客户姓名</th>}
                    {visibleColumns.has("phone") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">电话</th>}
                    {visibleColumns.has("address") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600">地址</th>}
                    {visibleColumns.has("refundAmount") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">退款金额</th>}
                    {visibleColumns.has("afterSalesType") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">售后类型</th>}
                    {visibleColumns.has("returnReason") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">售后原因</th>}
                    {visibleColumns.has("remark") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">备注</th>}
                    {visibleColumns.has("returnLogisticsNo") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">退回物流单号</th>}
                    {visibleColumns.has("arrivalDate") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">到仓日期</th>}
                    {visibleColumns.has("model") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">型号</th>}
                    {visibleColumns.has("defective") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">副品</th>}
                    {visibleColumns.has("customerServiceNote") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">客服备注</th>}
                    {visibleColumns.has("snCode") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">SN码</th>}
                    {visibleColumns.has("refundStatus") && <th className="px-2 py-2 text-left text-sm font-medium text-gray-600 whitespace-nowrap">退款状态</th>}
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600 w-20 whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {loading ? (
                    <tr>
                      <td colSpan={visibleColumns.size + 2} className="px-4 py-12 text-center text-gray-500">
                        <Loader2 className="w-8 h-8 animate-spin mx-auto" />
                        <span className="ml-2">加载中...</span>
                      </td>
                    </tr>
                  ) : paginatedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={visibleColumns.size + 2} className="px-4 py-12 text-center text-gray-500">
                        暂无数据
                      </td>
                    </tr>
                  ) : (
                    paginatedOrders.map((order) => (
                      <tr key={order.id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 w-10 whitespace-nowrap">
                          <input
                            type="checkbox"
                            checked={selectedRows.has(order.id)}
                            onChange={() => handleSelectRow(order.id)}
                            className="rounded"
                          />
                        </td>
                        {visibleColumns.has("refundDate") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.refundDate || order.date}</td>}
                        {visibleColumns.has("platform") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.platform}</td>}
                        {visibleColumns.has("orderNo") && <td className="px-4 py-3 text-sm whitespace-nowrap"><CopyableCell value={order.orderNo} maxLength={999} /></td>}
                        {visibleColumns.has("customerName") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.customerName}</td>}
                        {visibleColumns.has("phone") && <td className="px-4 py-3 text-sm whitespace-nowrap"><CopyableCell value={order.phone} /></td>}
                        {visibleColumns.has("address") && (
                          <td className="px-4 py-3 text-sm text-gray-500 whitespace-normal max-w-xs truncate">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span>{order.address}</span>
                              </TooltipTrigger>
                              <TooltipContent side="top" className="max-w-sm whitespace-pre-wrap break-all">
                                {order.address}
                              </TooltipContent>
                            </Tooltip>
                          </td>
                        )}
                        {visibleColumns.has("refundAmount") && <td className="px-4 py-3 text-sm text-red-600 font-medium whitespace-nowrap">{order.refundAmount ? `¥${order.refundAmount}` : "-"}</td>}
                        {visibleColumns.has("afterSalesType") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.afterSalesType || order.returnReason}</td>}
                        {visibleColumns.has("returnReason") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.returnReason}</td>}
                        {visibleColumns.has("remark") && <td className="px-4 py-3 text-sm text-gray-500 whitespace-normal" title={order.special_note}>{order.special_note || "-"}</td>}
                        {visibleColumns.has("returnLogisticsNo") && <td className="px-4 py-3 text-sm whitespace-nowrap"><CopyableCell value={order.returnLogisticsNo || "-"} /></td>}
                        {visibleColumns.has("arrivalDate") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.arrivalDate || "-"}</td>}
                        {visibleColumns.has("model") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.model || "-"}</td>}
                        {visibleColumns.has("defective") && <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{order.defective || "-"}</td>}
                        {visibleColumns.has("customerServiceNote") && <td className="px-4 py-3 text-sm text-gray-500 whitespace-normal" title={order.customerServiceNote}>{order.customerServiceNote || "-"}</td>}
                        {visibleColumns.has("snCode") && <td className="px-4 py-3 text-sm whitespace-nowrap"><CopyableCell value={order.snCode || "-"} /></td>}
                        {visibleColumns.has("refundStatus") && <td className="px-4 py-3 text-sm whitespace-nowrap">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            order.refundStatus === "已完成" ? "bg-green-100 text-green-700" :
                            order.refundStatus === "处理中" ? "bg-blue-100 text-blue-700" :
                            order.refundStatus === "已拒绝" ? "bg-red-100 text-red-700" :
                            "bg-yellow-100 text-yellow-700"
                          }`}>
                            {order.refundStatus}
                          </span>
                        </td>}
                        <td className="px-4 py-3 w-20 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditOrder(order);
                                setEditDialogOpen(true);
                              }}
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDelete(order.id)}
                            >
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 分页 */}
            {totalPages > 1 && (
              <div className="bg-white px-4 py-2 flex items-center justify-between border-t border-gray-200 text-sm">
                <span className="text-gray-500">
                  第 {currentPage} / {totalPages} 页，共 {filteredOrders.length} 条
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let page = i + 1;
                    if (totalPages > 5) {
                      if (currentPage > 3) {
                        page = currentPage - 2 + i;
                        if (page > totalPages) page = totalPages - 4 + i;
                      }
                    }
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        className={currentPage === page ? "bg-blue-500" : ""}
                      >
                        {page}
                      </Button>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* 分析透视图 - 左右两栏布局 */}
      {activeTab === "analysis" && (
        <div className="flex gap-4 m-4">
          {/* 左侧：退货原因分析 */}
          <div className="flex-1 bg-white p-6 rounded-lg shadow-sm">
            <div className="flex flex-wrap items-center gap-4 mb-4">
              <h2 className="text-lg font-semibold text-gray-800">退货原因分析（双键盘/双键盘+音箱）</h2>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-600">时间范围:</span>
                <div className="flex gap-2">
                  <Button
                    variant={analysisTimeType === "thisMonth" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAnalysisTimeType("thisMonth")}
                    className={analysisTimeType === "thisMonth" ? "bg-blue-500" : ""}
                  >
                    本月
                  </Button>
                  <Button
                    variant={analysisTimeType === "custom" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setAnalysisTimeType("custom")}
                    className={analysisTimeType === "custom" ? "bg-blue-500" : ""}
                  >
                    自定义
                  </Button>
                </div>
                {analysisTimeType === "custom" && (
                  <div className="flex items-center gap-2 ml-2">
                    <Input
                      type="date"
                      value={analysisStartDate}
                      onChange={(e) => setAnalysisStartDate(e.target.value)}
                      className="w-36 text-sm"
                    />
                    <span className="text-gray-400">-</span>
                    <Input
                      type="date"
                      value={analysisEndDate}
                      onChange={(e) => setAnalysisEndDate(e.target.value)}
                      className="w-36 text-sm"
                    />
                    <Button size="sm" onClick={fetchAnalysis}>查询</Button>
                  </div>
                )}
              </div>
            </div>

            {analysisLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                <span className="ml-2 text-gray-500">加载中...</span>
              </div>
            ) : analysisData && analysisData.total > 0 ? (
              <div className="space-y-3">
                <div className="text-sm text-gray-500 mb-4">
                  共 <span className="font-semibold text-blue-600">{analysisData.total}</span> 条退货记录，<span className="font-semibold">{analysisData.reasons.length}</span> 种退货原因
                </div>
                <div className="grid gap-3">
                  {(reasonsExpanded ? analysisData.reasons : analysisData.reasons.slice(0, 5)).map((item, index) => (
                    <div key={item.reason} className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                      <div className="w-8 h-8 flex items-center justify-center bg-blue-100 text-blue-600 font-semibold rounded-full">
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-sm font-medium text-gray-800">{item.reason}</span>
                          <span className="text-sm text-gray-500">
                            <span className="font-semibold text-blue-600">{item.count}</span> 条 ({item.percentage}%)
                          </span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${item.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {analysisData.reasons.length > 5 && (
                  <button
                    onClick={() => setReasonsExpanded(!reasonsExpanded)}
                    className="mt-3 text-sm text-blue-600 hover:text-blue-800 font-medium"
                  >
                    {reasonsExpanded ? "收起" : `展开全部 ${analysisData.reasons.length} 种原因`}
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>暂无数据</p>
              </div>
            )}
          </div>

          {/* 右侧：退货率汇总 */}
          <div className="flex-1 bg-white p-6 rounded-lg shadow-sm">
            <div className="flex flex-wrap items-center gap-4 mb-4">
              <h2 className="text-lg font-semibold text-gray-800">退货率汇总（双键盘/双键盘+音箱）</h2>
              <div className="flex items-center gap-4">
                <span className="text-sm text-gray-600">时间范围:</span>
                <div className="flex gap-2">
                  <Button
                    variant={returnRateTimeType === "thisMonth" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setReturnRateTimeType("thisMonth")}
                    className={returnRateTimeType === "thisMonth" ? "bg-blue-500" : ""}
                  >
                    本月
                  </Button>
                  <Button
                    variant={returnRateTimeType === "custom" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setReturnRateTimeType("custom")}
                    className={returnRateTimeType === "custom" ? "bg-blue-500" : ""}
                  >
                    自定义
                  </Button>
                </div>
                {returnRateTimeType === "custom" && (
                  <div className="flex items-center gap-2 ml-2">
                    <Input
                      type="date"
                      value={returnRateStartDate}
                      onChange={(e) => setReturnRateStartDate(e.target.value)}
                      className="w-36 text-sm"
                    />
                    <span className="text-gray-400">-</span>
                    <Input
                      type="date"
                      value={returnRateEndDate}
                      onChange={(e) => setReturnRateEndDate(e.target.value)}
                      className="w-36 text-sm"
                    />
                    <Button size="sm" onClick={fetchReturnRate}>查询</Button>
                  </div>
                )}
              </div>
            </div>

            {returnRateLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-green-500" />
                <span className="ml-2 text-gray-500">加载中...</span>
              </div>
            ) : returnRateData && returnRateData.data.length > 0 ? (
              <div>
                <div className="overflow-auto max-h-[calc(100vh-400px)]">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium text-gray-600">平台</th>
                        <th className="px-3 py-2 text-right font-medium text-gray-600">销售数量</th>
                        <th className="px-3 py-2 text-right font-medium text-gray-600">退货数量</th>
                        <th className="px-3 py-2 text-right font-medium text-gray-600">退货率</th>
                      </tr>
                    </thead>
                    <tbody>
                      {returnRateData.data.map((item) => (
                        <tr key={item.platform} className="border-b border-gray-100 hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium text-gray-800">{item.platform}</td>
                          <td className="px-3 py-2 text-right text-gray-600">{item.salesCount}</td>
                          <td className="px-3 py-2 text-right text-red-500">{item.returnCount}</td>
                          <td className="px-3 py-2 text-right">
                            <span className={`font-semibold ${parseFloat(item.returnRate) > 50 ? 'text-red-600' : parseFloat(item.returnRate) > 20 ? 'text-orange-500' : 'text-green-600'}`}>
                              {item.returnRate}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-100 font-semibold">
                      <tr>
                        <td className="px-3 py-2 text-gray-800">合计</td>
                        <td className="px-3 py-2 text-right text-gray-800">{returnRateData.totals.salesCount}</td>
                        <td className="px-3 py-2 text-right text-red-600">{returnRateData.totals.returnCount}</td>
                        <td className="px-3 py-2 text-right text-blue-600">{returnRateData.totals.returnRate}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-gray-500">
                <BarChart3 className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                <p>暂无数据</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialogs */}
      <ReturnOrderDialog
        open={addDialogOpen}
        onOpenChange={(open) => {
          setAddDialogOpen(open);
          if (!open) setImportData(null); // 关闭时清除导入数据
        }}
        onSuccess={() => { fetchOrders(); setAddDialogOpen(false); setImportData(null); }}
        initialData={importData || undefined}
      />
      <ReturnOrderDialog
        open={editDialogOpen}
        onOpenChange={(open) => {
          setEditDialogOpen(open);
          if (!open) {
            setEditOrder(null);
          }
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

type ReturnOrderFormData = Record<string, string>;

function ReturnOrderDialog({ open, onOpenChange, order, onSuccess, initialData }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order?: ReturnOrder | null;
  onSuccess: () => void;
  initialData?: ReturnOrderFormData;
}) {
  const { config } = useConfig();
  const today = new Date().toISOString().split("T")[0];
  const [formData, setFormData] = useState<Record<string, string>>({
    date: today,
    refundDate: today,
    arrivalDate: today,
    refundStatus: "待处理",
  });
  const [saving, setSaving] = useState(false);
  // 智能识别状态
  const [smartInputText, setSmartInputText] = useState("");
  const [smartInputImage, setSmartInputImage] = useState("");
  const [smartInputLoading, setSmartInputLoading] = useState(false);
  const [smartInputOpen, setSmartInputOpen] = useState(false);
  const [smartInputLocalImage, setSmartInputLocalImage] = useState("");
  const smartInputFileRef = useRef<HTMLInputElement>(null);
  const smartInputPasteRef = useRef<HTMLDivElement>(null);
  const [smartInputDragging, setSmartInputDragging] = useState(false);

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map((child: { name: string; children?: (string | { name: string })[] }) => {
      // 检查 child 是否有 children 属性（三级分类）
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map((grandChild) => ({
            // 兼容字符串和对象两种格式
            label: typeof grandChild === 'string' ? grandChild : grandChild.name,
            value: typeof grandChild === 'string' ? grandChild : grandChild.name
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

  // 将 config.models 转换为 ModelSelect 需要的格式
  const modelOptions = config?.models?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  // 将 config.defectives 转换为 DefectiveSelect 需要的格式
  const defectiveOptions = convertDefectivesToOptions(config?.defectives);

  // 监听 initialData 变化，当从售后订单导入时同步表单数据
  useEffect(() => {
    if (order) {
      // 编辑模式
      setFormData({
        date: order.date,
        platform: order.platform,
        orderNo: order.orderNo,
        customerName: order.customerName,
        phone: order.phone,
        address: order.address,
        price: order.price,
        returnReason: order.returnReason,
        remark: order.special_note || "",
        returnLogisticsNo: order.returnLogisticsNo,
        refundAmount: order.refundAmount,
        refundStatus: order.refundStatus,
        specialNote: order.specialNote,
        model: order.model,
        recorder: order.recorder,
        refundDate: order.refundDate || "",
        arrivalDate: order.arrivalDate || "",
        snCode: order.snCode || "",
        afterSalesType: order.afterSalesType || "",
        customerServiceNote: order.customerServiceNote || "",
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
        returnReason: initialData.afterSalesReason || "",
        remark: initialData.remark || initialData.specialNote || "",
        returnLogisticsNo: initialData.returnLogisticsNo || "",
        refundAmount: initialData.refundAmount || initialData.price || "", // 优先使用导入的退款金额
        refundStatus: "待处理",
        specialNote: initialData.specialNote || "",
        model: initialData.model || "",
        recorder: initialData.recorder || "",
        refundDate: new Date().toISOString().split("T")[0],
        arrivalDate: new Date().toISOString().split("T")[0],
        snCode: "",
        afterSalesType: initialData.afterSalesType || "",
        defective: initialData.defective || "",
        customerServiceNote: initialData.customerServiceNote || initialData.customer_service_note || "",
      });
    } else if (open) {
      // 新增模式（仅在对话框打开时重置）
      const today = new Date().toISOString().split("T")[0];
      setFormData({ date: today, refundDate: today, arrivalDate: today, refundStatus: "待处理", afterSalesType: "退货" });
    }
  }, [order, initialData, open]);

  // 智能识别 - 处理图片文件
  const handleSmartInputImageFile = async (file: File) => {
    setSmartInputLoading(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: formData });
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
        body: JSON.stringify({
          text: smartInputText || null,
          imageUrl: smartInputImage || null,
        }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        // 合并识别结果到表单，字段名映射
        setFormData(prev => ({
          ...prev,
          // 智能识别字段映射到表单字段
          date: data.data.date || prev.date,
          platform: data.data.platform || prev.platform,
          orderNo: data.data.orderNo || prev.orderNo,
          customerName: data.data.customerName || prev.customerName,
          phone: data.data.phone || prev.phone,
          address: data.data.address || prev.address,
          price: data.data.price || prev.price,
          refundAmount: data.data.price || prev.refundAmount,
          afterSalesType: data.data.afterSalesType || prev.afterSalesType,
          returnReason: data.data.afterSalesReason || prev.returnReason,
          remark: data.data.note || prev.remark,
          specialNote: data.data.note || prev.specialNote,
          returnLogisticsNo: data.data.returnLogisticsNo || prev.returnLogisticsNo,
          arrivalDate: data.data.warehouseDate || data.data.到仓日期 || data.data.仓库日期 || data.data.arrivalDate || prev.arrivalDate,
          model: data.data.model || prev.model,
          defective: data.data.defective || data.data.defectiveProduct || data.data.副品 || prev.defective,
          snCode: data.data.snCode || data.data.SN码 || data.data.serialNumber || prev.snCode,
        }));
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
    console.log("提交表单数据:", formData);
    setSaving(true);

    const url = order ? `/api/return/${order.id}` : "/api/return";
    const method = order ? "PUT" : "POST";

    // 将驼峰格式转换为下划线格式
    const submitData: Record<string, unknown> = {
      date: formData.date,
      platform: formData.platform,
      order_no: formData.orderNo,
      customer_name: formData.customerName,
      phone: formData.phone,
      address: formData.address,
      price: formData.price,
      refund_amount: formData.refundAmount,
      return_reason: formData.returnReason,
      return_logistics_no: formData.returnLogisticsNo,
      model: formData.model,
      special_note: formData.specialNote || formData.remark,
      refund_status: formData.refundStatus || "待处理",
      after_sales_type: formData.afterSalesType,
      defective: formData.defective,
      sn_code: formData.snCode,
      arrival_date: formData.arrivalDate,
      refund_date: formData.refundDate,
      remark: formData.remark,
      recorder: formData.recorder,
      customer_service_note: formData.customerServiceNote,
    };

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
          <DialogTitle>{order ? "编辑退货订单" : "新增退货订单"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 智能识别区域 */}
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
                  ref={smartInputPasteRef}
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
          {/* 第一行：平台、订单编号 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">平台</label>
              <select
                value={formData.platform || ""}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                className="w-full h-10 border border-gray-300 rounded px-3 text-sm"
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
          </div>

          {/* 第二行：姓名、电话 */}
          <div className="grid grid-cols-2 gap-4">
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
              />
            </div>
          </div>

          {/* 第三行：地址、退款金额 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">地址</label>
              <Input
                value={formData.address || ""}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="地址"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退款金额</label>
              <Input
                type="number"
                step="0.01"
                value={formData.refundAmount || ""}
                onChange={(e) => setFormData({ ...formData, refundAmount: e.target.value })}
                placeholder="退款金额"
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
                className="w-full h-10 border border-gray-300 rounded px-3 text-sm"
              >
                <option value="">请选择</option>
                {config?.afterSalesTypes?.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">售后原因</label>
              <ReasonSelect
                value={formData.returnReason || ""}
                onChange={(val) => setFormData({ ...formData, returnReason: val })}
                options={reasonOptions}
                placeholder="选择或输入售后原因"
              />
            </div>
          </div>

          {/* 第五行：备注、退回物流单号 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">备注</label>
              <Input
                value={formData.remark || ""}
                onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                placeholder="备注"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退回物流单号</label>
              <Input
                value={formData.returnLogisticsNo || ""}
                onChange={(e) => setFormData({ ...formData, returnLogisticsNo: e.target.value })}
                placeholder="物流单号"
              />
            </div>
          </div>

          {/* 第六行：到仓日期、退款日期、退款状态 */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">到仓日期</label>
              <Input
                type="date"
                value={formData.arrivalDate || ""}
                onChange={(e) => setFormData({ ...formData, arrivalDate: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退款日期</label>
              <Input
                type="date"
                value={formData.refundDate || ""}
                onChange={(e) => setFormData({ ...formData, refundDate: e.target.value })}
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退款状态</label>
              <select
                value={formData.refundStatus || "待处理"}
                onChange={(e) => setFormData({ ...formData, refundStatus: e.target.value })}
                className="w-full h-10 border border-gray-300 rounded px-3 text-sm"
              >
                {refundStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* 第七行：型号、副品 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">型号</label>
              <ModelSelect
                value={formData.model || ""}
                onChange={(value) => setFormData({ ...formData, model: value })}
                options={modelOptions}
                placeholder="搜索或选择型号"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">副品</label>
              <DefectiveSelect
                value={formData.defective || ""}
                onChange={(value) => setFormData({ ...formData, defective: value })}
                options={defectiveOptions}
                placeholder="搜索或选择副品"
              />
            </div>
          </div>

          {/* 第八行：客服备注、SN码 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">客服备注</label>
              <Input
                value={formData.customerServiceNote || ""}
                onChange={(e) => setFormData({ ...formData, customerServiceNote: e.target.value })}
                placeholder="客服备注"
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

// 从售后订单导入对话框
function AddReturnDialog({ open, onOpenChange, onSuccess, initialData }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  initialData?: ReturnOrder;
}) {
  const { config } = useConfig();
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map((child: { name: string; children?: (string | { name: string })[] }) => {
      // 检查 child 是否有 children 属性（三级分类）
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map((grandChild) => ({
            // 兼容字符串和对象两种格式
            label: typeof grandChild === 'string' ? grandChild : grandChild.name,
            value: typeof grandChild === 'string' ? grandChild : grandChild.name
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

  // 将 config.models 转换为 ModelSelect 需要的格式
  const modelOptions = config?.models?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  // 将 config.defectives 转换为 DefectiveSelect 需要的格式
  const defectiveOptions = convertDefectivesToOptions(config?.defectives);

  useEffect(() => {
    if (open) {
      if (initialData?.id) {
        // 编辑模式 - 将 ReturnOrder 转换为 Record<string, string>
        const orderRecord: Record<string, string> = {
          refundDate: (initialData as unknown as ReturnOrder).refundDate || "",
          platform: (initialData as unknown as ReturnOrder).platform || "",
          orderNo: (initialData as unknown as ReturnOrder).orderNo || "",
          customerName: (initialData as unknown as ReturnOrder).customerName || "",
          phone: (initialData as unknown as ReturnOrder).phone || "",
          address: (initialData as unknown as ReturnOrder).address || "",
          price: (initialData as unknown as ReturnOrder).price || "",
          refundAmount: (initialData as unknown as ReturnOrder).refundAmount || "",
          model: (initialData as unknown as ReturnOrder).model || "",
          snCode: (initialData as unknown as ReturnOrder).snCode || "",
          afterSalesType: (initialData as unknown as ReturnOrder).afterSalesType || "",
          returnReason: (initialData as unknown as ReturnOrder).returnReason || "",
          remark: (initialData as unknown as ReturnOrder).remark || "",
          returnLogisticsNo: (initialData as unknown as ReturnOrder).returnLogisticsNo || "",
          arrivalDate: (initialData as unknown as ReturnOrder).arrivalDate || "",
          specialNote: (initialData as unknown as ReturnOrder).specialNote || "",
          defective: (initialData as unknown as ReturnOrder).defective || "",
          refundStatus: (initialData as unknown as ReturnOrder).refundStatus || "",
        };
        setFormData(orderRecord);
      } else if (initialData) {
        // 从售后订单导入模式
        setFormData({
          ...initialData,
          returnReason: initialData.returnReason || "",
          remark: initialData.specialNote || initialData.remark || "",
          returnLogisticsNo: initialData.returnLogisticsNo || "",
          refundAmount: initialData.price || "",
          customerServiceNote: initialData.customerServiceNote || "",
          refundStatus: "待处理",
          refundDate: new Date().toISOString().split("T")[0],
          arrivalDate: new Date().toISOString().split("T")[0],
          snCode: "",
          afterSalesType: initialData.afterSalesType || "",
        });
      } else {
        // 新增模式
        setFormData({
          date: new Date().toISOString().split("T")[0],
          refundStatus: "待处理",
        });
      }
    }
  }, [open, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        onSuccess();
        onOpenChange(false);
      }
    } catch (error) {
      console.error("Save failed:", error);
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="px-6 py-4 border-b">
          <DialogTitle className="text-lg font-semibold">{initialData?.id ? "编辑订单" : "新增退货订单"}</DialogTitle>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 第一行：平台、订单编号 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">平台</label>
              <select value={formData.platform || ""} onChange={(e) => setFormData({ ...formData, platform: e.target.value })} className="w-full border border-gray-300 rounded px-3 py-2" required>
                <option value="">请选择</option>
                {config?.platforms?.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">订单编号</label>
              <Input value={formData.orderNo || ""} onChange={(e) => setFormData({ ...formData, orderNo: e.target.value })} placeholder="订单编号" required />
            </div>
          </div>

          {/* 第二行：姓名、电话 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">姓名</label>
              <Input value={formData.customerName || ""} onChange={(e) => setFormData({ ...formData, customerName: e.target.value })} placeholder="姓名" required />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">电话</label>
              <Input value={formData.phone || ""} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="电话" />
            </div>
          </div>

          {/* 第三行：地址、退款金额 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">地址</label>
              <Input value={formData.address || ""} onChange={(e) => setFormData({ ...formData, address: e.target.value })} placeholder="地址" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退款金额</label>
              <Input value={formData.refundAmount || ""} onChange={(e) => setFormData({ ...formData, refundAmount: e.target.value })} placeholder="退款金额" />
            </div>
          </div>

          {/* 第四行：售后类型、售后原因 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">售后类型</label>
              <select value={formData.afterSalesType || ""} onChange={(e) => setFormData({ ...formData, afterSalesType: e.target.value })} className="w-full border border-gray-300 rounded px-3 py-2">
                <option value="">请选择</option>
                {config?.afterSalesTypes?.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">售后原因</label>
              <ReasonSelect
                value={formData.returnReason || ""}
                onChange={(val) => setFormData({ ...formData, returnReason: val })}
                options={reasonOptions}
                placeholder="选择或输入售后原因"
              />
            </div>
          </div>

          {/* 第五行：备注、退回物流单号 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">备注</label>
              <Input value={formData.remark || ""} onChange={(e) => setFormData({ ...formData, remark: e.target.value })} placeholder="备注" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退回物流单号</label>
              <Input value={formData.returnLogisticsNo || ""} onChange={(e) => setFormData({ ...formData, returnLogisticsNo: e.target.value })} placeholder="退回物流单号" />
            </div>
          </div>

          {/* 第六行：到仓日期、退款日期、退款状态 */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">到仓日期</label>
              <Input type="date" value={formData.arrivalDate || ""} onChange={(e) => setFormData({ ...formData, arrivalDate: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退款日期</label>
              <Input type="date" value={formData.date || ""} onChange={(e) => setFormData({ ...formData, date: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">退款状态</label>
              <select value={formData.refundStatus || "待处理"} onChange={(e) => setFormData({ ...formData, refundStatus: e.target.value })} className="w-full border border-gray-300 rounded px-3 py-2">
                {refundStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>

          {/* 第七行：型号、副品 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">型号</label>
              <ModelSelect
                value={formData.model || ""}
                onChange={(value) => setFormData({ ...formData, model: value })}
                options={modelOptions}
                placeholder="搜索或选择型号"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">副品</label>
              <DefectiveSelect
                value={formData.defective || ""}
                onChange={(value) => setFormData({ ...formData, defective: value })}
                options={defectiveOptions}
                placeholder="搜索或选择副品"
              />
            </div>
          </div>

          {/* 第八行：客服备注、SN码 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium text-gray-700">客服备注</label>
              <Input value={formData.customerServiceNote || ""} onChange={(e) => setFormData({ ...formData, customerServiceNote: e.target.value })} placeholder="客服备注" />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">SN码</label>
              <Input value={formData.snCode || ""} onChange={(e) => setFormData({ ...formData, snCode: e.target.value })} placeholder="SN码" />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>取消</Button>
            <Button type="submit" disabled={saving}>{saving ? "保存中..." : "保存"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

