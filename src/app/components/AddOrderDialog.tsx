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
import { ContactTextInput } from "@/components/ui/contact-text-input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Search, AlertTriangle } from "lucide-react";
import { defectiveOptions as defaultDefectiveOptions, formatPrice, convertDefectivesToOptions } from "@/config/options";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type { ReasonChild } from "@/contexts/config-context";
import { DefectiveSelect } from "@/components/ui/defective-select";
import { ModelSelect } from "@/components/ui/model-select";
import { ReasonSelect } from "@/components/ui/reason-select";
import { useConfig } from "@/contexts/config-context";
import { useShippingMatchConfig } from "@/hooks/use-shipping-match-config";
import { ShippingOrderLookup } from "./ShippingOrderLookup";
import { resolveShippingModels, resolveShippingAccessories, shippingPrefill, type ShippingOrderGroup } from "@/lib/after-sales-shipping";

interface AddOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  defaultData?: Record<string, string>;
  sourceOrder?: ShippingOrderGroup;
}

export default function AddOrderDialog({ open, onOpenChange, onSuccess, defaultData, sourceOrder }: AddOrderDialogProps) {
  const { config: contextConfig } = useConfig();
  const { data: matchData, error: matchError, loading: matchLoading } = useShippingMatchConfig(open);
  const config = matchData?.config || contextConfig;
  const erpCodes = matchData?.erpCodes || [];
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [selectedShippingGroup, setSelectedShippingGroup] = useState<ShippingOrderGroup | null>(null);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  // 订单编号重复检测
  const [duplicateOrderNo, setDuplicateOrderNo] = useState<string | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const duplicateRequestRef = useRef<AbortController | null>(null);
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
    children: item.children?.map((child: ReasonChild) => {
      // 检查 child 是否有 children 属性（三级分类）
      if (child.children && Array.isArray(child.children) && child.children.length > 0) {
        // 三级分类结构 - children 可能是字符串数组或对象数组
        return {
          label: child.name,
          value: child.name,
          children: child.children.map((grandChild) => ({
            // 兼容字符串和对象两种格式
            label: typeof grandChild === 'string' ? grandChild : grandChild.name,
            value: typeof grandChild === 'string' ? grandChild : grandChild.name
          }))
        };
      } else {
        // 兼容旧的二级分类结构（child 可能是字符串或对象）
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
    if (open) {
      // 使用系统当前日期
      const today = new Date().toISOString().split("T")[0];
      
      // 从 localStorage 获取当前用户信息
      let currentUser = "";
      try {
        const userStr = localStorage.getItem("user");
        if (userStr) {
          const user = JSON.parse(userStr);
          currentUser = user.displayName || user.username || "";
        }
      } catch (e) {
        console.error("Failed to get user from localStorage:", e);
      }
      
      const initialData = {
        date: today,
        platform: "",
        orderNo: "",
        customerName: "",
        phone: "",
        address: "",
        price: "",
        afterSalesType: "",
        afterSalesReason: "",
        returnLogisticsNo: "",
        specialNote: "",
        model: "",
        defective: "无",
        customerServiceNote: "",
        recorder: currentUser,
      };
      // 合并默认数据和外部数据
      setFormData({ ...initialData, ...defaultData, ...(sourceOrder ? shippingPrefill(sourceOrder, [], []) : {}) });
      setSelectedShippingGroup(sourceOrder || null);
      setErrors({});
      setDuplicateOrderNo(null);
    }
  }, [open, defaultData, sourceOrder]);

  useEffect(() => {
    if (open && sourceOrder && matchData) {
      const values = shippingPrefill(sourceOrder, matchData.config.models, matchData.config.platforms, matchData.erpCodes, matchData.config.platformMappings);
      setFormData(prev => ({ ...prev, model: values.model, platform: values.platform, defective: resolveShippingAccessories(sourceOrder, values.model, matchData.config.models, matchData.erpCodes).names }));
    }
  }, [open, sourceOrder, matchData]);

  function prefill(group: ShippingOrderGroup) {
    const values = shippingPrefill(group, config?.models || [], platformOptions, erpCodes, config?.platformMappings);
    const accessories = resolveShippingAccessories(group, values.model, config?.models || [], erpCodes);
    return { ...values, defective: accessories.names };
  }
  function updateModel(model: string) {
    setFormData(prev => ({ ...prev, model, ...(selectedShippingGroup ? {
      defective: resolveShippingAccessories(selectedShippingGroup, model, config?.models || [], erpCodes).names,
    } : {}) }));
  }
  const accessoryMissing = selectedShippingGroup ? resolveShippingAccessories(selectedShippingGroup, formData.model || "", config?.models || [], erpCodes).missing : [];
  const shippingModelMatches = selectedShippingGroup ? resolveShippingModels(selectedShippingGroup, config?.models || [], erpCodes).candidates : [];
  const selectShippingGroup = (line: ShippingOrderGroup) => {
    setSelectedShippingGroup(line);
    setFormData(prev => ({ ...prev, ...prefill(line) }));
  };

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

  // 检查订单编号是否重复
  const checkDuplicateOrderNo = async (orderNo: string) => {
    if (!orderNo || orderNo.trim() === "") {
      setDuplicateOrderNo(null);
      return;
    }
    
    duplicateRequestRef.current?.abort();
    const controller = new AbortController();
    duplicateRequestRef.current = controller;
    setCheckingDuplicate(true);
    try {
      const res = await fetch(`/api/after-sales?exactOrderNo=${encodeURIComponent(orderNo.trim())}`, { signal: controller.signal, cache: 'no-store' });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (data.success && data.data && data.data.length > 0) {
        // 检查是否有完全匹配的订单编号
        const exactMatch = data.data.find((order: { order_no: string }) => order.order_no === orderNo.trim());
        if (exactMatch) {
          setDuplicateOrderNo(orderNo.trim());
        } else {
          setDuplicateOrderNo(null);
        }
      } else {
        setDuplicateOrderNo(null);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error("检查订单编号失败:", error);
      setDuplicateOrderNo(null);
    }
    if (!controller.signal.aborted) setCheckingDuplicate(false);
  };

  // 订单编号变化时实时检查（防抖）
  useEffect(() => {
    if (!formData.orderNo || !open) {
      setCheckingDuplicate(false);
      setDuplicateOrderNo(null);
      return;
    }
    
    const timer = setTimeout(() => {
      checkDuplicateOrderNo(formData.orderNo);
    }, 500);
    
    return () => { clearTimeout(timer); duplicateRequestRef.current?.abort(); };
  }, [formData.orderNo, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // 如果订单编号重复，提示用户确认
    if (duplicateOrderNo) {
      const confirmed = window.confirm(`订单编号 "${duplicateOrderNo}" 已存在！\n\n是否仍要继续提交？`);
      if (!confirmed) {
        return;
      }
    }
    
    if (!validateForm()) {
      alert("请填写必填项：售后类型和售后原因");
      return;
    }

    // 将驼峰格式转换为下划线格式
    const formatKey = (key: string) => key.replace(/([A-Z])/g, "_$1").toLowerCase();
    const submitData: Record<string, unknown> = {};
    Object.keys(formData).forEach((key) => {
      submitData[formatKey(key)] = formData[key];
    });

    if (selectedShippingGroup) {
      if (!matchData) { alert(matchError || "正在读取最新型号和 ERP 配置，请稍候。"); return; }
      if (!formData.model?.trim() && (shippingModelMatches.length > 0 || selectedShippingGroup.items.some(item => erpCodes.some(code => code.erp_code.trim() === item.sku.trim() && code.product_type === "主品")))) {
        alert("请先确认旺店通订单的产品型号，再提交售后订单。"); return;
      }
      if (formData.orderNo !== selectedShippingGroup.orderNo) {
        alert("原始订单号与选择的旺店通订单不一致，请重新选择来源订单。");
        return;
      }
      submitData.shipping_source = { shop: selectedShippingGroup.shop, orderNo: selectedShippingGroup.orderNo };
    }
    setLoading(true);
    try {
      const res = await fetch("/api/after-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submitData),
      });
      if (res.ok) {
        onSuccess();
        onOpenChange(false);
      } else {
        const data = await res.json();
        alert(data.error || "提交失败");
      }
    } catch (error) {
      console.error("Submit failed:", error);
      alert("提交失败");
    }
    setLoading(false);
  };

  const fields: { key: string; label: string; type?: string; required?: boolean; readonly?: boolean; col: string }[] = [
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex w-[calc(100%-2rem)] max-w-5xl sm:max-w-5xl max-h-[92dvh] min-h-0 flex-col overflow-hidden p-4 sm:p-6">
        <DialogHeader className="shrink-0 pr-8">
          <DialogTitle>新增售后订单</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto overflow-x-hidden px-1 pb-3">
          {open && <ShippingOrderLookup
            currentOrderNo={formData.orderNo || ""}
            selected={selectedShippingGroup}
            modelMatches={shippingModelMatches}
            platformMatched={Boolean(formData.platform)}
            onSelect={selectShippingGroup}
            onModelSelect={updateModel}
            accessoryMissing={accessoryMissing}
            configLoading={matchLoading || !matchData}
            configError={matchError}
            currentModel={formData.model || ""}
            currentAccessories={formData.defective || ""}
          />}
          <ContactTextInput onApply={contact => setFormData(prev => ({ ...prev, ...contact }))} />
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
                    onChange={updateModel}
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
                ) : field.key === "customerServiceNote" ? (
                  <Textarea
                    value={formData[field.key] || ""}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    rows={2}
                    placeholder="请输入客服备注"
                  />
                ) : field.key === "recorder" ? (
                  <Input
                    type="text"
                    value={formData[field.key] || ""}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData((prev) => ({ ...prev, [field.key!]: e.target.value }))}
                    placeholder="录入员"
                    className="bg-gray-50"
                  />
                ) : field.key === "orderNo" ? (
                  <div>
                    <div className="relative">
                      <Input
                        type={field.type || "text"}
                        value={formData[field.key] || ""}
                        onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        readOnly={field.readonly ?? false}
                        className={duplicateOrderNo ? "border-orange-500 bg-orange-50" : errors[field.key || ""] ? "border-red-500" : ""}
                      />
                      {checkingDuplicate && (
                        <Loader2 className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-gray-400" />
                      )}
                    </div>
                    {duplicateOrderNo && (
                      <div className="flex items-center gap-1 mt-1 text-orange-600 text-xs font-medium bg-orange-100 px-2 py-1 rounded">
                        <AlertTriangle className="w-3 h-3" />
                        订单编号已存在，是否仍要提交？
                      </div>
                    )}
                  </div>
                ) : (
                  <Input
                    type={field.type || "text"}
                    value={formData[field.key] || ""}
                    onChange={(e) => setFormData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                    readOnly={field.readonly ?? false}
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
            <Button type="submit" disabled={loading || Boolean(selectedShippingGroup && !matchData)} className="flex-1 bg-[#1E3A5F]">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  提交中...
                </>
              ) : (
                "提交"
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
