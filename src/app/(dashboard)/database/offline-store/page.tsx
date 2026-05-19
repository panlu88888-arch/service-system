"use client";

import { useState, useEffect } from "react";
import { Search, Store, Phone, MapPin, User } from "lucide-react";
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

interface OfflineStore {
  id: string | number;
  name: string;
  contact_person?: string;
  phone?: string;
  province?: string;
  city?: string;
  address?: string;
  status?: string;
  remarks?: string;
  [key: string]: unknown;
}

export default function OfflineStorePage() {
  const [stores, setStores] = useState<OfflineStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [error, setError] = useState<string | null>(null);

  // 获取门店列表
  const fetchStores = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams();
      if (searchTerm) params.append("search", searchTerm);
      
      // 通过代理API获取外部数据
      const response = await fetch(`/api/database/offline-store/proxy?${params.toString()}`);
      const result = await response.json();
      
      if (result.success) {
        setStores(result.data || []);
      } else {
        setError(result.error || "获取数据失败");
      }
    } catch (err) {
      console.error("获取门店列表失败:", err);
      setError("获取数据失败，请稍后重试");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  // 搜索处理
  const handleSearch = () => {
    fetchStores();
  };

  // 回车搜索
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  return (
    <div className="bg-gray-50 min-h-full p-4">
      <div className="max-w-7xl mx-auto">
        {/* 页面标题 */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg p-4 mb-4 shadow">
          <div className="flex items-center gap-3">
            <Store className="h-8 w-8 text-white" />
            <h1 className="text-2xl font-bold text-white">线下门店</h1>
          </div>
        </div>

        {/* 统计卡片 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">门店总数</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-blue-600">{stores.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">启用门店</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600">
                {stores.filter(s => s.status === 'active' || s.status === '启用').length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-gray-500">停用门店</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600">
                {stores.filter(s => s.status === 'inactive' || s.status === '停用').length}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 搜索栏 */}
        <Card className="mb-4">
          <CardContent className="pt-4">
            <div className="flex gap-4 items-center">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  placeholder="搜索门店名称、联系人、电话..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="pl-10"
                />
              </div>
              <Button onClick={handleSearch} disabled={loading}>
                {loading ? "查询中..." : "查询"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* 数据表格 */}
        <Card>
          <CardContent className="p-0">
            {error ? (
              <div className="text-center py-12 text-red-500">
                <p>{error}</p>
                <Button variant="link" onClick={fetchStores} className="mt-2">
                  重试
                </Button>
              </div>
            ) : loading ? (
              <div className="text-center py-12 text-gray-500">加载中...</div>
            ) : stores.length === 0 ? (
              <div className="text-center py-12 text-gray-500">暂无数据</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">序号</TableHead>
                    <TableHead>门店名称</TableHead>
                    <TableHead>联系人</TableHead>
                    <TableHead>电话</TableHead>
                    <TableHead>省份</TableHead>
                    <TableHead>城市</TableHead>
                    <TableHead>详细地址</TableHead>
                    <TableHead className="w-[80px]">状态</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stores.map((store, index) => (
                    <TableRow key={store.id || index}>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell className="font-medium">
                        <div className="flex items-center gap-2">
                          <Store className="h-4 w-4 text-blue-500" />
                          {store.name || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <User className="h-3 w-3 text-gray-400" />
                          {store.contact_person || "-"}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Phone className="h-3 w-3 text-gray-400" />
                          {store.phone || "-"}
                        </div>
                      </TableCell>
                      <TableCell>{store.province || "-"}</TableCell>
                      <TableCell>{store.city || "-"}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 max-w-[200px]">
                          <MapPin className="h-3 w-3 text-gray-400 flex-shrink-0" />
                          <span className="truncate" title={store.address}>
                            {store.address || "-"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            store.status === "active" || store.status === "启用"
                              ? "bg-green-100 text-green-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {store.status === "active" || store.status === "启用" ? "启用" : "停用"}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* 提示信息 */}
        <div className="mt-4 text-center text-sm text-gray-500">
          数据来源于外部系统，仅供查询展示
        </div>
      </div>
    </div>
  );
}
