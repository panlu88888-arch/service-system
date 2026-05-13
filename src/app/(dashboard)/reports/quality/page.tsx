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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
} from 'lucide-react';
import * as XLSX from 'xlsx';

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

export default function QualityReportPage() {
  const [data, setData] = useState<QualityReportItem[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [models, setModels] = useState<string[]>([]);

  // 筛选条件
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedModel, setSelectedModel] = useState('all');

  // 获取配置数据
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await fetch('/api/config');
        const result = await res.json();
        if (result.data) {
          // 获取型号列表
          const models = result.data.models || [];
          const modelNames: string[] = [];
          models.forEach((category: { options: { name: string }[] }) => {
            if (category.options) {
              category.options.forEach((opt: { name: string }) => {
                modelNames.push(opt.name);
              });
            }
          });
          setModels(modelNames);
        }
      } catch (error) {
        console.error('获取配置失败:', error);
      }
    };
    fetchConfig();
  }, []);

  // 获取报表数据
  const fetchData = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      if (selectedModel && selectedModel !== 'all') params.append('model', selectedModel);

      const res = await fetch(`/api/reports/quality?${params.toString()}`);
      const result = await res.json();

      if (result.data) {
        const processedData = result.data.map((item: any) => ({
          ...item,
          yieldRateNum: parseFloat(item.yieldRate) / 100
        }));
        setData(processedData);
        setSummary(result.summary);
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

  // 导出Excel
  const handleExport = () => {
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
        <Button onClick={handleExport} className="flex items-center gap-2">
          <Download className="h-4 w-4" />
          导出报告
        </Button>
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
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">型号</label>
              <Select value={selectedModel} onValueChange={setSelectedModel}>
                <SelectTrigger className="w-48">
                  <SelectValue placeholder="全部型号" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部型号</SelectItem>
                  {models.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={fetchData} className="flex items-center gap-2">
              <Search className="h-4 w-4" />
              查询
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setStartDate('');
                setEndDate('');
                setSelectedModel('all');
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
    </div>
  );
}
