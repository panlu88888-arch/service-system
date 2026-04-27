"use client";

import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  className?: string;
  allowCustom?: boolean; // 是否允许自定义输入
}

// 可搜索的下拉选择器（支持自定义输入）
export function SearchableSelect({ 
  value, 
  onChange, 
  options, 
  placeholder = "搜索...",
  className = "",
  allowCustom = true
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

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

  const filteredOptions = options.filter(opt => 
    opt.toLowerCase().includes(search.toLowerCase())
  );

  // 检查是否已有精确匹配
  const hasExactMatch = options.some(opt => opt.toLowerCase() === search.toLowerCase());
  const hasPartialMatch = filteredOptions.length > 0;

  const handleSelect = (opt: string) => {
    onChange(opt);
    setIsOpen(false);
    setSearch("");
  };

  const handleCustomInput = () => {
    if (search.trim()) {
      onChange(search.trim());
      setIsOpen(false);
      setSearch("");
    }
  };

  const handleClear = () => {
    onChange("");
    setSearch("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (hasPartialMatch && filteredOptions.length === 1) {
        handleSelect(filteredOptions[0]);
      } else if (search.trim()) {
        handleCustomInput();
      }
    }
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="flex gap-1">
        <div className="relative flex-1">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            ref={inputRef}
            value={isOpen ? search : value}
            onChange={(e) => {
              setSearch(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            onKeyDown={handleKeyDown}
            placeholder={value || placeholder}
            className="pl-8 h-8 text-sm"
          />
        </div>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="px-2 text-gray-500 hover:text-gray-700 h-8"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-48 overflow-y-auto">
          {filteredOptions.length === 0 && !allowCustom ? (
            <div className="px-3 py-2 text-sm text-gray-500 text-center">
              未找到匹配的选项
            </div>
          ) : (
            <>
              {/* 匹配结果 */}
              {hasPartialMatch && (
                <div className="py-1">
                  {filteredOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleSelect(opt)}
                      className={`block w-full text-left px-3 py-2 text-sm hover:bg-blue-50 ${
                        opt === value ? "bg-blue-100 text-blue-700" : ""
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              )}

              {/* 自定义输入 */}
              {allowCustom && search.trim() && !hasExactMatch && (
                <div className="border-t">
                  <button
                    type="button"
                    onClick={handleCustomInput}
                    className="block w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50"
                  >
                    <span className="text-gray-500">使用自定义：</span>
                    <span className="font-medium">"{search.trim()}"</span>
                  </button>
                </div>
              )}

              {/* 无匹配且没有输入 */}
              {!hasPartialMatch && !search.trim() && (
                <div className="px-3 py-2 text-sm text-gray-500 text-center">
                  输入文字搜索或直接输入自定义内容
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
