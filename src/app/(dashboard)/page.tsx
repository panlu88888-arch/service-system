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
    <div className="p-4">
      {/* 数据汇总板块 */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold">数据汇总</h2>
            <p className="text-sm text-gray-500 mt-1">
              统计周期：{dateRange.start} 至 {dateRange.end}（本月）| 昨日：{yesterday}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchSummary}
            disabled={summaryLoading}
          >
            <RefreshCw className={`w-4 h-4 mr-1 ${summaryLoading ? "animate-spin" : ""}`} />
            刷新
          </Button>
        </div>

        {summaryLoading ? (
          <div className="bg-white rounded-lg shadow p-8 text-center text-gray-500">
            加载中...
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gradient-to-r from-blue-50 to-indigo-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">平台</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">月销售额</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">月退货金额</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">实际销售额</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">双键盘数量</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">昨日销售额</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">昨日退货金额</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {summaryData.map((item) => (
                    <tr key={item.platform} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm font-medium text-gray-800">{item.platform}</td>
                      <td className="px-4 py-3 text-sm text-right text-gray-700">
                        ¥{formatMoney(item.monthlySales)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-red-600">
                        ¥{formatMoney(item.monthlyReturns)}
                      </td>
                      <td className={`px-4 py-3 text-sm text-right font-medium ${
                        item.actualSales >= 0 ? "text-green-600" : "text-red-600"
                      }`}>
                        ¥{formatMoney(item.actualSales)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-blue-600">
                        {item.quantity} 台
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-gray-700">
                        ¥{formatMoney(item.yesterdaySales)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-red-600">
                        ¥{formatMoney(item.yesterdayReturns)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-gray-100 font-semibold">
                  <tr>
                    <td className="px-4 py-3 text-sm">合计</td>
                    <td className="px-4 py-3 text-sm text-right text-gray-800">
                      ¥{formatMoney(summaryTotals.monthlySales)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-red-600">
                      ¥{formatMoney(summaryTotals.monthlyReturns)}
                    </td>
                    <td className={`px-4 py-3 text-sm text-right ${
                      summaryTotals.actualSales >= 0 ? "text-green-600" : "text-red-600"
                    }`}>
                      ¥{formatMoney(summaryTotals.actualSales)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-blue-600">
                      {summaryTotals.quantity} 台
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-800">
                      ¥{formatMoney(summaryTotals.yesterdaySales)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-red-600">
                      ¥{formatMoney(summaryTotals.yesterdayReturns)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 退货分析板块 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* 退货原因分析 */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between mb-4">
            <Link href="/return" className="text-lg font-semibold hover:text-blue-600 cursor-pointer">
              退货原因分析（双键盘/双键盘+音箱）
            </Link>
            <span className="text-sm text-gray-500">本月</span>
          </div>
          {loading && loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : (
            <div className="space-y-2">
              {returnAnalysisData.slice(0, 8).map((item, index) => (
                <div key={index} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: index === 0 ? '#ef4444' : index === 1 ? '#f97316' : index === 2 ? '#eab308' : '#22c55e' }}
                    />
                    <span className="truncate max-w-[120px]">{item.reason}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-500">
                    <span>{item.count}个</span>
                    <span className="font-medium text-gray-700">{item.percentage}</span>
                  </div>
                </div>
              ))}
              {returnAnalysisData.length === 0 && (
                <div className="text-center py-8 text-gray-500">暂无数据</div>
              )}
            </div>
          )}
        </div>

        {/* 退货率汇总 */}
        <div className="bg-white rounded-lg shadow p-4">
          <div className="flex items-center justify-between mb-4">
            <Link href="/return" className="text-lg font-semibold hover:text-blue-600 cursor-pointer">
              退货率汇总（双键盘/双键盘+音箱）
            </Link>
            <span className="text-sm text-gray-500">本月</span>
          </div>
          {loading && loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 text-sm font-medium text-gray-600">平台</th>
                    <th className="text-right py-2 text-sm font-medium text-gray-600">销售</th>
                    <th className="text-right py-2 text-sm font-medium text-gray-600">退货</th>
                    <th className="text-right py-2 text-sm font-medium text-gray-600">退货率</th>
                  </tr>
                </thead>
                <tbody>
                  {returnRateData.map((item, index) => (
                    <tr key={index} className="border-b border-gray-100">
                      <td className="py-2 text-sm">{item.platform}</td>
                      <td className="py-2 text-sm text-right">{item.salesCount}</td>
                      <td className="py-2 text-sm text-right">{item.returnCount}</td>
                      <td className={`py-2 text-sm text-right font-medium ${
                        parseFloat(item.returnRate) > 50 ? 'text-red-500' : 
                        parseFloat(item.returnRate) > 20 ? 'text-orange-500' : 'text-green-500'
                      }`}>
                        {item.returnRate}
                      </td>
                    </tr>
                  ))}
                  {returnRateData.length > 0 && (
                    <tr className="bg-gray-50 font-medium">
                      <td className="py-2 text-sm">合计</td>
                      <td className="py-2 text-sm text-right">{returnRateTotals.salesCount}</td>
                      <td className="py-2 text-sm text-right">{returnRateTotals.returnCount}</td>
                      <td className="py-2 text-sm text-right">{returnRateTotals.returnRate}</td>
                    </tr>
                  )}
                </tbody>
              </table>
              {returnRateData.length === 0 && (
                <div className="text-center py-8 text-gray-500">暂无数据</div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 任务板块 */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-bold">任务列表</h1>
          <p className="text-sm text-gray-500 mt-1">
            共 {tasks.length} 条任务，已完成 {completedCount} 条
          </p>
        </div>
        <Button onClick={() => setDialogOpen(true)} className="bg-blue-500 hover:bg-blue-600">
          <Plus className="w-4 h-4 mr-1" /> 新增任务
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-500">加载中...</div>
      ) : tasks.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          暂无任务，点击上方按钮添加
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">状态</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">平台</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">订单号</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">任务内容</th>
                <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {tasks.map((task) => (
                <tr key={task.id} className={task.isCompleted ? "bg-gray-50" : ""}>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleComplete(task.id, task.isCompleted)}
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                        task.isCompleted
                          ? "bg-green-500 border-green-500 text-white"
                          : "border-gray-300 hover:border-green-400"
                      }`}
                    >
                      {task.isCompleted && <Check className="w-4 h-4" />}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-sm">{task.platform}</td>
                  <td className="px-4 py-3 text-sm font-mono text-blue-600">{task.orderNo}</td>
                  <td className={`px-4 py-3 text-sm ${task.isCompleted ? "line-through text-gray-400" : ""}`}>
                    {task.taskContent}
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteTask(task.id)}
                      className="text-red-500 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {dialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={() => setDialogOpen(false)}>
          <div className="bg-white rounded-lg p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-4">新增任务</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">平台</label>
                <Input
                  value={formData.platform}
                  onChange={e => setFormData({...formData, platform: e.target.value})}
                  placeholder="如：天猫、京东"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">订单号</label>
                <Input
                  value={formData.orderNo}
                  onChange={e => setFormData({...formData, orderNo: e.target.value})}
                  placeholder="请输入订单号"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">任务内容</label>
                <Input
                  value={formData.taskContent}
                  onChange={e => setFormData({...formData, taskContent: e.target.value})}
                  placeholder="请输入任务内容"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  取消
                </Button>
                <Button type="submit" className="bg-blue-500 hover:bg-blue-600">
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
