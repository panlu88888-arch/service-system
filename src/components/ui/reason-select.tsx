"use client";

import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Search, X, ChevronRight, ChevronDown } from "lucide-react";

interface ReasonOption {
  label: string;
  value: string;
  children?: ReasonOption[];
}

interface ReasonSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ReasonOption[];
  placeholder?: string;
  className?: string;
}

// 支持二级分类的售后原因选择器
export function ReasonSelect({ 
  value, 
  onChange, 
  options, 
  placeholder = "搜索或选择...",
  className = ""
}: ReasonSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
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
        setExpandedGroup(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 展平所有选项用于搜索
  const flattenOptions = (opts: ReasonOption[]): string[] => {
    const result: string[] = [];
    opts.forEach(opt => {
      if (!opt.children || opt.children.length === 0) {
        result.push(opt.value);
      } else {
        opt.children.forEach(child => result.push(child.value));
      }
    });
    return result;
  };

  const flatValues = flattenOptions(options);
  const filteredFlat = flatValues.filter(v => 
    v.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
    setSearch("");
    setExpandedGroup(null);
  };

  const handleClear = () => {
    onChange("");
    setSearch("");
  };

  const handleGroupClick = (groupValue: string) => {
    setExpandedGroup(expandedGroup === groupValue ? null : groupValue);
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
              setExpandedGroup(null);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder={value || placeholder}
            className="pl-8 h-9 text-sm"
          />
        </div>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="px-2 text-gray-500 hover:text-gray-700 h-9 flex items-center"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-80 overflow-y-auto">
          {search ? (
            // 搜索模式
            <div className="py-1">
              {filteredFlat.length === 0 ? (
                <div className="px-3 py-4 text-sm text-gray-500 text-center">
                  未找到匹配的选项
                </div>
              ) : (
                filteredFlat.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleSelect(val)}
                    className={`block w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 transition-colors ${
                      val === value ? "bg-blue-100 text-blue-700 font-medium" : "text-gray-700"
                    }`}
                  >
                    {val}
                  </button>
                ))
              )}
              {/* 自定义输入 */}
              {search && !flatValues.some(v => v.toLowerCase() === search.toLowerCase()) && (
                <button
                  type="button"
                  onClick={() => handleSelect(search)}
                  className="block w-full text-left px-4 py-2.5 text-sm text-blue-600 hover:bg-blue-50 border-t border-gray-100 font-medium"
                >
                  + 使用自定义："{search}"
                </button>
              )}
            </div>
          ) : (
            // 分类模式
            <div className="py-1">
              {options.map((group) => (
                <div key={group.value}>
                  {group.children && group.children.length > 0 ? (
                    // 有子选项的分组
                    <div>
                      <button
                        type="button"
                        onClick={() => handleGroupClick(group.value)}
                        className="flex items-center w-full px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 transition-colors"
                      >
                        {expandedGroup === group.value ? (
                          <ChevronDown className="w-4 h-4 mr-1 text-gray-400" />
                        ) : (
                          <ChevronRight className="w-4 h-4 mr-1 text-gray-400" />
                        )}
                        <span className="font-medium">{group.label}</span>
                      </button>
                      {expandedGroup === group.value && (
                        <div className="ml-6">
                          {group.children.map((child) => (
                            <button
                              key={child.value}
                              type="button"
                              onClick={() => handleSelect(child.value)}
                              className={`block w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors ${
                                child.value === value ? "bg-blue-100 text-blue-700 font-medium" : "text-gray-600"
                              }`}
                            >
                              {child.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    // 无子选项的直接显示
                    <button
                      type="button"
                      onClick={() => handleSelect(group.value)}
                      className={`block w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 transition-colors ${
                        group.value === value ? "bg-blue-100 text-blue-700 font-medium" : "text-gray-700"
                      }`}
                    >
                      {group.label}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
