"use client";

import { useState } from "react";
import { Copy, Check } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

interface CopyableCellProps {
  value: string;
  className?: string;
  maxLength?: number; // 最大显示长度，超出显示省略号
}

export function CopyableCell({ value, className = "", maxLength = 15 }: CopyableCellProps) {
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

  // 判断是否需要截断：内容长度超过 maxLength
  const needsTruncate = value.length > maxLength;
  const displayValue = needsTruncate 
    ? value.slice(0, maxLength) + "..." 
    : value;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div 
            className={`group relative cursor-pointer hover:text-blue-600 truncate ${className}`}
            onClick={handleCopy}
          >
            <span className="block truncate">{displayValue || "-"}</span>
            <span className={`absolute right-0 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity ${copied ? 'text-green-600' : 'text-gray-400'}`}>
              {copied ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-md">
          <p className="whitespace-pre-wrap break-all">{value || "-"}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
