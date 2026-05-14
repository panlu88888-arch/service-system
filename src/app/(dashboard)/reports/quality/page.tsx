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
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';

// 注册字体 - pdfMake types are incomplete
const vfs = (pdfFonts as unknown as { pdfMake?: { vfs: unknown }; [key: string]: unknown }).pdfMake?.vfs || pdfFonts;
(pdfMake as unknown as { vfs: unknown }).vfs = vfs;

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
      // 构建表格数据
      const tableBody: any[][] = [
        [
          { text: '序号', style: 'tableHeader' },
          { text: '型号', style: 'tableHeader' },
          { text: '销售数量', style: 'tableHeader' },
          { text: '退货-不良数量', style: 'tableHeader' },
          { text: '换货-不良数量', style: 'tableHeader' },
          { text: '良品率', style: 'tableHeader' },
        ]
      ];

      // 添加数据行
      data.forEach((item, index) => {
        tableBody.push([
          { text: String(index + 1), alignment: 'center' },
          { text: item.model },
          { text: item.salesQuantity.toLocaleString(), alignment: 'right' },
          { text: item.returnDefective.toLocaleString(), alignment: 'right' },
          { text: item.replaceDefective.toLocaleString(), alignment: 'right' },
          { text: item.yieldRate, alignment: 'right' },
        ]);
      });

      // 添加汇总行
      if (summary) {
        tableBody.push([
          { text: '-', alignment: 'center', bold: true },
          { text: '合计', bold: true },
          { text: summary.totalSales.toLocaleString(), alignment: 'right', bold: true },
          { text: summary.totalReturnDefective.toLocaleString(), alignment: 'right', bold: true },
          { text: summary.totalReplaceDefective.toLocaleString(), alignment: 'right', bold: true },
          { text: summary.totalYieldRate, alignment: 'right', bold: true },
        ]);
      }

      // 构建不良原因表格
      const returnReasons = reasonStats.filter(r => r.type === '退货');
      const replaceReasons = reasonStats.filter(r => r.type === '换货');

      const reasonBody: any[][] = [
        [
          { text: '类型', style: 'tableHeader' },
          { text: '原因', style: 'tableHeader' },
          { text: '数量', style: 'tableHeader' },
        ]
      ];

      returnReasons.forEach(r => {
        reasonBody.push([
          { text: '退货', alignment: 'center' },
          { text: r.reason },
          { text: String(r.count), alignment: 'right' },
        ]);
      });

      replaceReasons.forEach(r => {
        reasonBody.push([
          { text: '换货', alignment: 'center' },
          { text: r.reason },
          { text: String(r.count), alignment: 'right' },
        ]);
      });

      // 文档定义
      const docDefinition: any = {
        pageOrientation: 'portrait',
        pageSize: 'A4',
        content: [
          // 标题
          {
            text: '质量报告',
            style: 'header',
            alignment: 'center',
          },
          // 时间范围
          {
            text: `统计时间：${startDate} ~ ${endDate}`,
            style: 'subheader',
            alignment: 'center',
            margin: [0, 5, 0, 5],
          },
          {
            text: `生成时间：${new Date().toLocaleString('zh-CN')}`,
            style: 'subheader',
            alignment: 'center',
            margin: [0, 0, 0, 15],
          },
          // 汇总数据
          {
            text: '汇总数据',
            style: 'sectionTitle',
          },
          {
            columns: summary ? [
              { text: `总销售数量：${summary.totalSales.toLocaleString()}`, width: '*' },
              { text: `退货-不良数量：${summary.totalReturnDefective.toLocaleString()}`, width: '*' },
              { text: `换货-不良数量：${summary.totalReplaceDefective.toLocaleString()}`, width: '*' },
              { text: `总良品率：${summary.totalYieldRate}`, width: '*' },
            ] : [],
            margin: [0, 5, 0, 15],
          },
          // 质量数据表格
          {
            text: '质量数据明细',
            style: 'sectionTitle',
          },
          {
            table: {
              headerRows: 1,
              widths: [30, '*', 60, 70, 70, 50],
              body: tableBody,
            },
            layout: 'lightHorizontalLines',
            margin: [0, 5, 0, 20],
          },
          // 不良原因统计
          ...(reasonBody.length > 1 ? [
            {
              text: '不良原因合计',
              style: 'sectionTitle',
            },
            {
              table: {
                headerRows: 1,
                widths: [50, '*', 50],
                body: reasonBody,
              },
              layout: 'lightHorizontalLines',
              margin: [0, 5, 0, 10],
            },
            // 不良总计
            {
              text: [
                { text: '退货不良：', bold: true },
                { text: `${returnReasons.reduce((sum, r) => sum + r.count, 0)}  ` },
                { text: '换货不良：', bold: true },
                { text: `${replaceReasons.reduce((sum, r) => sum + r.count, 0)}  ` },
                { text: '不良总计：', bold: true },
                { text: `${reasonStats.reduce((sum, r) => sum + r.count, 0)}` },
              ],
              margin: [0, 10, 0, 0],
            },
          ] : []),
        ],
        styles: {
          header: {
            fontSize: 18,
            bold: true,
            margin: [0, 0, 0, 10],
          },
          subheader: {
            fontSize: 10,
            color: '#666666',
          },
          sectionTitle: {
            fontSize: 12,
            bold: true,
            margin: [0, 10, 0, 5],
          },
          tableHeader: {
            bold: true,
            fillColor: '#428bca',
            color: 'white',
            alignment: 'center',
          },
        },
        defaultStyle: {
          fontSize: 9,
        },
      };

      // 生成并下载PDF
      pdfMake.createPdf(docDefinition).download(`质量报告_${new Date().toISOString().split('T')[0]}.pdf`);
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
