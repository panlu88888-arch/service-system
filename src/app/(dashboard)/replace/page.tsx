"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Search, Trash2, Edit2, ChevronLeft, ChevronRight, Plus } from "lucide-react";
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

const PAGE_SIZE = 10;

interface ReplaceOrder {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  replaceReason: string;
  newLogisticsNo: string;
  oldLogisticsNo: string;
  replaceStatus: string;
  specialNote: string;
  model: string;
  recorder: string;
  createdAt: string;
}

const platforms = ["天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店", "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站", "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"];
const replaceStatuses = ["待处理", "补货中", "已发货", "已完成", "已取消"];

export default function ReplacePage() {
  const [orders, setOrders] = useState<ReplaceOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<ReplaceOrder | null>(null);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.replaceStatus) params.set("replaceStatus", filters.replaceStatus);
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);

    const res = await fetch(`/api/replace?${params.toString()}`);
    const data = await res.json();
    setOrders(data.orders || []);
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

  const paginatedOrders = orders.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const totalPages = Math.ceil(orders.length / PAGE_SIZE);

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-[#1E3A5F] text-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-6 h-6 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <h1 className="text-xl font-semibold">补寄换货订单管理</h1>
          </div>
          <div className="flex items-center gap-3">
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
            <span className="text-[#1E3A5F] font-semibold text-lg">{orders.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">待处理:</span>
            <span className="text-[#1E3A5F] font-semibold text-lg">
              {orders.filter((o) => o.replaceStatus === "待处理").length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">已完成:</span>
            <span className="text-[#1E3A5F] font-semibold text-lg">
              {orders.filter((o) => o.replaceStatus === "已完成").length}
            </span>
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
                placeholder="搜索订单编号、客户姓名、电话..."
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
              onChange={(e) => { setFilters((p) => ({ ...p, platform: e.target.value })); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">全部平台</option>
              {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select
              value={filters.replaceStatus || ""}
              onChange={(e) => { setFilters((p) => ({ ...p, replaceStatus: e.target.value })); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">全部状态</option>
              {replaceStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input
              type="date"
              value={filters.startDate || ""}
              onChange={(e) => { setFilters((p) => ({ ...p, startDate: e.target.value })); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            />
            <span className="text-gray-400">-</span>
            <input
              type="date"
              value={filters.endDate || ""}
              onChange={(e) => { setFilters((p) => ({ ...p, endDate: e.target.value })); setCurrentPage(1); }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            />
            <Button
              variant="ghost"
              onClick={() => { setFilters({}); setSearchInput(""); setCurrentPage(1); }}
              className="text-gray-500"
            >
              清除筛选
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="p-6">
        <div className="border border-gray-200 rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-10">
                  <input type="checkbox" checked={paginatedOrders.length > 0 && selectedRows.size === paginatedOrders.length} onChange={handleSelectAll} className="rounded" />
                </TableHead>
                <TableHead className="w-12">#</TableHead>
                <TableHead>日期</TableHead>
                <TableHead>购货平台</TableHead>
                <TableHead>订单编号</TableHead>
                <TableHead>客户姓名</TableHead>
                <TableHead>电话</TableHead>
                <TableHead>价格</TableHead>
                <TableHead>换货原因</TableHead>
                <TableHead>新物流单号</TableHead>
                <TableHead>原物流单号</TableHead>
                <TableHead>处理状态</TableHead>
                <TableHead>型号</TableHead>
                <TableHead>录入员</TableHead>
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
                    <TableCell>{(currentPage - 1) * PAGE_SIZE + index + 1}</TableCell>
                    <TableCell>{order.date}</TableCell>
                    <TableCell>{order.platform}</TableCell>
                    <TableCell>{order.orderNo}</TableCell>
                    <TableCell>{order.customerName}</TableCell>
                    <TableCell>{order.phone}</TableCell>
                    <TableCell>{order.price}</TableCell>
                    <TableCell className="max-w-[150px] truncate">{order.replaceReason}</TableCell>
                    <TableCell>{order.newLogisticsNo}</TableCell>
                    <TableCell>{order.oldLogisticsNo}</TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded text-xs ${
                        order.replaceStatus === "已完成" ? "bg-green-100 text-green-700" :
                        order.replaceStatus === "补货中" ? "bg-blue-100 text-blue-700" :
                        order.replaceStatus === "已发货" ? "bg-purple-100 text-purple-700" :
                        order.replaceStatus === "已取消" ? "bg-gray-100 text-gray-700" :
                        "bg-orange-100 text-orange-700"
                      }`}>
                        {order.replaceStatus}
                      </span>
                    </TableCell>
                    <TableCell>{order.model}</TableCell>
                    <TableCell>{order.recorder}</TableCell>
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

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-gray-600">共 {orders.length} 条记录</span>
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
        )}
      </div>

      {/* Add/Edit Dialog */}
      <ReplaceOrderDialog
        open={addDialogOpen}
        onOpenChange={setAddDialogOpen}
        onSuccess={() => { fetchOrders(); setAddDialogOpen(false); }}
      />
      <ReplaceOrderDialog
        open={editDialogOpen}
        onOpenChange={setEditDialogOpen}
        order={editOrder}
        onSuccess={() => { fetchOrders(); setEditDialogOpen(false); setEditOrder(null); }}
      />
    </div>
  );
}

function ReplaceOrderDialog({ open, onOpenChange, order, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  order?: ReplaceOrder | null;
  onSuccess: () => void;
}) {
  const [formData, setFormData] = useState<Record<string, string>>({
    date: new Date().toISOString().split("T")[0],
    replaceStatus: "待处理",
  });
  const [saving, setSaving] = useState(false);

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
        replaceReason: order.replaceReason,
        newLogisticsNo: order.newLogisticsNo,
        oldLogisticsNo: order.oldLogisticsNo,
        replaceStatus: order.replaceStatus,
        specialNote: order.specialNote,
        model: order.model,
        recorder: order.recorder,
      });
    } else {
      setFormData({ date: new Date().toISOString().split("T")[0], replaceStatus: "待处理" });
    }
  }, [order, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = order ? `/api/replace/${order.id}` : "/api/replace";
      const method = order ? "PUT" : "POST";
      await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      onSuccess();
    } finally {
      setSaving(false);
    }
  };

  const fields = [
    { key: "date", label: "日期", type: "date" },
    { key: "platform", label: "购货平台", type: "select" },
    { key: "orderNo", label: "订单编号" },
    { key: "customerName", label: "客户姓名" },
    { key: "phone", label: "电话" },
    { key: "address", label: "地址" },
    { key: "price", label: "价格" },
    { key: "replaceReason", label: "换货原因" },
    { key: "oldLogisticsNo", label: "原物流单号" },
    { key: "newLogisticsNo", label: "新物流单号" },
    { key: "replaceStatus", label: "处理状态", type: "select" },
    { key: "model", label: "型号" },
    { key: "specialNote", label: "特殊备注" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{order ? "编辑补寄换货订单" : "新增补寄换货订单"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {fields.map((field) => (
              <div key={field.key}>
                <label className="text-sm font-medium mb-1 block">{field.label}</label>
                {field.type === "select" ? (
                  field.key === "platform" ? (
                    <select
                      value={formData[field.key] || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                      className="w-full h-10 px-3 border border-gray-300 rounded-md"
                    >
                      <option value="">请选择</option>
                      {platforms.map((p) => <option key={p} value={p}>{p}</option>)}
                    </select>
                  ) : (
                    <select
                      value={formData[field.key] || ""}
                      onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                      className="w-full h-10 px-3 border border-gray-300 rounded-md"
                    >
                      <option value="">请选择</option>
                      {replaceStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  )
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((p) => ({ ...p, [field.key]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex gap-3 pt-4">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={saving} className="flex-1 bg-[#1E3A5F]">
              {saving ? "保存中..." : "保存"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
