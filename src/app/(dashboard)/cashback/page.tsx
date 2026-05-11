"use client";

import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Upload,
  Download,
  X,
  Image as ImageIcon,
  Calendar,
  ImagePlus,
} from "lucide-react";
import { CopyableCell } from "@/components/ui/copyable-cell";
import { useConfig } from "@/contexts/config-context";

interface CashbackOrder {
  id?: number;
  register_date: string;
  platform: string;
  order_no: string;
  customer_name: string;
  order_price: string;
  cashback_reason: string;
  cashback_amount: string;
  cashback_account: string;
  cashback_date: string;
  account_set: string;
  chat_screenshot: string;
  recorder: string;
  cashback_qrcode?: string;
}

interface ImportResult {
  success: boolean;
  message: string;
  error: number;
}

export default function CashbackOrders() {
  const { config } = useConfig();
  const platforms = config?.platforms || [];
  
  const [orders, setOrders] = useState<CashbackOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("");
  const [dateType, setDateType] = useState<"month" | "custom">("month");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<CashbackOrder | null>(null);
  const [formData, setFormData] = useState<Partial<CashbackOrder>>({
    register_date: new Date().toISOString().split("T")[0],
    platform: "",
    order_no: "",
    customer_name: "",
    order_price: "",
    cashback_reason: "",
    cashback_amount: "",
    cashback_account: "",
    cashback_date: "",
    account_set: "",
    chat_screenshot: "",
    recorder: "",
    cashback_qrcode: "",
  });
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<number | null>(null);
  
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const qrcodeInputRef = useRef<HTMLInputElement>(null);
  const chatInputRef = useRef<HTMLInputElement>(null);
  
  const qrcodePasteField = useRef<"qrcode" | "chat" | null>(null);

  // Get current date range
  const getDateRange = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    
    if (dateType === "month") {
      const start = new Date(year, month, 1);
      const end = new Date(year, month + 1, 0);
      return {
        start: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
        end: `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`,
      };
    }
    return { start: startDate, end: endDate };
  };

  // Fetch orders
  const fetchOrders = async () => {
    const { start, end } = getDateRange();
    const params = new URLSearchParams({
      page: page.toString(),
      pageSize: pageSize.toString(),
      ...(search && { search }),
      ...(platformFilter && { platform: platformFilter }),
      ...(start && { startDate: start }),
      ...(end && { endDate: end }),
    });
    
    const res = await fetch(`/api/cashback?${params}`);
    const data = await res.json();
    setOrders(data.orders || []);
    setTotal(data.total || 0);
  };

  useEffect(() => {
    fetchOrders();
  }, [page, pageSize, search, platformFilter, dateType, startDate, endDate]);

  // Set default account_set based on platform
  useEffect(() => {
    if (formData.platform) {
      const platformAccountMap: Record<string, string> = {
        "抖音": "常州格势",
        "得物格势": "常州格势",
        "视频号格势店": "常州格势",
        "京东自营": "常州格势",
        "拼多多旗舰店": "深圳视感",
        "有品": "深圳视感",
      };
      const defaultAccount = platformAccountMap[formData.platform] || "常州视感";
      setFormData(prev => ({ ...prev, account_set: defaultAccount }));
    }
  }, [formData.platform]);

  const handleDateTypeChange = (type: "month" | "custom") => {
    setDateType(type);
    if (type === "month") {
      setStartDate("");
      setEndDate("");
    }
  };

  const handleInputChange = (field: keyof CashbackOrder, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleQRCodeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setFormData(prev => ({ ...prev, cashback_qrcode: base64 }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleChatUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setFormData(prev => ({ ...prev, chat_screenshot: base64 }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData.items;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            const base64 = event.target?.result as string;
            if (qrcodePasteField.current === "qrcode") {
              setFormData(prev => ({ ...prev, cashback_qrcode: base64 }));
            } else if (qrcodePasteField.current === "chat") {
              setFormData(prev => ({ ...prev, chat_screenshot: base64 }));
            }
          };
          reader.readAsDataURL(file);
        }
        break;
      }
    }
  };

  const handleQRCodeClick = () => {
    qrcodePasteField.current = "qrcode";
    qrcodeInputRef.current?.click();
  };

  const handleChatClick = () => {
    qrcodePasteField.current = "chat";
    chatInputRef.current?.click();
  };

  const openNewDialog = () => {
    setEditingOrder(null);
    setFormData({
      register_date: new Date().toISOString().split("T")[0],
      platform: "",
      order_no: "",
      customer_name: "",
      order_price: "",
      cashback_reason: "",
      cashback_amount: "",
      cashback_account: "",
      cashback_date: "",
      account_set: "",
      chat_screenshot: "",
      recorder: "",
      cashback_qrcode: "",
    });
    setDialogOpen(true);
  };

  const openEditDialog = (order: CashbackOrder) => {
    setEditingOrder(order);
    setFormData({
      register_date: order.register_date || "",
      platform: order.platform || "",
      order_no: order.order_no || "",
      customer_name: order.customer_name || "",
      order_price: order.order_price || "",
      cashback_reason: order.cashback_reason || "",
      cashback_amount: order.cashback_amount || "",
      cashback_account: order.cashback_account || "",
      cashback_date: order.cashback_date || "",
      account_set: order.account_set || "",
      chat_screenshot: order.chat_screenshot || "",
      recorder: order.recorder || "",
      cashback_qrcode: order.cashback_qrcode || "",
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    const url = editingOrder?.id
      ? `/api/cashback/${editingOrder.id}`
      : "/api/cashback";
    const method = editingOrder?.id ? "PUT" : "POST";
    
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData),
    });
    
    if (res.ok) {
      setDialogOpen(false);
      fetchOrders();
    } else {
      alert("保存失败");
    }
  };

  const confirmDelete = (id: number) => {
    setOrderToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleDelete = async () => {
    if (orderToDelete) {
      await fetch(`/api/cashback/${orderToDelete}`, { method: "DELETE" });
      setDeleteDialogOpen(false);
      setOrderToDelete(null);
      fetchOrders();
    }
  };

  const downloadTemplate = async () => {
    const res = await fetch("/api/cashback/template");
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "cashback_template.xlsx";
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImportFile(file);
      setImportResult(null);
    }
  };

  const handleImport = async () => {
    if (!importFile) return;
    
    setImporting(true);
    const formData = new FormData();
    formData.append("file", importFile);
    
    const res = await fetch("/api/cashback/import", {
      method: "POST",
      body: formData,
    });
    
    const result = await res.json();
    setImportResult({
      success: res.ok,
      message: result.message || (res.ok ? "导入成功" : "导入失败"),
      error: result.errors?.length || 0,
    });
    setImporting(false);
    
    if (res.ok) {
      fetchOrders();
    }
  };

  const handleExport = async () => {
    const { start, end } = getDateRange();
    const params = new URLSearchParams({
      ...(search && { search }),
      ...(platformFilter && { platform: platformFilter }),
      ...(start && { startDate: start }),
      ...(end && { endDate: end }),
    });
    
    window.open(`/api/cashback/export?${params}`, "_blank");
  };

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="p-4" onPaste={handlePaste}>
      {/* Header */}
      <div className="flex items-center gap-2 mb-4">
        <span className="text-lg font-semibold">返现订单</span>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <Input
          placeholder="搜索订单号、姓名、返现账号..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="w-48 h-8 text-xs"
        />
        
        <Select value={platformFilter || "all"} onValueChange={(v) => { setPlatformFilter(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-32 h-8 text-xs">
            <SelectValue placeholder="全部平台" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部平台</SelectItem>
            {platforms.map((p) => (
              <SelectItem key={p} value={p}>{p}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1 bg-gray-100 rounded px-1">
          <button
            onClick={() => handleDateTypeChange("month")}
            className={`px-2 py-1 text-xs rounded ${dateType === "month" ? "bg-white shadow" : ""}`}
          >
            本月
          </button>
          <button
            onClick={() => handleDateTypeChange("custom")}
            className={`px-2 py-1 text-xs rounded ${dateType === "custom" ? "bg-white shadow" : ""}`}
          >
            自定义
          </button>
        </div>

        {dateType === "custom" && (
          <>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-28 h-8 text-xs"
            />
            <span className="text-xs">-</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-28 h-8 text-xs"
            />
          </>
        )}

        <Button size="sm" variant="outline" onClick={openNewDialog} className="h-8 text-xs gap-1">
          <Plus className="w-4 h-4" /> 新增
        </Button>
        <Button size="sm" variant="outline" onClick={() => { setImportDialogOpen(true); setImportResult(null); }} className="h-8 text-xs gap-1">
          <Upload className="w-4 h-4" /> 批量导入
        </Button>
        <Button size="sm" variant="outline" onClick={downloadTemplate} className="h-8 text-xs gap-1">
          <Download className="w-4 h-4" /> 下载模板
        </Button>
        <Button size="sm" variant="outline" onClick={handleExport} className="h-8 text-xs gap-1">
          <Download className="w-4 h-4" /> 导出汇总
        </Button>
      </div>

      {/* Table */}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="text-xs">登记日期</TableHead>
            <TableHead className="text-xs">平台</TableHead>
            <TableHead className="text-xs">订单号</TableHead>
            <TableHead className="text-xs">姓名</TableHead>
            <TableHead className="text-xs">订单价格</TableHead>
            <TableHead className="text-xs">返现原因</TableHead>
            <TableHead className="text-xs">返现金额</TableHead>
            <TableHead className="text-xs">返现账号</TableHead>
            <TableHead className="text-xs">返现日期</TableHead>
            <TableHead className="text-xs">账套</TableHead>
            <TableHead className="text-xs">聊天凭证</TableHead>
            <TableHead className="text-xs">收款码</TableHead>
            <TableHead className="text-xs">录入员</TableHead>
            <TableHead className="text-xs w-24">操作</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id}>
              <TableCell className="text-xs">{order.register_date}</TableCell>
              <TableCell className="text-xs">{order.platform}</TableCell>
              <TableCell className="text-xs"><CopyableCell value={order.order_no} /></TableCell>
              <TableCell className="text-xs">{order.customer_name}</TableCell>
              <TableCell className="text-xs">{order.order_price}</TableCell>
              <TableCell className="text-xs">{order.cashback_reason}</TableCell>
              <TableCell className="text-xs">{order.cashback_amount}</TableCell>
              <TableCell className="text-xs"><CopyableCell value={order.cashback_account} /></TableCell>
              <TableCell className="text-xs">{order.cashback_date}</TableCell>
              <TableCell className="text-xs">{order.account_set}</TableCell>
              <TableCell className="text-xs">
                {order.chat_screenshot ? (
                  <button
                    onClick={() => setImagePreview(order.chat_screenshot)}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="text-gray-400">-</span>
                )}
              </TableCell>
              <TableCell className="text-xs">
                {order.cashback_qrcode ? (
                  <button
                    onClick={() => setImagePreview(order.cashback_qrcode || null)}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
                ) : (
                  <span className="text-gray-400">-</span>
                )}
              </TableCell>
              <TableCell className="text-xs">{order.recorder}</TableCell>
              <TableCell className="text-xs">
                <div className="flex gap-1">
                  <button onClick={() => openEditDialog(order)} className="p-1 hover:bg-gray-100 rounded">
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button onClick={() => confirmDelete(order.id!)} className="p-1 hover:bg-gray-100 rounded text-red-500">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </TableCell>
            </TableRow>
          ))}
          {orders.length === 0 && (
            <TableRow>
              <TableCell colSpan={14} className="text-center text-xs text-gray-500 py-8">
                暂无数据
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4">
        <div className="text-xs text-gray-500">
          共 {total} 条，第 {page}/{totalPages} 页
        </div>
        <div className="flex items-center gap-2">
          <Select value={pageSize.toString()} onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}>
            <SelectTrigger className="w-24 h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="10">10条/页</SelectItem>
              <SelectItem value="20">20条/页</SelectItem>
              <SelectItem value="50">50条/页</SelectItem>
              <SelectItem value="100">100条/页</SelectItem>
            </SelectContent>
          </Select>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  onClick={() => setPage(Math.max(1, page - 1))}
                  className={page <= 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
              <PaginationItem>
                <span className="text-xs px-2">第 {page} 页</span>
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  className={page >= totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingOrder ? "编辑" : "新增"}返现订单</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label className="text-xs">登记日期</Label>
              <Input
                type="date"
                value={formData.register_date}
                onChange={(e) => handleInputChange("register_date", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">平台</Label>
              <Select value={formData.platform} onValueChange={(v) => handleInputChange("platform", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="请选择平台" />
                </SelectTrigger>
                <SelectContent>
                  {platforms.map((p) => (
                    <SelectItem key={p} value={p}>{p}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">订单号</Label>
              <Input
                value={formData.order_no}
                onChange={(e) => handleInputChange("order_no", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">姓名</Label>
              <Input
                value={formData.customer_name}
                onChange={(e) => handleInputChange("customer_name", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">订单价格</Label>
              <Input
                value={formData.order_price}
                onChange={(e) => handleInputChange("order_price", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">返现原因</Label>
              <Input
                value={formData.cashback_reason}
                onChange={(e) => handleInputChange("cashback_reason", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">返现金额</Label>
              <Input
                value={formData.cashback_amount}
                onChange={(e) => handleInputChange("cashback_amount", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">返现账号</Label>
              <Input
                value={formData.cashback_account}
                onChange={(e) => handleInputChange("cashback_account", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">返现日期</Label>
              <Input
                type="date"
                value={formData.cashback_date}
                onChange={(e) => handleInputChange("cashback_date", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">账套</Label>
              <Select value={formData.account_set} onValueChange={(v) => handleInputChange("account_set", v)}>
                <SelectTrigger className="h-9 text-xs mt-1">
                  <SelectValue placeholder="请选择账套" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="深圳视感">深圳视感</SelectItem>
                  <SelectItem value="常州格势">常州格势</SelectItem>
                  <SelectItem value="常州视感">常州视感</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">录入员</Label>
              <Input
                value={formData.recorder}
                onChange={(e) => handleInputChange("recorder", e.target.value)}
                className="h-9 text-xs mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">收款二维码（粘贴上传）</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={formData.cashback_qrcode ? "[已上传图片]" : ""}
                  readOnly
                  placeholder="点击上传或粘贴图片"
                  className="h-9 text-xs flex-1 cursor-pointer"
                  onClick={handleQRCodeClick}
                  onFocus={() => { qrcodePasteField.current = "qrcode"; }}
                />
                <Button size="sm" variant="outline" onClick={handleQRCodeClick} className="h-9 text-xs">
                  <ImagePlus className="w-4 h-4" />
                </Button>
              </div>
              <input
                ref={qrcodeInputRef}
                type="file"
                accept="image/*"
                onChange={handleQRCodeUpload}
                className="hidden"
              />
            </div>
            <div>
              <Label className="text-xs">聊天凭证（粘贴上传）</Label>
              <div className="flex gap-2 mt-1">
                <Input
                  value={formData.chat_screenshot ? "[已上传图片]" : ""}
                  readOnly
                  placeholder="点击上传或粘贴图片"
                  className="h-9 text-xs flex-1 cursor-pointer"
                  onClick={handleChatClick}
                  onFocus={() => { qrcodePasteField.current = "chat"; }}
                />
                <Button size="sm" variant="outline" onClick={handleChatClick} className="h-9 text-xs">
                  <ImagePlus className="w-4 h-4" />
                </Button>
              </div>
              <input
                ref={chatInputRef}
                type="file"
                accept="image/*"
                onChange={handleChatUpload}
                className="hidden"
              />
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSubmit}>
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>确认删除</DialogTitle>
          </DialogHeader>
          <p className="text-sm">确定要删除这条返现订单吗？</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
              取消
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>批量导入返现订单</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">选择文件</Label>
              <Input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportFile}
                className="h-9 text-xs mt-1"
              />
            </div>
            <p className="text-xs text-gray-500">
              支持 .xlsx、.xls、.csv 格式，请先下载模板按格式填写
            </p>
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

      {/* Image Preview */}
      <Dialog open={!!imagePreview} onOpenChange={() => setImagePreview(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>图片预览</DialogTitle>
          </DialogHeader>
          {imagePreview && (
            <img
              src={imagePreview}
              alt="预览"
              className="max-h-[70vh] w-auto mx-auto"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
