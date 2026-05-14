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
    if (!summary || data.length === 0) return;
    
    setExporting(true);
    try {
      // 动态导入 pdfMake
      const pdfMake = (await import('pdfmake/build/pdfmake')).default;
      const pdfFonts = (await import('pdfmake/build/vfs_fonts')).default;
      
      // @ts-expect-error - pdfMake vfs 设置
      pdfMake.vfs = pdfFonts.pdfMake.vfs;
      
      // 准备表格数据
      const tableBody: any[][] = [
        [
          { text: '序号', style: 'tableHeader' },
          { text: '型号', style: 'tableHeader' },
          { text: '销售数量', style: 'tableHeader', alignment: 'right' },
          { text: '退货-不良', style: 'tableHeader', alignment: 'right' },
          { text: '换货-不良', style: 'tableHeader', alignment: 'right' },
          { text: '良品率', style: 'tableHeader', alignment: 'right' },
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

      // 添加合计行
      tableBody.push([
        { text: '-', alignment: 'center', style: 'tableFooter' },
        { text: '合计', style: 'tableFooter' },
        { text: summary.totalSales.toLocaleString(), alignment: 'right', style: 'tableFooter' },
        { text: summary.totalReturnDefective.toLocaleString(), alignment: 'right', style: 'tableFooter' },
        { text: summary.totalReplaceDefective.toLocaleString(), alignment: 'right', style: 'tableFooter' },
        { text: summary.totalYieldRate, alignment: 'right', style: 'tableFooter' },
      ]);

      // 准备不良原因数据
      const returnReasons = reasonStats.filter(r => r.type === '退货');
      const replaceReasons = reasonStats.filter(r => r.type === '换货');
      
      const reasonSection: any[] = [];
      
      if (returnReasons.length > 0) {
        reasonSection.push({ text: '退货不良原因：', style: 'reasonTitle', color: '#ea580c' });
        reasonSection.push({
          text: returnReasons.map(r => `${r.reason}(${r.count})`).join('、'),
          style: 'reasonContent',
          margin: [0, 0, 0, 8]
        });
      }
      
      if (replaceReasons.length > 0) {
        reasonSection.push({ text: '换货不良原因：', style: 'reasonTitle', color: '#9333ea' });
        reasonSection.push({
          text: replaceReasons.map(r => `${r.reason}(${r.count})`).join('、'),
          style: 'reasonContent',
          margin: [0, 0, 0, 8]
        });
      }

      // 不良总计
      const returnTotal = returnReasons.reduce((sum, r) => sum + r.count, 0);
      const replaceTotal = replaceReasons.reduce((sum, r) => sum + r.count, 0);
      const totalDefective = returnTotal + replaceTotal;
      
      reasonSection.push({
        text: [
          { text: '合计：', bold: true },
          { text: `${returnTotal} 退货不良`, color: '#ea580c' },
          { text: ' | ' },
          { text: `${replaceTotal} 换货不良`, color: '#9333ea' },
          { text: ' | ' },
          { text: `${totalDefective} 不良总计`, color: '#dc2626' },
        ],
        style: 'reasonTotal'
      });

      // 定义文档内容
      const docDefinition: any = {
        pageSize: 'A4',
        pageOrientation: 'portrait',
        content: [
          // 标题
          { text: '质量报告', style: 'header', alignment: 'center' },
          
          // 统计时间
          {
            text: `统计时间：${startDate} ~ ${endDate}`,
            style: 'subheader',
            alignment: 'center',
            margin: [0, 0, 0, 4]
          },
          
          // 生成时间
          {
            text: `生成时间：${new Date().toLocaleString('zh-CN')}`,
            style: 'subheader',
            alignment: 'center',
            margin: [0, 0, 0, 16]
          },
          
          // 汇总数据
          {
            columns: [
              { width: '*', text: '' },
              {
                width: 'auto',
                table: {
                  body: [
                    [
                      { text: '总销售数量', style: 'summaryLabel', fillColor: '#dbeafe' },
                      { text: summary.totalSales.toLocaleString(), style: 'summaryValue', fillColor: '#dbeafe' },
                    ],
                    [
                      { text: '退货-不良', style: 'summaryLabel', fillColor: '#ffedd5' },
                      { text: summary.totalReturnDefective.toLocaleString(), style: 'summaryValue', fillColor: '#ffedd5' },
                    ],
                    [
                      { text: '换货-不良', style: 'summaryLabel', fillColor: '#f3e8ff' },
                      { text: summary.totalReplaceDefective.toLocaleString(), style: 'summaryValue', fillColor: '#f3e8ff' },
                    ],
                    [
                      { text: '总良品率', style: 'summaryLabel', fillColor: '#dcfce7' },
                      { text: summary.totalYieldRate, style: 'summaryValue', fillColor: '#dcfce7' },
                    ],
                  ]
                },
                layout: {
                  hLineWidth: () => 1,
                  vLineWidth: () => 1,
                  hLineColor: () => '#e5e7eb',
                  vLineColor: () => '#e5e7eb',
                },
              },
              { width: '*', text: '' },
            ],
            margin: [0, 0, 0, 20]
          },
          
          // 质量数据明细标题
          { text: '质量数据明细', style: 'sectionTitle' },
          
          // 数据表格
          {
            table: {
              headerRows: 1,
              widths: [30, '*', 60, 60, 60, 50],
              body: tableBody,
            },
            layout: {
              hLineWidth: () => 1,
              vLineWidth: () => 1,
              hLineColor: () => '#d1d5db',
              vLineColor: () => '#d1d5db',
            },
            margin: [0, 0, 0, 20]
          },
          
          // 不良原因合计标题
          { text: '不良原因合计', style: 'sectionTitle' },
          
          // 不良原因内容
          ...reasonSection,
        ],
        styles: {
          header: {
            fontSize: 20,
            bold: true,
            margin: [0, 0, 0, 8]
          },
          subheader: {
            fontSize: 10,
            color: '#6b7280'
          },
          sectionTitle: {
            fontSize: 14,
            bold: true,
            margin: [0, 12, 0, 8]
          },
          tableHeader: {
            bold: true,
            fontSize: 10,
            fillColor: '#f3f4f6',
          },
          tableFooter: {
            bold: true,
            fillColor: '#f9fafb',
          },
          summaryLabel: {
            fontSize: 10,
            bold: true,
            alignment: 'right',
            margin: [8, 6, 8, 6]
          },
          summaryValue: {
            fontSize: 12,
            bold: true,
            alignment: 'right',
            margin: [8, 6, 8, 6]
          },
          reasonTitle: {
            fontSize: 11,
            bold: true,
          },
          reasonContent: {
            fontSize: 10,
            lineHeight: 1.5,
          },
          reasonTotal: {
            fontSize: 11,
            margin: [0, 8, 0, 0]
          }
        },
        defaultStyle: {
          font: 'Roboto'
        }
      };

      // 生成并下载 PDF
      pdfMake.createPdf(docDefinition).download(`质量报告_${startDate}_${endDate}.pdf`);
      
    } catch (error) {
      console.error('导出PDF失败:', error);
      alert('导出PDF失败，请重试');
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
                        className="flex items-center gap-2 bg-orange-50 text-orange-700 px-3 py-1.5 rounded-lg text-sm whitespace-nowrap"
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
                        className="flex items-center gap-2 bg-purple-50 text-purple-700 px-3 py-1.5 rounded-lg text-sm whitespace-nowrap"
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
