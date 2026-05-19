"use client";

import { useState, useEffect, useMemo } from "react";
import { Search, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface SalesRecord {
  id: string;
  date: string;
  customer: string;
  material: string;
  material_code: string;
  quantity: number;
  amount: number;
  total_with_tax: number;
  cost: number | null;
  total_cost: number | null;
  salesperson: string;
  unit: string;
}

export default function OfflineStorePage() {
  const [records, setRecords] = useState<SalesRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [pageSize, setPageSize] = useState(20);
  const [currentPage, setCurrentPage] = useState(1);

  // 获取数据
  const fetchRecords = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await fetch("/api/database/offline-store/proxy");
      const result = await response.json();
      
      if (result.success) {
        setRecords(result.data || []);
      } else {
        setError(result.error || "获取数据失败");
      }
    } catch (err) {
      console.error("获取数据失败:", err);
      setError("获取数据失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);

  // 搜索过滤
  const filteredRecords = useMemo(() => {
    if (!searchTerm) return records;
    
    const term = searchTerm.toLowerCase();
    return records.filter((record) => 
      record.customer?.toLowerCase().includes(term) ||
      record.material?.toLowerCase().includes(term) ||
      record.material_code?.toLowerCase().includes(term) ||
      record.salesperson?.toLowerCase().includes(term)
    );
  }, [records, searchTerm]);

  // 分页
  const totalPages = Math.ceil(filteredRecords.length / pageSize);
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // 统计
  const stats = useMemo(() => {
    const totalQuantity = filteredRecords.reduce((sum, r) => sum + (r.quantity || 0), 0);
    const totalAmount = filteredRecords.reduce((sum, r) => sum + (r.amount || 0), 0);
    const totalWithTax = filteredRecords.reduce((sum, r) => sum + (r.total_with_tax || 0), 0);
    return { totalQuantity, totalAmount, totalWithTax, count: filteredRecords.length };
  }, [filteredRecords]);

  return (
    <div className="bg-gray-50 min-h-full p-4">
      {/* 标题栏 */}
      <div className="bg-blue-600 text-white p-4 rounded-lg mb-4 flex items-center gap-3">
        <Store className="h-6 w-6" />
        <h1 className="text-xl font-bold">线下门店</h1>
        <span className="ml-auto text-sm opacity-90">共 {stats.count} 条记录</span>
      </div>

      {/* 统计卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-gray-500">记录数</div>
            <div className="text-2xl font-bold">{stats.count}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-gray-500">总数量</div>
            <div className="text-2xl font-bold">{stats.totalQuantity}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-gray-500">总金额</div>
            <div className="text-2xl font-bold">¥{stats.totalAmount.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-sm text-gray-500">含税总额</div>
            <div className="text-2xl font-bold">¥{stats.totalWithTax.toFixed(2)}</div>
          </CardContent>
        </Card>
      </div>

      {/* 筛选栏 */}
      <Card className="mb-4">
        <CardContent className="pt-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="搜索客户、物料、销售员..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-500">每页显示</span>
              <Select value={String(pageSize)} onValueChange={(v) => {
                setPageSize(Number(v));
                setCurrentPage(1);
              }}>
                <SelectTrigger className="w-20">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="20">20</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 数据表格 */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="text-center py-8 text-gray-500">加载中...</div>
          ) : error ? (
            <div className="text-center py-8 text-red-500">{error}</div>
          ) : paginatedRecords.length === 0 ? (
            <div className="text-center py-8 text-gray-500">暂无数据</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">日期</TableHead>
                    <TableHead>客户</TableHead>
                    <TableHead>物料</TableHead>
                    <TableHead className="w-[120px]">物料编码</TableHead>
                    <TableHead className="w-[80px] text-right">数量</TableHead>
                    <TableHead className="w-[100px] text-right">金额</TableHead>
                    <TableHead className="w-[100px] text-right">含税总额</TableHead>
                    <TableHead>销售员</TableHead>
                    <TableHead className="w-[60px]">单位</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRecords.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell>{record.date}</TableCell>
                      <TableCell>{record.customer}</TableCell>
                      <TableCell className="max-w-[200px] truncate" title={record.material}>
                        {record.material}
                      </TableCell>
                      <TableCell>{record.material_code}</TableCell>
                      <TableCell className="text-right">{record.quantity}</TableCell>
                      <TableCell className="text-right">
                        {record.amount ? `¥${record.amount.toFixed(2)}` : "-"}
                      </TableCell>
                      <TableCell className="text-right">
                        {record.total_with_tax ? `¥${record.total_with_tax.toFixed(2)}` : "-"}
                      </TableCell>
                      <TableCell>{record.salesperson}</TableCell>
                      <TableCell>{record.unit}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <div className="text-sm text-gray-500">
            显示 {(currentPage - 1) * pageSize + 1} - {Math.min(currentPage * pageSize, filteredRecords.length)} 条，共 {filteredRecords.length} 条
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              上一页
            </Button>
            <span className="text-sm">
              第 {currentPage} / {totalPages} 页
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
