'use client';

import { useState, useEffect } from 'react';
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
import autoTable from 'jspdf-autotable';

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

  // 导出PDF
  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      
      // 标题
      doc.setFontSize(16);
      doc.text('Quality Report', 14, 20);
      
      // 时间范围
      doc.setFontSize(10);
      doc.text(`Date Range: ${startDate} ~ ${endDate}`, 14, 30);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 36);
      
      // 汇总数据
      if (summary) {
        doc.setFontSize(12);
        doc.text('Summary', 14, 48);
        doc.setFontSize(10);
        doc.text(`Total Sales: ${summary.totalSales.toLocaleString()}`, 14, 55);
        doc.text(`Return Defective: ${summary.totalReturnDefective.toLocaleString()}`, 14, 61);
        doc.text(`Replace Defective: ${summary.totalReplaceDefective.toLocaleString()}`, 14, 67);
        doc.text(`Yield Rate: ${summary.totalYieldRate}`, 14, 73);
      }
      
      // 质量数据表格
      const tableData = data.map(item => [
        item.model,
        item.salesQuantity.toString(),
        item.returnDefective.toString(),
        item.replaceDefective.toString(),
        item.yieldRate
      ]);
      
      // 添加汇总行
      if (summary) {
        tableData.push([
          'Total',
          summary.totalSales.toString(),
          summary.totalReturnDefective.toString(),
          summary.totalReplaceDefective.toString(),
          summary.totalYieldRate
        ]);
      }
      
      autoTable(doc, {
        head: [['Model', 'Sales Qty', 'Return Def.', 'Replace Def.', 'Yield Rate']],
        body: tableData,
        startY: 80,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [66, 139, 202], textColor: 255 },
        alternateRowStyles: { fillColor: [245, 245, 245] },
        columnStyles: {
          0: { cellWidth: 50 },
          1: { cellWidth: 30, halign: 'right' },
          2: { cellWidth: 30, halign: 'right' },
          3: { cellWidth: 30, halign: 'right' },
          4: { cellWidth: 25, halign: 'right' },
        },
      });
      
      // 不良原因统计
      const returnReasons = reasonStats.filter(r => r.type === '退货');
      const replaceReasons = reasonStats.filter(r => r.type === '换货');
      
      if (returnReasons.length > 0 || replaceReasons.length > 0) {
        const lastY = (doc as any).lastAutoTable.finalY || 120;
        
        doc.setFontSize(12);
        doc.text('Defective Reasons', 14, lastY + 15);
        
        const reasonData: string[][] = [];
        
        if (returnReasons.length > 0) {
          returnReasons.forEach(r => {
            reasonData.push(['Return', r.reason, r.count.toString()]);
          });
        }
        
        if (replaceReasons.length > 0) {
          replaceReasons.forEach(r => {
            reasonData.push(['Replace', r.reason, r.count.toString()]);
          });
        }
        
        autoTable(doc, {
          head: [['Type', 'Reason', 'Count']],
          body: reasonData,
          startY: lastY + 20,
          styles: { fontSize: 9 },
          headStyles: { fillColor: [217, 83, 79], textColor: 255 },
          columnStyles: {
            0: { cellWidth: 25 },
            1: { cellWidth: 100 },
            2: { cellWidth: 25, halign: 'right' },
          },
        });
      }
      
      // 保存PDF
      const fileName = `Quality_Report_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(fileName);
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

      {/* 筛选条件 */}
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

      {/* 数据表格 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            质量数据明细
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无数据</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">序号</TableHead>
                  <TableHead>型号</TableHead>
                  <TableHead className="text-right">销售数量</TableHead>
                  <TableHead className="text-right">退货-不良数量</TableHead>
                  <TableHead className="text-right">换货-不良数量</TableHead>
                  <TableHead className="text-right">良品率</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((item, index) => (
                  <TableRow key={item.model}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell>{item.model}</TableCell>
                    <TableCell className="text-right font-medium">
                      {item.salesQuantity.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-medium text-orange-600">
                      {item.returnDefective.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right font-medium text-purple-600">
                      {item.replaceDefective.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge className={getYieldRateColor(item.yieldRateNum)}>
                        {item.yieldRate}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {summary && (
                  <TableRow className="bg-gray-50 font-bold">
                    <TableCell>-</TableCell>
                    <TableCell>合计</TableCell>
                    <TableCell className="text-right">
                      {summary.totalSales.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-orange-600">
                      {summary.totalReturnDefective.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right text-purple-600">
                      {summary.totalReplaceDefective.toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge className="bg-blue-100 text-blue-800">
                        {summary.totalYieldRate}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* 不良原因合计 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5" />
            不良原因合计
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : reasonStats.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无不良原因数据</div>
          ) : (
            <div className="space-y-4">
              {/* 退货不良原因 */}
              {reasonStats.filter(r => r.type === '退货').length > 0 && (
                <div>
                  <h4 className="font-medium text-orange-600 mb-2 flex items-center gap-2">
                    <RotateCcw className="h-4 w-4" />
                    退货不良原因
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {reasonStats.filter(r => r.type === '退货').map((item, index) => (
                      <div
                        key={`return-${index}`}
                        className="flex items-center gap-2 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg text-sm"
                      >
                        <span>{item.reason}</span>
                        <span className="bg-orange-200 text-orange-800 px-2 py-0.5 rounded-full text-xs font-medium">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 换货不良原因 */}
              {reasonStats.filter(r => r.type === '换货').length > 0 && (
                <div>
                  <h4 className="font-medium text-purple-600 mb-2 flex items-center gap-2">
                    <RefreshCw className="h-4 w-4" />
                    换货不良原因
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {reasonStats.filter(r => r.type === '换货').map((item, index) => (
                      <div
                        key={`replace-${index}`}
                        className="flex items-center gap-2 bg-purple-50 text-purple-700 px-3 py-1.5 rounded-lg text-sm"
                      >
                        <span>{item.reason}</span>
                        <span className="bg-purple-200 text-purple-800 px-2 py-0.5 rounded-full text-xs font-medium">
                          {item.count}
                        </span>
                      </div>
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
        </CardContent>
      </Card>
    </div>
  );
}
