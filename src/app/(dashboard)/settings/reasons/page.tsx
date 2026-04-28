"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Plus, Trash2, Save, List, BarChart3 } from "lucide-react";

interface ReasonUsage {
  reason: string;
  afterSalesCount: number;
  returnCount: number;
  replaceCount: number;
  total: number;
}

export default function ReasonsPage() {
  const router = useRouter();
  const [reasons, setReasons] = useState<string[]>([]);
  const [usage, setUsage] = useState<ReasonUsage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // 获取配置的原因列表
      const configRes = await fetch("/api/config");
      const configData = await configRes.json();
      if (configData.success) {
        setReasons(configData.data.afterSalesReasons || []);
      }

      // 获取各订单表中售后原因的使用情况
      const [afterSalesRes, returnRes, replaceRes] = await Promise.all([
        fetch("/api/after-sales?pageSize=1000"),
        fetch("/api/return?pageSize=1000"),
        fetch("/api/replace?pageSize=1000")
      ]);

      const afterSalesData = await afterSalesRes.json();
      const returnData = await returnRes.json();
      const replaceData = await replaceRes.json();

      // 统计各原因的使用次数
      const usageMap: Record<string, { afterSales: number; return: number; replace: number }> = {};

      // 售后订单
      (afterSalesData.data || []).forEach((item: Record<string, string>) => {
        const reason = item.afterSalesReason || item.afterSales_reason || "";
        if (reason) {
          if (!usageMap[reason]) {
            usageMap[reason] = { afterSales: 0, return: 0, replace: 0 };
          }
          usageMap[reason].afterSales++;
        }
      });

      // 退货订单
      (returnData.data || []).forEach((item: Record<string, string>) => {
        const reason = item.returnReason || item.return_reason || "";
        if (reason) {
          if (!usageMap[reason]) {
            usageMap[reason] = { afterSales: 0, return: 0, replace: 0 };
          }
          usageMap[reason].return++;
        }
      });

      // 换货订单
      (replaceData.data || []).forEach((item: Record<string, string>) => {
        const reason = item.afterSalesReason || item.afterSales_reason || "";
        if (reason) {
          if (!usageMap[reason]) {
            usageMap[reason] = { afterSales: 0, return: 0, replace: 0 };
          }
          usageMap[reason].replace++;
        }
      });

      // 转换为数组并排序
      const usageList: ReasonUsage[] = Object.entries(usageMap).map(([reason, counts]) => ({
        reason,
        afterSalesCount: counts.afterSales,
        returnCount: counts.return,
        replaceCount: counts.replace,
        total: counts.afterSales + counts.return + counts.replace
      })).sort((a, b) => b.total - a.total);

      setUsage(usageList);

    } catch (error) {
      console.error("Failed to fetch data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: {
            afterSalesReasons: reasons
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

  const addItem = () => {
    setReasons([...reasons, ""]);
  };

  const updateItem = (index: number, value: string) => {
    const newItems = [...reasons];
    newItems[index] = value;
    setReasons(newItems);
  };

  const removeItem = (index: number) => {
    setReasons(reasons.filter((_, i) => i !== index));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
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
            disabled={saving}
            className="bg-white text-blue-600 hover:bg-blue-50"
          >
            <Save className="w-4 h-4 mr-2" />
            {saving ? "保存中..." : "保存配置"}
          </Button>
        </div>
      </div>

      <div className="p-6 max-w-6xl mx-auto">
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 售后原因配置 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">售后原因列表</CardTitle>
              <p className="text-sm text-gray-500">客户申请售后的原因选项</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {reasons.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem(index, e.target.value)}
                      placeholder="售后原因"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem(index)}
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={addItem}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加原因
              </Button>
            </CardContent>
          </Card>

          {/* 使用统计 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <BarChart3 className="w-5 h-5" />
                系统已有数据统计
              </CardTitle>
              <p className="text-sm text-gray-500">当前系统中各售后原因的使用次数</p>
            </CardHeader>
            <CardContent>
              {usage.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  暂无数据
                </div>
              ) : (
                <div className="space-y-3">
                  {usage.map((item, index) => (
                    <div key={index} className="border-b border-gray-100 pb-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-gray-800">{item.reason}</span>
                        <span className="text-sm bg-blue-100 text-blue-600 px-2 py-0.5 rounded">
                          共 {item.total} 次
                        </span>
                      </div>
                      <div className="flex gap-4 text-xs text-gray-500">
                        <span>售后订单: {item.afterSalesCount}</span>
                        <span>退货订单: {item.returnCount}</span>
                        <span>换货订单: {item.replaceCount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
