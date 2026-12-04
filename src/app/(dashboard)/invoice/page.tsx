"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback, useRef } from "react";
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
import { CopyableCell } from "@/components/ui/copyable-cell";
import { ModelSelect } from "@/components/ui/model-select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from "@/components/ui/tooltip";
import {
  Search,
  Trash2,
  Edit2,
  Plus,
  ImageIcon,
  Loader2,
  X,
  Sparkles,
  Download,
  Clipboard,
  Calendar,
} from "lucide-react";
import { useConfig, defaultConfig } from "@/contexts/config-context";

// 默认每页条数
const DEFAULT_PAGE_SIZE = 20;

interface Order {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  model: string;
  invoiceAmount: string;
  invoiceInfo: string;
  email: string;
  invoiceDate: string;
  customerServiceNote: string;
  recorder: string;
  createdAt: string;
  updatedAt: string;
}

interface Statistics {
  totalOrders: number;
  totalAmount: string;
}

export default function InvoicePage() {
  const { config: configData, refresh: refreshConfig } = useConfig();
  const [orders, setOrders] = useState<Order[]>([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const activeRequest = useRef<AbortController | null>(null);
  const [statistics, setStatistics] = useState<Statistics>({
    totalOrders: 0,
    totalAmount: "0.00",
  });
  const [filters, setFilters] = usePageState<Record<string, string>>("invoice/page.tsx:filters", {});
  const [searchInput, setSearchInput] = usePageState("invoice/page.tsx:searchInput", "");
  const [currentPage, setCurrentPage] = usePageState("invoice/page.tsx:currentPage", 1);
  const [pageSize, setPageSize] = usePageState("invoice/page.tsx:pageSize", DEFAULT_PAGE_SIZE);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [batchDeleting, setBatchDeleting] = useState(false);
  const [batchDateDialogOpen, setBatchDateDialogOpen] = useState(false);
  const [batchInvoiceDate, setBatchInvoiceDate] = useState("");
  const [batchDateUpdating, setBatchDateUpdating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [recognizing, setRecognizing] = useState(false);
  const [smartInputText, setSmartInputText] = useState("");
  const [smartInputImage, setSmartInputImage] = useState("");
  const [smartInputLoading, setSmartInputLoading] = useState(false);
  const [smartInputOpen, setSmartInputOpen] = useState(true);
  const [smartInputLocalImage, setSmartInputLocalImage] = useState("");
  const smartInputFileRef = useRef<HTMLInputElement>(null);
  const smartInputPasteRef = useRef<HTMLTextAreaElement>(null);
  const [smartInputDragging, setSmartInputDragging] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // 将 config.models 转换为 ModelSelect 需要的格式
  // 使用 config 或 defaultConfig 中的 models
  const modelOptions = (() => {
    const models = (configData?.models && configData.models.length > 0) 
      ? configData.models 
      : defaultConfig.models;
    
    if (!models || models.length === 0) {
      return [];
    }
    return models.map(item => ({
      label: item.name,
      value: item.name,
      children: item.children?.map(child => ({
        label: child,
        value: child
      }))
    }));
  })();

  // 表单状态
  const [formData, setFormData] = useState({
    date: "",
    platform: "",
    orderNo: "",
    model: "",
    invoiceAmount: "",
    invoiceInfo: "",
    email: "",
    invoiceDate: "",
    customerServiceNote: "",
  });

  // Dialog 显示状态
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // 重置表单
  const resetForm = () => {
    // 获取当天日期（YYYY-MM-DD格式）
    const today = new Date().toISOString().split('T')[0];
    setFormData({
      date: today,
      platform: "",
      orderNo: "",
      model: "",
      invoiceAmount: "",
      invoiceInfo: "",
      email: "",
      invoiceDate: "",
      customerServiceNote: "",
    });
    setSmartInputText("");
    setSmartInputImage("");
    setSmartInputLocalImage("");
  };

  // 智能输入处理
  const handleSmartInputImageFile = async (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setSmartInputLocalImage(base64);
      setSmartInputImage(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleSmartInputDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setSmartInputDragging(true);
  };

  const handleSmartInputDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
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

  // 监听粘贴事件
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      if (!isDialogOpen) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            await handleSmartInputImageFile(file);
          }
          break;
        }
      }
    };
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [isDialogOpen]);

  // 当 Dialog 打开时，强制刷新 config 确保 ModelSelect 获取最新数据
  useEffect(() => {
    if (isDialogOpen) {
      refreshConfig();
    }
  }, [isDialogOpen, refreshConfig]);

  const handleSmartInput = async () => {
    if (!smartInputText.trim() && !smartInputImage) {
      alert("请输入订单信息或上传订单图片");
      return;
    }
    setSmartInputLoading(true);
    try {
      // 使用 JSON 格式传递数据，支持 base64 字符串
      const res = await fetch("/api/invoice/recognize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: smartInputText.trim(),
          image: smartInputImage // base64 字符串
        }),
      });
      const data = await res.json();
      if (data.success && data.data) {
        // 匹配平台名称（忽略大小写）
        const matchPlatform = (platform: string | null | undefined): string => {
          if (!platform) return "";
          const platforms = configData?.platforms || [];
          // 先尝试精确匹配
          if (platforms.includes(platform)) return platform;
          // 再尝试忽略大小写匹配
          const lowerPlatform = platform.toLowerCase();
          const matched = platforms.find((p: string) => p.toLowerCase() === lowerPlatform);
          return matched || platform; // 如果没匹配到，返回原值
        };

        setFormData((prev) => ({
          ...prev,
          date: data.data.date || prev.date,
          platform: matchPlatform(data.data.platform),
          orderNo: data.data.orderNo || prev.orderNo,
          model: data.data.model || prev.model,
          invoiceAmount: data.data.invoiceAmount || prev.invoiceAmount,
          invoiceInfo: data.data.invoiceTitle || data.data.invoiceInfo || prev.invoiceInfo,
          email: data.data.email || prev.email,
          invoiceDate: data.data.invoiceDate || prev.invoiceDate,
        }));
        alert("识别成功");
      } else {
        alert(data.error || "识别失败");
      }
    } catch {
      alert("识别请求失败");
    } finally {
      setSmartInputLoading(false);
    }
  };

  // 数据库字段映射到前端字段
  const mapDbToFrontend = (record: Record<string, unknown>): Order => ({
    id: String(record.id || ""),
    date: String(record.date || ""),
    platform: String(record.platform || ""),
    orderNo: String(record.orderNo || ""),
    model: String(record.model || ""),
    invoiceAmount: String(record.invoiceAmount || ""),
    invoiceInfo: String(record.invoiceInfo || ""),
    email: String(record.email || ""),
    invoiceDate: String(record.invoiceDate || ""),
    customerServiceNote: String(record.customerServiceNote || ""),
    recorder: String(record.recorder || ""),
    createdAt: String(record.createdAt || ""),
    updatedAt: String(record.updatedAt || ""),
  });

  const fetchOrders = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setLoadError("");
    const params = new URLSearchParams({ page: String(currentPage), pageSize: String(pageSize) });
    if (filters.search) params.set("search", filters.search);
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);

    try {
      const res = await fetch("/api/invoice?" + params, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) });
      if (res.status === 401) throw new Error("登录已失效，请重新登录");
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.data) || !Number.isSafeInteger(data.total)) throw new Error("发票订单加载失败，请重试");
      if (controller.signal.aborted) return;
      setOrders(data.data.map(mapDbToFrontend));
      setTotalOrders(data.total);
      setStatistics(data.statistics);
      const lastPage = Math.max(1, Math.ceil(data.total / pageSize));
      if (currentPage > lastPage) setCurrentPage(lastPage);
    } catch (error) {
      if (!controller.signal.aborted) setLoadError(error instanceof Error && error.message.startsWith("登录") ? error.message : "发票订单加载失败，请重试");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [currentPage, filters, pageSize]);

  useEffect(() => {
    void fetchOrders();
    return () => activeRequest.current?.abort();
  }, [fetchOrders]);

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, search: searchInput }));
    setCurrentPage(1);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      let url = "/api/invoice";
      let method = "POST";
      let body = formData;

      if (editOrder) {
        url = `/api/invoice/${editOrder.id}`;
        method = "PUT";
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (data.success) {
        resetForm();
        setEditOrder(null);
        setIsDialogOpen(false);
        // 强制刷新数据
        await fetchOrders();
        // 显示成功提示
        alert(editOrder ? "编辑成功" : "新增成功");
      } else {
        alert(data.error || "操作失败");
      }
    } catch (error) {
      alert("操作失败，请重试");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (order: Order) => {
    setFormData({
      date: order.date || "",
      platform: order.platform || "",
      orderNo: order.orderNo || "",
      model: order.model || "",
      invoiceAmount: order.invoiceAmount || "",
      invoiceInfo: order.invoiceInfo || "",
      email: order.email || "",
      invoiceDate: order.invoiceDate || "",
      customerServiceNote: order.customerServiceNote || "",
    });
    setEditOrder(order);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条订单吗？")) return;
    await fetch(`/api/invoice/${id}`, { method: "DELETE" });
    fetchOrders();
  };

  const handleBatchDelete = async () => {
    if (selectedRows.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedRows.size} 条订单吗？`)) return;

    setBatchDeleting(true);
    try {
      const ids = Array.from(selectedRows);
      const res = await fetch("/api/invoice/batch-delete", {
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

  // 批量设置开票日期
  const handleBatchSetDate = async () => {
    if (selectedRows.size === 0 || !batchInvoiceDate) return;

    setBatchDateUpdating(true);
    try {
      const ids = Array.from(selectedRows);
      const promises = ids.map(id =>
        fetch(`/api/invoice/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invoice_date: batchInvoiceDate }),
        })
      );
      await Promise.all(promises);
      setSelectedRows(new Set());
      setBatchDateDialogOpen(false);
      setBatchInvoiceDate("");
      await fetchOrders();
    } finally {
      setBatchDateUpdating(false);
    }
  };

  // 导出汇总
  const handleExport = async () => {
    setExportLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchInput) params.append("search", searchInput);
      if (filters.platform) params.append("platform", filters.platform);
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);

      const res = await fetch(`/api/invoice/export?${params}`);
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `发票订单汇总_${new Date().toISOString().split('T')[0].replace(/-/g, '')}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export failed:", error);
      alert("导出失败，请重试");
    } finally {
      setExportLoading(false);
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

  const paginatedOrders = loading || loadError ? [] : orders;
  const totalPages = Math.max(1, Math.ceil(totalOrders / pageSize));

  return (
    <TooltipProvider>
      <div className="bg-gray-50">
        {/* Header */}
        <div className="bg-blue-600 text-white px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-orange-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 0v12h8V4H6z" clipRule="evenodd" />
              </svg>
              <h1 className="text-lg font-semibold">发票订单</h1>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                className="bg-white/20 border-white/30 text-white hover:bg-white/30"
                onClick={() => {
                  resetForm();
                  setEditOrder(null);
                  setIsDialogOpen(true);
                }}
              >
                <Plus className="w-4 h-4 mr-1" />
                新增订单
              </Button>
              <Button
                variant="outline"
                className="bg-white/20 border-white/30 text-white hover:bg-white/30"
                onClick={handleExport}
                disabled={exportLoading}
              >
                <Download className="w-4 h-4 mr-1" />
                导出汇总
              </Button>
            </div>
          </div>
        </div>

        {/* Statistics */}
        <div className="bg-blue-600 text-white px-5 py-3">
          <div className="flex gap-8 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-white/80">总订单:</span>
              <span className="text-white font-bold text-lg">{statistics.totalOrders}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-white/80">开票总金额:</span>
              <span className="text-white font-bold text-lg">¥{statistics.totalAmount}</span>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white/80 backdrop-blur-xl border-b border-gray-200/50 px-4 py-2">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="搜索订单号、型号、邮箱..."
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
              <select
                value={filters.platform || ""}
                onChange={(e) => {
                  setFilters((prev) => ({ ...prev, platform: e.target.value }));
                  setCurrentPage(1);
                }}
                className="border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option value="">全部平台</option>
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
                variant="outline"
                size="sm"
                onClick={() => {
                  const today = new Date().toISOString().split('T')[0];
                  setFilters((prev) => ({ ...prev, startDate: today, endDate: today }));
                  setCurrentPage(1);
                }}
                className="text-xs px-2"
              >
                今日
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setFilters({});
                  setSearchInput("");
                  setCurrentPage(1);
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                清除筛选
              </Button>
              {selectedRows.size > 0 && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setBatchDateDialogOpen(true)}
                    className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 ml-2"
                  >
                    <Calendar className="w-4 h-4 mr-1" />
                    批量设置开票日期({selectedRows.size})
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
                    <input
                      type="checkbox"
                      checked={paginatedOrders.length > 0 && selectedRows.size === paginatedOrders.length}
                      onChange={handleSelectAll}
                      className="rounded"
                    />
                  </TableHead>
                  <TableHead>登记日期</TableHead>
                  <TableHead>平台</TableHead>
                  <TableHead>订单号</TableHead>
                  <TableHead>型号</TableHead>
                  <TableHead className="w-28 text-right">开票金额</TableHead>
                  <TableHead>发票抬头</TableHead>
                  <TableHead>邮箱号</TableHead>
                  <TableHead>开票日期</TableHead>
                  <TableHead>客服备注</TableHead>
                  <TableHead className="w-24">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedOrders.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={12} className="text-center py-8 text-gray-500">
                      {loading ? <span role="status">正在加载发票订单…</span> : loadError ? <><span role="alert">{loadError}</span><Button variant="link" onClick={() => void fetchOrders()}>重试</Button></> : "暂无数据"}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedOrders.map((order, index) => (
                    <TableRow key={order.id} className={index % 2 === 1 ? "bg-gray-50/50" : ""}>
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedRows.has(order.id)}
                          onChange={() => handleSelectRow(order.id)}
                          className="rounded"
                        />
                      </TableCell>
                      <TableCell>{order.date}</TableCell>
                      <TableCell>{order.platform}</TableCell>
                      <TableCell className="font-mono text-sm whitespace-nowrap"><CopyableCell value={order.orderNo} maxLength={999} /></TableCell>
                      <TableCell>{order.model}</TableCell>
                      <TableCell className="w-28 text-right">¥{order.invoiceAmount}</TableCell>
                      <TableCell className="max-w-[150px] truncate">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">{order.invoiceInfo || "-"}</span>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-md whitespace-pre-wrap">
                            {order.invoiceInfo || "无"}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell><CopyableCell value={order.email} /></TableCell>
                      <TableCell>{order.invoiceDate}</TableCell>
                      <TableCell className="max-w-[150px] truncate">
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="cursor-help">{order.customerServiceNote || "-"}</span>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-md whitespace-pre-wrap">
                            {order.customerServiceNote || "无"}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEdit(order)}
                            className="p-1 hover:bg-gray-200 rounded transition-colors"
                          >
                            <Edit2 className="w-4 h-4 text-blue-600" />
                          </button>
                          <button
                            onClick={() => {
                              // 复制订单信息到新增表单（排除发票日期）
                              setFormData({
                                date: new Date().toISOString().split("T")[0],
                                platform: order.platform || "",
                                orderNo: order.orderNo || "",
                                model: order.model || "",
                                invoiceAmount: order.invoiceAmount || "",
                                invoiceInfo: order.invoiceInfo || "",
                                email: order.email || "",
                                invoiceDate: "",
                                customerServiceNote: order.customerServiceNote || "",
                              });
                              setEditOrder(null);
                              setIsDialogOpen(true);
                            }}
                            className="p-1 hover:bg-blue-100 rounded transition-colors"
                            title="复制新增"
                          >
                            <Clipboard className="w-4 h-4 text-blue-500" />
                          </button>
                          <button
                            onClick={() => handleDelete(order.id)}
                            className="p-1 hover:bg-gray-200 rounded transition-colors"
                          >
                            <Trash2 className="w-4 h-4 text-red-600" />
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
          <div className="flex items-center justify-between mt-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">每页显示</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="border border-gray-300 rounded px-2 py-1 text-sm"
              >
                <option value="10">10</option>
                <option value="20">20</option>
                <option value="50">50</option>
                <option value="100">100</option>
              </select>
              <span className="text-sm text-gray-500">条</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">
                共 {totalOrders} 条，第 {currentPage}/{totalPages || 1} 页
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage((p) => Math.min(totalPages || 1, p + 1))}
                disabled={currentPage >= totalPages}
              >
                下一页
              </Button>
            </div>
          </div>
        </div>

        {/* Add/Edit Dialog */}
        {isDialogOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              {/* Dialog Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b">
                <h2 className="text-lg font-semibold">{editOrder ? "编辑发票订单" : "新增发票订单"}</h2>
                <button
                  onClick={() => {
                    resetForm();
                    setEditOrder(null);
                    setIsDialogOpen(false);
                  }}
                  className="p-1 hover:bg-gray-100 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Dialog Content */}
              <div className="p-6 space-y-4">
                {/* 智能录入 */}
                <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  <div 
                    className="flex items-center justify-between mb-3 cursor-pointer"
                    onClick={() => setSmartInputOpen(!smartInputOpen)}
                  >
                    <div className="flex items-center gap-2 text-gray-700">
                      <Sparkles className="w-5 h-5 text-blue-500" />
                      <span className="font-medium">智能识别</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSmartInput();
                        }}
                        disabled={smartInputLoading || (!smartInputText.trim() && !smartInputImage)}
                        className="px-4 py-1.5 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed text-sm flex items-center gap-1 mr-4"
                      >
                        {smartInputLoading ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            识别中...
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            开始识别
                          </>
                        )}
                      </button>
                      <span className="text-gray-400 text-sm">
                        {smartInputOpen ? "收起" : "展开"}
                      </span>
                    </div>
                  </div>
                  
                  {smartInputOpen && (
                    <div className="space-y-3">
                      {/* 文本输入 */}
                      <textarea
                        ref={smartInputPasteRef}
                        value={smartInputText}
                        onChange={(e) => setSmartInputText(e.target.value)}
                        placeholder="粘贴订单文本信息"
                        className="w-full border border-gray-300 rounded p-2 text-sm resize-none h-16"
                        disabled={smartInputLoading}
                      />
                      
                      {/* 图片URL输入 */}
                      <input
                        type="text"
                        value={smartInputLocalImage?.startsWith('http') ? smartInputLocalImage : ''}
                        onChange={(e) => {
                          const url = e.target.value;
                          if (url) {
                            setSmartInputImage(url);
                            setSmartInputLocalImage(url);
                          }
                        }}
                        placeholder="或输入图片URL"
                        className="w-full border border-gray-300 rounded p-2 text-sm"
                        disabled={smartInputLoading}
                      />
                      
                      {/* 拖拽上传区域 */}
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
                              onClick={(e) => { e.stopPropagation(); setSmartInputLocalImage(""); setSmartInputImage(""); }}
                              className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-gray-500">
                            <ImageIcon className="w-8 h-8" />
                            <span className="text-sm">点击上传 / 拖拽上传 / Ctrl+V 粘贴图片</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">登记日期</label>
                    <Input
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">平台</label>
                    <select
                      value={formData.platform}
                      onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                      className="w-full border border-gray-300 rounded px-3 py-2"
                    >
                      <option value="">请选择</option>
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
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">订单号</label>
                    <Input
                      value={formData.orderNo}
                      onChange={(e) => setFormData({ ...formData, orderNo: e.target.value })}
                      placeholder="请输入订单号"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">型号</label>
                    <ModelSelect
                      value={formData.model || ""}
                      onChange={(value) => setFormData({ ...formData, model: value })}
                      options={modelOptions}
                      placeholder="搜索或选择型号"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">开票金额</label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.invoiceAmount}
                      onChange={(e) => setFormData({ ...formData, invoiceAmount: e.target.value })}
                      placeholder="请输入开票金额"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">邮箱号</label>
                    <Input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="请输入邮箱号"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">开票日期</label>
                    <Input
                      type="date"
                      value={formData.invoiceDate}
                      onChange={(e) => setFormData({ ...formData, invoiceDate: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">发票抬头</label>
                  <textarea
                    value={formData.invoiceInfo}
                    onChange={(e) => setFormData({ ...formData, invoiceInfo: e.target.value })}
                    placeholder="请输入发票抬头（公司名称、税号等）"
                    className="w-full border border-gray-300 rounded px-3 py-2 h-20 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">客服备注</label>
                  <textarea
                    value={formData.customerServiceNote}
                    onChange={(e) => setFormData({ ...formData, customerServiceNote: e.target.value })}
                    placeholder="请输入客服备注"
                    className="w-full border border-gray-300 rounded px-3 py-2 h-20 resize-none"
                  />
                </div>
              </div>

              {/* Dialog Footer */}
              <div className="flex justify-end gap-3 px-6 py-4 border-t">
                <Button
                  variant="outline"
                  onClick={() => {
                    resetForm();
                    setEditOrder(null);
                    setIsDialogOpen(false);
                  }}
                >
                  取消
                </Button>
                <Button onClick={handleSubmit} disabled={isSubmitting}>
                  {isSubmitting ? "提交中..." : editOrder ? "保存" : "新增"}
                </Button>
              </div>
            </div>
          </div>
        )}
        {/* 批量设置开票日期弹窗 */}
        {batchDateDialogOpen && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg w-[400px]">
              <div className="flex items-center justify-between px-6 py-4 border-b">
                <h3 className="text-lg font-semibold">批量设置开票日期</h3>
                <button onClick={() => setBatchDateDialogOpen(false)} className="text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6">
                <p className="text-sm text-gray-600 mb-4">
                  将为选中的 <span className="font-medium text-blue-600">{selectedRows.size}</span> 条订单设置开票日期
                </p>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">开票日期</label>
                  <Input
                    type="date"
                    value={batchInvoiceDate}
                    onChange={(e) => setBatchInvoiceDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 px-6 py-4 border-t">
                <Button variant="outline" onClick={() => setBatchDateDialogOpen(false)}>
                  取消
                </Button>
                <Button onClick={handleBatchSetDate} disabled={!batchInvoiceDate || batchDateUpdating}>
                  {batchDateUpdating ? "设置中..." : "确认设置"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
