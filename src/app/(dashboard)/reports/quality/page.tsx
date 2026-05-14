'use client';

import { useState, useEffect, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  BarChart3,
  Download,
  Search,
  TrendingUp,
  Package,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  FileText,
  FileSpreadsheet,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

interface QualityReportItem {
  model: string;
  salesQuantity: number;
  returnDefective: number;
  replaceDefective: number;
  yieldRate: string;
  yieldRateNum: number;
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
  type: '退货' | '换货';
}

export default function QualityReportPage() {
  const [data, setData] = useState<QualityReportItem[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [reasonStats, setReasonStats] = useState<ReasonStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  // 获取当月第一天
  const getFirstDayOfMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  };

  // 获取今天日期
  const getToday = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  };

  // 筛选条件 - 默认当月
  const [startDate, setStartDate] = useState(getFirstDayOfMonth());
  const [endDate, setEndDate] = useState(getToday());

  // 获取报表数据
  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      const res = await fetch(`/api/reports/quality?${params.toString()}`);
      const result = await res.json();

      if (result.data) {
        const processedData = result.data.map((item: any) => ({
          ...item,
          yieldRateNum: parseFloat(item.yieldRate) / 100
        }));
        setData(processedData);
        setSummary(result.summary);
        setReasonStats(result.reasonStats || []);
      } else {
        console.error('获取数据失败:', result.error);
      }
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 导出PDF（截图方式，支持中文）
  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    
    setExporting(true);
    try {
      // 生成截图
      const canvas = await html2canvas(reportRef.current, {
        scale: 2, // 提高清晰度
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });
      
      // 计算PDF尺寸
      const imgWidth = 210; // A4宽度 mm
      const pageHeight = 297; // A4高度 mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      // 创建PDF
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      // 如果内容超过一页，需要分页
      let heightLeft = imgHeight;
      let position = 0;
      const imgData = canvas.toDataURL('image/png');
      
      // 添加第一页
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      // 添加更多页
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
      // 保存PDF
      const fileName = `质量报告_${new Date().toISOString().split('T')[0]}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error('导出PDF失败:', error);
      alert('导出PDF失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  // 导出Excel
  const handleExportExcel = () => {
    const exportData = data.map(item => ({
      '型号': item.model,
      '销售数量': item.salesQuantity,
      '退货-不良数量': item.returnDefective,
      '换货-不良数量': item.replaceDefective,
      '良品率': item.yieldRate
    }));

    // 添加汇总行
    if (summary) {
      exportData.push({
        '型号': '合计',
        '销售数量': summary.totalSales,
        '退货-不良数量': summary.totalReturnDefective,
        '换货-不良数量': summary.totalReplaceDefective,
        '良品率': summary.totalYieldRate
      });
    }

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '质量报告');

    // 设置列宽
    ws['!cols'] = [
      { wch: 20 },
      { wch: 12 },
      { wch: 14 },
      { wch: 14 },
      { wch: 10 }
    ];

    const fileName = `质量报告_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
  };

  // 获取良品率颜色
  const getYieldRateColor = (rate: number) => {
    if (rate >= 0.95) return 'bg-green-100 text-green-800';
    if (rate >= 0.90) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <div className="space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">质量报告</h1>
          <p className="text-gray-500 mt-1">统计分析各型号的产品质量情况</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={handleExportPDF} 
            variant="outline" 
            className="flex items-center gap-2"
            disabled={exporting || loading || data.length === 0}
          >
            <FileText className="h-4 w-4" />
            {exporting ? '导出中...' : '导出PDF'}
          </Button>
          <Button 
            onClick={handleExportExcel} 
            className="flex items-center gap-2"
            disabled={loading || data.length === 0}
          >
            <FileSpreadsheet className="h-4 w-4" />
            导出Excel
          </Button>
        </div>
      </div>

      {/* 报告内容区域 - 用于PDF截图 */}
      <div ref={reportRef} className="space-y-6 bg-white p-4">
        {/* 报告标题和时间范围 */}
        <div className="text-center border-b pb-4">
          <h2 className="text-xl font-bold text-gray-900">质量报告</h2>
          <p className="text-gray-500 mt-1">统计时间：{startDate} ~ {endDate}</p>
          <p className="text-gray-400 text-sm">生成时间：{new Date().toLocaleString('zh-CN')}</p>
        </div>

        {/* 汇总卡片 */}
        {summary && (
          <div className="grid grid-cols-4 gap-4 border-b pb-4">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <p className="text-sm text-gray-500">总销售数量</p>
              <p className="text-xl font-bold text-blue-600">{summary.totalSales.toLocaleString()}</p>
            </div>
            <div className="text-center p-3 bg-orange-50 rounded-lg">
              <p className="text-sm text-gray-500">退货-不良数量</p>
              <p className="text-xl font-bold text-orange-600">{summary.totalReturnDefective.toLocaleString()}</p>
            </div>
            <div className="text-center p-3 bg-purple-50 rounded-lg">
              <p className="text-sm text-gray-500">换货-不良数量</p>
              <p className="text-xl font-bold text-purple-600">{summary.totalReplaceDefective.toLocaleString()}</p>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <p className="text-sm text-gray-500">总良品率</p>
              <p className="text-xl font-bold text-green-600">{summary.totalYieldRate}</p>
            </div>
          </div>
        )}

        {/* 质量数据表格 */}
        <div className="border-b pb-4">
          <h3 className="font-bold text-gray-900 mb-3">质量数据明细</h3>
          {loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无数据</div>
          ) : (
            <table className="w-full border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 px-3 py-2 text-left">序号</th>
                  <th className="border border-gray-300 px-3 py-2 text-left">型号</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">销售数量</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">退货-不良数量</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">换货-不良数量</th>
                  <th className="border border-gray-300 px-3 py-2 text-right">良品率</th>
                </tr>
              </thead>
              <tbody>
                {data.map((item, index) => (
                  <tr key={item.model} className="hover:bg-gray-50">
                    <td className="border border-gray-300 px-3 py-2">{index + 1}</td>
                    <td className="border border-gray-300 px-3 py-2">{item.model}</td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-medium">
                      {item.salesQuantity.toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-medium text-orange-600">
                      {item.returnDefective.toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right font-medium text-purple-600">
                      {item.replaceDefective.toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      <span className={`px-2 py-1 rounded text-sm ${
                        item.yieldRateNum >= 0.95 ? 'bg-green-100 text-green-800' :
                        item.yieldRateNum >= 0.90 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {item.yieldRate}
                      </span>
                    </td>
                  </tr>
                ))}
                {summary && (
                  <tr className="bg-gray-100 font-bold">
                    <td className="border border-gray-300 px-3 py-2">-</td>
                    <td className="border border-gray-300 px-3 py-2">合计</td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      {summary.totalSales.toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right text-orange-600">
                      {summary.totalReturnDefective.toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right text-purple-600">
                      {summary.totalReplaceDefective.toLocaleString()}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-right">
                      <span className="px-2 py-1 rounded text-sm bg-blue-100 text-blue-800">
                        {summary.totalYieldRate}
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* 不良原因合计 */}
        <div>
          <h3 className="font-bold text-gray-900 mb-3">不良原因合计</h3>
          {loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : reasonStats.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无不良原因数据</div>
          ) : (
            <div className="space-y-4">
              {/* 退货不良原因 */}
              {reasonStats.filter(r => r.type === '退货').length > 0 && (
                <div>
                  <h4 className="font-medium text-orange-600 mb-2">退货不良原因</h4>
                  <div className="flex flex-wrap gap-2">
                    {reasonStats.filter(r => r.type === '退货').map((item, index) => (
                      <span
                        key={`return-${index}`}
                        className="inline-flex items-center gap-2 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg text-sm"
                      >
                        <span>{item.reason}</span>
                        <span className="bg-orange-200 text-orange-800 px-2 py-0.5 rounded-full text-xs font-medium">
                          {item.count}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 换货不良原因 */}
              {reasonStats.filter(r => r.type === '换货').length > 0 && (
                <div>
                  <h4 className="font-medium text-purple-600 mb-2">换货不良原因</h4>
                  <div className="flex flex-wrap gap-2">
                    {reasonStats.filter(r => r.type === '换货').map((item, index) => (
                      <span
                        key={`replace-${index}`}
                        className="inline-flex items-center gap-2 bg-purple-50 text-purple-700 px-3 py-1.5 rounded-lg text-sm"
                      >
                        <span>{item.reason}</span>
                        <span className="bg-purple-200 text-purple-800 px-2 py-0.5 rounded-full text-xs font-medium">
                          {item.count}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* 总计 */}
              <div className="pt-4 border-t flex items-center gap-4">
                <div className="text-sm text-gray-600">
                  <span className="font-medium text-orange-600">{reasonStats.filter(r => r.type === '退货').reduce((sum, r) => sum + r.count, 0)}</span>
                  <span className="ml-1">退货不良</span>
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-medium text-purple-600">{reasonStats.filter(r => r.type === '换货').reduce((sum, r) => sum + r.count, 0)}</span>
                  <span className="ml-1">换货不良</span>
                </div>
                <div className="text-sm text-gray-600">
                  <span className="font-medium text-red-600">{reasonStats.reduce((sum, r) => sum + r.count, 0)}</span>
                  <span className="ml-1">不良总计</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 筛选条件 - 放在报告区域外面，不包含在PDF中 */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">开始日期</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">结束日期</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-40"
              />
            </div>
            <Button onClick={fetchData} className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              查询
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStartDate(getFirstDayOfMonth());
                setEndDate(getToday());
              }}
            >
              重置
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
