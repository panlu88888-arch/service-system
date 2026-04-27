"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Upload, Image as ImageIcon } from "lucide-react";

interface SmartInputDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

export default function SmartInputDialog({ open, onOpenChange, onSuccess }: SmartInputDialogProps) {
  const [activeTab, setActiveTab] = useState("text");
  const [textInput, setTextInput] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractedData, setExtractedData] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [localImageUrl, setLocalImageUrl] = useState("");

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingImage(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (data.success) {
        const fullUrl = `${window.location.origin}${data.url}`;
        setLocalImageUrl(fullUrl);
        setImageUrl(fullUrl);
      }
    } catch (error) {
      console.error("Upload failed:", error);
    }
    setUploadingImage(false);
  };

  const handleExtract = async () => {
    if (activeTab === "text" && !textInput.trim()) {
      alert("请输入订单文本内容");
      return;
    }
    if (activeTab === "image" && !imageUrl.trim()) {
      alert("请提供图片URL或上传图片");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/smart-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: activeTab === "text" ? textInput : null,
          imageUrl: activeTab === "image" ? imageUrl : null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.rawText) {
          setExtractedData({ _raw: data.data });
        } else {
          setExtractedData(data.data || {});
        }
      } else {
        alert(data.error || "识别失败");
      }
    } catch (error) {
      console.error("Extract failed:", error);
      alert("识别失败，请重试");
    }
    setLoading(false);
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await fetch("/api/after-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...extractedData,
          date: extractedData.date || new Date().toISOString().split("T")[0],
        }),
      });
      onSuccess();
      setTextInput("");
      setImageUrl("");
      setLocalImageUrl("");
      setExtractedData({});
    } catch (error) {
      console.error("Save failed:", error);
      alert("保存失败");
    }
    setLoading(false);
  };

  const fields = [
    { key: "date", label: "日期" },
    { key: "platform", label: "购货平台" },
    { key: "orderNo", label: "订单编号" },
    { key: "customerName", label: "客户姓名" },
    { key: "phone", label: "电话" },
    { key: "address", label: "地址" },
    { key: "price", label: "价格" },
    { key: "afterSalesType", label: "售后类型" },
    { key: "afterSalesReason", label: "售后原因" },
    { key: "returnLogisticsNo", label: "退回物流单号" },
    { key: "specialNote", label: "特殊备注" },
    { key: "model", label: "型号" },
    { key: "deliveryTime", label: "发货时间" },
  ];

  const platforms = ["天猫", "京东POP", "京东自营", "抖音", "抖音企业店", "拼多多视感店", "拼多多旗舰店", "小红书", "快手", "得物格势", "得物视感", "B站", "视频号格势店", "视频号视感店", "闲鱼", "荣耀", "有品", "微信商店"];
  const afterSalesTypes = ["退款", "换货", "维修", "拒收退回"];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
              <path d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" />
            </svg>
            智能录入
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="text">文字识别</TabsTrigger>
            <TabsTrigger value="image">图片识别</TabsTrigger>
          </TabsList>

          <TabsContent value="text" className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">请输入订单文本内容</label>
              <Textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="请粘贴订单相关信息，如：日期、平台、订单号、客户姓名、电话、地址、价格、售后类型、售后原因等"
                className="min-h-[200px]"
              />
            </div>
            <Button onClick={handleExtract} disabled={loading || !textInput.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  识别中...
                </>
              ) : (
                "开始识别"
              )}
            </Button>
          </TabsContent>

          <TabsContent value="image" className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">图片URL</label>
              <Input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="请输入图片URL"
              />
            </div>

            <div className="text-center text-gray-500">或</div>

            <div>
              <label className="text-sm font-medium mb-2 block">上传图片</label>
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="image-upload"
                />
                <label htmlFor="image-upload" className="cursor-pointer">
                  {uploadingImage ? (
                    <Loader2 className="w-12 h-12 mx-auto text-gray-400 animate-spin" />
                  ) : localImageUrl ? (
                    <div className="relative inline-block">
                      <img src={localImageUrl} alt="Preview" className="max-h-48 mx-auto rounded" />
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setLocalImageUrl("");
                          setImageUrl("");
                        }}
                        className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1"
                      >
                        <ImageIcon className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <Upload className="w-12 h-12 mx-auto text-gray-400" />
                      <p className="text-sm text-gray-500 mt-2">点击上传或拖拽图片到此处</p>
                    </>
                  )}
                </label>
              </div>
            </div>

            <Button onClick={handleExtract} disabled={loading || !imageUrl.trim()} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  识别中...
                </>
              ) : (
                "开始识别"
              )}
            </Button>
          </TabsContent>
        </Tabs>

        {Object.keys(extractedData).length > 0 && (
          <div className="mt-4 border-t pt-4">
            <h3 className="font-medium mb-3">识别结果</h3>
            {extractedData._raw ? (
              <div className="bg-gray-50 p-4 rounded-lg whitespace-pre-wrap text-sm">
                {extractedData._raw}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {fields.map((field) => (
                  <div key={field.key}>
                    <label className="text-xs text-gray-500">{field.label}</label>
                    {field.key === "platform" ? (
                      <select
                        value={extractedData[field.key] || ""}
                        onChange={(e) =>
                          setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full h-8 px-2 border border-gray-300 rounded text-sm"
                      >
                        <option value="">请选择</option>
                        {platforms.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    ) : field.key === "afterSalesType" ? (
                      <select
                        value={extractedData[field.key] || ""}
                        onChange={(e) =>
                          setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="w-full h-8 px-2 border border-gray-300 rounded text-sm"
                      >
                        <option value="">请选择</option>
                        {afterSalesTypes.map((t) => (
                          <option key={t} value={t}>{t}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        value={extractedData[field.key] || ""}
                        onChange={(e) =>
                          setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))
                        }
                        className="h-8 text-sm"
                      />
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 mt-4">
              <Button
                onClick={() => setExtractedData({})}
                variant="outline"
                className="flex-1"
              >
                重新识别
              </Button>
              <Button
                onClick={handleSave}
                disabled={loading || !Object.keys(extractedData).filter(k => k !== '_raw').length}
                className="flex-1 bg-[#1E3A5F]"
              >
                保存订单
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
