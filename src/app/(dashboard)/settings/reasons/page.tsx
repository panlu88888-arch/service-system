"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Plus, Trash2, Save, List, ChevronDown, ChevronRight } from "lucide-react";

interface ReasonItem {
  name: string;
  children: string[];
}

export default function ReasonsPage() {
  const router = useRouter();
  const [reasons, setReasons] = useState<ReasonItem[]>([]);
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
      if (configRes.ok && configData.data?.afterSalesReasons) {
        // 兼容旧数据格式
        const rawReasons = configData.data.afterSalesReasons;
        if (rawReasons.length > 0 && typeof rawReasons[0] === 'string') {
          // 旧格式：直接是字符串数组，转为新格式
          const newReasons: ReasonItem[] = (rawReasons as string[]).map(name => ({ name, children: [] }));
          setReasons(newReasons.length > 0 ? newReasons : [{ name: "", children: [] }]);
        } else {
          setReasons(rawReasons as ReasonItem[]);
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

  // 添加新售后原因（主分类）
  const addReason = () => {
    const newIndex = reasons.length;
    setReasons([...reasons, { name: "", children: [] }]);
    setExpandedItems(new Set([...expandedItems, newIndex]));
  };

  // 更新售后原因名称
  const updateReasonName = (index: number, value: string) => {
    const newItems = [...reasons];
    newItems[index].name = value;
    setReasons(newItems);
  };

  // 删除售后原因（包含所有子选项）
  const removeReason = (index: number) => {
    setReasons(reasons.filter((_, i) => i !== index));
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

  // 添加子选项
  const addChild = (parentIndex: number) => {
    const newItems = [...reasons];
    newItems[parentIndex].children.push("");
    setReasons(newItems);
    // 自动展开父级
    setExpandedItems(new Set([...expandedItems, parentIndex]));
  };

  // 更新子选项
  const updateChild = (parentIndex: number, childIndex: number, value: string) => {
    const newItems = [...reasons];
    newItems[parentIndex].children[childIndex] = value;
    setReasons(newItems);
  };

  // 删除子选项
  const removeChild = (parentIndex: number, childIndex: number) => {
    const newItems = [...reasons];
    newItems[parentIndex].children = newItems[parentIndex].children.filter((_, i) => i !== childIndex);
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
            <h1 className="text-lg font-medium">售后原因管理</h1>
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
            <p className="text-sm text-gray-500">支持多级分类，如：质量问题 &gt; 损坏、功能异常</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {reasons.map((reason, reasonIndex) => (
                <div key={reasonIndex} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  {/* 售后原因行（主分类） */}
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
                      placeholder="售后原因，如：质量问题、七天无理由"
                      className="flex-1"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => addChild(reasonIndex)}
                      disabled={!isAdmin}
                      className="text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                      title="添加子选项"
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeReason(reasonIndex)}
                      disabled={!isAdmin}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      title="删除原因"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  {/* 子选项 */}
                  {expandedItems.has(reasonIndex) && reason.children.length > 0 && (
                    <div className="ml-6 mt-3 space-y-2 border-l-2 border-blue-200 pl-4">
                      {reason.children.map((child, childIndex) => (
                        <div key={childIndex} className="flex items-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-300"></div>
                          <Input
                            value={child}
                            onChange={(e) => updateChild(reasonIndex, childIndex, e.target.value)}
                            placeholder="子选项，如：损坏、褪色"
                            className="flex-1"
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeChild(reasonIndex, childIndex)}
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
                  {expandedItems.has(reasonIndex) && reason.children.length === 0 && (
                    <div className="ml-6 mt-2">
                      <button
                        onClick={() => addChild(reasonIndex)}
                        disabled={!isAdmin}
                        className="text-sm text-gray-400 hover:text-blue-600 flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        添加子选项（如具体原因）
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
