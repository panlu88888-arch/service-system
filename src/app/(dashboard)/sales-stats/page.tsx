"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Edit2, Search, ChevronLeft, ChevronRight, Download } from "lucide-react";
import { CopyableCell } from "@/components/ui/copyable-cell";
import { useConfig } from "@/contexts/config-context";

// 默认每页条数
const DEFAULT_PAGE_SIZE = 20;

interface SalesStat {
  id: string;
  date: string;
  platform: string;
  model: string;
  quantity: string;
  avgPrice: string;
  totalPrice: string;
  warehouse: string;
  customerServiceNote: string;
  recorder: string;
  createdAt: string;
  updatedAt: string;
}

export default function SalesStatsPage() {
  const router = useRouter();
  const [stats, setStats] = useState<SalesStat[]>([]);
  const [statistics, setStatistics] = useState<{ totalQuantity: number; totalRevenue: number; recordCount: number }>({
    totalQuantity: 0,
    totalRevenue: 0,
    recordCount: 0,
  });
  // 获取本月日期范围
  const getThisMonth = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return {
      startDate: `${year}-${month}-01`,
      endDate: `${year}-${month}-${new Date(year, now.getMonth() + 1, 0).getDate()}`
    };
  };

  const [filters, setFilters] = useState<Record<string, string>>(getThisMonth());
  const [searchInput, setSearchInput] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editStat, setEditStat] = useState<SalesStat | null>(null);
  const [formData, setFormData] = useState({
    date: "",
    platform: "",
    model: "",
    quantity: "",
    avgPrice: "",
    totalPrice: "",
    warehouse: "",
    customerServiceNote: "",
    recorder: "",
  });
  const { config } = useConfig();

  // 计算总价（当数量或均价变化时）
  const calculateTotal = useCallback((qty: string, avg: string) => {
    const q = parseFloat(qty) || 0;
    const a = parseFloat(avg) || 0;
    return (q * a).toFixed(2);
  }, []);

  // 自动更新总价
  useEffect(() => {
    const total = calculateTotal(formData.quantity, formData.avgPrice);
    if (total !== formData.totalPrice && !editStat) {
      setFormData(prev => ({ ...prev, totalPrice: total }));
    }
  }, [formData.quantity, formData.avgPrice, calculateTotal, editStat, formData.totalPrice]);

  // 数据库字段映射到前端字段
  const mapDbToFrontend = (record: Record<string, unknown>): SalesStat => ({
    id: String(record.id || ""),
    date: String(record.date || ""),
    platform: String(record.platform || ""),
    model: String(record.model || ""),
    quantity: String(record.quantity || ""),
    avgPrice: String(record.avg_price || ""),
    totalPrice: String(record.total_price || ""),
    warehouse: String(record.warehouse || ""),
    customerServiceNote: String(record.customer_service_note || ""),
    recorder: String(record.recorder || ""),
    createdAt: String(record.created_at || ""),
    updatedAt: String(record.updated_at || ""),
  });

  const fetchStats = useCallback(async () => {
    const params = new URLSearchParams();
    if (filters.search) params.set("search", filters.search);
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.model) params.set("model", filters.model);
    if (filters.startDate) params.set("startDate", filters.startDate);
    if (filters.endDate) params.set("endDate", filters.endDate);

    const res = await fetch(`/api/sales-stats?${params.toString()}`);
    const data = await res.json();
    setStats(Array.isArray(data.data) ? data.data.map(mapDbToFrontend) : []);
    setStatistics(data.statistics || { totalQuantity: 0, totalRevenue: 0, recordCount: 0 });
  }, [filters]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, search: searchInput }));
    setCurrentPage(1);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条记录吗？")) return;
    await fetch(`/api/sales-stats/${id}`, { method: "DELETE" });
    fetchStats();
  };

  const handleBatchDelete = async () => {
    if (selectedRows.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedRows.size} 条记录吗？`)) return;

    try {
      const ids = Array.from(selectedRows);
      const res = await fetch("/api/sales-stats/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();

      if (data.success) {
        setSelectedRows(new Set());
        await fetchStats();
      } else {
        alert(data.error || "删除失败");
      }
    } catch (error) {
      alert("删除失败，请重试");
    }
  };

  const handleExport = () => {
    // 构建导出数据
    const headers = ["日期", "平台", "型号", "数量", "均价", "总价", "仓库", "客服备注", "录入员"];
    const rows = (selectedRows.size > 0 ? stats.filter(s => selectedRows.has(s.id)) : stats).map(s => [
      s.date,
      s.platform,
      s.model,
      s.quantity,
      s.avgPrice,
      s.totalPrice,
      s.warehouse,
      s.customerServiceNote,
      s.recorder,
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(","))
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `销售统计_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleSelectAll = () => {
    if (selectedRows.size === paginatedStats.length) {
      setSelectedRows(new Set());
    } else {
      setSelectedRows(new Set(paginatedStats.map((s) => s.id)));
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

  const openAddDialog = () => {
    setEditStat(null);
    setFormData({
      date: new Date().toISOString().split("T")[0],
      platform: "",
      model: "",
      quantity: "",
      avgPrice: "",
      totalPrice: "",
      warehouse: "",
      customerServiceNote: "",
      recorder: "",
    });
    setDialogOpen(true);
  };

  const openEditDialog = (stat: SalesStat) => {
    setEditStat(stat);
    setFormData({
      date: stat.date,
      platform: stat.platform,
      model: stat.model,
      quantity: stat.quantity,
      avgPrice: stat.avgPrice,
      totalPrice: stat.totalPrice,
      warehouse: stat.warehouse,
      customerServiceNote: stat.customerServiceNote,
      recorder: stat.recorder,
    });
    setDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.date || !formData.model) {
      alert("请填写日期和型号");
      return;
    }

    const payload = {
      date: formData.date,
      platform: formData.platform,
      model: formData.model,
      quantity: formData.quantity,
      avg_price: formData.avgPrice,
      total_price: formData.totalPrice || calculateTotal(formData.quantity, formData.avgPrice),
      warehouse: formData.warehouse,
      customer_service_note: formData.customerServiceNote,
      recorder: formData.recorder,
    };

    try {
      if (editStat) {
        await fetch(`/api/sales-stats/${editStat.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      } else {
        await fetch("/api/sales-stats", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }
      setDialogOpen(false);
      fetchStats();
    } catch (error) {
      alert("保存失败，请重试");
    }
  };

  const paginatedStats = stats.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const totalPages = Math.ceil(stats.length / pageSize);

  // 获取平台列表
  const platformOptions = config?.platforms || [
    "天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店",
    "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站",
    "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"
  ];

  // 获取型号列表
  const modelOptions = config?.models?.flatMap((cat: { name: string; children?: string[] }) => 
    cat.children ? [cat.name, ...cat.children] : [cat.name]
  ) || [];

  return (
    <div className="bg-gray-50 min-h-screen">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-6 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="w-7 h-7 text-emerald-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            <h1 className="text-xl font-semibold">销售订单统计</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={() => router.push('/sales-stats/new')}
            >
              <Plus className="w-4 h-4 mr-1" />
              新增记录
            </Button>
            <Button
              variant="outline"
              className="bg-white/20 border-white/30 text-white hover:bg-white/30"
              onClick={handleExport}
            >
              <Download className="w-4 h-4 mr-1" />
              导出
            </Button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex gap-8 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-gray-600">记录数:</span>
            <span className="text-emerald-600 font-bold text-lg">{statistics.recordCount}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">总数量:</span>
            <span className="text-emerald-600 font-bold text-lg">{statistics.totalQuantity.toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-gray-600">总收入:</span>
            <span className="text-emerald-600 font-bold text-lg">¥{statistics.totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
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
                placeholder="搜索平台、型号、仓库..."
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
              {platformOptions.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <select
              value={filters.model || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, model: e.target.value }));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
            >
              <option value="">全部型号</option>
              {modelOptions.map((m: string) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <input
              type="date"
              value={filters.startDate || ""}
              onChange={(e) => {
                setFilters((prev) => ({ ...prev, startDate: e.target.value }));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-3 py-2 text-sm"
              placeholder="开始日期"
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
              placeholder="结束日期"
            />
            <button
              onClick={() => {
                const thisMonth = getThisMonth();
                setFilters((prev) => ({ ...prev, ...thisMonth }));
                setCurrentPage(1);
              }}
              className="px-3 py-2 text-sm bg-blue-50 text-blue-600 border border-blue-200 rounded hover:bg-blue-100 transition-colors"
            >
              本月
            </button>
          </div>
        </div>
      </div>

      {/* Selected actions */}
      {selectedRows.size > 0 && (
        <div className="bg-amber-50 border-b border-amber-200 px-6 py-3 flex items-center justify-between">
          <span className="text-amber-800">
            已选择 <strong>{selectedRows.size}</strong> 条记录
          </span>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              size="sm"
              onClick={handleBatchDelete}
            >
              <Trash2 className="w-4 h-4 mr-1" />
              批量删除
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedRows(new Set())}
            >
              取消选择
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white m-4 rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-gray-50">
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={paginatedStats.length > 0 && selectedRows.size === paginatedStats.length}
                    onChange={handleSelectAll}
                    className="rounded"
                  />
                </TableHead>
                <TableHead className="whitespace-nowrap">日期</TableHead>
                <TableHead className="whitespace-nowrap">平台</TableHead>
                <TableHead className="whitespace-nowrap">型号</TableHead>
                <TableHead className="whitespace-nowrap w-20">数量</TableHead>
                <TableHead className="whitespace-nowrap w-24">均价</TableHead>
                <TableHead className="whitespace-nowrap w-28">总价</TableHead>
                <TableHead className="whitespace-nowrap">仓库</TableHead>
                <TableHead className="whitespace-nowrap">客服备注</TableHead>
                <TableHead className="whitespace-nowrap">录入员</TableHead>
                <TableHead className="whitespace-nowrap w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedStats.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="text-center py-12 text-gray-500">
                    暂无数据
                  </TableCell>
                </TableRow>
              ) : (
                paginatedStats.map((stat) => (
                  <TableRow key={stat.id} className="hover:bg-gray-50">
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedRows.has(stat.id)}
                        onChange={() => handleSelectRow(stat.id)}
                        className="rounded"
                      />
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{stat.date}</TableCell>
                    <TableCell className="whitespace-nowrap">{stat.platform || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap font-medium">{stat.model}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">{stat.quantity || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {stat.avgPrice ? `¥${parseFloat(stat.avgPrice).toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-medium text-emerald-600">
                      {stat.totalPrice ? `¥${parseFloat(stat.totalPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{stat.warehouse || "-"}</TableCell>
                    <TableCell className="max-w-xs truncate" title={stat.customerServiceNote}>
                      {stat.customerServiceNote || "-"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{stat.recorder || "-"}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <button
                          onClick={() => openEditDialog(stat)}
                          className="text-blue-600 hover:text-blue-800 p-1"
                          title="编辑"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(stat.id)}
                          className="text-red-600 hover:text-red-800 p-1"
                          title="删除"
                        >
                          <Trash2 className="w-4 h-4" />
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
        <div className="bg-white border-t border-gray-200 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-gray-600">
            <span>每页</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="border border-gray-300 rounded px-2 py-1"
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>条，共 {stats.length} 条</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(1)}
              disabled={currentPage === 1}
            >
              首页
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="px-3 py-1 text-sm">
              第 {currentPage} / {totalPages || 1} 页
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(totalPages)}
              disabled={currentPage >= totalPages}
            >
              末页
            </Button>
          </div>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editStat ? "编辑记录" : "新增记录"}</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-4 py-4">
            <div>
              <label className="text-sm font-medium text-gray-700">日期</label>
              <Input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">平台</label>
              <select
                value={formData.platform}
                onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
              >
                <option value="">请选择平台</option>
                {platformOptions.map(p => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">型号</label>
              <select
                value={formData.model}
                onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                className="w-full border border-gray-300 rounded px-3 py-2 text-sm"
                required
              >
                <option value="">请选择型号</option>
                {modelOptions.map((m: string) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">数量</label>
              <Input
                type="number"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                placeholder="数量"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">均价</label>
              <Input
                type="number"
                step="0.01"
                value={formData.avgPrice}
                onChange={(e) => setFormData({ ...formData, avgPrice: e.target.value })}
                placeholder="单价"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">总价（自动计算）</label>
              <Input
                type="number"
                step="0.01"
                value={formData.totalPrice || calculateTotal(formData.quantity, formData.avgPrice)}
                onChange={(e) => setFormData({ ...formData, totalPrice: e.target.value })}
                placeholder="总价"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">仓库</label>
              <Input
                value={formData.warehouse}
                onChange={(e) => setFormData({ ...formData, warehouse: e.target.value })}
                placeholder="仓库"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-gray-700">录入员</label>
              <Input
                value={formData.recorder}
                onChange={(e) => setFormData({ ...formData, recorder: e.target.value })}
                placeholder="录入员"
              />
            </div>
          </div>
          <div className="px-1">
            <label className="text-sm font-medium text-gray-700">客服备注</label>
            <Textarea
              value={formData.customerServiceNote}
              onChange={(e) => setFormData({ ...formData, customerServiceNote: e.target.value })}
              placeholder="备注信息"
              rows={3}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={handleSubmit}>
              {editStat ? "保存修改" : "添加"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
