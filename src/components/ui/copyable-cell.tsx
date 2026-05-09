"use client";

import { useState, useRef } from "react";
import { Copy, Check } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface CopyableCellProps {
  value: string;
  className?: string;
  maxLength?: number; // 最大显示长度，超出显示省略号
}

export function CopyableCell({ value, className = "", maxLength = 15 }: CopyableCellProps) {
  const [copied, setCopied] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipContent, setTooltipContent] = useState("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // 判断是否需要截断：内容长度超过 maxLength
  const needsTruncate = value.length > maxLength;
  const displayValue = needsTruncate 
    ? value.slice(0, maxLength) + "..." 
    : value;

  const handleMouseEnter = () => {
    if (needsTruncate) {
      timeoutRef.current = setTimeout(() => {
        setTooltipContent(value);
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
      onClick={handleCopy}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex items-center gap-1">
        <span className={`truncate flex-1 ${needsTruncate ? 'text-gray-500' : ''}`}>
          {displayValue || "-"}
        </span>
        <span className={`opacity-0 group-hover:opacity-100 transition-opacity shrink-0 ${copied ? 'text-green-600' : 'text-gray-400'}`}>
          {copied ? (
            <Check className="w-3 h-3" />
          ) : (
            <Copy className="w-3 h-3" />
          )}
        </span>
      </div>
      
      {/* 自定义 Tooltip */}
      {showTooltip && tooltipContent && (
        <div className="absolute z-50 left-0 top-full mt-1 bg-gray-900 text-white text-xs rounded px-3 py-2 shadow-lg whitespace-pre-wrap break-all max-w-lg">
          {tooltipContent}
        </div>
      )}
    </div>
  );
}
