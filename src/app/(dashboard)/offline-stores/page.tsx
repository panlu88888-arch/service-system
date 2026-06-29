'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw, Store, Package, DollarSign } from 'lucide-react';

interface Material {
  name: string;
  code: string;
  quantity: number;
  unit: string;
  amount: number;
  total_with_tax: number;
}

interface StoreData {
  customer: string;
  amount: number;
  total_with_tax: number;
  quantity: number;
  record_count: number;
  materials: Material[];
}

interface ApiResponse {
  success: boolean;
  query: { year: number | null; month: number | null; customer: string | null };
  summary: {
    total_records: number;
    total_quantity: number;
    total_amount: number;
    total_with_tax: number;
    customer_count: number;
  };
  stores: StoreData[];
}

export default function OfflineStoresPage() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedStore, setExpandedStore] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('https://gbj9svbd9d.coze.site/api/offline-stores');
      const result = await res.json();
      setData(result);
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const formatMoney = (amount: number) => {
    return amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
        <span className="ml-2 text-gray-500">加载中...</span>
      </div>
    );
  }

  if (!data || !data.success) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-red-500">数据加载失败</span>
        <Button onClick={fetchData} className="ml-4">重试</Button>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">线下门店</h1>
          <p className="text-gray-500 mt-1">门店销售数据概览</p>
        </div>
        <Button onClick={fetchData} variant="outline">
          <RefreshCw className="w-4 h-4 mr-2" />
          刷新数据
        </Button>
      </div>

      {/* 汇总统计 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">门店数量</CardTitle>
            <Store className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.customer_count}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总记录数</CardTitle>
            <Package className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.total_records}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总数量</CardTitle>
            <Package className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.summary.total_quantity}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总金额</CardTitle>
            <DollarSign className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">¥{formatMoney(data.summary.total_amount)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">含税总额</CardTitle>
            <DollarSign className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">¥{formatMoney(data.summary.total_with_tax)}</div>
          </CardContent>
        </Card>
      </div>

      {/* 门店列表 */}
      <Card>
        <CardHeader>
          <CardTitle>门店列表 ({data.stores.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {data.stores.map((store) => (
              <div key={store.customer} className="border rounded-lg">
                {/* 门店摘要 */}
                <div
                  className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                  onClick={() => setExpandedStore(expandedStore === store.customer ? null : store.customer)}
                >
                  <div className="flex items-center gap-4">
                    <Store className="w-5 h-5 text-blue-500" />
                    <div>
                      <div className="font-medium">{store.customer}</div>
                      <div className="text-sm text-gray-500">
                        {store.record_count} 条记录 · {store.quantity} 件商品
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-medium text-green-600">¥{formatMoney(store.amount)}</div>
                    <div className="text-sm text-gray-500">含税: ¥{formatMoney(store.total_with_tax)}</div>
                  </div>
                </div>

                {/* 物料明细 */}
                {expandedStore === store.customer && store.materials && store.materials.length > 0 && (
                  <div className="border-t bg-gray-50 p-4">
                    <div className="text-sm font-medium mb-2">物料明细 ({store.materials.length})</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-left text-gray-500 border-b">
                            <th className="pb-2">产品名称</th>
                            <th className="pb-2">编码</th>
                            <th className="pb-2 text-right">数量</th>
                            <th className="pb-2 text-right">单位</th>
                            <th className="pb-2 text-right">金额</th>
                            <th className="pb-2 text-right">含税金额</th>
                          </tr>
                        </thead>
                        <tbody>
                          {store.materials.map((material, idx) => (
                            <tr key={idx} className="border-b last:border-0">
                              <td className="py-2">{material.name}</td>
                              <td className="py-2 text-gray-500">{material.code}</td>
                              <td className="py-2 text-right">{material.quantity}</td>
                              <td className="py-2 text-right">{material.unit}</td>
                              <td className="py-2 text-right">¥{formatMoney(material.amount)}</td>
                              <td className="py-2 text-right">¥{formatMoney(material.total_with_tax)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 原始数据 */}
      <Card>
        <CardHeader>
          <CardTitle>原始API数据</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="bg-gray-100 p-4 rounded text-xs overflow-auto max-h-96">
            {JSON.stringify(data, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
