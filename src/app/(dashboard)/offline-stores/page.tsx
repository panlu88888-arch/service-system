'use client';

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, MapPin, Store, Search, Copy, Check } from 'lucide-react';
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
  const [searchTerm, setSearchTerm] = usePageState("offline-stores/page.tsx:searchTerm", '');
  const [selectedRegion, setSelectedRegion] = usePageState("offline-stores:region", '');
  const [selectedBrand, setSelectedBrand] = usePageState("offline-stores:brand", '');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const fetchStores = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await fetch('/api/offline-stores');
      if (!res.ok) throw new Error('获取数据失败');
      const data = await res.json();
      const rawStores = data.data || [];
      
      // 基于门店名称去重（保留第一条）
      const seen = new Set<string>();
      const uniqueStores = rawStores.filter((store: Store) => {
        const key = store.name.trim();
        if (seen.has(key)) {
          console.warn('发现重复门店:', store.name);
          return false;
        }
        seen.add(key);
        return true;
      });
      
      // 过滤无效门店（名称太短或明显是测试数据）
      const validStores = uniqueStores.filter((store: Store) => {
        const name = store.name || '';
        // 过滤掉名称太短（少于4个字符）
        if (name.length < 4) {
          console.log('过滤短名称门店:', name);
          return false;
        }
        // 过滤掉纯英文小写的测试数据（如"zpilot"）
        if (name === name.toLowerCase() && name.length < 10) {
          console.log('过滤测试数据门店:', name);
          return false;
        }
        return true;
      });
      
      console.log(`门店数据：原始${rawStores.length}条，去重后${uniqueStores.length}条，过滤后${validStores.length}条`);
      
      setStores(validStores);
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

  const handleCopyAddress = async (store: Store) => {
    const fullAddress = `${store.region}${store.address}`;
    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopiedId(store.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // fallback
      const textarea = document.createElement('textarea');
      textarea.value = fullAddress;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedId(store.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // 按区域、品牌、关键词过滤
  const filteredStores = stores.filter(store => {
    const matchRegion = !selectedRegion || (store.region && store.region === selectedRegion);
    const matchBrand = !selectedBrand || (store.brand && store.brand === selectedBrand);
    const matchSearch = !searchTerm || 
      store.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      store.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
      store.region.toLowerCase().includes(searchTerm.toLowerCase());
    return matchRegion && matchBrand && matchSearch;
  });

  // 按品牌分组
  const groupedStores = filteredStores.reduce((acc, store) => {
    const brand = store.brand || '其他';
    if (!acc[brand]) acc[brand] = [];
    acc[brand].push(store);
    return acc;
  }, {} as Record<string, Store[]>);

  // 获取所有唯一区域和品牌
  const uniqueRegions = [...new Set(stores.map(s => s.region).filter(Boolean))].sort();
  const uniqueBrands = [...new Set(stores.map(s => s.brand).filter(Boolean))].sort();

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

      {/* 搜索和筛选 */}
      {!loading && stores.length > 0 && (
        <div className="space-y-3">
          {/* 搜索框 */}
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索门店名称、地址、区域..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          
          {/* 区域筛选 */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground shrink-0">区域:</span>
            {uniqueRegions.map(region => (
              <Button
                key={region}
                variant={selectedRegion === region ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedRegion(selectedRegion === region ? '' : region)}
              >
                {region}
              </Button>
            ))}
          </div>
          
          {/* 品牌筛选 */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm text-muted-foreground shrink-0">品牌:</span>
            {uniqueBrands.map(brand => (
              <Button
                key={brand}
                variant={selectedBrand === brand ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedBrand(selectedBrand === brand ? '' : brand)}
              >
                {brand}
              </Button>
            ))}
          </div>
          
          {/* 筛选结果统计 */}
          {(selectedRegion || selectedBrand || searchTerm) && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>找到 {filteredStores.length} 家门店</span>
              {(selectedRegion || selectedBrand || searchTerm) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSelectedRegion('');
                    setSelectedBrand('');
                    setSearchTerm('');
                  }}
                  className="h-6 px-2"
                >
                  清除筛选
                </Button>
              )}
            </div>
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
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopyAddress(store)}
                        className="shrink-0"
                        title="复制详细地址"
                      >
                        {copiedId === store.id ? (
                          <>
                            <Check className="h-4 w-4 mr-1 text-green-500" />
                            <span className="text-green-500">已复制</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 mr-1" />
                            <span>复制</span>
                          </>
                        )}
                      </Button>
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
