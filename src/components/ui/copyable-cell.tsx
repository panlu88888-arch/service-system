"use client";

import { useState, useRef, useEffect } from "react";
import { Copy, Check } from "lucide-react";

interface CopyableCellProps {
  value: string;
  className?: string;
  maxLength?: number;
}

export function CopyableCell({ value, className = "", maxLength = 15 }: CopyableCellProps) {
  const [copied, setCopied] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const cellRef = useRef<HTMLDivElement>(null);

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

  const handleMouseEnter = () => {
    if (cellRef.current) {
      const rect = cellRef.current.getBoundingClientRect();
      setTooltipPos({ x: rect.left, y: rect.top });
    }
    setShowTooltip(true);
  };

  const handleMouseLeave = () => {
    setShowTooltip(false);
  };

  const needsTruncate = value.length > maxLength;
  const displayValue = needsTruncate 
    ? value.slice(0, maxLength) + "..." 
    : value;

  return (
    <>
      <div 
        ref={cellRef}
        className={`group relative cursor-pointer hover:text-blue-600 ${className}`}
        onClick={handleCopy}
        onMouseEnter={needsTruncate ? handleMouseEnter : undefined}
        onMouseLeave={needsTruncate ? handleMouseLeave : undefined}
        title={needsTruncate ? value : undefined}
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
      {showTooltip && (
        <div 
          className="fixed z-[9999] bg-gray-900 text-white px-3 py-2 rounded shadow-lg max-w-md pointer-events-none"
          style={{ 
            left: tooltipPos.x, 
            top: tooltipPos.y - 10,
            transform: 'translateY(-100%)'
          }}
        >
          <p className="whitespace-pre-wrap break-all text-sm">{value}</p>
        </div>
      )}
    </>
  );
}
