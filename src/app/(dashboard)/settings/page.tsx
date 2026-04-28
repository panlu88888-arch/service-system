"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Save, Settings } from "lucide-react";

interface ConfigData {
  platforms: string[];
  afterSalesTypes: string[];
  afterSalesReasons: string[];
  models: string[];
  defectives: string[];
}

export default function SettingsPage() {
  const [config, setConfig] = useState<ConfigData>({
    platforms: [],
    afterSalesTypes: [],
    afterSalesReasons: [],
    models: [],
    defectives: []
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch("/api/config");
      const data = await res.json();
      if (data.success) {
        setConfig(data.data);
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
        // 刷新页面以应用新配置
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

  const addItem = (key: keyof ConfigData) => {
    setConfig({
      ...config,
      [key]: [...config[key], ""]
    });
  };

  const updateItem = (key: keyof ConfigData, index: number, value: string) => {
    const newItems = [...config[key]];
    newItems[index] = value;
    setConfig({ ...config, [key]: newItems });
  };

  const removeItem = (key: keyof ConfigData, index: number) => {
    setConfig({
      ...config,
      [key]: config[key].filter((_, i) => i !== index)
    });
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
            <Settings className="w-6 h-6" />
            <h1 className="text-lg font-medium">系统配置</h1>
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
          {/* 购货平台 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">购货平台</CardTitle>
              <p className="text-sm text-gray-500">售后、退货、换货订单中的平台选项</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.platforms.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("platforms", index, e.target.value)}
                      placeholder="平台名称"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("platforms", index)}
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
                onClick={() => addItem("platforms")}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加平台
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
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("afterSalesTypes", index)}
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
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加类型
              </Button>
            </CardContent>
          </Card>

          {/* 售后原因 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">售后原因</CardTitle>
              <p className="text-sm text-gray-500">客户申请售后的原因</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.afterSalesReasons.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("afterSalesReasons", index, e.target.value)}
                      placeholder="售后原因"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("afterSalesReasons", index)}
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
                onClick={() => addItem("afterSalesReasons")}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加原因
              </Button>
            </CardContent>
          </Card>

          {/* 产品型号 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">产品型号</CardTitle>
              <p className="text-sm text-gray-500">商品的产品型号选项</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.models.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("models", index, e.target.value)}
                      placeholder="产品型号"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("models", index)}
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
                onClick={() => addItem("models")}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加型号
              </Button>
            </CardContent>
          </Card>

          {/* 不良选项 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">不良选项</CardTitle>
              <p className="text-sm text-gray-500">退货产品是否为不良品的选项</p>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {config.defectives.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateItem("defectives", index, e.target.value)}
                      placeholder="不良选项"
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeItem("defectives", index)}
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
                onClick={() => addItem("defectives")}
                className="mt-3"
              >
                <Plus className="w-4 h-4 mr-1" /> 添加选项
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-6 text-center text-sm text-gray-500">
          配置保存后将同步到售后订单管理、退货订单管理、补寄换货管理
        </div>
      </div>
    </div>
  );
}
