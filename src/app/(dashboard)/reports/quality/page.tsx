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
      // 创建一个隐藏的容器用于PDF内容
      const container = document.createElement('div');
      container.style.cssText = `
        position: absolute;
        left: -9999px;
        top: 0;
        width: 800px;
        background: white;
        padding: 40px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      `;
      
      // 退货不良原因
      const returnReasons = reasonStats.filter(r => r.type === '退货');
      const replaceReasons = reasonStats.filter(r => r.type === '换货');
      
      // 生成HTML内容
      container.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px;">
          <h1 style="font-size: 28px; margin: 0 0 10px 0; color: #333;">质量报告</h1>
          <p style="font-size: 14px; color: #666; margin: 5px 0;">统计时间：${startDate} ~ ${endDate}</p>
          <p style="font-size: 12px; color: #999; margin: 5px 0;">生成时间：${new Date().toLocaleString('zh-CN')}</p>
        </div>
        
        <div style="margin-bottom: 30px;">
          <h2 style="font-size: 16px; color: #333; margin-bottom: 15px; border-left: 4px solid #428bca; padding-left: 10px;">汇总数据</h2>
          <div style="display: flex; gap: 15px; flex-wrap: nowrap;">
            <div style="flex: 1; text-align: center; padding: 12px 8px; background: #f0f7ff; border-radius: 8px;">
              <div style="font-size: 11px; color: #666;">总销售数量</div>
              <div style="font-size: 20px; font-weight: bold; color: #428bca;">${summary?.totalSales.toLocaleString() || 0}</div>
            </div>
            <div style="flex: 1; text-align: center; padding: 12px 8px; background: #fff7f0; border-radius: 8px;">
              <div style="font-size: 11px; color: #666;">退货-不良</div>
              <div style="font-size: 20px; font-weight: bold; color: #e67e22;">${summary?.totalReturnDefective.toLocaleString() || 0}</div>
            </div>
            <div style="flex: 1; text-align: center; padding: 12px 8px; background: #f5f0ff; border-radius: 8px;">
              <div style="font-size: 11px; color: #666;">换货-不良</div>
              <div style="font-size: 20px; font-weight: bold; color: #9b59b6;">${summary?.totalReplaceDefective.toLocaleString() || 0}</div>
            </div>
            <div style="flex: 1; text-align: center; padding: 12px 8px; background: #f0fff0; border-radius: 8px;">
              <div style="font-size: 11px; color: #666;">总良品率</div>
              <div style="font-size: 20px; font-weight: bold; color: #27ae60;">${summary?.totalYieldRate || '0%'}</div>
            </div>
          </div>
        </div>
        
        <div style="margin-bottom: 30px;">
          <h2 style="font-size: 16px; color: #333; margin-bottom: 15px; border-left: 4px solid #428bca; padding-left: 10px;">质量数据明细</h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <thead>
              <tr style="background: #428bca; color: white;">
                <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">序号</th>
                <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">型号</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">销售数量</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">退货-不良数量</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">换货-不良数量</th>
                <th style="padding: 10px; text-align: right; border: 1px solid #ddd;">良品率</th>
              </tr>
            </thead>
            <tbody>
              ${data.map((item, index) => `
                <tr style="background: ${index % 2 === 0 ? '#fff' : '#f9f9f9'};">
                  <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">${index + 1}</td>
                  <td style="padding: 8px; text-align: left; border: 1px solid #ddd;">${item.model}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd; font-weight: bold;">${item.salesQuantity.toLocaleString()}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd; color: #e67e22; font-weight: bold;">${item.returnDefective.toLocaleString()}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd; color: #9b59b6; font-weight: bold;">${item.replaceDefective.toLocaleString()}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">
                    <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px;
                      background: ${item.yieldRateNum >= 0.95 ? '#d4edda' : item.yieldRateNum >= 0.90 ? '#fff3cd' : '#f8d7da'};
                      color: ${item.yieldRateNum >= 0.95 ? '#155724' : item.yieldRateNum >= 0.90 ? '#856404' : '#721c24'};">
                      ${item.yieldRate}
                    </span>
                  </td>
                </tr>
              `).join('')}
              ${summary ? `
                <tr style="background: #f0f0f0; font-weight: bold;">
                  <td style="padding: 8px; text-align: center; border: 1px solid #ddd;">-</td>
                  <td style="padding: 8px; text-align: left; border: 1px solid #ddd;">合计</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">${summary.totalSales.toLocaleString()}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd; color: #e67e22;">${summary.totalReturnDefective.toLocaleString()}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd; color: #9b59b6;">${summary.totalReplaceDefective.toLocaleString()}</td>
                  <td style="padding: 8px; text-align: right; border: 1px solid #ddd;">
                    <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; background: #cce5ff; color: #004085;">${summary.totalYieldRate}</span>
                  </td>
                </tr>
              ` : ''}
            </tbody>
          </table>
        </div>
        
        ${reasonStats.length > 0 ? `
          <div style="margin-bottom: 20px;">
            <h2 style="font-size: 16px; color: #333; margin-bottom: 15px; border-left: 4px solid #e74c3c; padding-left: 10px;">不良原因合计</h2>
            ${returnReasons.length > 0 ? `
              <div style="margin-bottom: 15px;">
                <h3 style="font-size: 14px; color: #e67e22; margin-bottom: 8px;">退货不良原因</h3>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                  ${returnReasons.map(r => `
                    <span style="display: inline-flex; align-items: center; padding: 4px 12px; background: #fff7f0; border-radius: 4px; font-size: 12px; white-space: nowrap;">
                      <span style="color: #333;">${r.reason}</span>
                      <span style="margin-left: 8px; padding: 2px 6px; background: #fdebd0; border-radius: 10px; font-weight: bold; color: #e67e22;">${r.count}</span>
                    </span>
                  `).join('')}
                </div>
              </div>
            ` : ''}
            ${replaceReasons.length > 0 ? `
              <div style="margin-bottom: 15px;">
                <h3 style="font-size: 14px; color: #9b59b6; margin-bottom: 8px;">换货不良原因</h3>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                  ${replaceReasons.map(r => `
                    <span style="display: inline-flex; align-items: center; padding: 4px 12px; background: #f5f0ff; border-radius: 4px; font-size: 12px; white-space: nowrap;">
                      <span style="color: #333;">${r.reason}</span>
                      <span style="margin-left: 8px; padding: 2px 6px; background: #e8daef; border-radius: 10px; font-weight: bold; color: #9b59b6;">${r.count}</span>
                    </span>
                  `).join('')}
                </div>
              </div>
            ` : ''}
            <div style="padding-top: 15px; border-top: 1px solid #ddd; font-size: 12px; color: #666;">
              <span style="font-weight: bold; color: #e67e22;">${returnReasons.reduce((sum, r) => sum + r.count, 0)}</span> 退货不良
              <span style="margin-left: 20px; font-weight: bold; color: #9b59b6;">${replaceReasons.reduce((sum, r) => sum + r.count, 0)}</span> 换货不良
              <span style="margin-left: 20px; font-weight: bold; color: #e74c3c;">${reasonStats.reduce((sum, r) => sum + r.count, 0)}</span> 不良总计
            </div>
          </div>
        ` : ''}
      `;
      
      document.body.appendChild(container);
      
      // 使用modern-screenshot截图（动态导入）
      const { domToPng } = await import('modern-screenshot');
      const dataUrl = await domToPng(container, {
        scale: 2,
        backgroundColor: '#ffffff',
      });
      
      // 移除临时容器
      document.body.removeChild(container);
      
      // 创建PDF
      const imgWidth = 210; // A4宽度 mm
      const pageHeight = 297; // A4高度 mm
      
      // 加载图片获取尺寸
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });
      
      const imgHeight = (img.height * imgWidth) / img.width;
      
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      let heightLeft = imgHeight;
      let position = 0;
      
      pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
      
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(dataUrl, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      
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
