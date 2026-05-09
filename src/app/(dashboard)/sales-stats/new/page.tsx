'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ArrowLeft, Plus, Trash2, Save } from 'lucide-react';
import { useConfig } from '@/contexts/config-context';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface ModelCategory {
  name: string;
  subcategories: { name: string }[];
}

interface ConfigData {
  platforms?: string[];
  productModels?: ModelCategory[];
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
  warehouse: '',
  note: '',
});

export default function SalesStatsNewPage() {
  const router = useRouter();
  const { config, loading } = useConfig();
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<FormData>({
    date: new Date().toISOString().split('T')[0],
    platform: '',
    details: [defaultDetailItem()],
  });

  // Get flat model list for dropdown
  const getFlatModels = (configData: ConfigData | null): { label: string; value: string; category: string }[] => {
    if (!configData?.productModels) return [];
    return configData.productModels.flatMap((cat: ModelCategory) =>
      cat.subcategories.map((sub: { name: string }) => ({
        label: sub.name,
        value: sub.name,
        category: cat.name,
      }))
    );
  };

  const flatModels = getFlatModels(config);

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
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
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
                      数量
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
                        <Select
                          value={item.model}
                          onValueChange={(value) => updateDetail(item.id, 'model', value)}
                        >
                          <SelectTrigger className="w-full min-w-48">
                            <SelectValue placeholder="请选择型号" />
                          </SelectTrigger>
                          <SelectContent>
                            {flatModels.length > 0 ? (
                              flatModels.map((model) => (
                                <SelectItem key={model.value} value={model.value}>
                                  {model.value}
                                </SelectItem>
                              ))
                            ) : (
                              <SelectItem value="单键盘黑色">单键盘黑色</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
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
                        <Input
                          value={item.warehouse}
                          onChange={(e) => updateDetail(item.id, 'warehouse', e.target.value)}
                          className="w-full"
                          placeholder="仓库"
                        />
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
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
