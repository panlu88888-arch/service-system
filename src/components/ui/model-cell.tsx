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
  "黑色音箱": "61.0000.06",
  "白色音箱": "61.0000.07",
  "M1白色": "11.0000.01",
  "M1黑色加振": "11.0000.09",
  "M1粉色": "11.0000.03",
  "蓝牙踏板": "71.0000.01",
  "白色鼓棒": "41.0000.01",
  "黑色鼓棒": "41.0000.02",
};

interface ModelCellProps {
  value: string;
  className?: string;
}

export function ModelCell({ value, className = "" }: ModelCellProps) {
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [showTooltip, setShowTooltip] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 获取ERP编码列表，支持组合型号（用+连接）
  const getErpCodes = (modelValue: string): string[] => {
    // 先尝试直接匹配
    if (ERP_CODE_MAP[modelValue]) {
      return [ERP_CODE_MAP[modelValue]];
    }
    
    // 如果是组合型号（包含+），分别查找每个部分
    if (modelValue.includes("+")) {
      const parts = modelValue.split("+");
      const codes = parts.map(part => ERP_CODE_MAP[part.trim()]).filter(Boolean);
      if (codes.length === parts.length) {
        return codes;
      }
    }
    
    return [];
  };

  const erpCodes = getErpCodes(value);

  const handleCopy = async (e: React.MouseEvent, code: string, index: number) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(code);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 1500);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleMouseEnter = () => {
    if (erpCodes.length > 0) {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      setShowTooltip(true);
    }
  };

  const handleMouseLeave = () => {
    // 延迟关闭，给鼠标移动到tooltip的时间
    timeoutRef.current = setTimeout(() => {
      setShowTooltip(false);
    }, 200);
  };

  return (
    <div 
      className={`relative cursor-pointer group ${className}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex items-center gap-1">
        <span className="flex-1">
          {value || "-"}
        </span>
        {erpCodes.length > 0 && (
          <span className={`opacity-0 group-hover:opacity-100 transition-opacity shrink-0 text-gray-400`}>
            <Copy className="w-3 h-3" />
          </span>
        )}
      </div>
      
      {/* 悬停提示 - 分别显示每个ERP编码 */}
      {showTooltip && erpCodes.length > 0 && (
        <div 
          className="absolute z-[9999] left-0 bottom-full mb-1 bg-gray-800 text-white text-xs rounded px-3 py-2 shadow-lg whitespace-nowrap"
          style={{ paddingBottom: '8px' }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <div className="flex flex-col gap-1">
            {erpCodes.map((code, index) => (
              <div 
                key={index}
                className="flex items-center gap-2 cursor-pointer hover:bg-gray-700 rounded px-1 py-0.5"
                onClick={(e) => handleCopy(e, code, index)}
              >
                <span>ERP编码：{code}</span>
                <span className={`${copiedIndex === index ? 'text-green-400' : 'text-gray-400'}`}>
                  {copiedIndex === index ? "已复制" : "点击复制"}
                </span>
              </div>
            ))}
          </div>
          {/* 透明连接区域，防止鼠标移动时tooltip消失 */}
          <div className="absolute left-0 right-0 -bottom-2 h-2" />
        </div>
      )}
    </div>
  );
}
