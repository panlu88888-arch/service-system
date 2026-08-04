"use client";

import { useState, useRef } from "react";
import { Copy, Check } from "lucide-react";

// ERP编码映射表
export const ERP_CODE_MAP: Record<string, string> = {
  "黑色双键盘": "31.0000.20",
  "白色双键盘": "31.0000.19",
  "黑色单键盘": "31.0000.17",
  "白色单键盘": "31.0000.16",
  "二代音箱黑色": "61.0000.06",
  "二代音箱白色": "61.0000.07",
  "M1白色": "11.0000.01",
  "M1黑色加振": "11.0000.09",
  "M1粉色": "11.0000.03",
  "蓝牙踏板": "71.0000.01",
  "白色鼓棒": "41.0000.01",
  "黑色鼓棒": "41.0000.02",
  // 组合型号
  "黑色双键盘+黑色音箱": "31.0000.20+61.0000.06",
  "白色双键盘+白色音箱": "31.0000.19+61.0000.07",
};

interface ModelCellProps {
  value: string;
  className?: string;
}

export function ModelCell({ value, className = "" }: ModelCellProps) {
  const [copied, setCopied] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 获取ERP编码，支持组合型号（用+连接）
  const getErpCode = (modelValue: string): string | null => {
    // 先尝试直接匹配
    if (ERP_CODE_MAP[modelValue]) {
      return ERP_CODE_MAP[modelValue];
    }
    
    // 如果是组合型号（包含+），分别查找每个部分
    if (modelValue.includes("+")) {
      const parts = modelValue.split("+");
      const codes = parts.map(part => ERP_CODE_MAP[part.trim()]).filter(Boolean);
      if (codes.length === parts.length) {
        return codes.join("+");
      }
    }
    
    return null;
  };

  const erpCode = getErpCode(value);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!erpCode) return;
    
    try {
      await navigator.clipboard.writeText(erpCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleMouseEnter = () => {
    if (erpCode) {
      timeoutRef.current = setTimeout(() => {
        setShowTooltip(true);
      }, 300);
    }
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setShowTooltip(false);
  };

  return (
    <div 
      className={`relative cursor-pointer group ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div 
        className="flex items-center gap-1"
        onClick={handleCopy}
      >
        <span className="flex-1">
          {value || "-"}
        </span>
        {erpCode && (
          <span className={`opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ${copied ? 'text-green-600' : 'text-gray-400'}`}>
            {copied ? (
              <Check className="w-3 h-3" />
            ) : (
              <Copy className="w-3 h-3" />
            )}
          </span>
        )}
      </div>
      
      {/* 悬停提示 - 显示ERP编码在上方 */}
      {showTooltip && erpCode && (
        <div 
          className="absolute z-[9999] left-0 bottom-full mb-1 bg-gray-800 text-white text-xs rounded px-3 py-2 shadow-lg whitespace-nowrap"
          onClick={handleCopy}
        >
          <div className="flex items-center gap-2">
            <span>ERP编码：{erpCode}</span>
            <span className={`${copied ? 'text-green-400' : 'text-gray-400'}`}>
              {copied ? "已复制" : "点击复制"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
