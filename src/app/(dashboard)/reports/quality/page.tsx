'use client';

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FileText, Package, RotateCcw, RefreshCw, TrendingUp, Calendar, AlertTriangle } from 'lucide-react';

interface QualityReportItem {
  model: string;
  salesQuantity: number;
  returnDefective: number;
  replaceDefective: number;
  yieldRate: string;
}

interface Summary {
  totalSales: number;
  totalReturnDefective: number;
  totalReplaceDefective: number;
  totalYieldRate: string;
}

interface ReasonStat {
  reason: string;
  count: number;
  type: string;
}

export default function QualityReportPage() {
  const [startDate, setStartDate] = usePageState("reports/quality/page.tsx:startDate", () => {
    const today = new Date();
    const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
    return firstDay.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = usePageState("reports/quality/page.tsx:endDate", () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [data, setData] = useState<QualityReportItem[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [reasonStats, setReasonStats] = useState<ReasonStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);

  // 获取数据
  const fetchData = async () => {
    await fetchQualityData(startDate, endDate);
  };

  // 获取数据（支持自定义日期参数）
  const fetchQualityData = async (start: string, end: string) => {
    setLoading(true);
    setError(null);
    try {
      console.log('[质量报告] 请求API:', `/api/reports/quality?startDate=${start}&endDate=${end}`);
      const response = await fetch(`/api/reports/quality?startDate=${start}&endDate=${end}`);
      console.log('[质量报告] 响应状态:', response.status);
      const result = await response.json();
      console.log('[质量报告] 响应数据:', result);
      
      if (result.data) {
        setData(result.data);
        setSummary(result.summary);
        setReasonStats(result.reasonStats || []);
      } else {
        throw new Error(result.error || '获取数据失败');
      }
    } catch (err) {
      console.error('获取数据失败:', err);
      setError(err instanceof Error ? err.message : '获取数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 导出PDF
  const handleExportPDF = async () => {
    if (!summary || data.length === 0) return;
    
    setExporting(true);
    try {
      // 动态导入库
      const { domToPng } = await import('modern-screenshot');
      const { jsPDF } = await import('jspdf');
      
      // 创建一个临时的DOM元素用于截图，使用纯内联样式
      const tempDiv = document.createElement('div');
      tempDiv.style.cssText = `
        position: absolute;
        left: -9999px;
        top: 0;
        width: 800px;
        background: white;
        padding: 40px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      `;
      
      // 标题
      const title = document.createElement('h1');
      title.textContent = '质量报告';
      title.style.cssText = 'font-size: 28px; font-weight: bold; color: #1f2937; margin-bottom: 10px; text-align: center;';
      tempDiv.appendChild(title);
      
      // 统计时间
      const timeRange = document.createElement('p');
      timeRange.textContent = `统计时间：${startDate} 至 ${endDate}`;
      timeRange.style.cssText = 'font-size: 14px; color: #6b7280; margin-bottom: 8px; text-align: center;';
      tempDiv.appendChild(timeRange);
      
      // 生成时间
      const genTime = document.createElement('p');
      genTime.textContent = `生成时间：${new Date().toLocaleString('zh-CN')}`;
      genTime.style.cssText = 'font-size: 14px; color: #6b7280; margin-bottom: 30px; text-align: center;';
      tempDiv.appendChild(genTime);
      
      // 汇总卡片容器
      const summaryContainer = document.createElement('div');
      summaryContainer.style.cssText = 'display: flex; justify-content: space-between; gap: 16px; margin-bottom: 30px;';
      
      const summaryItems = [
        { label: '总销售数量', value: summary.totalSales.toLocaleString(), color: '#2563eb' },
        { label: '退货-不良', value: summary.totalReturnDefective.toLocaleString(), color: '#ea580c' },
        { label: '换货-不良', value: summary.totalReplaceDefective.toLocaleString(), color: '#9333ea' },
        { label: '总良品率', value: summary.totalYieldRate, color: '#16a34a' },
      ];
      
      summaryItems.forEach(item => {
        const card = document.createElement('div');
        card.style.cssText = 'flex: 1; background: #f9fafb; border-radius: 8px; padding: 16px; text-align: center;';
        
        const label = document.createElement('p');
        label.textContent = item.label;
        label.style.cssText = 'font-size: 12px; color: #6b7280; margin-bottom: 8px;';
        card.appendChild(label);
        
        const value = document.createElement('p');
        value.textContent = item.value;
        value.style.cssText = `font-size: 24px; font-weight: bold; color: ${item.color};`;
        card.appendChild(value);
        
        summaryContainer.appendChild(card);
      });
      
      tempDiv.appendChild(summaryContainer);
      
      // 数据表格标题
      const tableTitle = document.createElement('h2');
      tableTitle.textContent = '质量数据明细';
      tableTitle.style.cssText = 'font-size: 16px; font-weight: bold; color: #1f2937; margin-bottom: 16px;';
      tempDiv.appendChild(tableTitle);
      
      // 数据表格
      const table = document.createElement('table');
      table.style.cssText = 'width: 100%; border-collapse: collapse; margin-bottom: 30px;';
      
      // 表头
      const thead = document.createElement('thead');
      const headerRow = document.createElement('tr');
      ['序号', '型号', '销售数量', '退货-不良', '换货-不良', '良品率'].forEach(text => {
        const th = document.createElement('th');
        th.textContent = text;
        th.style.cssText = 'background: #e5e7eb; color: #1f2937; padding: 12px 8px; text-align: center; font-weight: bold; border: 1px solid #d1d5db;';
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      table.appendChild(thead);
      
      // 表体
      const tbody = document.createElement('tbody');
      data.forEach((item, index) => {
        const row = document.createElement('tr');
        const cells = [
          (index + 1).toString(),
          item.model,
          item.salesQuantity.toLocaleString(),
          item.returnDefective.toLocaleString(),
          item.replaceDefective.toLocaleString(),
          item.yieldRate,
        ];
        
        cells.forEach((text, cellIndex) => {
          const td = document.createElement('td');
          td.textContent = text;
          td.style.cssText = `padding: 10px 8px; text-align: ${cellIndex === 1 ? 'left' : 'center'}; border: 1px solid #d1d5db;`;
          if (index % 2 === 0) {
            td.style.background = '#f9fafb';
          }
          row.appendChild(td);
        });
        
        tbody.appendChild(row);
      });
      
      // 合计行
      const totalRow = document.createElement('tr');
      const totalCells = [
        '-',
        '合计',
        summary.totalSales.toLocaleString(),
        summary.totalReturnDefective.toLocaleString(),
        summary.totalReplaceDefective.toLocaleString(),
        summary.totalYieldRate,
      ];
      totalCells.forEach((text, cellIndex) => {
        const td = document.createElement('td');
        td.textContent = text;
        td.style.cssText = `padding: 10px 8px; text-align: ${cellIndex === 1 ? 'left' : 'center'}; border: 1px solid #d1d5db; background: #f3f4f6; font-weight: bold;`;
        totalRow.appendChild(td);
      });
      tbody.appendChild(totalRow);
      
      table.appendChild(tbody);
      tempDiv.appendChild(table);
      
      // 不良原因统计
      const returnReasons = reasonStats.filter(r => r.type === '退货');
      const replaceReasons = reasonStats.filter(r => r.type === '换货');
      const returnTotal = returnReasons.reduce((sum, r) => sum + r.count, 0);
      const replaceTotal = replaceReasons.reduce((sum, r) => sum + r.count, 0);
      
      if (returnReasons.length > 0 || replaceReasons.length > 0) {
        const reasonTitle = document.createElement('h2');
        reasonTitle.textContent = '不良原因合计';
        reasonTitle.style.cssText = 'font-size: 16px; font-weight: bold; color: #1f2937; margin-bottom: 16px;';
        tempDiv.appendChild(reasonTitle);
        
        const reasonContainer = document.createElement('div');
        reasonContainer.style.cssText = 'display: flex; gap: 20px;';
        
        // 退货不良原因
        if (returnReasons.length > 0) {
          const returnSection = document.createElement('div');
          returnSection.style.cssText = 'flex: 1;';
          
          const returnLabel = document.createElement('p');
          returnLabel.textContent = '退货不良原因';
          returnLabel.style.cssText = 'font-size: 14px; font-weight: bold; color: #ea580c; margin-bottom: 8px;';
          returnSection.appendChild(returnLabel);
          
          returnReasons.forEach(r => {
            const item = document.createElement('div');
            item.style.cssText = 'display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e5e7eb;';
            const reasonText = document.createElement('span');
            reasonText.textContent = r.reason;
            reasonText.style.cssText = 'font-size: 13px; color: #374151;';
            const countText = document.createElement('span');
            countText.textContent = `${r.count}次`;
            countText.style.cssText = 'font-size: 13px; color: #ea580c; font-weight: bold;';
            item.appendChild(reasonText);
            item.appendChild(countText);
            returnSection.appendChild(item);
          });
          
          const returnTotalDiv = document.createElement('div');
          returnTotalDiv.style.cssText = 'display: flex; justify-content: space-between; padding: 8px 0; margin-top: 8px; font-weight: bold;';
          const totalLabel = document.createElement('span');
          totalLabel.textContent = '退货不良合计';
          totalLabel.style.cssText = 'font-size: 14px; color: #374151;';
          const totalValue = document.createElement('span');
          totalValue.textContent = `${returnTotal}次`;
          totalValue.style.cssText = 'font-size: 14px; color: #ea580c;';
          returnTotalDiv.appendChild(totalLabel);
          returnTotalDiv.appendChild(totalValue);
          returnSection.appendChild(returnTotalDiv);
          
          reasonContainer.appendChild(returnSection);
        }
        
        // 换货不良原因
        if (replaceReasons.length > 0) {
          const replaceSection = document.createElement('div');
          replaceSection.style.cssText = 'flex: 1;';
          
          const replaceLabel = document.createElement('p');
          replaceLabel.textContent = '换货不良原因';
          replaceLabel.style.cssText = 'font-size: 14px; font-weight: bold; color: #9333ea; margin-bottom: 8px;';
          replaceSection.appendChild(replaceLabel);
          
          replaceReasons.forEach(r => {
            const item = document.createElement('div');
            item.style.cssText = 'display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e5e7eb;';
            const reasonText = document.createElement('span');
            reasonText.textContent = r.reason;
            reasonText.style.cssText = 'font-size: 13px; color: #374151;';
            const countText = document.createElement('span');
            countText.textContent = `${r.count}次`;
            countText.style.cssText = 'font-size: 13px; color: #9333ea; font-weight: bold;';
            item.appendChild(reasonText);
            item.appendChild(countText);
            replaceSection.appendChild(item);
          });
          
          const replaceTotalDiv = document.createElement('div');
          replaceTotalDiv.style.cssText = 'display: flex; justify-content: space-between; padding: 8px 0; margin-top: 8px; font-weight: bold;';
          const totalLabel = document.createElement('span');
          totalLabel.textContent = '换货不良合计';
          totalLabel.style.cssText = 'font-size: 14px; color: #374151;';
          const totalValue = document.createElement('span');
          totalValue.textContent = `${replaceTotal}次`;
          totalValue.style.cssText = 'font-size: 14px; color: #9333ea;';
          replaceTotalDiv.appendChild(totalLabel);
          replaceTotalDiv.appendChild(totalValue);
          replaceSection.appendChild(replaceTotalDiv);
          
          reasonContainer.appendChild(replaceSection);
        }
        
        tempDiv.appendChild(reasonContainer);
        
        // 总计
        const totalDiv = document.createElement('div');
        totalDiv.style.cssText = 'margin-top: 16px; padding: 12px; background: #fef2f2; border-radius: 8px; text-align: center;';
        const totalText = document.createElement('p');
        totalText.textContent = `不良总计：${returnTotal + replaceTotal}次`;
        totalText.style.cssText = 'font-size: 16px; font-weight: bold; color: #dc2626;';
        totalDiv.appendChild(totalText);
        tempDiv.appendChild(totalDiv);
      }
      
      // 添加到body
      document.body.appendChild(tempDiv);
      
      // 使用modern-screenshot截图
      const dataUrl = await domToPng(tempDiv, {
        scale: 2,
        backgroundColor: '#ffffff',
      });
      
      // 移除临时元素
      document.body.removeChild(tempDiv);
      
      // 创建PDF
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });
      
      const imgWidth = 210; // A4宽度(mm)
      const imgHeight = (img.height * imgWidth) / img.width;
      
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.addImage(dataUrl, 'PNG', 0, 0, imgWidth, imgHeight);
      
      // 下载PDF
      doc.save(`质量报告_${startDate}_${endDate}.pdf`);
      
    } catch (error) {
      console.error('Export PDF failed:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      alert(`PDF导出失败: ${errorMsg}`);
    } finally {
      setExporting(false);
    }
  };

  // 获取良品率颜色
  const getYieldRateColor = (rate: number) => {
    if (rate >= 0.95) return 'bg-green-100 text-green-800';
    if (rate >= 0.90) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="bg-gray-50 min-h-full p-4 space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">质量报告</h1>
          <p className="text-gray-500 mt-1">统计分析各型号的产品质量情况</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={handleExportPDF} 
            className="flex items-center gap-2"
            disabled={loading || data.length === 0 || exporting}
          >
            <FileText className="h-4 w-4" />
            {exporting ? '导出中...' : '导出PDF'}
          </Button>
        </div>
      </div>

      {/* 汇总卡片 */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">总销售数量</p>
                  <p className="text-2xl font-bold text-blue-600">{summary.totalSales.toLocaleString()}</p>
                </div>
                <Package className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">退货-不良数量</p>
                  <p className="text-2xl font-bold text-orange-600">{summary.totalReturnDefective.toLocaleString()}</p>
                </div>
                <RotateCcw className="h-8 w-8 text-orange-400" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">换货-不良数量</p>
                  <p className="text-2xl font-bold text-purple-600">{summary.totalReplaceDefective.toLocaleString()}</p>
                </div>
                <RefreshCw className="h-8 w-8 text-purple-400" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">总良品率</p>
                  <p className="text-2xl font-bold text-green-600">{summary.totalYieldRate}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* 查询条件 */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            {/* 月份快速选择 */}
            <div className="flex flex-col gap-2">
              <label className="text-sm text-gray-500">快速选择月份</label>
              <select
                value=""
                onChange={(e) => {
                  const value = e.target.value;
                  if (value) {
                    const [year, month] = value.split('-');
                    const yearNum = parseInt(year);
                    const monthNum = parseInt(month);
                    const firstDay = `${year}-${month}-01`;
                    const lastDay = new Date(yearNum, monthNum, 0).getDate();
                    const lastDayStr = `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
                    setStartDate(firstDay);
                    setEndDate(lastDayStr);
                    // 直接调用查询，使用新的日期参数
                    fetchQualityData(firstDay, lastDayStr);
                  }
                }}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value="">选择月份</option>
                {Array.from({ length: 12 }, (_, i) => {
                  const month = i + 1;
                  const monthStr = String(month).padStart(2, '0');
                  return (
                    <option key={monthStr} value={`2026-${monthStr}`}>
                      2026年{month}月
                    </option>
                  );
                })}
                {Array.from({ length: 12 }, (_, i) => {
                  const month = i + 1;
                  const monthStr = String(month).padStart(2, '0');
                  return (
                    <option key={`2025-${monthStr}`} value={`2025-${monthStr}`}>
                      2025年{month}月
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm text-gray-500">开始日期</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-sm text-gray-500">结束日期</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <Button onClick={fetchData} disabled={loading}>
              {loading ? '查询中...' : '查询'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 错误提示 */}
      {error && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              <span>获取数据失败: {error}</span>
              <Button variant="outline" size="sm" onClick={fetchData} className="ml-4">
                重试
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 质量数据明细 */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="h-5 w-5 text-gray-500" />
            质量数据明细
          </h2>
          {loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无数据</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">序号</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-600">型号</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">销售数量</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">退货-不良</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">换货-不良</th>
                    <th className="px-4 py-3 text-right text-sm font-medium text-gray-600">良品率</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((item, index) => {
                    const yieldRateValue = parseFloat(item.yieldRate.replace('%', '')) / 100;
                    return (
                      <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="px-4 py-3 text-sm text-gray-900">{index + 1}</td>
                        <td className="px-4 py-3 text-sm text-gray-900">{item.model}</td>
                        <td className="px-4 py-3 text-sm text-gray-900 text-right">{item.salesQuantity.toLocaleString()}</td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={item.returnDefective > 0 ? 'text-orange-600 font-medium' : 'text-gray-900'}>
                            {item.returnDefective.toLocaleString()}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={item.replaceDefective > 0 ? 'text-purple-600 font-medium' : 'text-gray-900'}>
                            {item.replaceDefective.toLocaleString()}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-right">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getYieldRateColor(yieldRateValue)}`}>
                            {item.yieldRate}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {summary && (
                    <tr className="bg-gray-50 font-medium">
                      <td className="px-4 py-3 text-sm text-gray-900">-</td>
                      <td className="px-4 py-3 text-sm text-gray-900">合计</td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right">{summary.totalSales.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-orange-600 text-right">{summary.totalReturnDefective.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-purple-600 text-right">{summary.totalReplaceDefective.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-green-600 text-right">{summary.totalYieldRate}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 不良原因合计 */}
      {reasonStats.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              不良原因合计
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* 退货不良原因 */}
              {(() => {
                const returnReasons = reasonStats.filter(r => r.type === '退货');
                if (returnReasons.length === 0) return null;
                const total = returnReasons.reduce((sum, r) => sum + r.count, 0);
                return (
                  <div>
                    <h3 className="text-sm font-medium text-orange-600 mb-3">退货不良原因</h3>
                    <div className="space-y-2">
                      {returnReasons.map((r, i) => (
                        <div key={i} className="flex items-center justify-between px-3 py-2 bg-orange-50 rounded-lg">
                          <span className="text-sm text-gray-700">{r.reason}</span>
                          <span className="text-sm font-medium text-orange-600 bg-orange-100 px-2 py-0.5 rounded-full">{r.count}</span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between px-3 py-2 bg-orange-100 rounded-lg font-medium">
                        <span className="text-sm text-gray-700">退货不良合计</span>
                        <span className="text-sm text-orange-600">{total}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 换货不良原因 */}
              {(() => {
                const replaceReasons = reasonStats.filter(r => r.type === '换货');
                if (replaceReasons.length === 0) return null;
                const total = replaceReasons.reduce((sum, r) => sum + r.count, 0);
                return (
                  <div>
                    <h3 className="text-sm font-medium text-purple-600 mb-3">换货不良原因</h3>
                    <div className="space-y-2">
                      {replaceReasons.map((r, i) => (
                        <div key={i} className="flex items-center justify-between px-3 py-2 bg-purple-50 rounded-lg">
                          <span className="text-sm text-gray-700" style={{ whiteSpace: 'nowrap' }}>{r.reason}</span>
                          <span className="text-sm font-medium text-purple-600 bg-purple-100 px-2 py-0.5 rounded-full">{r.count}</span>
                        </div>
                      ))}
                      <div className="flex items-center justify-between px-3 py-2 bg-purple-100 rounded-lg font-medium">
                        <span className="text-sm text-gray-700">换货不良合计</span>
                        <span className="text-sm text-purple-600">{total}</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* 总计 */}
            <div className="mt-6 p-4 bg-red-50 rounded-lg">
              <div className="flex items-center justify-center gap-6">
                <div className="text-center">
                  <p className="text-sm text-gray-500">退货不良</p>
                  <p className="text-2xl font-bold text-orange-600">{reasonStats.filter(r => r.type === '退货').reduce((sum, r) => sum + r.count, 0)}</p>
                </div>
                <div className="text-gray-300">+</div>
                <div className="text-center">
                  <p className="text-sm text-gray-500">换货不良</p>
                  <p className="text-2xl font-bold text-purple-600">{reasonStats.filter(r => r.type === '换货').reduce((sum, r) => sum + r.count, 0)}</p>
                </div>
                <div className="text-gray-300">=</div>
                <div className="text-center">
                  <p className="text-sm text-gray-500">不良总计</p>
                  <p className="text-2xl font-bold text-red-600">{reasonStats.reduce((sum, r) => sum + r.count, 0)}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 统计规则说明 */}
      <Card className="mt-6">
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-600" />
            质量报告统计规则
          </h3>
          <div className="space-y-4 text-sm text-gray-700">
            <div>
              <h4 className="font-semibold text-gray-800 mb-2">一、基础型号分类</h4>
              <p>质量报告统计以下6个基础型号：<span className="font-medium">双键盘、二代音箱、合成器、鼓棒、M1白色、麦克风</span></p>
            </div>

            <div>
              <h4 className="font-semibold text-gray-800 mb-2">二、型号归类规则</h4>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><span className="font-medium">双键盘</span>：包含"双键盘"关键词的型号（如黑色双键盘、白色双键盘）</li>
                <li><span className="font-medium">二代音箱</span>：包含"音箱"关键词的型号（如二代音箱黑色、黑色音箱）</li>
                <li><span className="font-medium">合成器</span>：包含"合成器"或"小音箱"关键词的型号</li>
                <li><span className="font-medium">鼓棒</span>：包含"鼓棒"关键词的型号</li>
                <li><span className="font-medium">麦克风</span>：包含"麦克风"关键词的型号</li>
                <li><span className="font-medium">M1白色</span>：精确匹配"M1白色"</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-gray-800 mb-2">三、组合型号拆分规则</h4>
              <p className="mb-2">组合型号（含"+"号）会拆分为多个基础型号分别统计：</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>例：<span className="font-mono bg-gray-100 px-1 rounded">黑色双键盘+黑色音箱</span> → 双键盘+1，二代音箱+1</li>
                <li>例：<span className="font-mono bg-gray-100 px-1 rounded">黑色单键盘+黑色合成器</span> → 合成器+1（单键盘不计入统计）</li>
                <li>例：<span className="font-mono bg-gray-100 px-1 rounded">白色双键盘+白色合成器</span> → 双键盘+1，合成器+1</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-gray-800 mb-2">四、礼盒款特殊规则</h4>
              <p>礼盒款同时计入两个基础型号：</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>每个礼盒款 → <span className="font-medium">双键盘+1，合成器+1</span></li>
                <li>例：<span className="font-mono bg-gray-100 px-1 rounded">礼盒款白色</span> 数量10 → 双键盘+10，合成器+10</li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold text-gray-800 mb-2">五、不良品统计规则</h4>
              <p>只有退货/换货原因以特定关键词开头的才计入不良：</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><span className="font-mono bg-gray-100 px-1 rounded">键盘-xxx</span> → 计入双键盘不良</li>
                <li><span className="font-mono bg-gray-100 px-1 rounded">音箱-xxx</span> → 计入二代音箱不良</li>
                <li><span className="font-mono bg-gray-100 px-1 rounded">合成器-xxx</span> → 计入合成器不良</li>
                <li><span className="font-mono bg-gray-100 px-1 rounded">鼓棒-xxx</span> → 计入鼓棒不良</li>
                <li><span className="font-mono bg-gray-100 px-1 rounded">麦克风-xxx</span> → 计入麦克风不良</li>
                <li><span className="font-mono bg-gray-100 px-1 rounded">M1-xxx</span> → 计入M1白色不良</li>
              </ul>
            </div>

            <div className="pt-4 border-t border-gray-200">
              <h4 className="font-semibold text-gray-800 mb-2">六、良品率计算公式</h4>
              <p className="font-mono bg-gray-100 p-2 rounded">
                良品率 = (销售数量 - 退货不良 - 换货不良) ÷ 销售数量 × 100%
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 隐藏的打印区域 */}
      <div ref={printRef} style={{ position: 'absolute', left: '-9999px' }} />
    </div>
  );
}
