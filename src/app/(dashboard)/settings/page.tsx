"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Save, Settings, ChevronRight } from "lucide-react";
import { readPlatformMappings, type PlatformMapping } from "@/lib/platform-mappings";

interface ModelItem {
  name: string;
  children: string[];
}

interface ReasonItem {
  name: string;
  children: string[];
}

interface ConfigData {
  platforms: string[];
  platformMappings: PlatformMapping[];
  afterSalesTypes: string[];
  defectives: ModelItem[];
  models: ModelItem[];
  afterSalesReasons: ReasonItem[];
}

export default function SettingsPage() {
  const [config, setConfig] = useState<ConfigData>({
    platforms: [],
    platformMappings: [],
    afterSalesTypes: [],
    defectives: [],
    models: [],
    afterSalesReasons: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [userRole, setUserRole] = useState<string>("");
  const isAdmin = userRole === "admin";

  useEffect(() => {
    fetchConfig();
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

  const fetchConfig = async () => {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.success) {
        setConfig({
          platforms: data.data.platforms || [],
          platformMappings: readPlatformMappings(data.data.platformMappings, data.data.platforms || []),
          afterSalesTypes: data.data.afterSalesTypes || [],
          defectives: data.data.defectives || [],
          models: data.data.models || [],
          afterSalesReasons: data.data.afterSalesReasons || [],
        });
      }
    } catch (error) {
      console.error("Failed to fetch config:", error);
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
        body: JSON.stringify({ config })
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

  const addItem = (key: keyof Pick<ConfigData, "platforms" | "afterSalesTypes" | "defectives">) => {
    setConfig({
      ...config,
      [key]: [...config[key], ""]
    });
  };

  const updateItem = (key: keyof Pick<ConfigData, "platforms" | "afterSalesTypes" | "defectives">, index: number, value: string) => {
    const newItems = [...config[key]];
    newItems[index] = value;
    setConfig({ ...config, [key]: newItems });
  };

  const removeItem = (key: keyof Pick<ConfigData, "platforms" | "afterSalesTypes" | "defectives">, index: number) => {
    setConfig({
      ...config,
      [key]: config[key].filter((_, i) => i !== index)
    });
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
            <Settings className="w-6 h-6" />
            <h1 className="text-lg font-medium">系统配置</h1>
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

      <div className="p-6 max-w-6xl mx-auto">
        {message && (
          <div className={`mb-4 p-4 rounded-lg ${message.type === "success" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
            {message.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 平台 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">平台</CardTitle>
              <p className="text-sm text-gray-500">售后、退货、换货订单中的平台选项</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="grid grid-cols-[1fr_1fr_36px] gap-2 text-sm font-medium text-gray-600"><span>店铺名称</span><span>平台简称</span><span /></div>
                {config.platformMappings.map((item, index) => (
                  <div key={index} className="grid grid-cols-[1fr_1fr_36px] items-center gap-2">
                    <Input value={item.shopName} placeholder="旺店通店铺名称" disabled={!isAdmin} onChange={event => setConfig(previous => ({ ...previous, platformMappings: previous.platformMappings.map((row, i) => i === index ? { ...row, shopName: event.target.value } : row) }))}/>
                    <Input value={item.shortName} placeholder="平台简称" disabled={!isAdmin} onChange={event => setConfig(previous => ({ ...previous, platformMappings: previous.platformMappings.map((row, i) => i === index ? { ...row, shortName: event.target.value } : row) }))}/>
                    <Button variant="ghost" size="sm" aria-label="删除平台" disabled={!isAdmin} className="text-red-500" onClick={() => setConfig(previous => ({ ...previous, platformMappings: previous.platformMappings.filter((_, i) => i !== index) }))}><Trash2 className="w-4 h-4"/></Button>
                  </div>
                ))}
              </div>
              <Button variant="outline" size="sm" disabled={!isAdmin} className="mt-3" onClick={() => setConfig(previous => ({ ...previous, platformMappings: [...previous.platformMappings, { shopName: '', shortName: '' }] }))}>
                <Plus className="w-4 h-4 mr-1"/> 添加平台
              </Button>
            </CardContent>
          </Card>

          {/* 售后类型 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">售后类型</CardTitle>
              <p className="text-sm text-gray-500">订单的售后处理类型</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.afterSalesTypes.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("afterSalesTypes", index, e.target.value)}
                      placeholder="售后类型"
                      disabled={!isAdmin}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("afterSalesTypes", index)}
                      disabled={!isAdmin}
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
                onClick={() => addItem("afterSalesTypes")}
                disabled={!isAdmin}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加类型
              </Button>
            </CardContent>
          </Card>

          {/* 副品 - 跳转到二级页面 */}
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <Link href="/settings/defectives">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-base font-medium">副品</CardTitle>
                  <p className="text-sm text-gray-500">副品选项配置（{config.defectives.length} 项）</p>
                </div>
                <div className="flex items-center gap-2 text-blue-600">
                  <span className="text-sm">管理</span>
                  <ChevronRight className="w-5 h-5" />
                </div>
              </CardHeader>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
