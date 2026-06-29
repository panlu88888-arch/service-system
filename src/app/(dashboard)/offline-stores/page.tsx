'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { RefreshCw, Store } from 'lucide-react';

interface StoreData {
  customer: string;
}

interface ApiResponse {
  success: boolean;
  stores: StoreData[];
}

export default function OfflineStoresPage() {
  const [stores, setStores] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<string>('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('https://gbj9svbd9d.coze.site/api/offline-stores');
      const result: ApiResponse = await res.json();
      const storeNames = result.stores?.map(s => s.customer) || [];
      setStores(storeNames);
      setLastUpdate(new Date().toLocaleString('zh-CN'));
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="container mx-auto p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">线下门店</h1>
        <div className="flex items-center gap-4">
          {lastUpdate && <span className="text-sm text-muted-foreground">更新于 {lastUpdate}</span>}
          <Button onClick={fetchData} disabled={loading} size="sm">
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="h-5 w-5" />
            门店列表 ({stores.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">加载中...</div>
          ) : stores.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">暂无数据</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {stores.map((store, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
                >
                  <Store className="h-4 w-4 text-primary shrink-0" />
                  <span className="truncate">{store}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
