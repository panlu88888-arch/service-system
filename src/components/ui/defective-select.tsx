"use client";

import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Search, X, ChevronRight } from "lucide-react";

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

// 支持二级分类的副品选择器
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

  // 过滤选项
  const filterOptions = (opts: DefectiveOption[], query: string): DefectiveOption[] => {
    return opts.filter(opt => {
      const matchLabel = opt.label.toLowerCase().includes(query.toLowerCase());
      const matchChildren = opt.children?.some(child => 
        child.label.toLowerCase().includes(query.toLowerCase())
      );
      return matchLabel || matchChildren;
    });
  };

  // 展平选项（用于搜索）
  const flattenOptions = (opts: DefectiveOption[]): string[] => {
    const result: string[] = [];
    opts.forEach(opt => {
      result.push(opt.value);
      if (opt.children) {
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
        <div className="absolute z-50 w-full mt-1 bg-white border rounded-md shadow-lg max-h-64 overflow-y-auto">
          {search ? (
            // 搜索模式
            <>
              {filteredFlat.length === 0 ? (
                <div className="px-3 py-2 text-sm text-gray-500 text-center">
                  未找到匹配的选项
                </div>
              ) : (
                filteredFlat.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleSelect(val)}
                    className={`block w-full text-left px-3 py-2 text-sm hover:bg-blue-50 ${
                      val === value ? "bg-blue-100 text-blue-700" : ""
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
                  className="block w-full text-left px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 border-t"
                >
                  使用自定义："{search}"
                </button>
              )}
            </>
          ) : (
            // 分类模式
            <>
              {options.map((opt) => (
                <div key={opt.value}>
                  {opt.children ? (
                    // 有二级选项
                    <div>
                      <button
                        type="button"
                        onClick={() => handleGroupClick(opt.value)}
                        className="flex items-center justify-between w-full px-3 py-2 text-sm hover:bg-gray-50"
                      >
                        <span>{opt.label}</span>
                        <ChevronRight className={`w-4 h-4 transition-transform ${expandedGroup === opt.value ? 'rotate-90' : ''}`} />
                      </button>
                      {expandedGroup === opt.value && (
                        <div className="bg-gray-50">
                          {opt.children.map((child) => (
                            <button
                              key={child.value}
                              type="button"
                              onClick={() => handleSelect(child.value)}
                              className={`block w-full text-left pl-8 pr-3 py-2 text-sm hover:bg-blue-50 ${
                                child.value === value ? "bg-blue-100 text-blue-700" : ""
                              }`}
                            >
                              {child.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    // 无二级选项
                    <button
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      className={`block w-full text-left px-3 py-2 text-sm hover:bg-blue-50 ${
                        opt.value === value ? "bg-blue-100 text-blue-700" : ""
                      }`}
                    >
                      {opt.label}
                    </button>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}
