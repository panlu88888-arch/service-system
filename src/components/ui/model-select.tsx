"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Input } from "@/components/ui/input";
import { Search, X, ChevronRight, ChevronDown } from "lucide-react";

interface ModelOption {
  label: string;
  value: string;
  children?: ModelOption[];
}

// 支持 API 返回的 {name, children: string[]} 格式或 {value, children: ModelOption[]} 格式
function normalizeOptions(opts: any[]): ModelOption[] {
  if (!opts || !Array.isArray(opts)) return [];
  return opts.map(opt => {
    // 兼容两种格式
    const value = opt.value || opt.name || '';
    const label = opt.label || value;
    let children = opt.children;
    
    // 如果 children 是字符串数组，转换为 ModelOption 数组
    if (Array.isArray(children) && children.length > 0 && typeof children[0] === 'string') {
      children = children.map((c: string) => ({ value: c, label: c }));
    }
    
    return { value, label, children };
  });
}

interface ModelSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ModelOption[];
  placeholder?: string;
  className?: string;
}

// 支持二级分类的型号选择器 - 与副品选择器一致的排版
export function ModelSelect({ 
  value, 
  onChange, 
  options, 
  placeholder = "搜索或选择...",
  className = ""
}: ModelSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // 标准化 options 格式
  const normalizedOptions = normalizeOptions(options);

  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      // 检查点击是否在容器或下拉面板内
      const target = e.target as Node;
      if (containerRef.current && containerRef.current.contains(target)) {
        return; // 点击在容器内，不关闭
      }
      // 检查是否点击了下拉面板（Portal 渲染到 body 下）
      const dropdownPanel = document.querySelector('[data-model-select-dropdown]');
      if (dropdownPanel && dropdownPanel.contains(target)) {
        return; // 点击在下拉面板内，不关闭
      }
      setIsOpen(false);
      setSearch("");
      setExpandedGroup(null);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 展平所有选项用于搜索
  const flattenOptions = (opts: ModelOption[]): string[] => {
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

  const flatValues = flattenOptions(normalizedOptions);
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

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && search.trim()) {
      e.preventDefault();
      handleSelect(search.trim());
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setSearch("");
      setExpandedGroup(null);
    }
  };

  // 计算下拉面板位置
  const getDropdownStyle = (): React.CSSProperties => {
    if (typeof window === 'undefined' || !containerRef.current) {
      return { position: 'fixed', top: 0, left: 0, width: '100%', zIndex: 9999 };
    }
    const rect = containerRef.current.getBoundingClientRect();
    return {
      position: 'fixed' as const,
      top: rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      zIndex: 9999,
    };
  };

  // 下拉面板内容
  const dropdownContent = isOpen && (
    <div 
      className="bg-white border border-gray-200 rounded-lg shadow-xl max-h-80 overflow-y-auto"
      style={getDropdownStyle()}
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
              <div key={group.value} className={`px-3 py-1 ${groupIndex > 0 ? 'border-t border-gray-100' : ''}`}>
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
                {expandedGroup === group.value && group.children && (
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
            onKeyDown={handleKeyDown}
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

      {typeof window !== 'undefined' && isOpen && createPortal(
        <div key={`dropdown-${normalizedOptions.length}`} data-model-select-dropdown="true">{dropdownContent}</div>, 
        document.body
      )}
    </div>
  );
}
