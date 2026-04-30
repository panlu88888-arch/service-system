"use client";

import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Search, X, ChevronRight, ChevronDown } from "lucide-react";

interface DefectiveOption {
  label: string;
  value: string;
  children?: DefectiveOption[];
}

interface DefectiveSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: DefectiveOption[];
  placeholder?: string;
  className?: string;
}

// 支持二级分类的副品选择器 - 优化排版
export function DefectiveSelect({ 
  value, 
  onChange, 
  options, 
  placeholder = "搜索或选择...",
  className = ""
}: DefectiveSelectProps) {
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
  const flattenOptions = (opts: DefectiveOption[]): string[] => {
    const result: string[] = [];
    opts.forEach(opt => {
      if (!opt.children) {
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

  // 分离有子选项和无子选项的选项
  const standaloneOptions = options.filter(opt => !opt.children);
  const groupOptions = options.filter(opt => opt.children);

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
            className="pl-8 h-10 text-sm"
          />
        </div>
        {value && (
          <button
            type="button"
            onClick={handleClear}
            className="px-2 text-gray-500 hover:text-gray-700 h-10 flex items-center"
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
            // 分类模式 - 优化排版
            <div className="py-1">
              {/* 独立选项区域 */}
              {standaloneOptions.length > 0 && (
                <div className="px-3 py-1.5">
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">
                    单独配件
                  </div>
                  <div className="space-y-0.5">
                    {standaloneOptions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSelect(opt.value)}
                        className={`block w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                          opt.value === value 
                            ? "bg-blue-100 text-blue-700 font-medium" 
                            : "text-gray-700 hover:bg-gray-100"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 分组选项区域 */}
              {groupOptions.length > 0 && (
                <div className="px-3 py-1.5">
                  <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">
                    组合配件
                  </div>
                  <div className="space-y-1">
                    {groupOptions.map((group) => (
                      <div key={group.value} className="rounded-md border border-gray-100 overflow-hidden">
                        {/* 父级标题 */}
                        <button
                          type="button"
                          onClick={() => handleGroupClick(group.value)}
                          className={`flex items-center justify-between w-full px-3 py-2 text-sm font-medium transition-colors ${
                            expandedGroup === group.value 
                              ? "bg-gray-100 text-gray-800" 
                              : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                          }`}
                        >
                          <span>{group.label}</span>
                          {expandedGroup === group.value ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </button>
                        
                        {/* 子选项 */}
                        {expandedGroup === group.value && group.children && (
                          <div className="bg-white">
                            <div className="px-2 py-1">
                              {group.children.map((child, index) => (
                                <button
                                  key={child.value}
                                  type="button"
                                  onClick={() => handleSelect(child.value)}
                                  className={`block w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                                    child.value === value 
                                      ? "bg-blue-100 text-blue-700 font-medium" 
                                      : "text-gray-600 hover:bg-blue-50"
                                  }`}
                                >
                                  <span className="flex items-center gap-2">
                                    <span className="w-1.5 h-1.5 rounded-full bg-gray-300"></span>
                                    {child.label}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
