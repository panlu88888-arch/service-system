"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface CopyableCellProps {
  value: string;
  className?: string;
  maxLength?: number; // 最大显示长度，超出显示省略号
}

export function CopyableCell({ value, className = "", maxLength }: CopyableCellProps) {
  const [copied, setCopied] = useState(false);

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

  const displayValue = maxLength && value.length > maxLength 
    ? value.slice(0, maxLength) + "..." 
    : value;

  const isTruncated = maxLength && value.length > maxLength;

  // 如果内容被截断，使用 Tooltip 显示完整内容
  if (isTruncated) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div 
              className={`group relative cursor-pointer hover:text-blue-600 ${className}`}
              onClick={handleCopy}
              title="点击复制"
            >
              <span>{displayValue}</span>
              <span className={`absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity ${copied ? 'text-green-600' : 'text-gray-400'}`}>
                {copied ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="top" className="max-w-md break-all">
            <p className="whitespace-pre-wrap">{value}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <div 
      className={`group relative cursor-pointer hover:text-blue-600 ${className}`}
      onClick={handleCopy}
      title="点击复制"
    >
      <span>{displayValue || "-"}</span>
      <span className={`absolute -top-1 -right-1 opacity-0 group-hover:opacity-100 transition-opacity ${copied ? 'text-green-600' : 'text-gray-400'}`}>
        {copied ? (
          <Check className="w-3 h-3" />
        ) : (
          <Copy className="w-3 h-3" />
        )}
      </span>
    </div>
  );
}
