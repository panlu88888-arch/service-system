"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Search, X, ChevronDown } from "lucide-react";

interface ModelOption {
  name?: string;
  value?: string;
  label?: string;
  children?: (string | { name?: string; value?: string; label?: string })[];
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
  options = [],
  placeholder = "搜索或选择型号",
  className = "",
}: ModelSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // 规范化选项格式：统一转换为 { name, children: string[] }
  const normalizedOptions = options.map((group) => {
    const groupName = group.name || group.value || group.label || "";
    const children: string[] = [];

    if (group.children && Array.isArray(group.children)) {
      group.children.forEach((child) => {
        if (typeof child === "string") {
          children.push(child);
        } else if (child && (child.name || child.value || child.label)) {
          children.push(child.name || child.value || child.label || "");
        }
      });
    }

    return { name: groupName, children };
  });

  // 展平所有子选项值
  const flatValues = normalizedOptions.flatMap((group) => group.children);

  // 过滤搜索结果
  const filteredFlat = search
    ? flatValues.filter((v) => v.toLowerCase().includes(search.toLowerCase()))
    : [];

  // 选择值
  const handleSelect = useCallback(
    (val: string) => {
      onChange(val);
      setSearch("");
      setIsOpen(false);
    },
    [onChange]
  );

  // 清除值
  const handleClear = useCallback(() => {
    onChange("");
  }, [onChange]);

  // 点击外部关闭
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearch("");
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
        <Input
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
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClear}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-gray-100 rounded"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        )}
      </div>

      {/* 下拉面板 - 不使用 Portal */}
      {isOpen && (
        <div className="absolute top-full left-0 w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-xl max-h-80 overflow-y-auto z-50">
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
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSelect(val)}
                    className="w-full px-4 py-2 text-left text-sm hover:bg-blue-50 hover:text-blue-600 transition-colors"
                  >
                    {val}
                  </button>
                ))
              )}
              {search && !flatValues.includes(search) && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSelect(search)}
                  className="w-full px-4 py-2 text-left text-sm text-blue-600 hover:bg-blue-50 border-t"
                >
                  + 使用自定义值: {search}
                </button>
              )}
            </div>
          ) : (
            // 分组模式
            <div className="py-1">
              {normalizedOptions.length === 0 ? (
                <div className="px-4 py-6 text-sm text-gray-500 text-center">
                  暂无选项，请先在系统设置中配置型号
                </div>
              ) : (
                normalizedOptions.map((group) => (
                  <div key={group.name}>
                    {group.name && (
                      <div className="px-4 py-1.5 text-xs font-medium text-gray-500 bg-gray-50 border-b border-gray-100">
                        {group.name}
                      </div>
                    )}
                    {group.children.map((child) => (
                      <button
                        key={child}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(child)}
                        className="w-full px-4 py-2 text-left text-sm hover:bg-blue-50 hover:text-blue-600 transition-colors"
                      >
                        {child}
                      </button>
                    ))}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
