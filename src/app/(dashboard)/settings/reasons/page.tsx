"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Plus, Trash2, Save, ChevronDown, ChevronRight } from "lucide-react";

// 产品类型（固定）
const PRODUCT_TYPES = ["键盘", "音箱", "鼓棒", "麦克风", "其他"];

// 售后原因数据结构：产品类型 -> 售后原因列表
interface ReasonConfig {
  [key: string]: string[];
}

export default function ReasonsPage() {
  const router = useRouter();
  const [reasons, setReasons] = useState<ReasonConfig>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [expandedTypes, setExpandedTypes] = useState<Set<string>>(new Set());
  const [userRole, setUserRole] = useState<string>("");
  const isAdmin = userRole === "admin";

  useEffect(() => {
    fetchData();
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
        
        // 初始化所有产品类型
        const newReasons: ReasonConfig = {};
        PRODUCT_TYPES.forEach(type => {
          newReasons[type] = [];
        });
        
        // 兼容旧格式和嵌套格式
        if (Array.isArray(rawReasons)) {
          rawReasons.forEach((item: { name: string; children?: string[] | { name: string; children?: string[] }[] }) => {
            // 检查是否是产品类型
            if (PRODUCT_TYPES.includes(item.name)) {
              // 嵌套格式：{ name: "键盘", children: [...] }
              if (item.children && Array.isArray(item.children)) {
                if (item.children.length > 0 && typeof item.children[0] === 'string') {
                  // 旧格式：children 是 string[]
                  newReasons[item.name] = item.children as string[];
                } else if (item.children.length > 0 && typeof item.children[0] === 'object') {
                  // 嵌套格式：children 是 { name: string, children: string[] }[]
                  const nestedChildren = item.children as { name: string; children?: string[] }[];
                  newReasons[item.name] = nestedChildren.map(c => c.name);
                }
              }
            }
          });
        }
        
        setReasons(newReasons);
        // 默认展开所有产品类型
        setExpandedTypes(new Set(PRODUCT_TYPES));
      } else {
        // 初始化空数据
        const emptyReasons: ReasonConfig = {};
        PRODUCT_TYPES.forEach(type => {
          emptyReasons[type] = [];
        });
        setReasons(emptyReasons);
        setExpandedTypes(new Set(PRODUCT_TYPES));
      }
    } catch (error) {
      console.error("Failed to fetch data:", error);
      const emptyReasons: ReasonConfig = {};
      PRODUCT_TYPES.forEach(type => {
        emptyReasons[type] = [];
      });
      setReasons(emptyReasons);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      // 转换为后端存储格式
      const formattedReasons = PRODUCT_TYPES.map(type => ({
        name: type,
        children: reasons[type] || []
      }));
      
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ afterSalesReasons: formattedReasons }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ type: "success", text: "保存成功！" });
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: "error", text: data.error || "保存失败" });
      }
    } catch {
      setMessage({ type: "error", text: "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const toggleExpand = (type: string) => {
    const newExpanded = new Set(expandedTypes);
    if (newExpanded.has(type)) {
      newExpanded.delete(type);
    } else {
      newExpanded.add(type);
    }
    setExpandedTypes(newExpanded);
  };

  const addReason = (type: string) => {
    setReasons(prev => ({
      ...prev,
      [type]: [...(prev[type] || []), ""]
    }));
  };

  const updateReason = (type: string, index: number, value: string) => {
    setReasons(prev => ({
      ...prev,
      [type]: prev[type].map((r, i) => i === index ? value : r)
    }));
  };

  const removeReason = (type: string, index: number) => {
    setReasons(prev => ({
      ...prev,
      [type]: prev[type].filter((_, i) => i !== index)
    }));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-lg">加载中...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={() => router.push("/settings")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          返回
        </Button>
        <h1 className="text-2xl font-bold">售后原因配置</h1>
      </div>

      {message && (
        <div className={`mb-4 p-3 rounded ${message.type === "success" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
          {message.text}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>售后原因列表</span>
            {isAdmin && (
              <Button onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? "保存中..." : "保存配置"}
              </Button>
            )}
          </CardTitle>
          <p className="text-sm text-gray-500 mt-2">
            配置各产品类型的售后原因，选择时会显示为"产品类型-售后原因"格式
          </p>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {PRODUCT_TYPES.map(type => (
              <div key={type} className="border rounded-lg">
                {/* 产品类型标题 */}
                <div
                  className="flex items-center justify-between p-3 bg-gray-50 cursor-pointer hover:bg-gray-100"
                  onClick={() => toggleExpand(type)}
                >
                  <div className="flex items-center gap-2">
                    {expandedTypes.has(type) ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                    <span className="font-medium">{type}</span>
                    <span className="text-sm text-gray-500">
                      ({reasons[type]?.length || 0} 个原因)
                    </span>
                  </div>
                  {isAdmin && expandedTypes.has(type) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        addReason(type);
                      }}
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      添加
                    </Button>
                  )}
                </div>
                
                {/* 售后原因列表 */}
                {expandedTypes.has(type) && (
                  <div className="p-3 border-t">
                    {reasons[type]?.length === 0 ? (
                      <p className="text-gray-400 text-sm">暂无售后原因，点击"添加"按钮添加</p>
                    ) : (
                      <div className="space-y-2">
                        {reasons[type]?.map((reason, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />
                            <Input
                              value={reason}
                              onChange={(e) => updateReason(type, index, e.target.value)}
                              placeholder="输入售后原因"
                              className="flex-1"
                              disabled={!isAdmin}
                            />
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => removeReason(type, index)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          
          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-700">
              <strong>说明：</strong>选择售后原因时，会先选择产品类型（键盘、音箱、鼓棒、麦克风、其他），
              然后选择具体的售后原因，最终显示格式为"产品类型-售后原因"。
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
