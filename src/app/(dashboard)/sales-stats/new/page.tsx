'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Plus, Trash2, Save, ChevronDownIcon, ListFilter, Wand2 } from 'lucide-react';
import { useConfig } from '@/contexts/config-context';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface ConfigData {
  platforms?: string[];
  models?: {
    name: string;
    children: string[];
  }[];
}

interface SalesDetailItem {
  id: string;
  model: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  warehouse: string;
  note: string;
  modelCategory?: string;
  modelSubcategory?: string;
}

interface FormData {
  date: string;
  platform: string;
  details: SalesDetailItem[];
}

const defaultDetailItem = (): SalesDetailItem => ({
  id: Math.random().toString(36).substr(2, 9),
  model: '',
  quantity: 0,
  unitPrice: 0,
  totalPrice: 0,
  warehouse: '惠州仓',
  note: '',
});

export default function SalesStatsNewPage() {
  const router = useRouter();
  const { config, loading } = useConfig();
  const [saving, setSaving] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [showWarehousePicker, setShowWarehousePicker] = useState(false);
  const [showQuantityFill, setShowQuantityFill] = useState(false);
  const [quantityFillValue, setQuantityFillValue] = useState<string>('1');
  const [quantityFillScope, setQuantityFillScope] = useState<'empty' | 'all'>('empty');
  const [currentEditingId, setCurrentEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<FormData>({
    date: new Date().toISOString().split('T')[0],
    platform: '',
    details: [defaultDetailItem()],
  });

  // 计算总价合计
  const totalAmount = formData.details.reduce((sum, item) => sum + (item.totalPrice || 0), 0);

  // Get flat model list for dropdown
  const getFlatModels = (configData: ConfigData | null): { label: string; value: string; category: string }[] => {
    if (!configData?.models) return [];
    // models 结构: { name: string, children: string[] }[]
    return configData.models.flatMap((cat) => {
      if (cat.children && cat.children.length > 0) {
        // 有子分类的情况：同时返回一级分类和子分类
        return [
          // 添加一级分类
          {
            label: cat.name,
            value: cat.name,
            category: cat.name,
          },
          // 添加子分类
          ...cat.children.map((child: string) => ({
            label: child,
            value: child,
            category: cat.name,
          })),
        ];
      } else {
        // 没有子分类的情况，型号就是分类名本身
        return [{
          label: cat.name,
          value: cat.name,
          category: cat.name,
        }];
      }
    });
  };

  // 仓库选项
  const warehouseOptions = ['惠州仓', '京东仓', 'pop仓', '自定义'];

  const flatModels = getFlatModels(config);

  // Group models by category
  const groupedModels = React.useMemo(() => {
    const groups: { [key: string]: string[] } = {};
    flatModels.forEach((model) => {
      const cat = model.category;
      if (!groups[cat]) {
        groups[cat] = [];
      }
      // Only add sub-models (not the category itself)
      if (cat !== model.value) {
        groups[cat].push(model.value);
      }
    });
    return groups;
  }, [flatModels]);

  // Update totalPrice when quantity or unitPrice changes
  const updateDetail = (id: string, field: keyof SalesDetailItem, value: string | number) => {
    setFormData((prev) => {
      const details = prev.details.map((item) => {
        if (item.id !== id) return item;
        
        const updated = { ...item, [field]: value };
        
        // Auto-calculate totalPrice when quantity or unitPrice changes
        if (field === 'quantity' || field === 'unitPrice') {
          updated.totalPrice = updated.quantity * updated.unitPrice;
        }
        // Auto-calculate unitPrice when quantity or totalPrice changes
        if (field === 'totalPrice' && updated.quantity > 0) {
          updated.unitPrice = updated.totalPrice / updated.quantity;
        }
        
        return updated;
      });
      return { ...prev, details };
    });
  };

  const addRow = () => {
    setFormData((prev) => ({
      ...prev,
      details: [...prev.details, defaultDetailItem()],
    }));
  };

  const removeRow = (id: string) => {
    if (formData.details.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      details: prev.details.filter((item) => item.id !== id),
    }));
  };

  // 批量填充数量
  const applyQuantityFill = () => {
    const value = parseFloat(quantityFillValue);
    if (isNaN(value) || value < 0) {
      alert('请输入有效的数量');
      return;
    }
    setFormData((prev) => ({
      ...prev,
      details: prev.details.map((item) => {
        // 仅填充空白行：数量为 0 的行
        if (quantityFillScope === 'empty' && item.quantity > 0) return item;
        return {
          ...item,
          quantity: value,
          // 自动重算总价
          totalPrice: value * (item.unitPrice || 0),
        };
      }),
    }));
    setShowQuantityFill(false);
  };

  const handleSave = async () => {
    if (!formData.date) {
      alert('请选择日期');
      return;
    }
    if (!formData.platform) {
      alert('请选择平台');
      return;
    }

    // Filter out empty details
    const validDetails = formData.details.filter(
      (d) => d.model || d.quantity > 0 || d.totalPrice > 0
    );

    if (validDetails.length === 0) {
      alert('请至少填写一条明细信息');
      return;
    }

    setSaving(true);
    try {
      const response = await fetch('/api/sales-stats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formData.date,
          platform: formData.platform,
          details: validDetails.map((d) => ({
            model: d.model,
            quantity: d.quantity,
            unitPrice: d.unitPrice,
            totalPrice: d.totalPrice,
            warehouse: d.warehouse,
            note: d.note,
          })),
        }),
      });

      if (response.ok) {
        alert('保存成功');
        router.push('/sales-stats');
      } else {
        const error = await response.json();
        alert('保存失败: ' + (error.message || '未知错误'));
      }
    } catch (error) {
      alert('保存失败: 网络错误');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    await handleSave();
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => router.push('/sales-stats')}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              返回
            </Button>
            <h1 className="text-xl font-semibold text-gray-800">销售订单 - 新增</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={addRow}>
              <Plus className="w-4 h-4 mr-2" />
              新增
            </Button>
            <Button variant="outline" onClick={handleSave} disabled={saving}>
              <Save className="w-4 h-4 mr-2" />
              {saving ? '保存中...' : '保存'}
            </Button>
            <Button onClick={handleSubmit} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              提交
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-6 max-w-6xl mx-auto">
        {/* Basic Info */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <div className="px-6 py-4 border-b border-gray-200">
            <h2 className="text-lg font-medium text-gray-800">基本信息</h2>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  日期 <span className="text-red-500">*</span>
                </label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData((prev) => ({ ...prev, date: e.target.value }))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  平台 <span className="text-red-500">*</span>
                </label>
                <Select
                  value={formData.platform}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, platform: value }))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="请选择平台" />
                  </SelectTrigger>
                  <SelectContent>
                    {config?.platforms?.map((platform) => (
                      <SelectItem key={platform} value={platform}>
                        {platform}
                      </SelectItem>
                    )) || (
                      <>
                        <SelectItem value="天猫">天猫</SelectItem>
                        <SelectItem value="京东POP">京东POP</SelectItem>
                        <SelectItem value="京东自营">京东自营</SelectItem>
                        <SelectItem value="抖音">抖音</SelectItem>
                        <SelectItem value="拼多多">拼多多</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        </div>

        {/* Details */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-medium text-gray-800">明细信息</h2>
            <Button variant="ghost" size="sm" onClick={addRow}>
              <Plus className="w-4 h-4 mr-1" />
              添加行
            </Button>
          </div>
          <div className="p-6">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-8">
                      操作
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 min-w-48">
                      型号 <span className="text-red-500">*</span>
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-24">
                      <div className="flex items-center gap-1">
                        <span>数量</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                          onClick={() => setShowQuantityFill(true)}
                          title="批量填充数量"
                        >
                          <Wand2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-32">
                      均价
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 w-32">
                      总价
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 min-w-32">
                      仓库
                    </th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 border border-gray-200 min-w-48">
                      客服备注
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {formData.details.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2 border border-gray-200">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeRow(item.id)}
                          disabled={formData.details.length <= 1}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 p-1 h-8 w-8"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </td>
                      <td className="px-4 py-2 border border-gray-200">
                        <div className="flex items-center gap-2">
                          <Input
                            value={item.model || ''}
                            onChange={(e) => updateDetail(item.id, 'model', e.target.value)}
                            placeholder="直接输入型号"
                            className="w-full min-w-48"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setCurrentEditingId(item.id);
                              setShowModelPicker(true);
                            }}
                            className="flex-shrink-0"
                            title="选择型号"
                          >
                            <ListFilter className="w-4 h-4" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-4 py-2 border border-gray-200">
                        <Input
                          type="number"
                          min="0"
                          value={item.quantity || ''}
                          onChange={(e) =>
                            updateDetail(item.id, 'quantity', parseFloat(e.target.value) || 0)
                          }
                          className="w-full"
                          placeholder="0"
                        />
                      </td>
                      <td className="px-4 py-2 border border-gray-200">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.unitPrice || ''}
                          onChange={(e) =>
                            updateDetail(item.id, 'unitPrice', parseFloat(e.target.value) || 0)
                          }
                          className="w-full"
                          placeholder="0.00"
                        />
                      </td>
                      <td className="px-4 py-2 border border-gray-200">
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          value={item.totalPrice || ''}
                          onChange={(e) =>
                            updateDetail(item.id, 'totalPrice', parseFloat(e.target.value) || 0)
                          }
                          className="w-full"
                          placeholder="0.00"
                        />
                      </td>
                      <td className="px-4 py-2 border border-gray-200">
                        <div className="flex items-center gap-1">
                          <Input
                            value={item.warehouse}
                            onChange={(e) => updateDetail(item.id, 'warehouse', e.target.value)}
                            className="flex-1"
                            placeholder="输入仓库"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            onClick={() => {
                              setCurrentEditingId(item.id);
                              setShowWarehousePicker(true);
                            }}
                          >
                            <ListFilter className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                      <td className="px-4 py-2 border border-gray-200">
                        <Input
                          value={item.note}
                          onChange={(e) => updateDetail(item.id, 'note', e.target.value)}
                          className="w-full"
                          placeholder="备注"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-100 font-medium">
                    <td className="px-4 py-3 border border-gray-200 text-center" colSpan={4}>
                      总价合计
                    </td>
                    <td className="px-4 py-3 border border-gray-200 text-right text-blue-600 font-semibold">
                      ¥{totalAmount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 border border-gray-200" colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* 型号选择对话框 */}
      <Dialog open={showModelPicker} onOpenChange={setShowModelPicker}>
        <DialogContent className="max-w-lg max-h-[70vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>选择型号</DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto py-2">
            {loading ? (
              <div className="text-center py-8 text-gray-500">加载中...</div>
            ) : !config?.models || config.models.length === 0 ? (
              <div className="text-center py-8 text-gray-500">暂无型号配置</div>
            ) : (
              <div className="space-y-3">
                {config.models.map((category) => (
                  <div key={category.name}>
                    <div className="font-medium text-gray-700 mb-2 px-2">{category.name}</div>
                    {category.children && category.children.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 px-2">
                        {category.children.map((subModel) => (
                          <Button
                            key={subModel}
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              if (currentEditingId) {
                                updateDetail(currentEditingId, 'model', subModel);
                              }
                              setShowModelPicker(false);
                            }}
                            className="justify-start text-left"
                          >
                            {subModel}
                          </Button>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 px-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (currentEditingId) {
                              updateDetail(currentEditingId, 'model', category.name);
                            }
                            setShowModelPicker(false);
                          }}
                          className="justify-start text-left"
                        >
                          {category.name}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModelPicker(false)}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 仓库选择对话框 */}
      <Dialog open={showWarehousePicker} onOpenChange={setShowWarehousePicker}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>选择仓库</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <div className="grid grid-cols-2 gap-2 px-2">
              {warehouseOptions.map((wh) => (
                <Button
                  key={wh}
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (currentEditingId) {
                      updateDetail(currentEditingId, 'warehouse', wh);
                    }
                    setShowWarehousePicker(false);
                  }}
                  className="justify-start text-left"
                >
                  {wh}
                </Button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWarehousePicker(false)}>
              关闭
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* 批量填充数量 */}
      <Dialog open={showQuantityFill} onOpenChange={setShowQuantityFill}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-blue-600" />
              批量填充数量
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">填充数量</label>
              <Input
                type="number"
                min="0"
                value={quantityFillValue}
                onChange={(e) => setQuantityFillValue(e.target.value)}
                placeholder="请输入数量"
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">应用范围</label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={quantityFillScope === 'empty' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setQuantityFillScope('empty')}
                  className="justify-start"
                >
                  仅空白行
                </Button>
                <Button
                  type="button"
                  variant={quantityFillScope === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setQuantityFillScope('all')}
                  className="justify-start"
                >
                  全部行
                </Button>
              </div>
              <p className="text-xs text-gray-400">
                {quantityFillScope === 'empty'
                  ? '仅填充当前数量为空（0）的行，已有数量的行不受影响。'
                  : '覆盖所有行的数量（已有数量也会被替换）。'}
                填充后会按均价自动重算总价。
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowQuantityFill(false)}>
              取消
            </Button>
            <Button onClick={applyQuantityFill}>确认填充</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
