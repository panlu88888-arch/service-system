"use client";

import { useState, useEffect } from "react";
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
import { Plus, Search, Trash2, Edit, ChevronLeft, ChevronRight, Upload, X, Image as ImageIcon, Download, FileSpreadsheet } from "lucide-react";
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
  chat_screenshot: string;
  recorder: string;
  user_id: string;
  created_at: string;
  updated_at: string;
}

export default function CashbackPage() {
  const { config } = useConfig();
  const [data, setData] = useState<CashbackOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [platform, setPlatform] = useState("");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [timeType, setTimeType] = useState<"thisMonth" | "custom">("thisMonth");
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<CashbackOrder | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ success: number; error: number; message: string } | null>(null);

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
    cashback_qrcode: "",
    cashback_date: "",
    account_set: "",
    chat_screenshot: "",
    recorder: "",
  });

  // 初始化本月日期
  useEffect(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    setStartDate(firstDay);
    setEndDate(lastDay);
  }, []);

  useEffect(() => {
    fetchData();
  }, [page, pageSize, search, platform, startDate, endDate]);

  // 处理粘贴上传图片
  const handleGlobalPaste = useCallback(async (e: ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items || !isDialogOpen) return;

    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) {
          const formData = new FormData();
          formData.append("file", file);

          try {
            const res = await fetch("/api/upload", {
              method: "POST",
              body: formData,
            });
            const json = await res.json();
            if (json.url) {
              // 判断当前焦点在哪个输入框
              const activeEl = document.activeElement;
              const qrcodeInput = document.querySelector('input[placeholder*="收款"]');
              if (activeEl === qrcodeInput) {
                setFormData((prev) => ({ ...prev, cashback_qrcode: json.url }));
              } else {
                setFormData((prev) => ({ ...prev, chat_screenshot: json.url }));
              }
            }
          } catch (error) {
            console.error("粘贴上传失败:", error);
          }
        }
        break;
      }
    }
  }, [isDialogOpen]);

  // 上传收款二维码
  const uploadQRCode = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (json.url) {
        setFormData((prev) => ({ ...prev, cashback_qrcode: json.url }));
      }
    } catch (error) {
      console.error("上传失败:", error);
    }
  };

  // 上传聊天凭证
  const uploadChatScreenshot = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (json.url) {
        setFormData((prev) => ({ ...prev, chat_screenshot: json.url }));
      }
    } catch (error) {
      console.error("上传失败:", error);
    }
  };
  };

  // 处理粘贴事件
  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    for (const item of items) {
      if (item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (!file) continue;

        // 根据焦点位置判断是哪个上传
        const target = e.target as HTMLElement;
        if (target.closest('[data-upload="qrcode"]')) {
          const formData = new FormData();
          formData.append("file", file);
          try {
            const res = await fetch("/api/upload", { method: "POST", body: formData });
            const json = await res.json();
            if (json.url) {
              setFormData({ ...formData, cashback_qrcode: json.url });
            }
          } catch (error) {
            console.error("上传失败:", error);
          }
        } else if (target.closest('[data-upload="chat"]')) {
          const formData = new FormData();
          formData.append("file", file);
          try {
            const res = await fetch("/api/upload", { method: "POST", body: formData });
            const json = await res.json();
            if (json.url) {
              setFormData((prev) => ({
                ...prev,
                chat_screenshot: [...(prev.chat_screenshot || []), json.url],
              }));
            }
          } catch (error) {
            console.error("上传失败:", error);
          }
        }
        e.preventDefault();
        break;
      }
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString(),
      });
      if (search) params.append("search", search);
      if (platform) params.append("platform", platform);
      if (startDate) params.append("startDate", format(startDate, "yyyy-MM-dd"));
      if (endDate) params.append("endDate", format(endDate, "yyyy-MM-dd"));

      const res = await fetch(`/api/cashback?${params}`);
      const json = await res.json();
      setData(json.data || []);
      setTotal(json.total || 0);
    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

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

  const handleTimeTypeChange = (type: "thisMonth" | "custom") => {
    setTimeType(type);
    if (type === "thisMonth") {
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

  const handleEdit = (order: CashbackOrder) => {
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
      chat_screenshot: order.chat_screenshot || "",
      recorder: order.recorder || "",
    });
    setDialogOpen(true);
  };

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
      setImportResult({
        success: result.successCount,
        error: result.errorCount,
        message: `成功导入 ${result.successCount} 条，失败 ${result.errorCount} 条`,
      });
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
      const blob = await res.blob();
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
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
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
      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error("Save failed:", error);
      alert(error instanceof Error ? error.message : "操作失败");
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

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="container mx-auto py-6">
      <div className="flex justify-between items-center mb-4">
        <h1 className="text-2xl font-bold">返现订单</h1>
        <div className="flex gap-2">
          {selectedIds.length > 0 && (
            <Button variant="destructive" onClick={handleBatchDelete}>
              <Trash2 className="w-4 h-4 mr-2" />
              批量删除 ({selectedIds.length})
            </Button>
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
            ) : data.length === 0 ? (
              <TableRow>
                <TableCell colSpan={12} className="text-center py-8">
                  暂无数据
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
                    <CopyableCell value={order.order_no} />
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
                    {order.chat_screenshot ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setImagePreview(order.chat_screenshot)}
                      >
                        <ImageIcon className="w-4 h-4" />
                      </Button>
                    ) : (
                      <span className="text-gray-400">-</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(order)}>
                        <Edit className="w-4 h-4" />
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

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onPaste={handleGlobalPaste}>
          <DialogHeader>
            <DialogTitle>{editingOrder ? "编辑返现订单" : "新增返现订单"}</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-gray-500">支持 Ctrl+V 粘贴图片上传</p>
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
                placeholder="输入账号或上传收款二维码"
              />
            </div>
            <div className="space-y-2">
              <Label>收款二维码</Label>
              <div className="flex items-center gap-2">
                <label data-upload="qrcode" className="flex items-center justify-center w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 overflow-hidden">
                  {formData.cashback_qrcode ? (
                    <img src={formData.cashback_qrcode} alt="收款码" className="w-full h-full object-cover" />
                  ) : (
                    <Upload className="w-6 h-6 text-gray-400" />
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadQRCode(e.target.files[0])} />
                </label>
                {formData.cashback_qrcode && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setFormData({ ...formData, cashback_qrcode: "" })}>
                    删除
                  </Button>
                )}
              </div>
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
              <div className="flex items-center gap-4">
                <Button asChild variant="outline">
                  <label data-upload="chat">
                    <Upload className="w-4 h-4 mr-2" />
                    上传截图
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                  </label>
                </Button>
                {formData.chat_screenshot && (
                  <div className="relative">
                    <img
                      src={formData.chat_screenshot}
                      alt="聊天凭证预览"
                      className="h-16 w-16 object-cover rounded border"
                    />
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute -top-2 -right-2 h-6 w-6"
                      onClick={() => setFormData({ ...formData, chat_screenshot: "" })}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSave}>{editingOrder ? "更新" : "添加"}</Button>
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
    </div>
  );
}
