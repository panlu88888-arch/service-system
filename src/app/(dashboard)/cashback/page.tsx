"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback, useRef } from "react";
import { useConfig } from "@/contexts/config-context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { CopyableCell } from "@/components/ui/copyable-cell";
import { Plus, Search, Trash2, Edit, ChevronLeft, ChevronRight, Upload, X, Image as ImageIcon, Download, FileSpreadsheet, Clipboard, CalendarDays } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface CashbackOrder {
  id: string;
  date: string;
  platform: string;
  order_no: string;
  customer_name: string;
  price: string;
  cashback_reason: string;
  cashback_amount: string;
  cashback_account: string;
  cashback_date: string;
  account_set: string;
  chat_screenshot?: string;
  has_screenshot?: boolean;
  recorder: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export default function CashbackPage() {
  const { config } = useConfig();
  const [data, setData] = useState<CashbackOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = usePageState("cashback/page.tsx:page", 1);
  const [pageSize, setPageSize] = usePageState("cashback/page.tsx:pageSize", 10);
  const [search, setSearch] = usePageState("cashback/page.tsx:search", "");
  const [platform, setPlatform] = usePageState("cashback/page.tsx:platform", "");
  const [startDate, setStartDate] = usePageState<Date | undefined>("cashback/page.tsx:startDate", undefined);
  const [endDate, setEndDate] = usePageState<Date | undefined>("cashback/page.tsx:endDate", undefined);
  const [timeType, setTimeType] = usePageState<"all" | "thisMonth" | "custom">("cashback/page.tsx:timeType", "all");
  const [startDateStr, setStartDateStr] = usePageState("cashback/page.tsx:startDateStr", "");
  const [endDateStr, setEndDateStr] = usePageState("cashback/page.tsx:endDateStr", "");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const activeRequest = useRef<AbortController | null>(null);
  const [attachmentBusy, setAttachmentBusy] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<CashbackOrder | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ success: number; error: number; message: string; errors?: { row: number; order_no: string; reason: string }[] } | null>(null);
  const [screenshotDragging, setScreenshotDragging] = useState(false);
  const screenshotReader = useRef<FileReader | null>(null);
  const [readingScreenshot, setReadingScreenshot] = useState(false);
  const [screenshotError, setScreenshotError] = useState("");
  const [savingOrder, setSavingOrder] = useState(false);
  const [batchDateDialogOpen, setBatchDateDialogOpen] = useState(false);
  const [batchDate, setBatchDate] = useState("");
  const [batchDateSaving, setBatchDateSaving] = useState(false);

  // Form state
  const [formData, setFormData] = useState({
    date: "",
    platform: "",
    order_no: "",
    customer_name: "",
    price: "",
    cashback_reason: "",
    cashback_amount: "",
    cashback_account: "",
    cashback_date: "",
    account_set: "",
    chat_screenshot: "",
    recorder: "",
  });



  const fetchData = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({
        view: "list",
        page: page.toString(),
        pageSize: pageSize.toString(),
      });
      if (search) params.append("search", search);
      if (platform) params.append("platform", platform);
      if (startDate) params.append("startDate", format(startDate, "yyyy-MM-dd"));
      if (endDate) params.append("endDate", format(endDate, "yyyy-MM-dd"));

      const res = await fetch("/api/cashback?" + params, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]) });
      if (res.status === 401) throw new Error("登录已失效，请重新登录");
      const json = await res.json();
      if (!res.ok || !Array.isArray(json.data) || !Number.isSafeInteger(json.total)) throw new Error("返现订单加载失败，请重试");
      if (controller.signal.aborted) return;
      setData(json.data);
      setTotal(json.total);
      const lastPage = Math.max(1, Math.ceil(json.total / pageSize));
      if (page > lastPage) setPage(lastPage);
    } catch (error) {
      if (!controller.signal.aborted) setLoadError(error instanceof Error && error.message.startsWith("登录") ? error.message : "返现订单加载失败，请重试");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [page, pageSize, search, platform, startDate, endDate]);

  useEffect(() => {
    fetchData();
    return () => activeRequest.current?.abort();
  }, [fetchData]);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handlePlatformChange = (value: string) => {
    setPlatform(value === "all" ? "" : value);
    setPage(1);
  };

  const handleDateChange = (type: "start" | "end", date: Date | undefined) => {
    if (type === "start") {
      setStartDate(date);
    } else {
      setEndDate(date);
    }
    setPage(1);
  };

  const handleTimeTypeChange = (type: "all" | "thisMonth" | "custom") => {
    setTimeType(type);
    if (type === "all") {
      setStartDate(undefined);
      setEndDate(undefined);
    } else if (type === "thisMonth") {
      const now = new Date();
      const year = now.getFullYear();
      const month = now.getMonth();
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      setStartDate(firstDay);
      setEndDate(lastDay);
    }
    setPage(1);
  };

  const handleClearDates = () => {
    setStartDate(undefined);
    setEndDate(undefined);
    setTimeType("custom");
    setPage(1);
  };

  // 根据平台获取默认账套
  const getDefaultAccountSet = (platform: string): string => {
    if (["抖音", "得物格势", "视频号格势店", "京东自营"].includes(platform)) {
      return "常州格势";
    }
    if (["拼多多旗舰店", "有品"].includes(platform)) {
      return "深圳视感";
    }
    return "常州视感";
  };

  const handleFormPlatformChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      platform: value,
      account_set: getDefaultAccountSet(value),
    }));
  };

  const handleAdd = () => {
    setEditingOrder(null);
    setFormData({
      date: format(new Date(), "yyyy-MM-dd"),
      platform: "",
      order_no: "",
      customer_name: "",
      price: "",
      cashback_reason: "",
      cashback_amount: "",
      cashback_account: "",
      cashback_date: "",
      account_set: "",
      chat_screenshot: "",
      recorder: "",
    });
    setDialogOpen(true);
  };

  async function openAttachment(order: CashbackOrder, onLoad: (screenshot: string) => void) {
    if (attachmentBusy) return;
    if (order.chat_screenshot || !order.has_screenshot) {
      onLoad(order.chat_screenshot || "");
      return;
    }
    setAttachmentBusy(true);
    try {
      const response = await fetch("/api/cashback/" + encodeURIComponent(order.id), { cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error("凭证加载失败");
      const body = await response.json();
      if (typeof body.screenshot !== "string") throw new Error("凭证加载失败");
      onLoad(body.screenshot);
    } catch {
      alert("聊天凭证加载失败，请重试");
    } finally {
      setAttachmentBusy(false);
    }
  }

  const handleEdit = (order: CashbackOrder) => void openAttachment(order, (screenshot) => {
    setEditingOrder(order);
    setFormData({
      date: order.date || "",
      platform: order.platform || "",
      order_no: order.order_no || "",
      customer_name: order.customer_name || "",
      price: order.price || "",
      cashback_reason: order.cashback_reason || "",
      cashback_amount: order.cashback_amount || "",
      cashback_account: order.cashback_account || "",
      cashback_date: order.cashback_date || "",
      account_set: order.account_set || "",
      chat_screenshot: screenshot,
      recorder: order.recorder || "",
    });
    setDialogOpen(true);
  });

  // 批量导入
  const handleImport = async () => {
    if (!importFile) return;
    setImporting(true);
    setImportResult(null);
    try {
      const formData = new FormData();
      formData.append("file", importFile);
      const res = await fetch("/api/cashback/import", {
        method: "POST",
        body: formData,
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "导入失败");
      const importData = {
        success: result.successCount,
        error: result.errorCount,
        message: `成功导入 ${result.successCount} 条，失败 ${result.errorCount} 条`,
        errors: result.errors || [],
      };
      setImportResult(importData);
      fetchData();
    } catch (error: any) {
      setImportResult({
        success: 0,
        error: 1,
        message: error.message || "导入失败",
      });
    } finally {
      setImporting(false);
    }
  };

  // 下载导入模板
  const downloadTemplate = async () => {
    try {
      const response = await fetch("/api/cashback/template");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "返现订单导入模板.xlsx";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("下载模板失败:", error);
      alert("下载模板失败");
    }
  };

  // 导出汇总
  const handleExport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append("search", search);
      if (platform) params.append("platform", platform);
      if (startDate) params.append("startDate", format(startDate, "yyyy-MM-dd"));
      if (endDate) params.append("endDate", format(endDate, "yyyy-MM-dd"));

      const res = await fetch(`/api/cashback/export?${params}`);
      
      // 检查响应类型，处理错误情况
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const result = await res.json();
        alert(result.error || "导出失败");
        return;
      }
      
      const blob = await res.blob();
      
      // 检查blob大小，防止空白文件
      if (blob.size < 100) {
        alert("导出文件异常，请重试");
        return;
      }
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `返现订单汇总_${format(new Date(), "yyyyMMdd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export failed:", error);
      alert("导出失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  // 导出选中
  const handleExportSelected = async () => {
    if (selectedIds.length === 0) {
      alert("请先选择要导出的订单");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/cashback/export-selected", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const result = await res.json();
        alert(result.error || "导出失败");
        return;
      }
      
      const blob = await res.blob();
      if (blob.size < 100) {
        alert("导出文件异常，请重试");
        return;
      }
      
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `返现订单选中导出_${format(new Date(), "yyyyMMdd")}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export selected failed:", error);
      alert("导出失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (screenshotReader.current || savingOrder) return;
    setSavingOrder(true);
    try {
      if (editingOrder) {
        const res = await fetch(`/api/cashback/${editingOrder.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || "更新失败");
      } else {
        const res = await fetch("/api/cashback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        const data = await res.json();
        if (!res.ok || data.error) throw new Error(data.error || "添加失败");
      }
      stopScreenshotRead();
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Save failed:", error);
      alert(error instanceof Error ? error.message : "操作失败");
    } finally {
      setSavingOrder(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条记录吗？")) return;
    try {
      const res = await fetch(`/api/cashback/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("删除失败");
      fetchData();
    } catch (error) {
      console.error("Delete failed:", error);
      alert("删除失败");
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedIds.length} 条记录吗？`)) return;
    try {
      const res = await fetch("/api/cashback/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds }),
      });
      if (!res.ok) throw new Error("批量删除失败");
      setSelectedIds([]);
      fetchData();
    } catch (error) {
      console.error("Batch delete failed:", error);
      alert("批量删除失败");
    }
  };

  const handleBatchUpdateDate = async () => {
    if (!batchDate) {
      alert("请选择返现日期");
      return;
    }
    setBatchDateSaving(true);
    try {
      const res = await fetch("/api/cashback/batch-update-date", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedIds, cashback_date: batchDate }),
      });
      if (!res.ok) throw new Error("批量设置失败");
      const result = await res.json();
      alert(result.message || `已成功更新 ${selectedIds.length} 条记录的返现日期`);
      setBatchDateDialogOpen(false);
      setBatchDate("");
      setSelectedIds([]);
      fetchData();
    } catch (error) {
      console.error("Batch update date failed:", error);
      alert("批量设置返现日期失败");
    } finally {
      setBatchDateSaving(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(data.map((item) => item.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelect = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds(selectedIds.filter((i) => i !== id));
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, chat_screenshot: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const stopScreenshotRead = () => {
    const reader = screenshotReader.current;
    screenshotReader.current = null;
    reader?.abort();
    setReadingScreenshot(false);
    setScreenshotError("");
    setScreenshotDragging(false);
  };

  const handleOrderDialogChange = (open: boolean) => {
    if (savingOrder) return;
    if (!open) stopScreenshotRead();
    setDialogOpen(open);
  };

  const readScreenshot = (file: File) => {
    if (savingOrder) return;
    stopScreenshotRead();
    const reader = new FileReader();
    screenshotReader.current = reader;
    setReadingScreenshot(true);
    reader.onloadend = () => {
      if (screenshotReader.current !== reader) return;
      screenshotReader.current = null;
      setReadingScreenshot(false);
      const image = reader.result;
      if (typeof image === "string") {
        setFormData((previous) => ({ ...previous, chat_screenshot: image }));
      } else {
        setScreenshotError("图片读取失败，请重新复制后粘贴。");
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScreenshotPaste = (event: React.ClipboardEvent<HTMLDivElement>) => {
    const { items, files } = event.clipboardData;
    const image = Array.from(items).find((item) => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile()
      ?? Array.from(files).find((file) => file.type.startsWith("image/"));
    if (!image) return;
    event.preventDefault();
    readScreenshot(image);
  };

  const handleScreenshotDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setScreenshotDragging(false);
    const image = Array.from(event.dataTransfer.files).find((file) => file.type.startsWith("image/"));
    if (image) readScreenshot(image);
  };


  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="bg-gray-50 min-h-full">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">💰</span>
          <h1 className="text-lg font-medium">返现订单</h1>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <div className="flex gap-2">
          {selectedIds.length > 0 && (
            <>
              <Button variant="destructive" onClick={handleBatchDelete}>
                <Trash2 className="w-4 h-4 mr-2" />
                批量删除 ({selectedIds.length})
              </Button>
              <Button variant="secondary" onClick={() => { setBatchDate(""); setBatchDateDialogOpen(true); }}>
                <CalendarDays className="w-4 h-4 mr-2" />
                批量设置返现日期 ({selectedIds.length})
              </Button>
              <Button variant="outline" onClick={handleExportSelected} disabled={loading}>
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                导出选中 ({selectedIds.length})
              </Button>
            </>
          )}
          <Button variant="outline" onClick={() => setImportDialogOpen(true)}>
            <Upload className="w-4 h-4 mr-2" />
            批量导入
          </Button>
          <Button variant="outline" onClick={handleExport} disabled={loading}>
            <Download className="w-4 h-4 mr-2" />
            导出汇总
          </Button>
          <Button onClick={handleAdd}>
            <Plus className="w-4 h-4 mr-2" />
            新增
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-3 rounded-lg shadow mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="搜索..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-40 h-8"
          />
          <Select value={platform || "all"} onValueChange={handlePlatformChange}>
            <SelectTrigger className="w-[120px] h-8">
              <SelectValue placeholder="全部平台" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部平台</SelectItem>
              {(config?.platforms || []).map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex items-center gap-1">
            <Button size="sm" variant={timeType === "all" ? "default" : "outline"} onClick={() => handleTimeTypeChange("all")}>全部</Button>
            <Button size="sm" variant={timeType === "thisMonth" ? "default" : "outline"} onClick={() => handleTimeTypeChange("thisMonth")}>本月</Button>
            <Button size="sm" variant={timeType === "custom" ? "default" : "outline"} onClick={() => handleTimeTypeChange("custom")}>自定义</Button>
          </div>
          {timeType === "custom" && (
            <>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="justify-start text-left font-normal h-8 w-[120px]">
                    {startDate ? format(startDate, "yyyy-MM-dd") : "开始日期"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={(date) => handleDateChange("start", date)}
                  />
                  <div className="flex justify-between p-2 border-t">
                    <Button size="sm" variant="ghost" onClick={handleClearDates}>清除</Button>
                    <Button size="sm" variant="ghost" onClick={() => { const t = new Date(); handleDateChange("start", t); }}>今天</Button>
                  </div>
                </PopoverContent>
              </Popover>
              <span className="text-gray-400">至</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="justify-start text-left font-normal h-8 w-[120px]">
                    {endDate ? format(endDate, "yyyy-MM-dd") : "结束日期"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={endDate}
                    onSelect={(date) => handleDateChange("end", date)}
                  />
                  <div className="flex justify-between p-2 border-t">
                    <Button size="sm" variant="ghost" onClick={handleClearDates}>清除</Button>
                    <Button size="sm" variant="ghost" onClick={() => { const t = new Date(); handleDateChange("end", t); }}>今天</Button>
                  </div>
                </PopoverContent>
              </Popover>
            </>
          )}
          <span className="text-sm text-gray-500 ml-2">共 {total} 条</span>
          <Select value={pageSize.toString()} onValueChange={(v) => { setPageSize(parseInt(v)); setPage(1); }}>
            <SelectTrigger className="w-[80px] h-8">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10条</SelectItem>
              <SelectItem value="20">20条</SelectItem>
              <SelectItem value="50">50条</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={data.length > 0 && selectedIds.length === data.length}
                  onCheckedChange={handleSelectAll}
                />
              </TableHead>
              <TableHead>登记日期</TableHead>
              <TableHead>平台</TableHead>
              <TableHead>订单号</TableHead>
              <TableHead>姓名</TableHead>
              <TableHead>订单价格</TableHead>
              <TableHead>返现原因</TableHead>
              <TableHead>返现金额</TableHead>
              <TableHead>返现账号</TableHead>
              <TableHead>返现日期</TableHead>
              <TableHead>账套</TableHead>
              <TableHead>聊天凭证</TableHead>
              <TableHead className="w-24">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={12} className="text-center py-8">
                  加载中...
                </TableCell>
              </TableRow>
            ) : loadError || data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={12} className="text-center py-8">
                  {loadError ? <><span role="alert">{loadError}</span><Button variant="link" onClick={() => void fetchData()}>重试</Button></> : "暂无数据"}
                </TableCell>
              </TableRow>
            ) : (
              data.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(order.id)}
                      onCheckedChange={(checked) => handleSelect(order.id, checked as boolean)}
                    />
                  </TableCell>
                  <TableCell>{order.date}</TableCell>
                  <TableCell>{order.platform}</TableCell>
                  <TableCell>
                    <CopyableCell value={order.order_no} className="whitespace-nowrap" />
                  </TableCell>
                  <TableCell>{order.customer_name}</TableCell>
                  <TableCell>{order.price}</TableCell>
                  <TableCell className="max-w-[150px] truncate" title={order.cashback_reason}>
                    {order.cashback_reason}
                  </TableCell>
                  <TableCell className="text-orange-600 font-medium">
                    {order.cashback_amount}
                  </TableCell>
                  <TableCell>{order.cashback_account}</TableCell>
                  <TableCell>{order.cashback_date}</TableCell>
                  <TableCell>{order.account_set || "-"}</TableCell>
                  <TableCell>
                    {order.has_screenshot || order.chat_screenshot ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={attachmentBusy}
                        aria-label="查看聊天凭证"
                        onClick={() => void openAttachment(order, setImagePreview)}
                      >
                        <ImageIcon className="w-4 h-4" />
                      </Button>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" disabled={attachmentBusy} onClick={() => handleEdit(order)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          // 复制订单信息到新增表单（排除返现日期、聊天截图）
                          setFormData({
                            date: format(new Date(), "yyyy-MM-dd"),
                            platform: order.platform || "",
                            order_no: order.order_no || "",
                            customer_name: order.customer_name || "",
                            price: order.price || "",
                            cashback_reason: order.cashback_reason || "",
                            cashback_amount: order.cashback_amount || "",
                            cashback_account: order.cashback_account || "",
                            cashback_date: "",
                            account_set: order.account_set || "",
                            chat_screenshot: "",
                            recorder: order.recorder || "",
                          });
                          setEditingOrder(null);
                          setDialogOpen(true);
                        }}
                        title="复制新增"
                      >
                        <Clipboard className="w-4 h-4 text-blue-500" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(order.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2 mt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page - 1)}
            disabled={page === 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm">
            第 {page} / {totalPages} 页
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(page + 1)}
            disabled={page === totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={handleOrderDialogChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onPaste={handleScreenshotPaste}>
          <DialogHeader>
            <DialogTitle>{editingOrder ? "编辑返现订单" : "新增返现订单"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2">
              <Label>登记日期</Label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>平台</Label>
              <Select
                value={formData.platform}
                onValueChange={handleFormPlatformChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择平台" />
                </SelectTrigger>
                <SelectContent>
                  {(config?.platforms || []).map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>订单号</Label>
              <Input
                value={formData.order_no}
                onChange={(e) => setFormData({ ...formData, order_no: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>姓名</Label>
              <Input
                value={formData.customer_name}
                onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>订单价格</Label>
              <Input
                type="number"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>返现原因</Label>
              <Input
                value={formData.cashback_reason}
                onChange={(e) => setFormData({ ...formData, cashback_reason: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>返现金额</Label>
              <Input
                type="number"
                value={formData.cashback_amount}
                onChange={(e) => setFormData({ ...formData, cashback_amount: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>返现账号</Label>
              <Input
                value={formData.cashback_account}
                onChange={(e) => setFormData({ ...formData, cashback_account: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>返现日期</Label>
              <Input
                type="date"
                value={formData.cashback_date}
                onChange={(e) => setFormData({ ...formData, cashback_date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>账套</Label>
              <Select value={formData.account_set} onValueChange={(value) => setFormData({ ...formData, account_set: value })}>
                <SelectTrigger>
                  <SelectValue placeholder="选择账套" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="深圳视感">深圳视感</SelectItem>
                  <SelectItem value="常州格势">常州格势</SelectItem>
                  <SelectItem value="常州视感">常州视感</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>录入员</Label>
              <Input
                value={formData.recorder}
                onChange={(e) => setFormData({ ...formData, recorder: e.target.value })}
              />
            </div>
            <div className="col-span-2 space-y-2">
              <Label>聊天凭证</Label>
              <div
                role="group"
                aria-label="聊天凭证"
                aria-describedby="cashback-screenshot-hint"
                tabIndex={0}
                onDragOver={(event) => {
                  event.preventDefault();
                  setScreenshotDragging(true);
                }}
                onDragLeave={() => setScreenshotDragging(false)}
                onDrop={handleScreenshotDrop}
                className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors focus:border-blue-500 focus:outline-none ${
                  screenshotDragging ? "border-blue-500 bg-blue-50" : "border-gray-300"
                }`}
              >
                {formData.chat_screenshot ? (
                  <div className="relative inline-block">
                    <img
                      src={formData.chat_screenshot}
                      alt="聊天凭证预览"
                      className="max-h-32 mx-auto rounded"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      aria-label="移除聊天凭证"
                      className="absolute -top-2 -right-2 h-6 w-6"
                      disabled={savingOrder}
                      onClick={() => {
                        stopScreenshotRead();
                        setFormData((previous) => ({ ...previous, chat_screenshot: "" }));
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : <ImageIcon className="mx-auto h-8 w-8 text-gray-500" />}
                <p id="cashback-screenshot-hint" className="mt-1 text-sm text-gray-500">
                  {formData.chat_screenshot ? "按 Ctrl+V / ⌘V 粘贴新截图以替换" : "复制截图后，按 Ctrl+V / ⌘V 直接粘贴"}
                </p>
                {readingScreenshot && <p role="status" className="mt-1 text-sm text-gray-500">正在读取图片…</p>}
                {screenshotError && <p role="alert" className="mt-1 text-sm text-red-600">{screenshotError}</p>}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={savingOrder} onClick={() => handleOrderDialogChange(false)}>
              取消
            </Button>
            <Button onClick={handleSave} disabled={readingScreenshot || savingOrder}>
              {savingOrder ? "保存中…" : editingOrder ? "更新" : "添加"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Preview Dialog */}
      <Dialog open={!!imagePreview} onOpenChange={() => setImagePreview(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>聊天凭证</DialogTitle>
          </DialogHeader>
          {imagePreview && (
            <img
              src={imagePreview}
              alt="聊天凭证"
              className="max-h-[70vh] w-auto mx-auto"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>批量导入返现订单</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">下载导入模板：</span>
              <Button variant="outline" size="sm" onClick={downloadTemplate}>
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                下载模板
              </Button>
            </div>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
              <input
                type="file"
                id="import-file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              />
              <label htmlFor="import-file" className="cursor-pointer">
                <Upload className="w-8 h-8 mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-600">
                  {importFile ? importFile.name : "点击选择文件或拖拽文件到此处"}
                </p>
                <p className="text-xs text-gray-400 mt-1">支持 .xlsx、.xls、.csv 格式</p>
              </label>
            </div>
            {importResult && (
              <div className={`p-3 rounded-lg ${importResult.error > 0 ? "bg-red-50 text-red-700" : "bg-green-50 text-green-700"}`}>
                <p className="text-sm">{importResult.message}</p>
                {importResult.errors && importResult.errors.length > 0 && (
                  <div className="mt-2 text-xs max-h-48 overflow-y-auto">
                    <p className="font-medium">失败详情：</p>
                    <ul className="mt-1 space-y-1">
                      {importResult.errors?.map((err, idx) => {
                        // 解析错误信息格式：可能是对象或字符串
                        const line = typeof err === 'object' ? err.row : parseInt(String(err).match(/第(\d+)行/)?.[1] || '0');
                        const reason = typeof err === 'object' ? err.reason : String(err).replace(/第\d+行：/, '');
                        const orderNo = typeof err === 'object' ? err.order_no : undefined;
                        return (
                          <li key={idx} className="pl-2 border-l-2 border-red-300">
                            第{line}行：{reason}
                            {orderNo && <span className="ml-1 text-muted-foreground">(订单号: {orderNo})</span>}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setImportDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleImport} disabled={!importFile || importing}>
              {importing ? "导入中..." : "开始导入"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Batch Update Date Dialog */}
      <Dialog open={batchDateDialogOpen} onOpenChange={setBatchDateDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>批量设置返现日期</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-3">
              已选中 {selectedIds.length} 条记录，设置统一的返现日期
            </p>
            <Input
              type="date"
              value={batchDate}
              onChange={(e) => setBatchDate(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBatchDateDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleBatchUpdateDate} disabled={batchDateSaving || !batchDate}>
              {batchDateSaving ? "设置中..." : "确认设置"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
