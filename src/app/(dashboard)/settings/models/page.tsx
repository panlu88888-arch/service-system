"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Plus, Trash2, Save, Package, ChevronDown, ChevronRight, ArrowUp, ArrowDown } from "lucide-react";

interface ModelItem {
  name: string;
  children: string[];
}

export default function ModelsPage() {
  const router = useRouter();
  const [models, setModels] = useState<ModelItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set([0]));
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
      const configRes = await fetch("/api/config");
      const configData = await configRes.json();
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
      setModels([{ name: "", children: [] }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // 过滤掉空名称的项
      const filteredModels = models.filter(m => m.name.trim() !== "");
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
      if (data.success) {
        setMessage({ type: "success", text: "配置保存成功！" });
        setTimeout(() => window.location.reload(), 1000);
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
    newItems[parentIndex].children.push("");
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
    newItems[parentIndex].children = newItems[parentIndex].children.filter((_, i) => i !== childIndex);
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
    [children[childIndex], children[targetIndex]] = [children[targetIndex], children[childIndex]];
    newItems[parentIndex].children = children;
    setModels(newItems);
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
            disabled={saving || !isAdmin}
            className="bg-white text-blue-600 hover:bg-blue-50"
          >
            <Save className="w-4 h-4 mr-2" />
            {saving ? "保存中..." : "保存配置"}
          </Button>
        </div>
      </div>

      <div className="p-6 max-w-3xl mx-auto">
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {message.text}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">产品型号列表</CardTitle>
            <p className="text-sm text-gray-500">支持多级分类，如：单键盘 &gt; 黑色、白色</p>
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
