"use client";

import { usePageState } from '@/hooks/use-page-state';
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Plus, Trash2, Save, List, ChevronDown, ChevronRight } from "lucide-react";

// 三级分类结构
interface ReasonChild {
  name: string;
  children: string[]; // 三级类目
}

interface ReasonItem {
  name: string;
  children: ReasonChild[];
}

export default function ReasonsPage() {
  const router = useRouter();
  const [reasons, setReasons] = useState<ReasonItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [expandedItems, setExpandedItems] = usePageState<Set<number>>("settings/reasons/page.tsx:expandedItems", new Set([0]));
  const [expandedChildren, setExpandedChildren] = usePageState<Set<string>>("settings/reasons/page.tsx:expandedChildren", new Set()); // "parentIndex-childIndex"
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
      if (configRes.ok && configData.data?.afterSalesReasons) {
        const rawReasons = configData.data.afterSalesReasons;
        
        // 兼容旧数据格式
        if (rawReasons.length > 0) {
          // 检查是否是旧格式（children 是字符串数组）
          if (rawReasons[0].children && rawReasons[0].children.length > 0 && typeof rawReasons[0].children[0] === 'string') {
            // 旧格式：children 是字符串数组，转为新格式
            const convertedReasons: ReasonItem[] = rawReasons.map((item: { name: string; children: string[] }) => ({
              name: item.name,
              children: item.children.map(child => ({ name: child, children: [] }))
            }));
            setReasons(convertedReasons.length > 0 ? convertedReasons : [{ name: "", children: [] }]);
          } else if (rawReasons[0].children && typeof rawReasons[0].children[0] === 'object') {
            // 新格式：children 已经是对象数组
            setReasons(rawReasons as ReasonItem[]);
          } else {
            // 无 children 或 children 为空
            setReasons(rawReasons as ReasonItem[]);
          }
        } else {
          setReasons([{ name: "", children: [] }]);
        }
      } else {
        setReasons([{ name: "", children: [] }]);
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
      setReasons([{ name: "", children: [] }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // 过滤掉空名称的项
      const filteredReasons = reasons.filter(r => r.name.trim() !== "");
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: {
            afterSalesReasons: filteredReasons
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

  // 添加新售后原因（一级分类）
  const addReason = () => {
    const newIndex = reasons.length;
    setReasons([...reasons, { name: "", children: [] }]);
    setExpandedItems(new Set([...expandedItems, newIndex]));
  };

  // 更新一级分类名称
  const updateReasonName = (index: number, value: string) => {
    const newItems = [...reasons];
    newItems[index].name = value;
    setReasons(newItems);
  };

  // 删除一级分类
  const removeReason = (index: number) => {
    setReasons(reasons.filter((_, i) => i !== index));
  };

  // 展开/折叠一级分类
  const toggleExpand = (index: number) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedItems(newExpanded);
  };

  // 添加二级分类
  const addChild = (parentIndex: number) => {
    const newItems = [...reasons];
    if (!newItems[parentIndex].children) {
      newItems[parentIndex].children = [];
    }
    newItems[parentIndex].children.push({ name: "", children: [] });
    setReasons(newItems);
    // 自动展开父级
    setExpandedItems(new Set([...expandedItems, parentIndex]));
  };

  // 更新二级分类名称
  const updateChildName = (parentIndex: number, childIndex: number, value: string) => {
    const newItems = [...reasons];
    newItems[parentIndex].children[childIndex].name = value;
    setReasons(newItems);
  };

  // 删除二级分类
  const removeChild = (parentIndex: number, childIndex: number) => {
    const newItems = [...reasons];
    newItems[parentIndex].children = newItems[parentIndex].children.filter((_, i) => i !== childIndex);
    setReasons(newItems);
  };

  // 展开/折叠二级分类
  const toggleChildExpand = (parentIndex: number, childIndex: number) => {
    const key = `${parentIndex}-${childIndex}`;
    const newExpanded = new Set(expandedChildren);
    if (newExpanded.has(key)) {
      newExpanded.delete(key);
    } else {
      newExpanded.add(key);
    }
    setExpandedChildren(newExpanded);
  };

  // 添加三级分类
  const addSubChild = (parentIndex: number, childIndex: number) => {
    const newItems = [...reasons];
    if (!newItems[parentIndex].children[childIndex].children) {
      newItems[parentIndex].children[childIndex].children = [];
    }
    newItems[parentIndex].children[childIndex].children.push("");
    setReasons(newItems);
    // 自动展开二级分类
    setExpandedChildren(new Set([...expandedChildren, `${parentIndex}-${childIndex}`]));
    // 确保一级分类也展开
    setExpandedItems(new Set([...expandedItems, parentIndex]));
  };

  // 更新三级分类名称
  const updateSubChildName = (parentIndex: number, childIndex: number, subChildIndex: number, value: string) => {
    const newItems = [...reasons];
    newItems[parentIndex].children[childIndex].children[subChildIndex] = value;
    setReasons(newItems);
  };

  // 删除三级分类
  const removeSubChild = (parentIndex: number, childIndex: number, subChildIndex: number) => {
    const newItems = [...reasons];
    newItems[parentIndex].children[childIndex].children = 
      newItems[parentIndex].children[childIndex].children.filter((_, i) => i !== subChildIndex);
    setReasons(newItems);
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
            <List className="w-6 h-6" />
            <h1 className="text-lg font-medium">售后原因</h1>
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
            <CardTitle className="text-base font-medium">售后原因列表</CardTitle>
            <p className="text-sm text-gray-500">支持三级分类：一级分类 → 二级分类 → 三级分类</p>
            <p className="text-xs text-gray-400 mt-1">选择三级分类时，售后原因显示为"二级分类-三级分类"</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {reasons.map((reason, reasonIndex) => (
                <div key={reasonIndex} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  {/* 一级分类 */}
                  <div className="flex items-center gap-2 mb-2">
                    <button
                      onClick={() => toggleExpand(reasonIndex)}
                      className="p-1 hover:bg-gray-200 rounded transition-colors"
                    >
                      {expandedItems.has(reasonIndex) ? (
                        <ChevronDown className="w-4 h-4 text-gray-500" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-gray-500" />
                      )}
                    </button>
                    <Input
                      value={reason.name}
                      onChange={(e) => updateReasonName(reasonIndex, e.target.value)}
                      placeholder="一级分类，如：质量问题、七天无理由"
                      className="flex-1 font-medium"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => addChild(reasonIndex)}
                      disabled={!isAdmin}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      title="添加二级分类"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeReason(reasonIndex)}
                      disabled={!isAdmin}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      title="删除"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* 二级分类 */}
                  {expandedItems.has(reasonIndex) && reason.children && reason.children.length > 0 && (
                    <div className="ml-6 mt-3 space-y-2 border-l-2 border-blue-200 pl-4">
                      {reason.children.map((child, childIndex) => (
                        <div key={childIndex} className="bg-white rounded border border-gray-100 p-2">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => toggleChildExpand(reasonIndex, childIndex)}
                              className="p-1 hover:bg-gray-100 rounded transition-colors"
                            >
                              {expandedChildren.has(`${reasonIndex}-${childIndex}`) ? (
                                <ChevronDown className="w-3 h-3 text-gray-400" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-gray-400" />
                              )}
                            </button>
                            <div className="w-2 h-2 rounded-full bg-blue-400"></div>
                            <Input
                              value={child.name}
                              onChange={(e) => updateChildName(reasonIndex, childIndex, e.target.value)}
                              placeholder="二级分类，如：损坏、无法使用"
                              className="flex-1 text-sm"
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => addSubChild(reasonIndex, childIndex)}
                              disabled={!isAdmin}
                              className="text-green-600 hover:text-green-700 hover:bg-green-50 h-6 px-2"
                              title="添加三级分类"
                            >
                              <Plus className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => removeChild(reasonIndex, childIndex)}
                              disabled={!isAdmin}
                              className="text-red-400 hover:text-red-600 hover:bg-red-50 h-6 px-2"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>

                          {/* 三级分类 */}
                          {expandedChildren.has(`${reasonIndex}-${childIndex}`) && child.children && child.children.length > 0 && (
                            <div className="ml-8 mt-2 space-y-1 border-l border-green-200 pl-3">
                              {child.children.map((subChild, subChildIndex) => (
                                <div key={subChildIndex} className="flex items-center gap-2">
                                  <div className="w-1.5 h-1.5 rounded-full bg-green-400"></div>
                                  <Input
                                    value={subChild}
                                    onChange={(e) => updateSubChildName(reasonIndex, childIndex, subChildIndex, e.target.value)}
                                    placeholder="三级分类"
                                    className="flex-1 text-xs h-7"
                                  />
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => removeSubChild(reasonIndex, childIndex, subChildIndex)}
                                    disabled={!isAdmin}
                                    className="text-red-400 hover:text-red-600 h-6 px-1"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 添加三级分类提示 */}
                          {expandedChildren.has(`${reasonIndex}-${childIndex}`) && (!child.children || child.children.length === 0) && (
                            <div className="ml-8 mt-2">
                              <button
                                onClick={() => addSubChild(reasonIndex, childIndex)}
                                disabled={!isAdmin}
                                className="text-xs text-gray-400 hover:text-green-600 flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                添加三级分类
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 添加二级分类提示 */}
                  {expandedItems.has(reasonIndex) && (!reason.children || reason.children.length === 0) && (
                    <div className="ml-6 mt-2">
                      <button
                        onClick={() => addChild(reasonIndex)}
                        disabled={!isAdmin}
                        className="text-sm text-gray-400 hover:text-blue-600 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        添加二级分类
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={addReason}
              disabled={!isAdmin}
              className="mt-4"
            >
              <Plus className="w-4 h-4 mr-1" /> 添加售后原因
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
