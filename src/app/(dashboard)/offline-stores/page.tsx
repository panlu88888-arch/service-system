'use client';

import { useState, useEffect } from 'react';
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
  query: {
    year: number | null;
    month: number | null;
    customer: string | null;
  };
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
  const [error, setError] = useState<string | null>(null);
  const [expandedStore, setExpandedStore] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch('/api/offline-stores');
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const result = await response.json();
      setData(result);
    } catch (err) {
      console.error('获取数据失败:', err);
      setError(err instanceof Error ? err.message : '获取数据失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const toggleStore = (customer: string) => {
    setExpandedStore(expandedStore === customer ? null : customer);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-blue-500" />
          <p className="text-gray-500">加载中...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <p className="text-red-500 mb-4">加载失败: {error}</p>
          <button
            onClick={fetchData}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-gray-500">暂无数据</p>
      </div>
    );
  }

  const { summary, stores } = data;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* 页面标题 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Store className="w-8 h-8 text-blue-500" />
          <h1 className="text-2xl font-bold">线下门店</h1>
        </div>
        <button
          onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          刷新数据
        </button>
      </div>

      {/* 汇总统计 */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">门店数量</div>
          <div className="text-2xl font-bold text-blue-600">{summary.customer_count}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">总记录数</div>
          <div className="text-2xl font-bold text-green-600">{summary.total_records}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">总数量</div>
          <div className="text-2xl font-bold text-purple-600">{summary.total_quantity}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">总金额</div>
          <div className="text-2xl font-bold text-orange-600">¥{summary.total_amount.toLocaleString()}</div>
        </div>
        <div className="bg-white rounded-lg shadow p-4">
          <div className="text-gray-500 text-sm">含税总额</div>
          <div className="text-2xl font-bold text-red-600">¥{summary.total_with_tax.toLocaleString()}</div>
        </div>
      </div>

      {/* 门店列表 */}
      <div className="bg-white rounded-lg shadow">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <Package className="w-5 h-5" />
            门店列表 ({stores.length})
          </h2>
        </div>
        <div className="divide-y">
          {stores.map((store) => (
            <div key={store.customer} className="p-4 hover:bg-gray-50">
              <div
                className="flex items-center justify-between cursor-pointer"
                onClick={() => toggleStore(store.customer)}
              >
                <div className="flex items-center gap-3">
                  <Store className="w-5 h-5 text-blue-500" />
                  <div>
                    <div className="font-medium text-lg">{store.customer}</div>
                    <div className="text-sm text-gray-500">
                      {store.record_count} 条记录 | {store.quantity} 件商品
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-sm text-gray-500">金额</div>
                    <div className="font-semibold">¥{store.amount.toLocaleString()}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-500">含税</div>
                    <div className="font-semibold text-orange-600">¥{store.total_with_tax.toLocaleString()}</div>
                  </div>
                  <button className="text-blue-500 hover:text-blue-700">
                    {expandedStore === store.customer ? '收起' : '展开'}
                  </button>
                </div>
              </div>

              {/* 物料明细 */}
              {expandedStore === store.customer && (
                <div className="mt-4 ml-8 bg-gray-50 rounded-lg p-4">
                  <h3 className="font-medium mb-3 flex items-center gap-2">
                    <Package className="w-4 h-4" />
                    物料明细 ({store.materials.length})
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-100">
                        <tr>
                          <th className="text-left p-2">产品名称</th>
                          <th className="text-left p-2">编码</th>
                          <th className="text-right p-2">数量</th>
                          <th className="text-left p-2">单位</th>
                          <th className="text-right p-2">金额</th>
                          <th className="text-right p-2">含税金额</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {store.materials.map((material, idx) => (
                          <tr key={idx} className="hover:bg-white">
                            <td className="p-2">{material.name}</td>
                            <td className="p-2 text-gray-500">{material.code}</td>
                            <td className="p-2 text-right">{material.quantity}</td>
                            <td className="p-2">{material.unit}</td>
                            <td className="p-2 text-right">¥{material.amount.toLocaleString()}</td>
                            <td className="p-2 text-right text-orange-600">¥{material.total_with_tax.toLocaleString()}</td>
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
      </div>
    </div>
  );
}
