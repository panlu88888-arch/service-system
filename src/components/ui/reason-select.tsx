"use client";

import { useState, useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";

interface ReasonChild {
  label: string;
  value: string;
}

interface ReasonOption {
  label: string;
  value: string;
  children: ReasonChild[];
}

interface ReasonSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ReasonOption[];  // 修改为 options 以匹配使用方式
  label?: string;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
}

export function ReasonSelect({
  value,
  onChange,
  options = [],  // 默认空数组
  label = "售后原因",
  placeholder = "请选择售后原因",
  required = false,
  disabled = false,
}: ReasonSelectProps) {
  const [productType, setProductType] = useState<string>("");
  const [specificReason, setSpecificReason] = useState<string>("");
  const [availableReasons, setAvailableReasons] = useState<ReasonChild[]>([]);

  // 解析已有值 (格式: "产品类型-售后原因")
  useEffect(() => {
    if (!options || options.length === 0) return;
    
    if (value && value.includes("-")) {
      const parts = value.split("-");
      const type = parts[0];
      const reason = parts.slice(1).join("-");
      // 检查产品类型是否存在于选项中
      const typeExists = options.some(opt => opt.value === type);
      if (typeExists) {
        setProductType(type);
        setSpecificReason(reason);
      }
    } else if (!value) {
      setProductType("");
      setSpecificReason("");
    }
  }, [value, options]);

  // 根据产品类型获取可用的售后原因
  useEffect(() => {
    if (!options || options.length === 0) {
      setAvailableReasons([]);
      return;
    }
    
    if (productType) {
      const typeData = options.find(opt => opt.value === productType);
      setAvailableReasons(typeData?.children || []);
    } else {
      setAvailableReasons([]);
    }
  }, [productType, options]);

  const handleProductTypeChange = (type: string) => {
    setProductType(type);
    setSpecificReason("");
    onChange(""); // 清空值，等待选择具体原因
  };

  const handleReasonChange = (reason: string) => {
    setSpecificReason(reason);
    // 组合最终值：产品类型-售后原因
    const finalValue = `${productType}-${reason}`;
    onChange(finalValue);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        {label && (
          <Label>
            {label}
            {required && <span className="text-red-500 ml-1">*</span>}
          </Label>
        )}
      </div>
      
      <div className="grid grid-cols-2 gap-3">
        {/* 第一级：产品类型 */}
        <div className="space-y-1">
          <Label className="text-xs text-gray-500">产品类型 <span className="text-red-500">*</span></Label>
          <Select
            value={productType}
            onValueChange={handleProductTypeChange}
            disabled={disabled}
          >
            <SelectTrigger>
              <SelectValue placeholder="选择产品类型" />
            </SelectTrigger>
            <SelectContent>
              {options.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* 第二级：具体售后原因 */}
        <div className="space-y-1">
          <Label className="text-xs text-gray-500">售后原因 <span className="text-red-500">*</span></Label>
          <Select
            value={specificReason}
            onValueChange={handleReasonChange}
            disabled={disabled || !productType}
          >
            <SelectTrigger>
              <SelectValue placeholder={productType ? "选择售后原因" : "请先选择产品类型"} />
            </SelectTrigger>
            <SelectContent>
              {availableReasons.length > 0 ? (
                availableReasons.map(reason => (
                  <SelectItem key={reason.value} value={reason.value}>
                    {reason.label}
                  </SelectItem>
                ))
              ) : (
                <SelectItem value="_empty" disabled>
                  暂无可选原因
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 显示当前选择的完整值 */}
      {productType && specificReason && (
        <div className="text-sm text-gray-500">
          已选择：<span className="font-medium text-gray-700">{productType}-{specificReason}</span>
        </div>
      )}
    </div>
  );
}

// 用于表格显示的格式化函数
export function formatReasonDisplay(value: string): string {
  return value || "-";
}

// 转换后的售后原因选项（用于其他组件）
export function getFlattenedReasonOptions(options: ReasonOption[]): { value: string; label: string }[] {
  const result: { value: string; label: string }[] = [];
  options.forEach(type => {
    type.children.forEach(reason => {
      result.push({
        value: `${type.value}-${reason.value}`,
        label: `${type.label}-${reason.label}`
      });
    });
  });
  return result;
}
