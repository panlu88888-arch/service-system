"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback, useRef } from "react";
import { ReturnRateScopeSettings } from "@/components/return-rate-scope-settings";
import type { ReturnRateScope } from "@/lib/return-rate-scope";
import { useErpCodes } from "@/contexts/erp-code-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BarChart3, Loader2, Download } from "lucide-react";
import ExcelJS from "exceljs";

export default function ReturnReportPage() {
  // 退货原因分析导出状态
  const [exportingExcel, setExportingExcel] = useState(false);

  // 退货原因分析状态
  const [analysisTimeType, setAnalysisTimeType] = usePageState("reports/return/page.tsx:analysisTimeType", "thisMonth");
  const [analysisStartDate, setAnalysisStartDate] = usePageState("reports/return/page.tsx:analysisStartDate", "");
  const [analysisEndDate, setAnalysisEndDate] = usePageState("reports/return/page.tsx:analysisEndDate", "");
  const [analysisData, setAnalysisData] = useState<{ total: number; reasons: Array<{ reason: string; count: number; percentage: string }> } | null>(null);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [analysisError, setAnalysisError] = useState(false);
  const analysisRequest = useRef(0);
  const { erpCodes } = useErpCodes();
  const [reasonsExpanded, setReasonsExpanded] = usePageState("reports/return/page.tsx:reasonsExpanded", false);

  // 退货率汇总状态
  const [returnRateData, setReturnRateData] = useState<{ data: Array<{ platform: string; salesCount: number; returnCount: number; returnRate: string }>; totals: { salesCount: number; returnCount: number; returnRate: string } } | null>(null);
  const [returnRateLoading, setReturnRateLoading] = useState(false);
  const [returnRateScope, setReturnRateScope] = useState<ReturnRateScope>();
  const [returnRateError, setReturnRateError] = useState(false);
  const [canEditReturnRateScope, setCanEditReturnRateScope] = useState(false);
  const returnRateRequest = useRef(0);

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then(response => response.json())
      .then(result => {
        const role = result.data?.role;
        setCanEditReturnRateScope(role?.name === "admin" || role?.permissions?.includes("all") === true);
      })
      .catch(error => console.error("获取用户权限失败:", error));
  }, []);
  const [returnRateTimeType, setReturnRateTimeType] = usePageState("reports/return/page.tsx:returnRateTimeType", "thisMonth");
  const [returnRateStartDate, setReturnRateStartDate] = usePageState("reports/return/page.tsx:returnRateStartDate", "");
  const [returnRateEndDate, setReturnRateEndDate] = usePageState("reports/return/page.tsx:returnRateEndDate", "");

  // 获取分析日期范围
  const getAnalysisDateRange = (type: string) => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    
    switch (type) {
      case "thisMonth":
        const startOfMonth = `${year}-${String(month + 1).padStart(2, '0')}-01`;
        return { start: startOfMonth, end: todayStr };
      case "custom":
        return { start: analysisStartDate, end: analysisEndDate };
      default:
        return { start: "", end: "" };
    }
  };

  // 获取退货原因分析数据
  const fetchAnalysis = useCallback(async () => {
    const requestId = ++analysisRequest.current;
    setAnalysisLoading(true);
    setAnalysisError(false);
    try {
      const range = getAnalysisDateRange(analysisTimeType);
      const params = new URLSearchParams();
      if (range.start) params.append("startDate", range.start);
      if (range.end) params.append("endDate", range.end);

      params.set("scope", "report");
      const res = await fetch(`/api/return/analytics?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "获取退货原因分析失败");
      if (requestId === analysisRequest.current) {
        setAnalysisData(data.data);
        setReturnRateScope(data.scope);
      }
    } catch (error) {
      if (requestId === analysisRequest.current) setAnalysisError(true);
      console.error("获取分析数据失败:", error);
    } finally {
      if (requestId === analysisRequest.current) setAnalysisLoading(false);
    }
  }, [analysisTimeType, analysisStartDate, analysisEndDate]);

  // 获取退货率汇总数据
  const fetchReturnRate = useCallback(async () => {
    const requestId = ++returnRateRequest.current;
    setReturnRateLoading(true);
    setReturnRateError(false);
    try {
      const today = new Date();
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
      params.set("scope", "report");

      const res = await fetch(`/api/return/return-rate?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "获取退货率数据失败");
      if (requestId === returnRateRequest.current) {
        setReturnRateData(data);
        setReturnRateScope(data.scope);
      }
    } catch (error) {
      if (requestId === returnRateRequest.current) setReturnRateError(true);
      console.error("获取退货率数据失败:", error);
    } finally {
      if (requestId === returnRateRequest.current) setReturnRateLoading(false);
    }
  }, [returnRateTimeType, returnRateStartDate, returnRateEndDate]);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  useEffect(() => {
    fetchReturnRate();
  }, [fetchReturnRate]);

  // 导出退货原因分析Excel
  const exportAnalysisExcel = async () => {
    if (!analysisData || analysisLoading || analysisError) return;
    
    setExportingExcel(true);
    try {
      // 创建工作簿
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('退货原因分析');

      // 设置列宽
      worksheet.columns = [
        { header: '退货原因', key: 'reason', width: 30 },
        { header: '数量', key: 'count', width: 15 },
        { header: '占比', key: 'percentage', width: 15 },
      ];

      // 添加标题行样式
      worksheet.getRow(1).font = { bold: true };
      worksheet.getRow(1).alignment = { horizontal: 'center' };
      worksheet.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFE0E0E0' }
      };

      // 添加数据
      analysisData.reasons.forEach((item) => {
        worksheet.addRow({
          reason: item.reason,
          count: item.count,
          percentage: item.percentage,
        });
      });

      // 添加合计行
      const totalRow = worksheet.addRow({
        reason: '合计',
        count: analysisData.total,
        percentage: '100%',
      });
      totalRow.font = { bold: true };
      totalRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF0F0F0' }
      };

      // 设置所有数据行居中
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber > 1) {
          row.alignment = { horizontal: 'center' };
        }
      });

      // 生成文件名
      const today = new Date();
      const dateStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
      
      // 导出
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `退货原因分析_${dateStr}.xlsx`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch (error) {
      console.error("导出Excel失败:", error);
      alert("导出Excel失败，请重试");
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="bg-gray-50 min-h-full p-4">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">退货报告</h1>
          {returnRateScope && (
            <p className="mt-1 text-sm text-gray-600 break-words">
              {returnRateScope.erpCodes?.length
                ? `统计范围（${returnRateScope.erpCodes.length} 个）：${returnRateScope.erpCodes.map(code => erpCodes.find(row => row.erp_code === code)?.short_name || code).join("、")}`
                : "请先设置要统计的 ERP 编码"}
            </p>
          )}
        </div>
        {canEditReturnRateScope && (
          <ReturnRateScopeSettings scope={returnRateScope} onSaved={() => { void fetchAnalysis(); void fetchReturnRate(); }} />
        )}
      </div>
      
      {/* 左右两栏布局 */}
      <div className="flex gap-6">
        {/* 左侧：退货原因分析 */}
        <div className="flex-1 bg-white p-6 rounded-lg shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-4">
              <h2 className="text-lg font-semibold text-gray-800">退货原因分析</h2>
              <Button
                size="sm"
                variant="outline"
                onClick={exportAnalysisExcel}
                disabled={exportingExcel || analysisLoading || analysisError || !analysisData || analysisData.total === 0}
                className="text-blue-600 border-blue-300 hover:bg-blue-50"
              >
                {exportingExcel ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    导出中...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 mr-1" />
                    导出Excel
                  </>
                )}
              </Button>
            </div>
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
          ) : analysisError ? (
            <div role="alert" className="flex items-center justify-center gap-3 py-12">
              <span className="text-sm text-red-600">加载退货原因失败</span>
              <Button size="sm" variant="outline" onClick={fetchAnalysis}>重试</Button>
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
              <p>{returnRateScope && !returnRateScope.erpCodes?.length ? "请先设置统计编码" : "暂无数据"}</p>
            </div>
          )}
        </div>

        {/* 右侧：退货率汇总 */}
        <div className="flex-1 bg-white p-6 rounded-lg shadow-sm">
          <div className="flex flex-wrap items-center gap-4 mb-4">
            <h2 className="text-lg font-semibold text-gray-800">退货率汇总</h2>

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
          ) : returnRateError ? (
            <div className="flex items-center justify-center gap-3 py-12" role="alert">
              <span className="text-sm text-red-600">加载退货率失败</span>
              <Button size="sm" variant="outline" onClick={fetchReturnRate}>重试</Button>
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
              <p>{returnRateScope && !returnRateScope.erpCodes?.length ? "请先设置统计编码" : "暂无数据"}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

