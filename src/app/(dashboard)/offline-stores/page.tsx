'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, MapPin, Store, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

interface Store {
  id: number;
  brand: string;
  name: string;
  address: string;
  region: string;
  notes: string | null;
  created_at: string;
}

export default function OfflineStoresPage() {
  const [stores, setStores] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [searchRegion, setSearchRegion] = useState('');

  const fetchStores = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/offline-stores');
      if (!res.ok) throw new Error('获取数据失败');
      const data = await res.json();
      setStores(data.data || []);
      setLastSync(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : '获取数据失败');
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  const handleSync = () => {
    setSyncing(true);
    fetchStores();
  };

  // 按区域过滤
  const filteredStores = searchRegion
    ? stores.filter(store =>
        store.region && store.region.toLowerCase().includes(searchRegion.toLowerCase())
      )
    : stores;

  // 按品牌分组
  const groupedStores = filteredStores.reduce((acc, store) => {
    const brand = store.brand || '其他';
    if (!acc[brand]) acc[brand] = [];
    acc[brand].push(store);
    return acc;
  }, {} as Record<string, Store[]>);

  // 获取所有唯一区域
  const uniqueRegions = [...new Set(stores.map(s => s.region).filter(Boolean))].sort();

  return (
    <div className="p-6 space-y-6">
      {/* 页面标题 */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">线下门店</h1>
          <p className="text-muted-foreground mt-1">
            共 {stores.length} 家门店
            {lastSync && (
              <span className="ml-4">
                最后更新: {lastSync.toLocaleTimeString('zh-CN')}
              </span>
            )}
          </p>
        </div>
        <Button onClick={handleSync} disabled={syncing || loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? '同步中...' : '刷新'}
        </Button>
      </div>

      {/* 错误提示 */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-600">
          {error}
        </div>
      )}

      {/* 搜索框 */}
      {!loading && stores.length > 0 && (
        <div className="flex gap-4 items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索区域..."
              value={searchRegion}
              onChange={(e) => setSearchRegion(e.target.value)}
              className="pl-9"
            />
          </div>
          {uniqueRegions.length > 0 && (
            <div className="flex gap-2 flex-wrap">
              {uniqueRegions.map(region => (
                <Button
                  key={region}
                  variant={searchRegion === region ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setSearchRegion(searchRegion === region ? '' : region)}
                >
                  {region}
                </Button>
              ))}
            </div>
          )}
          {searchRegion && (
            <span className="text-sm text-muted-foreground">
              找到 {filteredStores.length} 家门店
            </span>
          )}
        </div>
      )}

      {/* 加载中 */}
      {loading && stores.length === 0 && (
        <div className="flex items-center justify-center h-64">
          <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
          <span className="ml-2 text-muted-foreground">加载中...</span>
        </div>
      )}

      {/* 门店列表 */}
      {!loading && stores.length > 0 && (
        <div className="space-y-6">
          {Object.entries(groupedStores).map(([brand, brandStores]) => (
            <div key={brand} className="border rounded-lg overflow-hidden">
              <div className="bg-muted px-4 py-3 font-medium">
                {brand} ({brandStores.length}家)
              </div>
              <div className="divide-y">
                {brandStores.map((store) => (
                  <div key={store.id} className="p-4 hover:bg-muted/50">
                    <div className="flex items-start gap-3">
                      <Store className="h-5 w-5 text-primary mt-0.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium">{store.name}</div>
                        <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{store.address}</span>
                        </div>
                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                          <span>区域: {store.region}</span>
                          {store.notes && <span>备注: {store.notes}</span>}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 空状态 */}
      {!loading && stores.length === 0 && !error && (
        <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
          <Store className="h-12 w-12 mb-4" />
          <p>暂无门店数据</p>
        </div>
      )}
    </div>
  );
}
