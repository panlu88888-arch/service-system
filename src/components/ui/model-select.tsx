"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Search, ChevronRight, ChevronDown, X } from "lucide-react";
import { Input } from "./input";
import { createPortal } from "react-dom";

// 支持两种数据格式：
// 1. {value, label, children: {value, label}[]}
// 2. {name, children: string[]}
interface ModelOption {
  value?: string;
  label?: string;
  name?: string;
  children?: ModelOption[] | string[];
}

interface NormalizedOption {
  value: string;
  label: string;
  children: NormalizedOption[];
}

interface ModelSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ModelOption[];
  placeholder?: string;
  className?: string;
}

export function ModelSelect({
  value,
  onChange,
  options,
  placeholder = "搜索或选择型号",
  className = "",
}: ModelSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 标准化选项格式
  const normalizeOptions = useCallback((opts: ModelOption[] | undefined): NormalizedOption[] => {
    if (!opts || opts.length === 0) return [];
    
    return opts.map(opt => {
      // 支持 {value, label} 和 {name} 两种格式
      const val = opt.value ?? opt.name ?? "";
      const lbl = opt.label ?? val;
      
      let normalizedChildren: NormalizedOption[] = [];
      if (Array.isArray(opt.children) && opt.children.length > 0) {
        normalizedChildren = opt.children.map(child => {
          if (typeof child === "string") {
            return { value: child, label: child, children: [] };
          }
          const childVal = child.value ?? child.name ?? "";
          return {
            value: childVal,
            label: child.label ?? childVal,
            children: [],
          };
        });
      }
      
      return { value: val, label: lbl, children: normalizedChildren };
    });
  }, []);

  const normalizedOptions = normalizeOptions(options);

  // 扁平化所有值用于搜索
  const flatValues = normalizedOptions.flatMap(group => 
    group.children.length > 0 
      ? group.children.map(c => c.value)
      : [group.value]
  );

  // 过滤搜索结果
  const filteredFlat = search
    ? flatValues.filter(v => v.toLowerCase().includes(search.toLowerCase()))
    : [];

  // 获取显示文本
  const getDisplayText = useCallback(() => {
    if (search) return search;
    if (value) return value;
    return "";
  }, [search, value]);

  // 选择值
  const handleSelect = useCallback((val: string) => {
    setSearch("");
    setIsOpen(false);
    setExpandedGroup(null);
    if (onChange) {
      onChange(val);
    }
  }, [onChange]);

  // 点击分组标题
  const handleGroupClick = useCallback((groupValue: string) => {
    setExpandedGroup(prev => prev === groupValue ? null : groupValue);
  }, []);

  // 点击外部关闭
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setIsOpen(false);
        setSearch("");
        setExpandedGroup(null);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // 计算下拉面板位置
  const getDropdownStyle = (): React.CSSProperties => {
    if (!inputRef.current || typeof window === "undefined") {
      return { position: "absolute", top: "100%", left: 0, width: "100%", zIndex: 9999 };
    }
    
    const rect = inputRef.current.getBoundingClientRect();
    return {
      position: "fixed",
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 280),
      zIndex: 9999,
    };
  };

  // 清除选择
  const handleClear = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setSearch("");
    setIsOpen(false);
    if (onChange) {
      onChange("");
    }
  }, [onChange]);

  // 渲染下拉面板内容
  const renderDropdownContent = () => {
    if (!isOpen) return null;

    const style = getDropdownStyle();

    return (
      <div 
        ref={dropdownRef}
        className="bg-white border border-gray-200 rounded-lg shadow-xl max-h-80 overflow-y-auto"
        style={style}
      >
        {search ? (
          // 搜索模式
          <div className="py-1">
            {filteredFlat.length === 0 ? (
              <div className="px-4 py-6 text-sm text-gray-500 text-center">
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
            {normalizedOptions.length === 0 ? (
              <div className="px-4 py-6 text-sm text-gray-500 text-center">
                暂无选项，请先在系统设置中配置型号
              </div>
            ) : (
              normalizedOptions.map((group, groupIndex) => (
                <div key={group.value} className={`px-3 py-1 ${groupIndex > 0 ? "border-t border-gray-100" : ""}`}>
                  {/* 父级标题 */}
                  <button
                    type="button"
                    onClick={() => handleGroupClick(group.value)}
                    className={`flex items-center justify-between w-full px-3 py-2.5 text-sm font-medium rounded-md transition-colors ${
                      expandedGroup === group.value 
                        ? "bg-blue-50 text-blue-700" 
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
                  {expandedGroup === group.value && group.children.length > 0 && (
                    <div className="mt-1 ml-2 space-y-0.5">
                      {group.children.map((child) => (
                        <button
                          key={child.value}
                          type="button"
                          onClick={() => handleSelect(child.value)}
                          className={`block w-full text-left px-3 py-2.5 text-sm rounded-md transition-colors ${
                            child.value === value 
                              ? "bg-blue-100 text-blue-700 font-medium" 
                              : "text-gray-600 hover:bg-blue-50"
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-gray-300 flex-shrink-0"></span>
                            <span className="truncate">{child.label}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <Input
          ref={inputRef}
          value={isOpen ? search : value}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && search) {
              handleSelect(search);
            } else if (e.key === "Escape") {
              setIsOpen(false);
              setSearch("");
            }
          }}
          placeholder={placeholder}
          className="pl-9 pr-8"
        />
        {value && !isOpen && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        )}
      </div>
      
      {/* 使用 Portal 渲染下拉面板 */}
      {isOpen && typeof document !== "undefined" && createPortal(
        renderDropdownContent(),
        document.body
      )}
    </div>
  );
}
