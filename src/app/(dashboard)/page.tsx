"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Link from "next/link";
import { Check, Trash2, Plus, RefreshCw } from "lucide-react";

interface TodoTask {
  id: string;
  platform: string;
  orderNo: string;
  taskContent: string;
  isCompleted: boolean;
  createdBy: string;
  createdAt: string;
}

interface SummaryData {
  platform: string;
  monthlySales: number;
  monthlyReturns: number;
  actualSales: number;
  quantity: number;
  yesterdaySales: number;
  yesterdayReturns: number;
}

interface ReturnReasonData {
  reason: string;
  count: number;
  percentage: string;
}

interface ReturnRateData {
  platform: string;
  salesCount: number;
  returnCount: number;
  returnRate: string;
}

interface SummaryResponse {
  success: boolean;
  data: SummaryData[];
  totals: {
    monthlySales: number;
    monthlyReturns: number;
    actualSales: number;
    quantity: number;
    yesterdaySales: number;
    yesterdayReturns: number;
  };
  dateRange: {
    start: string;
    end: string;
  };
  yesterday: string;
}

interface ReturnAnalyticsResponse {
  success: boolean;
  data: ReturnReasonData[];
  totals: { count: number };
  dateRange: { startDate: string; endDate: string };
}

interface ReturnRateResponse {
  success: boolean;
  data: ReturnRateData[];
  totals: { salesCount: number; returnCount: number; returnRate: string };
  dateRange: { startDate: string; endDate: string };
}

export default function DashboardIndex() {
  const [tasks, setTasks] = useState<TodoTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    platform: "",
    orderNo: "",
    taskContent: "",
  });
  const [summaryData, setSummaryData] = useState<SummaryData[]>([]);
  const [summaryTotals, setSummaryTotals] = useState({
    monthlySales: 0,
    monthlyReturns: 0,
    actualSales: 0,
    quantity: 0,
    yesterdaySales: 0,
    yesterdayReturns: 0,
  });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [dateRange, setDateRange] = useState({ start: "", end: "" });
  const [yesterday, setYesterday] = useState("");

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/todo");
      const data = await res.json();
      if (data.success) {
        setTasks(data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch tasks:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    setSummaryLoading(true);
    try {
      const res = await fetch("/api/dashboard/summary");
      const data: SummaryResponse = await res.json();
      if (data.success) {
        setSummaryData(data.data || []);
        setSummaryTotals(data.totals || {
          monthlySales: 0,
          monthlyReturns: 0,
          actualSales: 0,
          quantity: 0,
          yesterdaySales: 0,
          yesterdayReturns: 0,
        });
        setDateRange(data.dateRange || { start: "", end: "" });
        setYesterday(data.yesterday || "");
      }
    } catch (error) {
      console.error("Failed to fetch summary:", error);
    } finally {
      setSummaryLoading(false);
    }
  };

  // 退货原因分析
  const [returnAnalysisData, setReturnAnalysisData] = useState<Array<{reason: string; count: number; percentage: string}>>([]);
  const [returnAnalysisTotals, setReturnAnalysisTotals] = useState({ total: 0 });

  // 退货率汇总
  const [returnRateData, setReturnRateData] = useState<Array<{platform: string; salesCount: number; returnCount: number; returnRate: string}>>([]);
  const [returnRateTotals, setReturnRateTotals] = useState({ salesCount: 0, returnCount: 0, returnRate: "0.00%" });

  // 获取退货分析日期范围（本月）
  const getReturnAnalysisDateRange = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const startDate = `${year}-${String(month + 1).padStart(2, "0")}-01`;
    const lastDay = new Date(year, month + 1, 0).getDate();
    const endDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return { startDate, endDate };
  };

  // 获取退货原因分析数据
  const fetchReturnAnalysis = async () => {
    try {
      const { startDate, endDate } = getReturnAnalysisDateRange();
      const res = await fetch(`/api/return/analytics?startDate=${startDate}&endDate=${endDate}&models=${encodeURIComponent("双键盘,双键盘+音箱")}`);
      const data = await res.json();
      if (data.success) {
        // API 返回格式：{ data: { total: 35, reasons: [...] } }
        const reasons = (data.data?.reasons || []).map((r: { reason: string; count: number; percentage: number }) => ({
          ...r,
          percentage: `${r.percentage.toFixed(1)}%`
        }));
        setReturnAnalysisData(reasons);
        setReturnAnalysisTotals({ total: data.data?.total || 0 });
      }
    } catch (error) {
      console.error("Failed to fetch return analysis:", error);
    }
  };

  // 获取退货率汇总数据
  const fetchReturnRate = async () => {
    try {
      const { startDate, endDate } = getReturnAnalysisDateRange();
      const res = await fetch(`/api/return/return-rate?startDate=${startDate}&endDate=${endDate}&models=${encodeURIComponent("双键盘,双键盘+音箱")}`);
      const data = await res.json();
      if (data.success) {
        setReturnRateData(data.data || []);
        setReturnRateTotals(data.totals || { salesCount: 0, returnCount: 0, returnRate: "0.00%" });
      }
    } catch (error) {
      console.error("Failed to fetch return rate:", error);
    }
  };

  useEffect(() => {
    fetchTasks();
    fetchSummary();
    fetchReturnAnalysis();
    fetchReturnRate();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/todo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.success) {
        setDialogOpen(false);
        setFormData({ platform: "", orderNo: "", taskContent: "" });
        fetchTasks();
      }
    } catch (error) {
      console.error("Failed to create task:", error);
    }
  };

  const toggleComplete = async (id: string, currentStatus: boolean) => {
    try {
      await fetch(`/api/todo/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isCompleted: !currentStatus }),
      });
      fetchTasks();
    } catch (error) {
      console.error("Failed to toggle task:", error);
    }
  };

  const deleteTask = async (id: string) => {
    if (!confirm("确定要删除这条任务吗？")) return;
    try {
      await fetch(`/api/todo/${id}`, { method: "DELETE" });
      fetchTasks();
    } catch (error) {
      console.error("Failed to delete task:", error);
    }
  };

  const completedCount = tasks.filter(t => t.isCompleted).length;

  // 格式化金额
  const formatMoney = (amount: number) => {
    return amount.toLocaleString("zh-CN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className="p-3 space-y-4">
      {/* 数据汇总板块 */}
      <div className="bg-white rounded-lg shadow">
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold">数据汇总</h2>
            <span className="text-xs text-gray-400">
              {dateRange.start} 至 {dateRange.end}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={fetchSummary}
            disabled={summaryLoading}
            className="h-7 text-xs"
          >
            <RefreshCw className={`w-3 h-3 mr-1 ${summaryLoading ? "animate-spin" : ""}`} />
            刷新
          </Button>
        </div>

        {summaryLoading ? (
          <div className="p-8 text-center text-sm text-gray-500">
            加载中...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500">平台</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">月销售额</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">月退货金额</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">实际销售额</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">双键盘数量</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">昨日销售</th>
                  <th className="px-3 py-2 text-right text-xs font-medium text-gray-500">昨日退货</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {summaryData.map((item) => (
                  <tr key={item.platform} className="hover:bg-gray-50/50">
                    <td className="px-3 py-2 text-xs font-medium text-gray-700">{item.platform}</td>
                    <td className="px-3 py-2 text-xs text-right text-gray-600">
                      ¥{formatMoney(item.monthlySales)}
                    </td>
                    <td className="px-3 py-2 text-xs text-right text-red-500">
                      ¥{formatMoney(item.monthlyReturns)}
                    </td>
                    <td className={`px-3 py-2 text-xs text-right font-medium ${
                      item.actualSales >= 0 ? "text-green-600" : "text-red-500"
                    }`}>
                      ¥{formatMoney(item.actualSales)}
                    </td>
                    <td className="px-3 py-2 text-xs text-right text-blue-600">
                      {item.quantity}
                    </td>
                    <td className="px-3 py-2 text-xs text-right text-gray-600">
                      ¥{formatMoney(item.yesterdaySales)}
                    </td>
                    <td className="px-3 py-2 text-xs text-right text-red-500">
                      ¥{formatMoney(item.yesterdayReturns)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-100 font-semibold">
                <tr>
                  <td className="px-3 py-2 text-xs text-gray-700">合计</td>
                  <td className="px-3 py-2 text-xs text-right text-gray-800">
                    ¥{formatMoney(summaryTotals.monthlySales)}
                  </td>
                  <td className="px-3 py-2 text-xs text-right text-red-500">
                    ¥{formatMoney(summaryTotals.monthlyReturns)}
                  </td>
                  <td className={`px-3 py-2 text-xs text-right ${
                    summaryTotals.actualSales >= 0 ? "text-green-600" : "text-red-500"
                  }`}>
                    ¥{formatMoney(summaryTotals.actualSales)}
                  </td>
                  <td className="px-3 py-2 text-xs text-right text-blue-600">
                    {summaryTotals.quantity}
                  </td>
                  <td className="px-3 py-2 text-xs text-right text-gray-800">
                    ¥{formatMoney(summaryTotals.yesterdaySales)}
                  </td>
                  <td className="px-3 py-2 text-xs text-right text-red-500">
                    ¥{formatMoney(summaryTotals.yesterdayReturns)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* 退货分析板块 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* 退货原因分析 */}
        <div className="bg-white rounded-lg shadow">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
            <Link href="/return" className="text-sm font-medium hover:text-blue-600 cursor-pointer">
              退货原因分析
            </Link>
            <span className="text-xs text-gray-400">双键盘/双键盘+音箱</span>
          </div>
          <div className="p-3">
            {loading ? (
              <div className="text-center py-6 text-sm text-gray-500">加载中...</div>
            ) : (
              <div className="space-y-2">
                {returnAnalysisData.slice(0, 6).map((item, index) => (
                  <div key={index} className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: index === 0 ? '#ef4444' : index === 1 ? '#f97316' : index === 2 ? '#eab308' : '#22c55e' }}
                      />
                      <span className="text-xs text-gray-700">{item.reason}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500">{item.count}个</span>
                      <span className="text-xs font-medium w-12 text-right">{item.percentage}</span>
                    </div>
                  </div>
                ))}
                {returnAnalysisData.length === 0 && (
                  <div className="text-center py-6 text-sm text-gray-400">暂无数据</div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 退货率汇总 */}
        <div className="bg-white rounded-lg shadow">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
            <Link href="/return" className="text-sm font-medium hover:text-blue-600 cursor-pointer">
              退货率汇总
            </Link>
            <span className="text-xs text-gray-400">双键盘/双键盘+音箱</span>
          </div>
          <div className="p-3">
            {loading ? (
              <div className="text-center py-6 text-sm text-gray-500">加载中...</div>
            ) : (
              <div className="space-y-1">
                {returnRateData.map((item, index) => (
                  <div key={index} className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-gray-50">
                    <span className="text-xs text-gray-700">{item.platform}</span>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-gray-500">销 {item.salesCount}</span>
                      <span className="text-red-500">退 {item.returnCount}</span>
                      <span className={`font-medium ${
                        parseFloat(item.returnRate) > 50 ? 'text-red-500' : 
                        parseFloat(item.returnRate) > 20 ? 'text-orange-500' : 'text-green-600'
                      }`}>
                        {item.returnRate}
                      </span>
                    </div>
                  </div>
                ))}
                {returnRateData.length > 0 && (
                  <div className="flex items-center justify-between py-1.5 px-2 mt-2 border-t border-gray-100 font-medium">
                    <span className="text-xs text-gray-700">合计</span>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-gray-600">销 {returnRateTotals.salesCount}</span>
                      <span className="text-red-500">退 {returnRateTotals.returnCount}</span>
                      <span className="text-gray-800">{returnRateTotals.returnRate}</span>
                    </div>
                  </div>
                )}
                {returnRateData.length === 0 && (
                  <div className="text-center py-6 text-sm text-gray-400">暂无数据</div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 任务板块 */}
      <div className="bg-white rounded-lg shadow">
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-medium">任务列表</h2>
            <span className="text-xs text-gray-400">
              {tasks.length} 条任务，已完成 {completedCount} 条
            </span>
          </div>
          <Button onClick={() => setDialogOpen(true)} className="h-7 text-xs bg-blue-500 hover:bg-blue-600">
            <Plus className="w-3 h-3 mr-1" /> 新增
          </Button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">加载中...</div>
        ) : tasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-400">
            暂无任务
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {tasks.map((task) => (
              <div key={task.id} className={`flex items-center gap-3 px-4 py-2 ${task.isCompleted ? "bg-gray-50/50" : "hover:bg-gray-50/50"}`}>
                <button
                  onClick={() => toggleComplete(task.id, task.isCompleted)}
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors flex-shrink-0 ${
                    task.isCompleted
                      ? "bg-green-500 border-green-500 text-white"
                      : "border-gray-300 hover:border-green-400"
                  }`}
                >
                  {task.isCompleted && <Check className="w-3 h-3" />}
                </button>
                <span className="text-xs text-gray-500 w-16">{task.platform}</span>
                <span className="text-xs font-mono text-blue-600 w-28">{task.orderNo}</span>
                <span className={`text-xs flex-1 ${task.isCompleted ? "line-through text-gray-400" : "text-gray-700"}`}>
                  {task.taskContent}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => deleteTask(task.id)}
                  className="h-6 w-6 p-0 text-red-400 hover:text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {dialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setDialogOpen(false)}>
          <div className="bg-white rounded-lg p-4 w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h2 className="text-sm font-semibold mb-3">新增任务</h2>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">平台</label>
                <Input
                  value={formData.platform}
                  onChange={e => setFormData({...formData, platform: e.target.value})}
                  placeholder="如：天猫、京东"
                  required
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">订单号</label>
                <Input
                  value={formData.orderNo}
                  onChange={e => setFormData({...formData, orderNo: e.target.value})}
                  placeholder="请输入订单号"
                  required
                  className="h-8 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">任务内容</label>
                <Input
                  value={formData.taskContent}
                  onChange={e => setFormData({...formData, taskContent: e.target.value})}
                  placeholder="请输入任务内容"
                  required
                  className="h-8 text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className="h-7 text-xs">
                  取消
                </Button>
                <Button type="submit" className="h-7 text-xs bg-blue-500 hover:bg-blue-600">
                  提交
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
