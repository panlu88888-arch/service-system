'use client';

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Copy, Check, Search, RefreshCw, Plus, Trash2, Upload, Download } from 'lucide-react';

interface ExchangeCode {
  id: number;
  code_type: string;
  code: string;
  virtual_number: string | null;
  is_used: boolean;
  used_at: string | null;
  created_at: string;
}

interface CodeTypeData {
  codes: ExchangeCode[];
  total: number;
  page: number;
  pageSize: number;
  loading: boolean;
  selectedIds: number[];
}

const CODE_TYPES = ['尤克里里', '吉他', '尤克里里亲子课', '虚拟号'];

export default function ExchangeCodesPage() {
  // 每个类型独立的状态
  const [typeData, setTypeData] = useState<Record<string, CodeTypeData>>(() => {
    const initial: Record<string, CodeTypeData> = {};
    CODE_TYPES.forEach(type => {
      initial[type] = {
        codes: [],
        total: 0,
        page: 1,
        pageSize: 20,
        loading: false,
        selectedIds: [],
      };
    });
    return initial;
  });
  
  const [activeType, setActiveType] = usePageState("exchange-codes:type", '尤克里里');
  const [search, setSearch] = usePageState("exchange-codes/page.tsx:search", '');
  const [usedFilter, setUsedFilter] = usePageState<string | undefined>("exchange-codes/page.tsx:usedFilter", undefined);
  const [copyingId, setCopyingId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newCodeType, setNewCodeType] = useState('尤克里里');
  const [newCode, setNewCode] = useState('');
  const [newVirtualNumber, setNewVirtualNumber] = useState('');
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const [selectedImportFile, setSelectedImportFile] = useState<File | null>(null);

  // 获取指定类型的数据
  const fetchCodesByType = useCallback(async (codeType: string) => {
    const data = typeData[codeType];
    setTypeData(prev => ({
      ...prev,
      [codeType]: { ...prev[codeType], loading: true }
    }));
    
    try {
      const params = new URLSearchParams();
      params.set('page', String(data.page));
      params.set('pageSize', String(data.pageSize));
      // 虚拟号Tab特殊处理：查询所有有虚拟号的兑换码
      if (codeType === '虚拟号') {
        params.set('has_virtual_number', 'true');
      } else {
        params.set('code_type', codeType);
      }
      if (search) params.set('search', search);
      if (usedFilter) params.set('is_used', usedFilter);

      const res = await fetch(`/api/exchange-codes?${params}`);
      const result = await res.json();
      if (res.ok) {
        setTypeData(prev => ({
          ...prev,
          [codeType]: {
            ...prev[codeType],
            codes: result.data || [],
            total: result.total || 0,
            loading: false,
          }
        }));
      } else {
        toast.error(result.error || '获取数据失败');
        setTypeData(prev => ({
          ...prev,
          [codeType]: { ...prev[codeType], loading: false }
        }));
      }
    } catch {
      toast.error('获取数据失败');
      setTypeData(prev => ({
        ...prev,
        [codeType]: { ...prev[codeType], loading: false }
      }));
    }
  }, [search, usedFilter, typeData]);

  // 当切换Tab或筛选条件变化时，刷新所有类型的数据
  useEffect(() => {
    CODE_TYPES.forEach(type => fetchCodesByType(type));
  }, [search, usedFilter]); // 不依赖 fetchCodesByType

  // 初始化加载
  useEffect(() => {
    CODE_TYPES.forEach(type => fetchCodesByType(type));
  }, []);

  // 一键复制
  const handleCopy = async (id: number, code: string) => {
    setCopyingId(id);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      toast.success('兑换码已复制');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('复制失败');
    } finally {
      setCopyingId(null);
    }
  };

  // 标记已用
  const handleMarkUsed = async (id: number, isUsed: boolean, codeType: string) => {
    try {
      const res = await fetch('/api/exchange-codes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_used: isUsed }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(isUsed ? '已标记为已使用' : '已标记为未使用');
        fetchCodesByType(codeType);
      } else {
        toast.error(data.error || '操作失败');
      }
    } catch {
      toast.error('操作失败');
    }
  };

  // 批量标记已用
  const handleBatchMarkUsed = async (codeType: string) => {
    const selectedIds = typeData[codeType].selectedIds;
    if (selectedIds.length === 0) {
      toast.error('请选择要标记的兑换码');
      return;
    }
    try {
      const res = await fetch('/api/exchange-codes/batch-mark-used', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`已标记 ${data.count} 个兑换码为已使用`);
        setTypeData(prev => ({
          ...prev,
          [codeType]: { ...prev[codeType], selectedIds: [] }
        }));
        fetchCodesByType(codeType);
      } else {
        toast.error(data.error || '操作失败');
      }
    } catch {
      toast.error('操作失败');
    }
  };

  // 批量删除
  const handleBatchDelete = async (codeType: string) => {
    const selectedIds = typeData[codeType].selectedIds;
    if (selectedIds.length === 0) {
      toast.error('请选择要删除的兑换码');
      return;
    }
    if (!confirm(`确定要删除 ${selectedIds.length} 个兑换码吗？`)) return;
    try {
      const res = await fetch('/api/exchange-codes/batch-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(`已删除 ${data.count} 个兑换码`);
        setTypeData(prev => ({
          ...prev,
          [codeType]: { ...prev[codeType], selectedIds: [] }
        }));
        fetchCodesByType(codeType);
      } else {
        toast.error(data.error || '删除失败');
      }
    } catch {
      toast.error('删除失败');
    }
  };

  // 新增兑换码
  const handleAddCode = async () => {
    if (!newCode.trim()) {
      toast.error('请输入兑换码');
      return;
    }
    try {
      const res = await fetch('/api/exchange-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code_type: newCodeType,
          code: newCode.trim(),
          virtual_number: newVirtualNumber.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success('新增成功');
        setAddDialogOpen(false);
        setNewCode('');
        setNewVirtualNumber('');
        fetchCodesByType(newCodeType);
        // 如果新增了虚拟号，也要刷新虚拟号Tab
        if (newVirtualNumber.trim()) {
          fetchCodesByType('虚拟号');
        }
        // 如果新增的类型不是当前Tab，切换到该Tab
        if (newCodeType !== activeType) {
          setActiveType(newCodeType);
        }
      } else {
        toast.error(data.error || '新增失败');
      }
    } catch {
      toast.error('新增失败');
    }
  };

  // 下载导入模板
  const handleDownloadTemplate = async () => {
    try {
      const res = await fetch('/api/exchange-codes/template');
      if (!res.ok) {
        toast.error('下载模板失败');
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '兑换码导入模板.xlsx';
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('模板下载成功');
    } catch {
      toast.error('下载模板失败');
    }
  };

  // 批量导入
  const handleImport = async (file: File) => {
    setImporting(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      
      const res = await fetch('/api/exchange-codes/import', {
        method: 'POST',
        body: formData,
      });
      
      const result = await res.json();
      if (res.ok) {
        toast.success(`导入成功，共导入 ${result.total || 0} 条数据`);
        setImportDialogOpen(false);
        setSelectedImportFile(null);
        // 刷新所有数据
        refreshAll();
      } else {
        toast.error(result.error || '导入失败');
      }
    } catch {
      toast.error('导入失败');
    } finally {
      setImporting(false);
    }
  };

  // 全选/取消全选
  const handleSelectAll = (codeType: string, checked: boolean) => {
    const codes = typeData[codeType].codes;
    if (checked) {
      setTypeData(prev => ({
        ...prev,
        [codeType]: { ...prev[codeType], selectedIds: codes.map(c => c.id) }
      }));
    } else {
      setTypeData(prev => ({
        ...prev,
        [codeType]: { ...prev[codeType], selectedIds: [] }
      }));
    }
  };

  // 单个选择
  const handleSelect = (codeType: string, id: number, checked: boolean) => {
    const selectedIds = typeData[codeType].selectedIds;
    if (checked) {
      setTypeData(prev => ({
        ...prev,
        [codeType]: { ...prev[codeType], selectedIds: [...selectedIds, id] }
      }));
    } else {
      setTypeData(prev => ({
        ...prev,
        [codeType]: { ...prev[codeType], selectedIds: selectedIds.filter(i => i !== id) }
      }));
    }
  };

  // 分页变化
  const handlePageChange = (codeType: string, newPage: number) => {
    setTypeData(prev => ({
      ...prev,
      [codeType]: { ...prev[codeType], page: newPage }
    }));
    // 立即获取数据
    const data = typeData[codeType];
    const params = new URLSearchParams();
    params.set('page', String(newPage));
    params.set('pageSize', String(data.pageSize));
    // 虚拟号Tab特殊处理
    if (codeType === '虚拟号') {
      params.set('has_virtual_number', 'true');
    } else {
      params.set('code_type', codeType);
    }
    if (search) params.set('search', search);
    if (usedFilter) params.set('is_used', usedFilter);
    
    fetch(`/api/exchange-codes?${params}`).then(res => res.json()).then(result => {
      if (result.data) {
        setTypeData(prev => ({
          ...prev,
          [codeType]: {
            ...prev[codeType],
            codes: result.data,
            total: result.total,
            loading: false,
          }
        }));
      }
    });
  };

  // 分页大小变化
  const handlePageSizeChange = (codeType: string, newSize: number) => {
    setTypeData(prev => ({
      ...prev,
      [codeType]: { ...prev[codeType], pageSize: newSize, page: 1 }
    }));
    // 立即获取数据
    const params = new URLSearchParams();
    params.set('page', '1');
    params.set('pageSize', String(newSize));
    // 虚拟号Tab特殊处理
    if (codeType === '虚拟号') {
      params.set('has_virtual_number', 'true');
    } else {
      params.set('code_type', codeType);
    }
    if (search) params.set('search', search);
    if (usedFilter) params.set('is_used', usedFilter);
    
    fetch(`/api/exchange-codes?${params}`).then(res => res.json()).then(result => {
      if (result.data) {
        setTypeData(prev => ({
          ...prev,
          [codeType]: {
            ...prev[codeType],
            codes: result.data,
            total: result.total,
            loading: false,
          }
        }));
      }
    });
  };

  // 刷新所有数据
  const refreshAll = () => {
    CODE_TYPES.forEach(type => fetchCodesByType(type));
  };

  // 计算总数
  const totalCount = CODE_TYPES.reduce((sum, type) => sum + typeData[type].total, 0);

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">兑换码管理</h1>
        <p className="text-muted-foreground mt-1">
          共 {totalCount} 个兑换码
        </p>
      </div>

      {/* 顶部筛选区域 */}
      <div className="flex gap-4 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="搜索兑换码/虚拟号"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-200"
          />
        </div>
        <Select value={usedFilter ?? 'all'} onValueChange={(v) => setUsedFilter(v === 'all' ? undefined : v)}>
          <SelectTrigger className="w-150">
            <SelectValue placeholder="全部状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部状态</SelectItem>
            <SelectItem value="false">未使用</SelectItem>
            <SelectItem value="true">已使用</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={refreshAll}>
          <RefreshCw className="h-4 w-4" />
        </Button>
        
        {/* 下载模板 */}
        <Button variant="outline" onClick={handleDownloadTemplate}>
          <Download className="h-4 w-4 mr-2" />
          下载模板
        </Button>
        
        {/* 批量导入 */}
        <Dialog open={importDialogOpen} onOpenChange={setImportDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline">
              <Upload className="h-4 w-4 mr-2" />
              批量导入
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>批量导入兑换码</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                请先下载模板，按模板格式填写后上传。每个Sheet对应一种类型。
              </p>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleDownloadTemplate}>
                  <Download className="h-4 w-4 mr-2" />
                  下载模板
                </Button>
              </div>
              <div>
                <Label>选择文件</Label>
                <Input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setSelectedImportFile(file);
                    }
                  }}
                  disabled={importing}
                />
                {selectedImportFile && (
                  <p className="text-sm text-muted-foreground mt-2">
                    已选择: {selectedImportFile.name} ({(selectedImportFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>
              {importing && <p className="text-sm text-muted-foreground">正在导入...</p>}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => {
                  setSelectedImportFile(null);
                  const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement | null;
                  if (fileInput) fileInput.value = '';
                }}>
                  取消
                </Button>
                <Button 
                  onClick={() => {
                    if (selectedImportFile) {
                      handleImport(selectedImportFile);
                    }
                  }}
                  disabled={!selectedImportFile || importing}
                >
                  确认导入
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        
        {/* 新增按钮 */}
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              新增兑换码
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>新增兑换码</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>类型</Label>
                <Select value={newCodeType} onValueChange={setNewCodeType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CODE_TYPES.filter(type => type !== '虚拟号').map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>兑换码</Label>
                <Input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="输入兑换码" />
              </div>
              <div>
                <Label>虚拟号（可选）</Label>
                <Input value={newVirtualNumber} onChange={(e) => setNewVirtualNumber(e.target.value)} placeholder="输入虚拟号" />
              </div>
              <Button onClick={handleAddCode} className="w-full">保存</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabs 分类显示 */}
      <Tabs value={activeType} onValueChange={setActiveType}>
        <TabsList>
          {CODE_TYPES.map(type => (
            <TabsTrigger key={type} value={type}>
              {type} ({typeData[type].total})
            </TabsTrigger>
          ))}
        </TabsList>

        {CODE_TYPES.map(codeType => (
          <TabsContent key={codeType} value={codeType}>
            <CodeTypeTable
              codeType={codeType}
              data={typeData[codeType]}
              copyingId={copyingId}
              copiedId={copiedId}
              onCopy={handleCopy}
              onMarkUsed={handleMarkUsed}
              onBatchMarkUsed={handleBatchMarkUsed}
              onBatchDelete={handleBatchDelete}
              onSelectAll={handleSelectAll}
              onSelect={handleSelect}
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

// 单个类型的表格组件
interface CodeTypeTableProps {
  codeType: string;
  data: CodeTypeData;
  copyingId: number | null;
  copiedId: number | null;
  onCopy: (id: number, code: string) => void;
  onMarkUsed: (id: number, isUsed: boolean, codeType: string) => void;
  onBatchMarkUsed: (codeType: string) => void;
  onBatchDelete: (codeType: string) => void;
  onSelectAll: (codeType: string, checked: boolean) => void;
  onSelect: (codeType: string, id: number, checked: boolean) => void;
  onPageChange: (codeType: string, page: number) => void;
  onPageSizeChange: (codeType: string, pageSize: number) => void;
}

function CodeTypeTable({
  codeType,
  data,
  copyingId,
  copiedId,
  onCopy,
  onMarkUsed,
  onBatchMarkUsed,
  onBatchDelete,
  onSelectAll,
  onSelect,
  onPageChange,
  onPageSizeChange,
}: CodeTypeTableProps) {
  const { codes, total, page, pageSize, loading, selectedIds } = data;
  const totalPages = Math.ceil(total / pageSize);
  const unusedCount = codes.filter(c => !c.is_used).length;
  const usedCount = codes.filter(c => c.is_used).length;

  return (
    <div>
      {/* 批量操作 */}
      {selectedIds.length > 0 && (
        <div className="flex gap-2 mb-4">
          <Button onClick={() => onBatchMarkUsed(codeType)}>
            <Check className="h-4 w-4 mr-2" />
            批量标记已用 ({selectedIds.length})
          </Button>
          <Button variant="destructive" onClick={() => onBatchDelete(codeType)}>
            <Trash2 className="h-4 w-4 mr-2" />
            批量删除 ({selectedIds.length})
          </Button>
        </div>
      )}

      {/* 统计 */}
      <div className="mb-2 text-sm text-muted-foreground">
        当前页：未使用 {unusedCount} 个，已使用 {usedCount} 个
      </div>

      {/* 表格 */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-50">
                <Checkbox
                  checked={selectedIds.length === codes.length && codes.length > 0}
                  onCheckedChange={(checked) => onSelectAll(codeType, checked as boolean)}
                />
              </TableHead>
              {codeType === '虚拟号' ? (
                <TableHead>虚拟号</TableHead>
              ) : (
                <TableHead>兑换码</TableHead>
              )}
              <TableHead className="w-100">状态</TableHead>
              <TableHead className="w-100">使用时间</TableHead>
              <TableHead className="w-200">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  加载中...
                </TableCell>
              </TableRow>
            ) : codes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : (
              codes.map((code) => (
                <TableRow key={code.id} className={code.is_used ? 'bg-gray-50' : ''}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(code.id)}
                      onCheckedChange={(checked) => onSelect(codeType, code.id, checked as boolean)}
                    />
                  </TableCell>
                  {codeType === '虚拟号' ? (
                    <TableCell className="font-medium">{code.virtual_number || '-'}</TableCell>
                  ) : (
                    <TableCell className="font-medium">{code.code}</TableCell>
                  )}
                  <TableCell>
                    <Badge variant={code.is_used ? 'secondary' : 'default'}>
                      {code.is_used ? '已使用' : '未使用'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {code.used_at ? new Date(code.used_at).toLocaleDateString() : '-'}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onCopy(code.id, codeType === '虚拟号' ? code.virtual_number || code.code : code.code)}
                        disabled={copyingId === code.id}
                      >
                        {copiedId === code.id ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </Button>
                      <Button
                        variant={code.is_used ? 'outline' : 'default'}
                        size="sm"
                        onClick={() => onMarkUsed(code.id, !code.is_used, codeType)}
                      >
                        {code.is_used ? '取消已用' : '标记已用'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* 分页 */}
      {total > 0 && (
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">每页显示</span>
            <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(codeType, Number(v))}>
              <SelectTrigger className="w-80">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="20">20条</SelectItem>
                <SelectItem value="50">50条</SelectItem>
                <SelectItem value="100">100条</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">
              共 {total} 条，第 {page}/{totalPages} 页
            </span>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(codeType, 1)}
              >
                首页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(codeType, page - 1)}
              >
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(codeType, page + 1)}
              >
                下一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(codeType, totalPages)}
              >
                末页
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}