'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RefreshCw, Search, Store, DollarSign, Package, Users } from 'lucide-react';

interface OfflineStore {
  id: number;
  customer: string;
  amount: number;
  total_with_tax: number;
  quantity: number;
  record_count: number;
  last_sync_at: string;
  created_at: string;
  updated_at: string;
}

export default function OfflineStoresPage() {
  const [stores, setStores] = useState<OfflineStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [lastSyncTime, setLastSyncTime] = useState<string>('');

  const fetchStores = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/offline-stores');
      const data = await response.json();
      if (data.success) {
        setStores(data.data);
        if (data.data.length > 0) {
          setLastSyncTime(data.data[0].last_sync_at);
        }
      }
    } catch (error) {
      console.error('获取门店数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const syncStores = async () => {
    try {
      setSyncing(true);
      const response = await fetch('/api/offline-stores', { method: 'POST' });
      const data = await response.json();
      if (data.success) {
        setStores(data.data);
        setLastSyncTime(data.syncTime);
        alert(`同步成功！共同步 ${data.syncCount} 个门店`);
      } else {
        alert(`同步失败: ${data.error}`);
      }
    } catch (error) {
      console.error('同步门店数据失败:', error);
      alert('同步失败，请稍后重试');
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  const filteredStores = stores.filter(store =>
    store.customer.toLowerCase().includes(search.toLowerCase())
  );

  const totalAmount = stores.reduce((sum, s) => sum + s.amount, 0);
  const totalQuantity = stores.reduce((sum, s) => sum + s.quantity, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">线下门店</h1>
          <p className="text-muted-foreground">
            数据来源: gbj9svbd9d.coze.site
            {lastSyncTime && (
              <span className="ml-2">
                | 最后同步: {new Date(lastSyncTime).toLocaleString('zh-CN')}
              </span>
            )}
          </p>
        </div>
        <Button onClick={syncStores} disabled={syncing}>
          <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? '同步中...' : '立即同步'}
        </Button>
      </div>

      {/* 统计卡片 */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">门店数量</CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stores.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总金额</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">¥{totalAmount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">总数量</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalQuantity.toLocaleString()}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">客户数量</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stores.length}</div>
          </CardContent>
        </Card>
      </div>

      {/* 搜索 */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="搜索门店名称..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">加载中...</div>
          ) : filteredStores.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {stores.length === 0 ? '暂无数据，请点击"立即同步"获取数据' : '未找到匹配的门店'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium">门店名称</th>
                    <th className="text-right py-3 px-4 font-medium">金额</th>
                    <th className="text-right py-3 px-4 font-medium">含税金额</th>
                    <th className="text-right py-3 px-4 font-medium">数量</th>
                    <th className="text-right py-3 px-4 font-medium">记录数</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStores.map((store) => (
                    <tr key={store.id} className="border-b hover:bg-muted/50">
                      <td className="py-3 px-4">{store.customer}</td>
                      <td className="py-3 px-4 text-right">
                        ¥{store.amount.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right">
                        ¥{store.total_with_tax.toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-3 px-4 text-right">{store.quantity}</td>
                      <td className="py-3 px-4 text-right">{store.record_count}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-muted/30 font-medium">
                    <td className="py-3 px-4">合计</td>
                    <td className="py-3 px-4 text-right">
                      ¥{filteredStores.reduce((sum, s) => sum + s.amount, 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      ¥{filteredStores.reduce((sum, s) => sum + s.total_with_tax, 0).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {filteredStores.reduce((sum, s) => sum + s.quantity, 0)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {filteredStores.reduce((sum, s) => sum + s.record_count, 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
