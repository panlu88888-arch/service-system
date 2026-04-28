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
import { platforms, afterSalesTypes, models, defectiveOptions } from "@/config/options";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { DefectiveSelect } from "@/components/ui/defective-select";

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
  recorder: string;
}

interface EditOrderDialogProps {
  order: Order | null;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

// 可搜索的型号选择器组件
function ModelSelector({ 
  value, 
  onChange 
}: { 
  value: string; 
  onChange: (val: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [inputValue, setInputValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputValue(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setSearch("");
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const filteredModels = models.filter(m => 
    m.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (val: string) => {
    onChange(val);
    setInputValue(val);
    setIsOpen(false);
    setSearch("");
  };

  const handleCustomInput = () => {
    if (inputValue && !models.some(m => m.toLowerCase() === inputValue.toLowerCase())) {
      onChange(inputValue);
    }
    setIsOpen(false);
    setSearch("");
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex gap-1">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            ref={inputRef}
            type="text"
            value={isOpen ? search : inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setSearch(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder={inputValue || "搜索或输入型号"}
            className="pl-8"
          />
        </div>
        {inputValue && (
          <button
            type="button"
            onClick={() => {
              setInputValue("");
              onChange("");
            }}
            className="px-2 text-gray-500 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      
      {isOpen && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setIsOpen(false)} />
          <div className="absolute z-20 w-full mt-1 bg-white border rounded-md shadow-lg max-h-64 overflow-y-auto">
            {/* 搜索结果 */}
            {search && filteredModels.length > 0 && (
              <div className="p-2 border-b bg-gray-50">
                <div className="text-xs text-gray-500 mb-1">选择已有型号：</div>
                {filteredModels.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelect(m)}
                    className={`block w-full text-left px-3 py-1.5 text-sm hover:bg-blue-50 rounded ${
                      m === inputValue ? "bg-blue-100 text-blue-700" : ""
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
            
            {/* 自定义输入 */}
            {search && !models.some(m => m.toLowerCase() === search.toLowerCase()) && (
              <button
                type="button"
                onClick={handleCustomInput}
                className="block w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 border-b"
              >
                使用自定义型号："{search}"
              </button>
            )}
            
            {/* 快捷分类 */}
            {!search && (
              <>
                <div className="p-2 text-xs text-gray-500 bg-gray-50">快捷分类</div>
                <div className="p-2">
                  <div className="text-xs font-medium text-gray-700 mb-1">单键盘类</div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {models.filter(m => m.includes("单键盘")).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelect(m)}
                        className="px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-medium text-gray-700 mb-1">双键盘类</div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {models.filter(m => m.includes("双键盘")).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelect(m)}
                        className="px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-medium text-gray-700 mb-1">一代系列</div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {models.filter(m => m.startsWith("一代")).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelect(m)}
                        className="px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                  <div className="text-xs font-medium text-gray-700 mb-1">M1系列</div>
                  <div className="flex flex-wrap gap-1">
                    {models.filter(m => m.startsWith("M1")).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleSelect(m)}
                        className="px-2 py-1 text-xs bg-gray-100 hover:bg-gray-200 rounded"
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function EditOrderDialog({ order, onOpenChange, onSuccess }: EditOrderDialogProps) {
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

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

  // 移除发货时间字段
  const fields = [
    { key: "date", label: "日期", type: "date", readonly: true },
    { key: "platform", label: "购货平台" },
    { key: "orderNo", label: "订单编号" },
    { key: "customerName", label: "客户姓名" },
    { key: "phone", label: "电话" },
    { key: "address", label: "地址" },
    { key: "price", label: "价格" },
    { key: "afterSalesType", label: "售后类型 *", required: true },
    { key: "afterSalesReason", label: "售后原因 *", required: true },
    { key: "returnLogisticsNo", label: "退回物流单号" },
    { key: "specialNote", label: "特殊备注" },
    { key: "model", label: "型号" },
    { key: "defective", label: "副品" },
    { key: "recorder", label: "录入员" },
  ];

  return (
    <Dialog open={!!order} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>编辑订单</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {fields.map((field) => (
              <div key={field.key}>
                <label className="text-sm font-medium mb-1 block">
                  {field.label}
                </label>
                {field.key === "platform" ? (
                  <SearchableSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key]: val }))}
                    options={platforms}
                    placeholder="选择或搜索平台"
                  />
                ) : field.key === "afterSalesType" ? (
                  <SearchableSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key]: val }))}
                    options={afterSalesTypes}
                    placeholder="选择或搜索售后类型"
                  />
                ) : field.key === "model" ? (
                  <ModelSelector
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key!]: val }))}
                  />
                ) : field.key === "defective" ? (
                  <DefectiveSelect
                    value={formData[field.key] || ""}
                    onChange={(val) => setFormData((prev) => ({ ...prev, [field.key!]: val }))}
                    options={defectiveOptions}
                    placeholder="选择副品"
                  />
                ) : field.key === "recorder" ? (
                  <Input
                    type="text"
                    value={formData[field.key] || ""}
                    readOnly
                    className="bg-gray-100"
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

          <div className="flex gap-3 pt-4">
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
