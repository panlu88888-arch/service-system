"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback, useRef, Fragment, Component, ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2, Edit2, ChevronDown, ChevronRight, Upload, Download, X } from "lucide-react";
import { CopyableCell } from "@/components/ui/copyable-cell";
import { ModelCell } from "@/components/ui/model-cell";
import { useConfig } from "@/contexts/config-context";
import { useSessionFilters, chinaDate, monthRange } from "@/hooks/use-session-filters";

// 错误边界组件
class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { hasError: boolean; error?: Error }> {
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="p-4 text-red-600 bg-red-50 rounded">
          渲染出错：{this.state.error?.message}
        </div>
      );
    }
    return this.props.children;
  }
}

// 默认每页条数
const DEFAULT_PAGE_SIZE = 10;

// 获取当月日期范围
const getCurrentMonthRange = () => {
  return monthRange();
};

// 格式化价格：整数不显示小数点，非整数保留4位小数
const formatPrice = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "0";
  const num = typeof value === "string" ? parseFloat(value) : value;
  if (isNaN(num)) return "0";
  // 如果是整数，直接返回
  if (Number.isInteger(num)) return num.toString();
  // 否则保留4位小数，去除末尾的0
  return num.toFixed(4).replace(/\.?0+$/, "");
};

interface SalesStat {
  id: string;
  date: string;
  platform: string;
  model: string;
  quantity: string;
  avg_price: string;
  total_price: string;
  warehouse: string;
  customer_service_note: string;
  recorder: string;
  verified: boolean;
  created_at: string;
  updated_at: string;
}

interface GroupedStat {
  key: string;
  date: string;
  platform: string;
  items: SalesStat[];
  totalQuantity: number;
  totalRevenue: number;
}

export default function SalesStatsPage() {
  const router = useRouter();
  const [groups, setGroups] = useState<GroupedStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const activeRequest = useRef<AbortController | null>(null);
  const [expandedGroups, setExpandedGroups] = usePageState<Set<string>>("sales-stats/page.tsx:expandedGroups", new Set());
  const [statistics, setStatistics] = useState({
    total: 0,
    thisMonth: 0,
    totalQuantity: 0,
    totalRevenue: 0,
    filteredTotalQuantity: 0,
    filteredTotalRevenue: 0,
  });
  const [page, setPage] = usePageState("sales-stats/page.tsx:page", 1);
  const [pageSize, setPageSize] = usePageState("sales-stats/page.tsx:pageSize", DEFAULT_PAGE_SIZE);
  const [totalPages, setTotalPages] = useState(1);

  const [filters, setFilters] = useSessionFilters("sales-orders", () => {
    const month = getCurrentMonthRange();
    return {
      platform: "",
      models: [] as string[],
      startDate: month.start,
      endDate: month.end,
    };
  });
  const [editItem, setEditItem] = useState<SalesStat | null>(null);
  const [editForm, setEditForm] = useState<Partial<SalesStat>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const { config } = useConfig();
  const [checked, setChecked] = useState(false);
  const [verifiedGroups, setVerifiedGroups] = useState<Set<string>>(new Set());
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ success: boolean; message: string } | null>(null);

  const toggleVerified = async (key: string) => {
    // 找到这个分组的第一条记录ID
    const group = groups.find((g: { key: string; items: { id: string }[] }) => g.key === key);
    if (!group || group.items.length === 0) return;
    
    const firstItem = group.items[0];
    const isVerified = verifiedGroups.has(key);
    
    // 调用API更新verified状态
    try {
      await fetch(`/api/sales-stats/${firstItem.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verified: !isVerified }),
      });
      
      // 更新本地状态
      setVerifiedGroups((prev) => {
        const newSet = new Set(prev);
        if (isVerified) {
          newSet.delete(key);
        } else {
          newSet.add(key);
        }
        return newSet;
      });
    } catch (error) {
      console.error('更新核对状态失败:', error);
    }
  };

  const getGroupKey = (date: string, platform: string) => `${date}|${platform}`;

  const fetchStats = useCallback(async () => {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams();
      params.append("page", String(page));
      params.append("pageSize", String(pageSize));
      if (filters.platform) params.append("platform", filters.platform);
      if (filters.models.length > 0) params.append("models", filters.models.join(","));
      if (filters.startDate) params.append("startDate", filters.startDate);
      if (filters.endDate) params.append("endDate", filters.endDate);

      const res = await fetch(`/api/sales-stats?${params.toString()}`, { signal: controller.signal, cache: "no-store" });
      if (res.status === 401) throw new Error("登录已失效，请重新登录");
      const data = await res.json();
      if (!res.ok || !data.success || !Array.isArray(data.data)) throw new Error("销售订单加载失败，请重试");
      if (controller.signal.aborted) return;

      // Group by date and platform
      const grouped: Map<string, GroupedStat> = new Map();
      data.data?.forEach((record: SalesStat) => {
        const key = getGroupKey(record.date, record.platform);
        const qty = parseFloat(record.quantity) || 0;
        const revenue = parseFloat(record.total_price) || 0;
        
        if (grouped.has(key)) {
          const existing = grouped.get(key)!;
          existing.items.push(record);
          existing.totalQuantity += qty;
          existing.totalRevenue += revenue;
        } else {
          grouped.set(key, {
            key,
            date: record.date,
            platform: record.platform,
            items: [record],
            totalQuantity: qty,
            totalRevenue: revenue,
          });
        }
      });

      // 从API数据加载verified状态
      const verifiedKeys = new Set<string>();
      data.data?.forEach((record: SalesStat) => {
        if (record.verified) {
          const key = getGroupKey(record.date, record.platform);
          verifiedKeys.add(key);
        }
      });
      setVerifiedGroups(verifiedKeys);

      // Sort groups by date descending
      const sortedGroups = Array.from(grouped.values()).sort((a, b) => {
        return b.date.localeCompare(a.date) || b.platform.localeCompare(a.platform);
      });

      setGroups(sortedGroups);
      setStatistics(data.statistics || { total: 0, thisMonth: 0, totalQuantity: 0, totalRevenue: 0, filteredTotalQuantity: 0, filteredTotalRevenue: 0 });
      setTotalPages(data.pagination?.totalPages || 1);
    } catch (error) {
      if (!controller.signal.aborted) {
        setLoadError(error instanceof Error && error.message.startsWith("登录") ? error.message : "销售订单加载失败，请重试");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [page, pageSize, filters]);

  useEffect(() => {
    void fetchStats();
    return () => activeRequest.current?.abort();
  }, [fetchStats]);

  const toggleGroup = (key: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectedIds(new Set());
      setSelectAll(false);
    } else {
      const allIds = groups.flatMap((g) => g.items.map((item) => item.id));
      setSelectedIds(new Set(allIds));
      setSelectAll(true);
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    if (!confirm(`确定要删除选中的 ${selectedIds.size} 条记录吗？`)) return;

    try {
      const res = await fetch("/api/sales-stats/batch-delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      if (res.ok) {
        setSelectedIds(new Set());
        setSelectAll(false);
        fetchStats();
      }
    } catch (error) {
      console.error("Batch delete failed:", error);
    }
  };

  const handleEdit = (item: SalesStat) => {
    setEditItem(item);
    setEditForm({ ...item });
  };

  const handleEditSave = async () => {
    if (!editItem) return;
    try {
      const res = await fetch(`/api/sales-stats/${editItem.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        setEditItem(null);
        fetchStats();
      }
    } catch (error) {
      console.error("Update failed:", error);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条记录吗？")) return;
    try {
      const res = await fetch(`/api/sales-stats/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchStats();
      }
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  const setThisMonth = () => {
    const range = getCurrentMonthRange();
    setFilters((prev) => ({ ...prev, startDate: range.start, endDate: range.end }));
  };

  const setToday = () => {
    const today = chinaDate();
    setFilters((prev) => ({ ...prev, startDate: today, endDate: today }));
  };

  const setYesterday = () => {
    const yesterdayStr = chinaDate(-1);
    setFilters((prev) => ({ ...prev, startDate: yesterdayStr, endDate: yesterdayStr }));
  };

  // 下载导入模板
  const downloadTemplate = () => {
    window.open("/api/sales-stats/template", "_blank");
  };

  // 导出汇总
  const handleExport = () => {
    const params = new URLSearchParams();
    if (filters.platform) params.append("platform", filters.platform);
    if (filters.models.length > 0) params.append("models", filters.models.join(","));
    if (filters.startDate) params.append("startDate", filters.startDate);
    if (filters.endDate) params.append("endDate", filters.endDate);
    window.open(`/api/sales-stats/export?${params.toString()}`, "_blank");
  };

  // 处理文件选择
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const validTypes = [
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.ms-excel",
        "text/csv"
      ];
      if (!validTypes.includes(file.type) && !file.name.endsWith(".xlsx") && !file.name.endsWith(".xls") && !file.name.endsWith(".csv")) {
        alert("请上传 Excel 或 CSV 文件");
        return;
      }
      setImportFile(file);
      setImportResult(null);
    }
  };

  // 执行导入
  const handleImport = async () => {
    if (!importFile) {
      alert("请选择要导入的文件");
      return;
    }

    setImporting(true);
    setImportResult(null);

    try {
      const formData = new FormData();
      formData.append("file", importFile);

      const res = await fetch("/api/sales-stats/import", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setImportResult({
          success: true,
          message: `成功导入 ${data.imported} 条记录`,
        });
        setImportFile(null);
        fetchStats();
      } else {
        setImportResult({
          success: false,
          message: data.error || "导入失败",
        });
      }
    } catch (error) {
      setImportResult({
        success: false,
        message: "导入失败：" + String(error),
      });
    } finally {
      setImporting(false);
    }
  };

  const platforms = config?.platforms || [];
  
  // 获取所有型号列表（从配置中的二级分类展开，直接使用children中的值）
  const allModels = config?.models?.flatMap((m: { name: string; children: string[] }) => 
    m.children.length > 0 
      ? m.children  // children已包含完整型号名称，如"黑色双键盘"
      : [m.name]
  ) || [];

  return (
    <div className="h-full bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold text-gray-900">销售订单</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowImportDialog(true)}>
              <Upload className="w-4 h-4 mr-1" /> 批量导入
            </Button>
            <Button variant="outline" onClick={handleExport}>
              <Download className="w-4 h-4 mr-1" /> 导出汇总
            </Button>
            <Button onClick={() => router.push("/sales-stats/new")}>
              <Plus className="w-4 h-4 mr-1" /> 新增记录
            </Button>
          </div>
        </div>

        {/* Statistics Cards */}
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="bg-white rounded-lg shadow p-4">
            <div className="text-sm text-gray-500">本月销量</div>
            <div className="text-2xl font-bold">{statistics.totalQuantity}</div>
          </div>
          <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
            <div className="text-sm text-gray-500">本月销售额</div>
            <div className="flex items-center gap-2">
              <div className="text-2xl font-bold">¥{statistics.totalRevenue.toFixed(2)}</div>
              <button
                onClick={() => setChecked(!checked)}
                className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                  checked
                    ? 'bg-green-500 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {checked ? '已核对' : '未核对'}
              </button>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow p-4 mb-4">
          <div className="flex flex-wrap gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="text-sm text-gray-500 mb-1">平台</div>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-white px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={filters.platform}
                onChange={(e) => setFilters((f) => ({ ...f, platform: e.target.value }))}
              >
                <option value="">全部平台</option>
                {platforms.map((p: string) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-[200px]">
              <div className="text-sm text-gray-500 mb-1">型号</div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-start font-normal">
                    {filters.models.length === 0 ? (
                      <span>全部型号</span>
                    ) : (
                      <span className="truncate">
                        {filters.models.length === 1 
                          ? filters.models[0] 
                          : `${filters.models.length} 个型号`}
                      </span>
                    )}
                    <ChevronDown className="ml-auto h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[280px] p-0" align="start">
                  <div className="p-2 border-b">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium">选择型号</span>
                      {filters.models.length > 0 && (
                        <Button variant="ghost" size="sm" className="h-auto p-1" onClick={() => setFilters((f) => ({ ...f, models: [] }))}>
                          <X className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    <Input
                      placeholder="输入型号名称"
                      value={filters.models.length === 1 ? filters.models[0] : ""}
                      onChange={(e) => {
                        const value = e.target.value.trim();
                        if (value) {
                          setFilters((f) => ({ ...f, models: [value] }));
                        } else {
                          setFilters((f) => ({ ...f, models: [] }));
                        }
                      }}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div className="max-h-[300px] overflow-y-auto p-1">
                    {filters.models.length === 0 && allModels.map((m: string) => (
                      <div key={m} className="flex items-center space-x-2 p-2 hover:bg-gray-50 rounded cursor-pointer" onClick={() => {
                        const newModels = filters.models.includes(m)
                          ? filters.models.filter((x) => x !== m)
                          : [...filters.models, m];
                        setFilters((f) => ({ ...f, models: newModels }));
                      }}>
                        <Checkbox checked={filters.models.includes(m)} />
                        <span className="text-sm flex-1">{m}</span>
                      </div>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
            </div>
            <div className="w-[140px]">
              <div className="text-sm text-gray-500 mb-1">开始日期</div>
              <Input
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
              />
            </div>
            <div className="flex-1 min-w-[200px]">
              <div className="text-sm text-gray-500 mb-1">结束日期</div>
              <div className="flex gap-2 items-center">
                <Input
                  type="date"
                  value={filters.endDate}
                  onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                  className="min-w-[140px]"
                />
                <Button variant="outline" size="sm" onClick={setToday}>今日</Button>
                <Button variant="outline" size="sm" onClick={setYesterday}>昨日</Button>
                <Button variant="outline" size="sm" onClick={setThisMonth}>本月</Button>
              </div>
            </div>

          </div>
        </div>

        {/* Batch Actions */}
        {selectedIds.size > 0 && (
          <div className="bg-blue-50 rounded-lg p-3 mb-4 flex items-center justify-between">
            <span>已选择 {selectedIds.size} 条记录</span>
            <Button variant="destructive" size="sm" onClick={handleBatchDelete}>
              <Trash2 className="w-4 h-4 mr-1" /> 批量删除
            </Button>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={toggleSelectAll}
                    className="rounded"
                  />
                </TableHead>
                <TableHead className="w-12">日期</TableHead>
                <TableHead className="w-28">平台</TableHead>
                <TableHead>型号</TableHead>
                <TableHead className="w-20">数量</TableHead>
                <TableHead className="w-24">均价</TableHead>
                <TableHead className="w-28">总价</TableHead>
                <TableHead className="w-24">仓库</TableHead>
                <TableHead>客服备注</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading || loadError || groups.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-gray-500 py-8">
                    {loading ? <span role="status">正在加载销售订单…</span> : loadError ? (
                      <>
                        <span role="alert">{loadError}</span>
                        <Button variant="link" onClick={() => void fetchStats()}>重试</Button>
                      </>
                    ) : "暂无数据"}
                  </TableCell>
                </TableRow>
              ) : (
                groups.map((group) => (
                  <Fragment key={group.key}>
                    {/* Group Header Row */}
                    <TableRow className="bg-gray-100 font-medium hover:bg-gray-100">
                      <TableCell>
                        <button
                          onClick={() => toggleGroup(group.key)}
                          className="p-1 hover:bg-gray-200 rounded"
                        >
                          {expandedGroups.has(group.key) ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                      </TableCell>
                      <TableCell>{group.date}</TableCell>
                      <TableCell>{group.platform}</TableCell>
                      <TableCell colSpan={4} className="text-right">
                        <span className="font-semibold">
                          合计：{group.items.length} 个型号 | 数量：{group.totalQuantity} | 销售额：¥{formatPrice(group.totalRevenue)}
                        </span>
                      </TableCell>
                      <TableCell className="border border-gray-300">
                        <button
                          onClick={() => toggleVerified(group.key)}
                          className={`px-2 py-1 rounded text-xs font-medium ${
                            verifiedGroups.has(group.key)
                              ? 'bg-green-500 text-white'
                              : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
                          }`}
                        >
                          {verifiedGroups.has(group.key) ? '已核对' : '未核对'}
                        </button>
                      </TableCell>
                      <TableCell colSpan={2}></TableCell>
                    </TableRow>
                    {/* Detail Rows */}
                    {expandedGroups.has(group.key) && (
                      <ErrorBoundary fallback={
                        <TableRow>
                          <TableCell colSpan={10} className="text-red-600 bg-red-50">
                            展开数据时出错，请检查该组数据是否有异常
                          </TableCell>
                        </TableRow>
                      }>
                        {group.items.map((item) => (
                          <TableRow key={item.id} className="hover:bg-gray-50">
                            <TableCell>
                              <input
                                type="checkbox"
                                checked={selectedIds.has(item.id)}
                                onChange={() => toggleSelectItem(item.id)}
                                className="rounded"
                              />
                            </TableCell>
                            <TableCell></TableCell>
                            <TableCell></TableCell>
                            <TableCell>
                              <ModelCell value={item.model || ''} />
                            </TableCell>
                            <TableCell className="w-20">{item.quantity || '0'}</TableCell>
                            <TableCell className="w-24">¥{formatPrice(item.avg_price)}</TableCell>
                            <TableCell className="w-28">¥{formatPrice(item.total_price)}</TableCell>
                            <TableCell className="w-24">{item.warehouse || '-'}</TableCell>
                            <TableCell className="max-w-xs truncate" title={item.customer_service_note || ''}>
                              {item.customer_service_note || '-'}
                            </TableCell>
                            <TableCell className="w-24">
                              <div className="flex gap-1">
                                <Button variant="ghost" size="sm" onClick={() => handleEdit(item)}>
                                  <Edit2 className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => handleDelete(item.id)}>
                                  <Trash2 className="w-4 h-4 text-red-500" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </ErrorBoundary>
                    )}
                  </Fragment>
                ))
              )}
            </TableBody>
            {/* 合计行 */}
            <TableFooter>
              <TableRow className="bg-gray-100 font-semibold">
                <TableCell colSpan={3} className="text-right">合计（当前筛选范围）</TableCell>
                <TableCell>{statistics.filteredTotalQuantity?.toLocaleString() || 0}</TableCell>
                <TableCell></TableCell>
                <TableCell>{statistics.filteredTotalRevenue ? `¥${formatPrice(Number(statistics.filteredTotalRevenue))}` : '¥0'}</TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
                <TableCell></TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>

        {/* 合计 */}
        {groups.length > 0 && (
          <div className="mt-4 p-4 bg-gray-50 border rounded-lg flex justify-end gap-8">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">当前筛选合计：</span>
              {selectedIds.size > 0 ? (
                <>
                  <span className="font-medium">已选 {selectedIds.size} 条 | 数量 {groups.flatMap(g => g.items).filter(i => selectedIds.has(i.id)).reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0).toLocaleString()} 台</span>
                  <span className="font-medium text-red-600">销售额 ¥{formatPrice(groups.flatMap(g => g.items).filter(i => selectedIds.has(i.id)).reduce((sum, item) => sum + (parseFloat(item.total_price) || 0), 0))}</span>
                </>
              ) : (
                <>
                  <span className="font-medium">数量 {groups.reduce((sum, g) => sum + g.totalQuantity, 0).toLocaleString()} 台</span>
                  <span className="font-medium text-red-600">销售额 ¥{formatPrice(groups.reduce((sum, g) => sum + g.totalRevenue, 0))}</span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">每页</span>
            <select
              className="border rounded px-2 py-1"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="text-sm text-gray-500">条</span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(1)}
              disabled={page === 1}
            >
              首页
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              上一页
            </Button>
            <span className="text-sm">
              第 {page} / {totalPages} 页
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              下一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(totalPages)}
              disabled={page >= totalPages}
            >
              末页
            </Button>
          </div>
        </div>
      </div>

      {/* Edit Dialog - 使用新增页面相同的排版 */}
      <Dialog open={!!editItem} onOpenChange={() => setEditItem(null)}>
        <DialogContent className="w-[95vw] !max-w-6xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">编辑记录</DialogTitle>
          </DialogHeader>
          
          {/* 基本信息 */}
          <div className="bg-gray-50 rounded-lg p-4 mb-4">
            <h3 className="text-sm font-medium text-gray-700 mb-3">基本信息</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  日期 <span className="text-red-500">*</span>
                </label>
                <Input
                  type="date"
                  value={editForm.date || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, date: e.target.value }))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  平台 <span className="text-red-500">*</span>
                </label>
                <select
                  className="w-full border border-gray-300 rounded px-3 py-2 bg-white focus:border-blue-500 focus:outline-none"
                  value={editForm.platform || ""}
                  onChange={(e) => setEditForm((f) => ({ ...f, platform: e.target.value }))}
                >
                  <option value="">选择平台</option>
                  {platforms.map((p: string) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 明细信息 */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-medium text-gray-700 mb-3">明细信息</h3>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-white">
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 min-w-48">
                      型号 <span className="text-red-500">*</span>
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-24">
                      数量
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-32">
                      均价
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-32">
                      总价
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 min-w-32">
                      仓库
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 min-w-48">
                      客服备注
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="px-4 py-2 border border-gray-200">
                      <Input
                        value={editForm.model || ""}
                        onChange={(e) => setEditForm((f) => ({ ...f, model: e.target.value }))}
                        placeholder="请输入型号"
                        className="w-full"
                      />
                    </td>
                    <td className="px-4 py-2 border border-gray-200">
                      <Input
                        type="number"
                        min="0"
                        value={editForm.quantity || ""}
                        onChange={(e) => setEditForm((f) => ({ ...f, quantity: e.target.value }))}
                        placeholder="0"
                        className="w-full"
                      />
                    </td>
                    <td className="px-4 py-2 border border-gray-200">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editForm.avg_price || ""}
                        onChange={(e) => setEditForm((f) => ({ ...f, avg_price: e.target.value }))}
                        placeholder="0.00"
                        className="w-full"
                      />
                    </td>
                    <td className="px-4 py-2 border border-gray-200">
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={editForm.total_price || ""}
                        onChange={(e) => setEditForm((f) => ({ ...f, total_price: e.target.value }))}
                        placeholder="0.00"
                        className="w-full"
                      />
                    </td>
                    <td className="px-4 py-2 border border-gray-200">
                      <select
                        className="w-full border border-gray-300 rounded px-3 py-2 bg-white focus:border-blue-500 focus:outline-none"
                        value={editForm.warehouse || ""}
                        onChange={(e) => setEditForm((f) => ({ ...f, warehouse: e.target.value }))}
                      >
                        <option value="">选择仓库</option>
                        <option value="惠州仓">惠州仓</option>
                        <option value="京东仓">京东仓</option>
                        <option value="pop仓">pop仓</option>
                        <option value="自定义">自定义</option>
                      </select>
                    </td>
                    <td className="px-4 py-2 border border-gray-200">
                      <Input
                        value={editForm.customer_service_note || ""}
                        onChange={(e) => setEditForm((f) => ({ ...f, customer_service_note: e.target.value }))}
                        placeholder="备注"
                        className="w-full"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditItem(null)}>取消</Button>
            <Button onClick={handleEditSave} className="bg-blue-600 hover:bg-blue-700">保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 导入对话框 */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>批量导入销售订单</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* 下载模板 */}
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={downloadTemplate}>
                <Download className="w-4 h-4 mr-1" /> 下载导入模板
              </Button>
            </div>
            
            {/* 上传区域 */}
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
              <input
                type="file"
                id="import-file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <label htmlFor="import-file" className="cursor-pointer">
                <Upload className="w-10 h-10 mx-auto text-gray-400 mb-2" />
                {importFile ? (
                  <div className="text-sm">
                    <p className="text-blue-600 font-medium">{importFile.name}</p>
                    <p className="text-gray-500">{(importFile.size / 1024).toFixed(2)} KB</p>
                  </div>
                ) : (
                  <p className="text-gray-600">
                    点击选择文件 或 拖拽文件到此处
                  </p>
                )}
              </label>
            </div>
            
            {/* 支持格式说明 */}
            <p className="text-xs text-gray-500 text-center">
              支持 .xlsx、.xls、.csv 格式
            </p>
            
            {/* 导入结果 */}
            {importResult && (
              <div className={`p-3 rounded-lg text-sm ${importResult.success ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {importResult.message}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowImportDialog(false); setImportFile(null); setImportResult(null); }}>
              取消
            </Button>
            <Button onClick={handleImport} disabled={!importFile || importing}>
              {importing ? (
                <>
                  <span className="animate-spin mr-2">⏳</span> 导入中...
                </>
              ) : (
                "开始导入"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
