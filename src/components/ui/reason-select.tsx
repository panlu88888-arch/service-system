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

// 支持三级分类的售后原因选择器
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
  const [expandedSubGroup, setExpandedSubGroup] = useState<string | null>(null);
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
        setExpandedSubGroup(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 展平所有选项用于搜索（包括三级分类）
  // 返回 { value, displayValue } 数组，三级分类 displayValue 为 "二级-三级"
  interface FlatOption {
    value: string;
    displayValue: string;
  }

  const flattenOptions = (opts: ReasonOption[]): FlatOption[] => {
    const result: FlatOption[] = [];
    opts.forEach(opt => {
      if (!opt.children || opt.children.length === 0) {
        result.push({ value: opt.value, displayValue: opt.value });
      } else {
        opt.children.forEach(child => {
          if (!child.children || child.children.length === 0) {
            result.push({ value: child.value, displayValue: child.value });
          } else {
            // 三级分类：显示为"二级-三级"
            child.children.forEach(subChild => {
              result.push({
                value: subChild.value,
                displayValue: `${child.label}-${subChild.label}`
              });
            });
          }
        });
      }
    });
    return result;
  };

  const flatOptions = flattenOptions(options);
  const filteredFlat = flatOptions.filter(opt => 
    opt && opt.displayValue.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (val: string, displayValue?: string) => {
    // 如果提供了显示值（用于三级分类），使用显示值
    onChange(displayValue || val);
    setIsOpen(false);
    setSearch("");
    setExpandedGroup(null);
    setExpandedSubGroup(null);
  };

  const handleClear = () => {
    onChange("");
    setSearch("");
  };

  const handleGroupClick = (groupValue: string) => {
    setExpandedGroup(expandedGroup === groupValue ? null : groupValue);
    setExpandedSubGroup(null);
  };

  const handleSubGroupClick = (subGroupValue: string) => {
    setExpandedSubGroup(expandedSubGroup === subGroupValue ? null : subGroupValue);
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
              setExpandedSubGroup(null);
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
                filteredFlat.map((opt) => (
                  <button
                    key={opt.displayValue}
                    type="button"
                    onClick={() => handleSelect(opt.value, opt.displayValue)}
                    className={`block w-full text-left px-4 py-2.5 text-sm hover:bg-blue-50 transition-colors ${
                      opt.displayValue === value ? "bg-blue-100 text-blue-700 font-medium" : "text-gray-700"
                    }`}
                  >
                    {opt.displayValue}
                  </button>
                ))
              )}
              {/* 自定义输入 */}
              {search && !flatOptions.some(opt => opt.displayValue.toLowerCase() === search.toLowerCase()) && (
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
            // 分类模式（支持三级分类）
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
                            <div key={child.value}>
                              {child.children && child.children.length > 0 ? (
                                // 有三级分类
                                <div>
                                  <button
                                    type="button"
                                    onClick={() => handleSubGroupClick(child.value)}
                                    className="flex items-center w-full px-3 py-2 text-sm text-gray-500 hover:bg-gray-50 transition-colors"
                                  >
                                    {expandedSubGroup === child.value ? (
                                      <ChevronDown className="w-3 h-3 mr-1 text-gray-400" />
                                    ) : (
                                      <ChevronRight className="w-3 h-3 mr-1 text-gray-400" />
                                    )}
                                    <span>{child.label}</span>
                                  </button>
                                  {expandedSubGroup === child.value && (
                                    <div className="ml-6">
                                      {child.children.map((subChild) => {
                                        // 三级分类显示为 "二级分类-三级分类"
                                        const displayValue = `${child.label}-${subChild.label}`;
                                        return (
                                          <button
                                            key={subChild.value}
                                            type="button"
                                            onClick={() => handleSelect(subChild.value, displayValue)}
                                            className={`block w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors ${
                                              displayValue === value ? "bg-blue-100 text-blue-700 font-medium" : "text-gray-600"
                                            }`}
                                          >
                                            {subChild.label}
                                          </button>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                // 无三级分类，直接选择二级分类
                                <button
                                  type="button"
                                  onClick={() => handleSelect(child.value)}
                                  className={`block w-full text-left px-4 py-2 text-sm hover:bg-blue-50 transition-colors ${
                                    child.value === value ? "bg-blue-100 text-blue-700 font-medium" : "text-gray-600"
                                  }`}
                                >
                                  {child.label}
                                </button>
                              )}
                            </div>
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

// 工具函数：将配置数据转换为选择器选项格式
// 支持三级分类，三级分类的 value 为 "二级分类-三级分类"
export function convertReasonsToOptions(reasons: { name: string; children: { name: string; children: string[] }[] }[]): ReasonOption[] {
  if (!reasons || reasons.length === 0) return [];
  
  return reasons.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => {
      // 检查是否有三级分类
      if (child.children && child.children.length > 0) {
        // 有三级分类
        return {
          label: child.name,
          value: child.name,
          children: child.children.map(subChild => ({
            // 三级分类显示为 "二级分类-三级分类"
            label: `${child.name}-${subChild}`,
            value: `${child.name}-${subChild}`
          }))
        };
      } else {
        // 无三级分类
        return {
          label: child.name,
          value: child.name
        };
      }
    }) || []
  }));
}

// 兼容旧版本的二级分类格式
export function convertReasonsToOptionsLegacy(reasons: { name: string; children: string[] }[]): ReasonOption[] {
  if (!reasons || reasons.length === 0) return [];
  
  return reasons.map(item => ({
    label: item.name,
    value: item.name,
    children: item.children?.map(child => ({
      label: child,
      value: child
    })) || []
  }));
}
