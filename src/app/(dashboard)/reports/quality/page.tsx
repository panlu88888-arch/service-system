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
} from 'lucide-react';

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
  const [error, setError] = useState<string | null>(null);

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
    setError(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);

      console.log('[质量报告] 请求API:', `/api/reports/quality?${params.toString()}`);
      
      const res = await fetch(`/api/reports/quality?${params.toString()}`);
      console.log('[质量报告] 响应状态:', res.status);
      
      const result = await res.json();
      console.log('[质量报告] 响应数据:', result);

      // API返回格式：{ data: [...], summary: {...}, reasonStats: [...] }
      if (result.data) {
        setData(result.data || []);
        setSummary(result.summary);
        setReasonStats(result.reasonStats || []);
      } else {
        const errorMsg = result.error || '未知错误';
        console.error('获取数据失败:', errorMsg);
        setError(errorMsg);
      }
    } catch (err) {
      console.error('获取数据失败:', err);
      setError(err instanceof Error ? err.message : '网络请求失败');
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
    
    // 型号中文到英文的映射
    const modelMap: Record<string, string> = {
      '双键盘': 'Dual Keyboard',
      '二代音箱': 'Speaker Gen2',
      '鼓棒': 'Drum Stick',
      'M1白色': 'M1 White',
      '麦克风': 'Microphone',
    };
    
    setExporting(true);
    try {
      // 动态导入 jspdf 和 jspdf-autotable
      const { jsPDF } = await import('jspdf');
      const autoTable = (await import('jspdf-autotable')).default;
      
      const doc = new jsPDF();
      
      // 标题
      doc.setFontSize(18);
      doc.text('Quality Report', 105, 20, { align: 'center' });
      
      // 统计时间
      doc.setFontSize(10);
      doc.setTextColor(100);
      doc.text(`Period: ${startDate} ~ ${endDate}`, 105, 28, { align: 'center' });
      doc.text(`Generated: ${new Date().toLocaleString('en-US')}`, 105, 34, { align: 'center' });
      
      // 汇总数据
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text('Summary', 14, 48);
      
      doc.setFontSize(10);
      doc.text(`Total Sales: ${summary.totalSales.toLocaleString()}`, 14, 56);
      doc.text(`Return Defective: ${summary.totalReturnDefective.toLocaleString()}`, 14, 64);
      doc.text(`Replace Defective: ${summary.totalReplaceDefective.toLocaleString()}`, 14, 72);
      doc.text(`Yield Rate: ${summary.totalYieldRate}`, 14, 80);
      
      // 数据表格
      const tableData = data.map((item, index) => [
        index + 1,
        modelMap[item.model] || item.model,
        item.salesQuantity.toLocaleString(),
        item.returnDefective.toLocaleString(),
        item.replaceDefective.toLocaleString(),
        item.yieldRate,
      ]);
      
      // 添加合计行
      tableData.push([
        '-',
        'Total',
        summary.totalSales.toLocaleString(),
        summary.totalReturnDefective.toLocaleString(),
        summary.totalReplaceDefective.toLocaleString(),
        summary.totalYieldRate,
      ]);
      
      autoTable(doc, {
        startY: 90,
        head: [['No.', 'Model', 'Sales', 'Return-Def', 'Replace-Def', 'Yield Rate']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: [229, 231, 235], textColor: 0, fontStyle: 'bold' },
        footStyles: { fillColor: [249, 250, 251], fontStyle: 'bold' },
        columnStyles: {
          0: { cellWidth: 15, halign: 'center' },
          1: { cellWidth: 50 },
          2: { cellWidth: 30, halign: 'right' },
          3: { cellWidth: 30, halign: 'right' },
          4: { cellWidth: 30, halign: 'right' },
          5: { cellWidth: 25, halign: 'right' },
        },
      });
      
      // 不良原因统计（只显示数量，不显示中文原因）
      const returnReasons = reasonStats.filter(r => r.type === '退货');
      const replaceReasons = reasonStats.filter(r => r.type === '换货');
      
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const finalY = (doc as any).lastAutoTable?.finalY || 150;
      
      // 总计
      const returnTotal = returnReasons.reduce((sum, r) => sum + r.count, 0);
      const replaceTotal = replaceReasons.reduce((sum, r) => sum + r.count, 0);
      const totalDefective = returnTotal + replaceTotal;
      
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text('Defective Summary', 14, finalY + 15);
      
      doc.setFontSize(10);
      doc.setTextColor(234, 88, 12); // orange
      doc.text(`Return Defective: ${returnTotal}`, 14, finalY + 25);
      
      doc.setTextColor(147, 51, 234); // purple
      doc.text(`Replace Defective: ${replaceTotal}`, 14, finalY + 33);
      
      doc.setTextColor(220, 38, 38); // red
      doc.text(`Total Defective: ${totalDefective}`, 14, finalY + 41);
      
      // 下载PDF
      doc.save(`Quality_Report_${startDate}_${endDate}.pdf`);
      
    } catch (error) {
      console.error('Export PDF failed:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error details:', errorMsg);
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

      {/* 筛选条件 */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[150px]">
              <label className="text-sm font-medium text-gray-700 mb-1 block">开始日期</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="text-sm font-medium text-gray-700 mb-1 block">结束日期</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <Button onClick={fetchData} disabled={loading}>
              <Search className="h-4 w-4 mr-2" />
              查询
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 质量数据明细 */}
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
          ) : error ? (
            <div className="text-center py-8 text-red-500">
              <p>获取数据失败: {error}</p>
              <Button onClick={fetchData} className="mt-4" variant="outline">重试</Button>
            </div>
          ) : data.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无数据</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">序号</TableHead>
                  <TableHead>型号</TableHead>
                  <TableHead className="text-right">销售数量</TableHead>
                  <TableHead className="text-right">退货-不良</TableHead>
                  <TableHead className="text-right">换货-不良</TableHead>
                  <TableHead className="text-right">良品率</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((item, index) => (
                  <TableRow key={index}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell className="font-medium">{item.model}</TableCell>
                    <TableCell className="text-right">{item.salesQuantity.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      {item.returnDefective > 0 ? (
                        <span className="text-orange-600 font-medium">{item.returnDefective}</span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.replaceDefective > 0 ? (
                        <span className="text-purple-600 font-medium">{item.replaceDefective}</span>
                      ) : (
                        <span className="text-gray-400">0</span>
                      )}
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
                    <TableCell className="text-right">{summary.totalSales.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-orange-600">{summary.totalReturnDefective.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-purple-600">{summary.totalReplaceDefective.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <Badge className={getYieldRateColor(summary.totalYieldRate.includes('%') ? parseFloat(summary.totalYieldRate) / 100 : 1)}>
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
      {reasonStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-500" />
              不良原因合计
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* 退货不良原因 */}
              {reasonStats.filter(r => r.type === '退货').length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-orange-600 mb-2">退货不良原因</h4>
                  <div className="flex flex-wrap gap-2">
                    {reasonStats.filter(r => r.type === '退货').map((item, index) => (
                      <Badge key={index} variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 whitespace-nowrap">
                        {item.reason} ({item.count})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* 换货不良原因 */}
              {reasonStats.filter(r => r.type === '换货').length > 0 && (
                <div>
                  <h4 className="text-sm font-medium text-purple-600 mb-2">换货不良原因</h4>
                  <div className="flex flex-wrap gap-2">
                    {reasonStats.filter(r => r.type === '换货').map((item, index) => (
                      <Badge key={index} variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 whitespace-nowrap">
                        {item.reason} ({item.count})
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {/* 总计 */}
              <div className="pt-4 border-t flex gap-6 text-sm">
                <span>
                  <span className="text-orange-600 font-medium">
                    {reasonStats.filter(r => r.type === '退货').reduce((sum, r) => sum + r.count, 0)}
                  </span>
                  <span className="text-gray-500 ml-1">退货不良</span>
                </span>
                <span>
                  <span className="text-purple-600 font-medium">
                    {reasonStats.filter(r => r.type === '换货').reduce((sum, r) => sum + r.count, 0)}
                  </span>
                  <span className="text-gray-500 ml-1">换货不良</span>
                </span>
                <span>
                  <span className="text-red-600 font-medium">
                    {reasonStats.reduce((sum, r) => sum + r.count, 0)}
                  </span>
                  <span className="text-gray-500 ml-1">不良总计</span>
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
