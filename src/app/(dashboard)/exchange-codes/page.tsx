'use client';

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
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Copy, Check, Search, RefreshCw, Plus, Trash2 } from 'lucide-react';

interface ExchangeCode {
  id: number;
  code_type: string;
  code: string;
  virtual_number: string | null;
  is_used: boolean;
  used_at: string | null;
  created_at: string;
}

const CODE_TYPES = ['尤克里里', '吉他', '尤克里里亲子课'];

export default function ExchangeCodesPage() {
  const [codes, setCodes] = useState<ExchangeCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [codeTypeFilter, setCodeTypeFilter] = useState<string | undefined>(undefined);
  const [usedFilter, setUsedFilter] = useState<string | undefined>(undefined);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [copyingId, setCopyingId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newCodeType, setNewCodeType] = useState('尤克里里');
  const [newCode, setNewCode] = useState('');
  const [newVirtualNumber, setNewVirtualNumber] = useState('');

  const fetchCodes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('pageSize', String(pageSize));
      if (search) params.set('search', search);
      if (codeTypeFilter) params.set('code_type', codeTypeFilter);
      if (usedFilter) params.set('is_used', usedFilter);

      const res = await fetch(`/api/exchange-codes?${params}`);
      const data = await res.json();
      if (res.ok) {
        setCodes(data.data || []);
        setTotal(data.total || 0);
      } else {
        toast.error(data.error || '获取数据失败');
      }
    } catch {
      toast.error('获取数据失败');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, codeTypeFilter, usedFilter]);

  useEffect(() => {
    fetchCodes();
  }, [fetchCodes]);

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
  const handleMarkUsed = async (id: number, isUsed: boolean) => {
    try {
      const res = await fetch('/api/exchange-codes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_used: isUsed }),
      });
      const data = await res.json();
      if (res.ok) {
        toast.success(isUsed ? '已标记为已使用' : '已标记为未使用');
        fetchCodes();
      } else {
        toast.error(data.error || '操作失败');
      }
    } catch {
      toast.error('操作失败');
    }
  };

  // 批量标记已用
  const handleBatchMarkUsed = async () => {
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
        setSelectedIds([]);
        fetchCodes();
      } else {
        toast.error(data.error || '操作失败');
      }
    } catch {
      toast.error('操作失败');
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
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
        setSelectedIds([]);
        fetchCodes();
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
        fetchCodes();
      } else {
        toast.error(data.error || '新增失败');
      }
    } catch {
      toast.error('新增失败');
    }
  };

  // 全选/取消全选
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(codes.map(c => c.id));
    } else {
      setSelectedIds([]);
    }
  };

  // 单个选择
  const handleSelect = (id: number, checked: boolean) => {
    if (checked) {
      setSelectedIds([...selectedIds, id]);
    } else {
      setSelectedIds(selectedIds.filter(i => i !== id));
    }
  };

  // 统计
  const unusedCount = codes.filter(c => !c.is_used).length;
  const usedCount = codes.filter(c => c.is_used).length;

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">兑换码管理</h1>
        <p className="text-muted-foreground mt-1">
          已导入 {total} 个兑换码，当前页未使用 {unusedCount} 个，已使用 {usedCount} 个
        </p>
      </div>

      {/* 筛选区域 */}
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
        <Select value={codeTypeFilter ?? 'all'} onValueChange={(v) => setCodeTypeFilter(v === 'all' ? undefined : v)}>
          <SelectTrigger className="w-150">
            <SelectValue placeholder="全部类型" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部类型</SelectItem>
            {CODE_TYPES.map(type => (
              <SelectItem key={type} value={type}>{type}</SelectItem>
            ))}
          </SelectContent>
        </Select>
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
        <Button variant="outline" size="icon" onClick={fetchCodes}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* 批量操作 */}
      {selectedIds.length > 0 && (
        <div className="flex gap-2 mb-4">
          <Button onClick={handleBatchMarkUsed}>
            <Check className="h-4 w-4 mr-2" />
            批量标记已用 ({selectedIds.length})
          </Button>
          <Button variant="destructive" onClick={handleBatchDelete}>
            <Trash2 className="h-4 w-4 mr-2" />
            批量删除 ({selectedIds.length})
          </Button>
        </div>
      )}

      {/* 新增按钮 */}
      <div className="flex gap-2 mb-4">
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
                    {CODE_TYPES.map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>兑换码</Label>
                <Input
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="输入兑换码"
                />
              </div>
              <div>
                <Label>虚拟号（可选）</Label>
                <Input
                  value={newVirtualNumber}
                  onChange={(e) => setNewVirtualNumber(e.target.value)}
                  placeholder="输入虚拟号"
                />
              </div>
              <Button onClick={handleAddCode}>保存</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* 表格 */}
      <div className="border rounded-lg">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-50">
                <Checkbox
                  checked={selectedIds.length === codes.length && codes.length > 0}
                  onCheckedChange={handleSelectAll}
                />
              </TableHead>
              <TableHead className="w-100">类型</TableHead>
              <TableHead>兑换码</TableHead>
              <TableHead className="w-100">虚拟号</TableHead>
              <TableHead className="w-80">状态</TableHead>
              <TableHead className="w-150">使用时间</TableHead>
              <TableHead className="w-200">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  加载中...
                </TableCell>
              </TableRow>
            ) : codes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-8">
                  暂无数据
                </TableCell>
              </TableRow>
            ) : (
              codes.map((code) => (
                <TableRow key={code.id} className={code.is_used ? 'bg-gray-50' : ''}>
                  <TableCell>
                    <Checkbox
                      checked={selectedIds.includes(code.id)}
                      onCheckedChange={(checked) => handleSelect(code.id, checked as boolean)}
                    />
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{code.code_type}</Badge>
                  </TableCell>
                  <TableCell className="font-mono">
                    {code.code}
                  </TableCell>
                  <TableCell>{code.virtual_number || '-'}</TableCell>
                  <TableCell>
                    {code.is_used ? (
                      <Badge className="bg-gray-500">已使用</Badge>
                    ) : (
                      <Badge className="bg-green-500">未使用</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {code.used_at ? new Date(code.used_at).toLocaleString('zh-CN') : '-'}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopy(code.id, code.code)}
                        disabled={copyingId === code.id}
                      >
                        {copiedId === code.id ? (
                          <Check className="h-4 w-4 text-green-500" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                        {copiedId === code.id ? '已复制' : '复制'}
                      </Button>
                      <Button
                        size="sm"
                        variant={code.is_used ? 'outline' : 'default'}
                        onClick={() => handleMarkUsed(code.id, !code.is_used)}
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
      <div className="flex items-center justify-between mt-4">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">
            共 {total} 条
          </span>
          <Select
            value={String(pageSize)}
            onValueChange={(val) => {
              setPageSize(Number(val));
              setPage(1);
            }}
          >
            <SelectTrigger className="w-100">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="20">20条/页</SelectItem>
              <SelectItem value="50">50条/页</SelectItem>
              <SelectItem value="100">100条/页</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            上一页
          </Button>
          <span className="text-sm">
            第 {page} / {Math.ceil(total / pageSize) || 1} 页
          </span>
          <Button
            variant="outline"
            disabled={page >= Math.ceil(total / pageSize)}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </Button>
        </div>
      </div>
    </div>
  );
}