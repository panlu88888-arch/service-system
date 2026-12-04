"use client";

import { useState, useEffect, useRef } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search, X } from "lucide-react";
import { defectiveOptions as defaultDefectiveOptions, formatPrice, convertDefectivesToOptions } from "@/config/options";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { DefectiveSelect } from "@/components/ui/defective-select";
import type { ReasonChild } from "@/contexts/config-context";
import { ModelSelect } from "@/components/ui/model-select";
import { ReasonSelect } from "@/components/ui/reason-select";
import { useConfig } from "@/contexts/config-context";
import { useShippingMatchConfig } from "@/hooks/use-shipping-match-config";
import { resolveShippingModels, resolveShippingAccessories, type ShippingOrderLine } from "@/lib/after-sales-shipping";

interface Order {
  id: string;
  date: string;
  platform: string;
  orderNo: string;
  customerName: string;
  phone: string;
  address: string;
  price: string;
  afterSalesType: string;
  afterSalesReason: string;
  returnLogisticsNo: string;
  specialNote: string;
  model: string;
  defective: string;
  customerServiceNote: string;
  recorder: string;
  shippingItems?: ShippingOrderLine[];
}

interface EditOrderDialogProps {
  order: Order | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function EditOrderDialog({ order, onOpenChange, onSuccess }: EditOrderDialogProps) {
  const { config: contextConfig } = useConfig();
  const { data: matchData, error: matchError, loading: matchLoading } = useShippingMatchConfig(Boolean(order?.shippingItems?.length));
  const config = matchData?.config || contextConfig;
  const group = order?.shippingItems?.length ? { orderNo: order.orderNo, shop: order.shippingItems[0].shop, items: order.shippingItems } : null;
  const modelCandidates = group && matchData ? resolveShippingModels(group, matchData.config.models, matchData.erpCodes) : null;
  function updateShippingModel(model: string) {
    setFormData(prev => ({ ...prev, model, ...(group && matchData ? { defective: resolveShippingAccessories(group, model, matchData.config.models, matchData.erpCodes).names } : {}) }));
  }
  function rematch() {
    if (!modelCandidates || !group || !matchData) return;
    const model = modelCandidates.automatic || (modelCandidates.candidates.includes(formData.model) ? formData.model : "");
    if (!model && modelCandidates.candidates.length > 1) { alert("匹配到多个型号，请点击下方对应的型号进行确认。"); return; }
    if (!model) { alert("未找到对应型号，请先在产品型号配置中绑定 ERP 编码，或手动选择型号。"); return; }
    updateShippingModel(model);
  }
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  // 从配置获取动态选项
  const platformOptions = config?.platforms || [];
  const afterSalesTypeOptions = config?.afterSalesTypes || [];

  // 将 config.models 转换为 ModelSelect 需要的格式
  const modelOptions = config?.models?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    }))
  })) || [];

  // 将 config.afterSalesReasons 转换为 ReasonSelect 需要的格式（支持三级分类）
  const reasonOptions = config?.afterSalesReasons?.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => {
      // 检查 child 是否有 children 属性（三级分类）
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map(grandChild => ({
            // 兼容字符串和对象两种格式
            label: typeof grandChild === 'string' ? grandChild : grandChild.name,
            value: typeof grandChild === 'string' ? grandChild : grandChild.name
          }))
        };
      } else {
        // 兼容旧的二级分类结构
        return {
          label: typeof child === 'string' ? child : child.name,
          value: typeof child === 'string' ? child : child.name
        };
      }
    })
  })) || [];

  // 将 config.defectives 转换为 DefectiveSelect 需要的格式
  const defectiveOptions = convertDefectivesToOptions(config?.defectives || []);

  useEffect(() => {
    if (order) {
      setFormData({
        date: order.date,
        platform: order.platform,
        orderNo: order.orderNo,
        customerName: order.customerName,
        phone: order.phone,
        address: order.address,
        price: order.price,
        afterSalesType: order.afterSalesType,
        afterSalesReason: order.afterSalesReason,
        returnLogisticsNo: order.returnLogisticsNo,
        specialNote: order.specialNote,
        model: order.model,
        defective: order.defective || "无",
        customerServiceNote: order.customerServiceNote || "",
        recorder: order.recorder,
      });
      setErrors({});
    }
  }, [order]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    
    if (!formData.afterSalesType || formData.afterSalesType.trim() === "") {
      newErrors.afterSalesType = "请选择售后类型";
    }
    
    if (!formData.afterSalesReason || formData.afterSalesReason.trim() === "") {
      newErrors.afterSalesReason = "请输入售后原因";
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;

    if (!validateForm()) {
      alert("请填写必填项：售后类型和售后原因");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/after-sales/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        onSuccess();
      } else {
        const data = await res.json();
        alert(data.error || "更新失败");
      }
    } catch (error) {
      console.error("Update failed:", error);
      alert("更新失败");
    }
    setLoading(false);
  };

  // 字段定义
  type FieldType = {
    key: string;
    label: string;
    type?: string;
    col: string;
    required?: boolean;
    readonly?: boolean;
  };

  const fields: FieldType[] = [
    // 第一行
    { key: "date", label: "登记日期", type: "date", col: "left" },
    { key: "platform", label: "平台", col: "right" },
    // 第二行
    { key: "orderNo", label: "订单编号", col: "left" },
    { key: "customerName", label: "姓名", col: "right" },
    // 第三行
    { key: "phone", label: "电话", col: "left" },
    { key: "address", label: "地址", col: "right" },
    // 第四行
    { key: "price", label: "订单金额", col: "left" },
    { key: "afterSalesType", label: "售后类型 *", required: true, col: "right" },
    // 第五行
    { key: "afterSalesReason", label: "售后原因 *", required: true, col: "left" },
    { key: "specialNote", label: "备注", col: "right" },
    // 第六行
    { key: "returnLogisticsNo", label: "退回物流", col: "left" },
    { key: "model", label: "型号", col: "right" },
    // 第七行
    { key: "defective", label: "副品", col: "left" },
    { key: "customerServiceNote", label: "客服备注", col: "right" },
    // 第八行
    { key: "recorder", label: "录入员", col: "full" },
  ];

  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="flex w-[calc(100%-2rem)] max-w-5xl sm:max-w-5xl max-h-[92dvh] min-h-0 flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-8">
          <DialogTitle>编辑订单</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-1 pb-3">
          {group && <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><span>旺店通商品明细 · {group.items.length} 项</span><Button type="button" size="sm" variant="outline" disabled={!matchData} onClick={rematch}>重新匹配型号和副品</Button></div>
            {matchLoading && <p className="text-xs text-gray-500">正在读取最新 ERP 绑定…</p>}
            {matchError && <p className="text-xs text-red-600">{matchError}</p>}
            {modelCandidates && <div className="flex flex-wrap gap-1">{modelCandidates.candidates.map(model => <Button type="button" size="sm" key={model} variant={formData.model === model ? "default" : "outline"} onClick={() => updateShippingModel(model)}>{model}</Button>)}</div>}
            <p className="text-xs text-gray-500">重新匹配后请核对并保存，不会新建重复订单。</p>
          </div>}
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            {fields.map((field) => (
              <div key={field.key} className={field.col === "full" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
                <label className="text-sm font-medium mb-1 block">
                  {field.label}
                </label>
                {field.key === "platform" ? (
                  <SearchableSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key]: val }))}
                    options={platformOptions}
                    placeholder="选择或搜索平台"
                  />
                ) : field.key === "afterSalesType" ? (
                  <SearchableSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key]: val }))}
                    options={afterSalesTypeOptions}
                    placeholder="选择或搜索售后类型"
                  />
                ) : field.key === "model" ? (
                  <ModelSelect
                    value={formData[field.key] || ""}
                    onChange={updateShippingModel}
                    options={modelOptions}
                    placeholder="选择型号"
                  />
                ) : field.key === "defective" ? (
                  <DefectiveSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key!]: val }))}
                    options={defectiveOptions}
                    placeholder="选择副品"
                  />
                ) : field.key === "afterSalesReason" ? (
                  <ReasonSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key!]: val }))}
                    options={reasonOptions}
                    placeholder="选择售后原因"
                  />
                ) : field.key === "price" ? (
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={formData[field.key] || ""}
                    onChange={(e) => {
                      // 只允许数字和小数点
                      const val = e.target.value.replace(/[^\d.]/g, '');
                      // 确保只有一个小数点
                      const parts = val.split('.');
                      let formatted = parts[0];
                      if (parts.length > 1) {
                        formatted += '.' + parts[1].slice(0, 2);
                      }
                      setFormData((prev) => ({ ...prev, [field.key!]: formatted }));
                    }}
                    placeholder="0.00"
                    className={errors[field.key || ""] ? "border-red-500" : ""}
                  />
                ) : field.key === "recorder" ? (
                  <Input
                    type="text"
                    value={formData[field.key] || ""}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData((prev) => ({ ...prev, [field.key!]: e.target.value }))}
                    placeholder="录入员"
                    className="bg-gray-50"
                  />
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    readOnly={field.readonly}
                    className={field.readonly ? "bg-gray-100 cursor-not-allowed" : errors[field.key || ""] ? "border-red-500" : ""}
                  />
                )}
                {errors[field.key || ""] && (
                  <span className="text-red-500 text-xs">{errors[field.key || ""]}</span>
                )}
              </div>
            ))}
          </div>

          </div>
          <div className="flex shrink-0 gap-3 border-t bg-background pt-3">
            <Button type="button" variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button type="submit" disabled={loading} className="flex-1 bg-[#1E3A5F]">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  更新中...
                </>
              ) : (
                "更新"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
