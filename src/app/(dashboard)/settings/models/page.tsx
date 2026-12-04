"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect } from "react";
import { useConfig } from "@/contexts/config-context";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ArrowLeft, Plus, Trash2, Save, Package, ChevronDown, ChevronRight, ArrowUp, ArrowDown } from "lucide-react";

interface ModelItem {
  name: string;
  children: string[];
  erpCode?: string | string[];
  childErpCodes?: (string | string[])[];
}

interface ErpCode {
  erp_code: string;
  short_name: string;
  name: string;
}

function normalizeCodes(value?: string | string[]): string[] {
  return [...new Set((Array.isArray(value) ? value : value ? [value] : []).filter(Boolean))];
}

function bindings(model: ModelItem): string[][] {
  return model.children.map((_, index) => normalizeCodes(model.childErpCodes?.[index]));
}

function ErpBinding({ value, codes, disabled, onChange }: { value: string[]; codes: ErpCode[]; disabled: boolean; onChange: (value: string[]) => void }) {
  const [search, setSearch] = usePageState("settings/models/page.tsx:search", '');
  const options = [...codes, ...value.filter(code => !codes.some(item => item.erp_code === code)).map(code => ({ erp_code: code, short_name: '', name: '编码库中未找到' }))];
  const label = (code: string) => {
    const item = options.find(item => item.erp_code === code);
    return item ? `${code} — ${item.short_name || item.name}` : code;
  };
  return <Popover onOpenChange={open => { if (open) setSearch(''); }}>
    <PopoverTrigger asChild>
      <button type="button" disabled={disabled} aria-label="绑定ERP编码（可多选）" title={value.map(label).join('\n')} className="flex min-h-10 w-64 shrink-0 items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-3 py-2 text-left text-sm disabled:opacity-60">
        <span className="min-w-0 flex-1">
          {value.length ? value.map(code => <span key={code} className="block truncate">{label(code)}</span>) : '未绑定 ERP 编码'}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-gray-500" />
      </button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-80 space-y-2 bg-white p-3">
      <Input aria-label="搜索ERP编码" placeholder="搜索编码、简称或名称" value={search} onChange={event => setSearch(event.target.value)} />
      <div className="max-h-64 overflow-y-auto">
        {options.filter(item => `${item.erp_code} ${item.short_name} ${item.name}`.toLowerCase().includes(search.trim().toLowerCase())).map(item => <label key={item.erp_code} className="flex cursor-pointer items-start gap-2 rounded px-2 py-2 text-sm hover:bg-gray-100">
          <input type="checkbox" className="mt-1" checked={value.includes(item.erp_code)} onChange={event => onChange(event.target.checked ? [...value, item.erp_code] : value.filter(code => code !== item.erp_code))} />
          <span>{label(item.erp_code)}</span>
        </label>)}
      </div>
      <div className="flex items-center justify-between border-t pt-2 text-xs text-gray-500">
        <span>已选 {value.length} 个编码</span>
        <Button type="button" variant="ghost" size="sm" onClick={() => onChange([])} disabled={!value.length}>清空</Button>
      </div>
    </PopoverContent>
  </Popover>;
}

export default function ModelsPage() {
  const router = useRouter();
  const [models, setModels] = useState<ModelItem[]>([]);
  const { refresh: refreshConfig } = useConfig();
  const [erpCodes, setErpCodes] = useState<ErpCode[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [expandedItems, setExpandedItems] = usePageState<Set<number>>("settings/models/page.tsx:expandedItems", new Set([0]));
  const [userRole, setUserRole] = useState<string>("");
  const isAdmin = userRole === "admin";

  useEffect(() => {
    fetchData();
    // 获取用户角色
    const userData = localStorage.getItem("user");
    if (userData) {
      try {
        const user = JSON.parse(userData);
        setUserRole(user.role?.name || user.role?.role || "");
      } catch (e) {
        console.error("Failed to parse user data:", e);
      }
    }
  }, []);

  const fetchData = async () => {
    try {
      const [configRes, erpRes] = await Promise.all([fetch("/api/config?strict=1", { cache: 'no-store' }), fetch("/api/erp-codes", { cache: 'no-store' })]);
      const [configData, erpData] = await Promise.all([configRes.json(), erpRes.json()]);
      if (!configRes.ok || !erpRes.ok || !Array.isArray(configData.data?.models) || !Array.isArray(erpData.data)) throw new Error('配置或 ERP 编码加载失败');
      setErpCodes(erpData.data);
      if (configRes.ok && configData.data?.models) {
        // 兼容旧数据格式
        const rawModels = configData.data.models;
        if (rawModels.length > 0 && typeof rawModels[0] === 'string') {
          // 旧格式：直接是字符串数组，转为新格式
          const newModels: ModelItem[] = (rawModels as string[]).map(name => ({ name, children: [] }));
          setModels(newModels.length > 0 ? newModels : [{ name: "", children: [] }]);
        } else {
          setModels(rawModels as ModelItem[]);
        }
      } else {
        setModels([{ name: "", children: [] }]);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
      setLoadFailed(true);
      setMessage({ type: 'error', text: '产品型号或 ERP 编码加载失败，请刷新页面后重试。' });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // 过滤掉空名称的项
      const filteredModels = models.filter(m => m.name.trim() !== "").map(model => ({ ...model, childErpCodes: bindings(model) }));
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: {
            models: filteredModels
          }
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setMessage({ type: "success", text: "配置保存成功！" });
        refreshConfig();

      } else {
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "保存失败，请重试" });
    } finally {
      setSaving(false);
    }
  };

  // 添加新型号（主分类）
  const addModel = () => {
    const newIndex = models.length;
    setModels([...models, { name: "", children: [] }]);
    setExpandedItems(new Set([...expandedItems, newIndex]));
  };

  // 更新型号名称
  const updateModelName = (index: number, value: string) => {
    const newItems = [...models];
    newItems[index].name = value;
    setModels(newItems);
  };

  // 删除型号（包含所有子选项）
  const removeModel = (index: number) => {
    setModels(models.filter((_, i) => i !== index));
  };

  // 展开/折叠
  const toggleExpand = (index: number) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedItems(newExpanded);
  };

  // 添加子选项（如颜色）
  const addChild = (parentIndex: number) => {
    const newItems = [...models];
    const model = newItems[parentIndex];
    const codes = bindings(model);
    model.children = [...model.children, ''];
    model.childErpCodes = [...codes, []];
    setModels(newItems);
    // 自动展开父级
    setExpandedItems(new Set([...expandedItems, parentIndex]));
  };

  // 更新子选项
  const updateChild = (parentIndex: number, childIndex: number, value: string) => {
    const newItems = [...models];
    newItems[parentIndex].children[childIndex] = value;
    setModels(newItems);
  };

  // 删除子选项
  const removeChild = (parentIndex: number, childIndex: number) => {
    const newItems = [...models];
    const model = newItems[parentIndex];
    model.childErpCodes = bindings(model).filter((_, i) => i !== childIndex);
    model.children = model.children.filter((_, i) => i !== childIndex);
    setModels(newItems);
  };

  // 移动主分类（上移/下移）
  const moveModel = (index: number, direction: "up" | "down") => {
    const newItems = [...models];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newItems.length) return;
    [newItems[index], newItems[targetIndex]] = [newItems[targetIndex], newItems[index]];
    setModels(newItems);
  };

  // 移动子选项（上移/下移）
  const moveChild = (parentIndex: number, childIndex: number, direction: "up" | "down") => {
    const newItems = [...models];
    const children = [...newItems[parentIndex].children];
    const targetIndex = direction === "up" ? childIndex - 1 : childIndex + 1;
    if (targetIndex < 0 || targetIndex >= children.length) return;
    const codes = bindings(newItems[parentIndex]);
    [children[childIndex], children[targetIndex]] = [children[targetIndex], children[childIndex]];
    [codes[childIndex], codes[targetIndex]] = [codes[targetIndex], codes[childIndex]];
    newItems[parentIndex].children = children;
    newItems[parentIndex].childErpCodes = codes;
    setModels(newItems);
  };

  const updateErp = (parentIndex: number, childIndex: number | null, value: string[]) => {
    setModels(previous => previous.map((model, index) => {
      if (index !== parentIndex) return model;
      if (childIndex === null) return { ...model, erpCode: value };
      const codes = bindings(model);
      codes[childIndex] = value;
      return { ...model, childErpCodes: codes };
    }));
  };

  if (loading) {
    return (
      <div className="h-full bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50">
      {/* Header */}
      <div className="bg-blue-600 text-white px-5 py-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/settings")}
              className="text-white hover:bg-white/20"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <Package className="w-6 h-6" />
            <h1 className="text-lg font-medium">产品型号</h1>
          </div>
          <Button
            onClick={handleSave}
            disabled={saving || loadFailed || !isAdmin}
            className="bg-white text-blue-600 hover:bg-blue-50"
          >
            <Save className="w-4 h-4 mr-2" />
            {saving ? "保存中..." : "保存配置"}
          </Button>
        </div>
      </div>

      <div className="p-6 max-w-5xl mx-auto">
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {message.text}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">产品型号列表</CardTitle>
            <p className="text-sm text-gray-500">支持多级分类，每个具体型号可从 ERP 编码库选择一个或多个编码</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {models.map((model, modelIndex) => (
                <div key={modelIndex} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  {/* 型号行（主分类） */}
                  <div className="flex items-center gap-2 mb-2">
                    {/* 排序按钮 */}
                    <div className="flex flex-col gap-0.5">
                      <button
                        onClick={() => moveModel(modelIndex, "up")}
                        disabled={modelIndex === 0 || !isAdmin}
                        className="p-1 hover:bg-gray-200 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="上移"
                      >
                        <ArrowUp className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                      <button
                        onClick={() => moveModel(modelIndex, "down")}
                        disabled={modelIndex === models.length - 1 || !isAdmin}
                        className="p-1 hover:bg-gray-200 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                        title="下移"
                      >
                        <ArrowDown className="w-3.5 h-3.5 text-gray-500" />
                      </button>
                    </div>
                    <button
                      onClick={() => toggleExpand(modelIndex)}
                      className="p-1 hover:bg-gray-200 rounded transition-colors"
                    >
                      {expandedItems.has(modelIndex) ? (
                        <ChevronDown className="w-4 h-4 text-gray-500" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-500" />
                      )}
                    </button>
                    <Input
                      value={model.name}
                      onChange={(e) => updateModelName(modelIndex, e.target.value)}
                      placeholder="型号名称，如：单键盘、双键盘"
                      className="flex-1"
                    />
                    {model.children.length === 0 && <ErpBinding value={normalizeCodes(model.erpCode)} codes={erpCodes} disabled={!isAdmin || loadFailed} onChange={value => updateErp(modelIndex, null, value)} />}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => addChild(modelIndex)}
                      disabled={!isAdmin}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      title="添加子选项"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeModel(modelIndex)}
                      disabled={!isAdmin}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      title="删除型号"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* 子选项（如颜色） */}
                  {expandedItems.has(modelIndex) && model.children.length > 0 && (
                    <div className="ml-6 mt-3 space-y-2 border-l-2 border-blue-200 pl-4">
                      {model.children.map((child, childIndex) => (
                        <div key={childIndex} className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-300"></div>
                          {/* 子选项排序按钮 */}
                          <div className="flex flex-col gap-0.5">
                            <button
                              onClick={() => moveChild(modelIndex, childIndex, "up")}
                              disabled={childIndex === 0 || !isAdmin}
                              className="p-0.5 hover:bg-gray-200 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              title="上移"
                            >
                              <ArrowUp className="w-3 h-3 text-gray-500" />
                            </button>
                            <button
                              onClick={() => moveChild(modelIndex, childIndex, "down")}
                              disabled={childIndex === model.children.length - 1 || !isAdmin}
                              className="p-0.5 hover:bg-gray-200 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                              title="下移"
                            >
                              <ArrowDown className="w-3 h-3 text-gray-500" />
                            </button>
                          </div>
                          <Input
                            value={child}
                            onChange={(e) => updateChild(modelIndex, childIndex, e.target.value)}
                            placeholder="子选项，如：黑色、白色"
                            className="flex-1"
                          />
                          <ErpBinding value={normalizeCodes(model.childErpCodes?.[childIndex])} codes={erpCodes} disabled={!isAdmin || loadFailed} onChange={value => updateErp(modelIndex, childIndex, value)} />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeChild(modelIndex, childIndex)}
                            disabled={!isAdmin}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 添加子选项提示 */}
                  {expandedItems.has(modelIndex) && model.children.length === 0 && (
                    <div className="ml-6 mt-2">
                      <button
                        onClick={() => addChild(modelIndex)}
                        disabled={!isAdmin}
                        className="text-sm text-gray-400 hover:text-blue-600 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3 h-3" />
                        添加子选项（如颜色）
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={addModel}
              disabled={!isAdmin}
              className="mt-4"
            >
              <Plus className="w-4 h-4 mr-1" /> 添加型号
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
