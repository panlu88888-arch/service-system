"use client";

import { useState, useEffect, useRef, useCallback } from "react";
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
import { Loader2, Upload, Image as ImageIcon, Clipboard, Sparkles } from "lucide-react";
import { platforms, afterSalesTypes, models, defectiveOptions, formatPrice } from "@/config/options";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { DefectiveSelect } from "@/components/ui/defective-select";

interface SmartInputDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (data: Record<string, string>) => void;
  apiEndpoint: string; // API endpoint for extraction
  title: string; // Dialog title
  successButtonText: string; // Button text after extraction
  defaultData?: Record<string, string>; // Default data to pre-fill
  excludeFields?: string[]; // Fields to exclude from display
}

interface FieldConfig {
  key: string;
  label: string;
  type?: "date" | "select" | "model" | "options";
  options?: string[];
  readonly?: boolean;
  required?: boolean;
}

export default function SmartInputDialog({
  open,
  onOpenChange,
  onSuccess,
  apiEndpoint,
  title,
  successButtonText,
  defaultData = {},
  excludeFields = [],
}: SmartInputDialogProps) {
  const [activeTab, setActiveTab] = useState("text");
  const [textInput, setTextInput] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [extractedData, setExtractedData] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);

  // 当对话框打开或 defaultData 变化时，更新 extractedData
  useEffect(() => {
    if (open && Object.keys(defaultData).length > 0) {
      setExtractedData(defaultData);
    }
  }, [open, defaultData]);
  const [localImageUrl, setLocalImageUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pasteAreaRef = useRef<HTMLDivElement>(null);

  // 系统当前日期
  const systemDate = new Date().toISOString().split("T")[0];

  // 处理图片文件
  const handleImageFile = useCallback(async (file: File) => {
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
        // 如果是 Data URL（生产环境），直接使用；否则拼接完整 URL
        const fullUrl = data.isDataUrl ? data.url : `${window.location.origin}${data.url}`;
        setLocalImageUrl(fullUrl);
        setImageUrl(fullUrl);
      } else {
        console.error("Upload failed:", data.error);
      }
    } catch (error) {
      console.error("Upload failed:", error);
    }
    setUploadingImage(false);
  }, []);

  // 文件上传处理
  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await handleImageFile(file);
  }, [handleImageFile]);

  // 监听粘贴事件
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          e.preventDefault();
          const file = item.getAsFile();
          if (file) {
            await handleImageFile(file);
          }
          return;
        }
      }
    };

    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, [handleImageFile]);

  // 重置状态
  useEffect(() => {
    if (!open) {
      setTextInput("");
      setImageUrl("");
      setLocalImageUrl("");
      setExtractedData({});
      setActiveTab("text");
    }
  }, [open]);

  // 拖拽处理
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      await handleImageFile(file);
    }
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
      const res = await fetch(apiEndpoint, {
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

  const handleSave = () => {
    // 验证必填项
    const afterSalesType = extractedData.afterSalesType || "";
    const afterSalesReason = extractedData.afterSalesReason || "";

    if (!afterSalesType || afterSalesType.trim() === "") {
      alert("请填写售后类型");
      return;
    }
    if (!afterSalesReason || afterSalesReason.trim() === "") {
      alert("请填写售后原因");
      return;
    }

    // 使用识别的日期或系统日期
    const finalData = {
      ...extractedData,
      date: extractedData.date || systemDate,
    };
    onSuccess(finalData);
    onOpenChange(false);
  };

  const handleReset = () => {
    setTextInput("");
    setImageUrl("");
    setLocalImageUrl("");
    setExtractedData({});
  };

  // 字段配置
  const getFields = (): FieldConfig[] => {
    const allFields: FieldConfig[] = [
      { key: "date", label: "日期", type: "date" },
      { key: "platform", label: "平台" },
      { key: "orderNo", label: "订单编号" },
      { key: "customerName", label: "客户姓名" },
      { key: "phone", label: "电话" },
      { key: "address", label: "地址" },
      { key: "price", label: "订单金额" },
      { key: "refundAmount", label: "退款金额" },
      { key: "afterSalesType", label: "售后类型 *", required: true },
      { key: "afterSalesReason", label: "售后原因" },
      { key: "returnReason", label: "退货原因" },
      { key: "returnLogisticsNo", label: "退回物流单号" },
      { key: "deliveryNo", label: "寄出物流单号" },
      { key: "deliveryDate", label: "出库日期", type: "date" },
      { key: "snCode", label: "SN码" },
      { key: "specialNote", label: "特殊备注" },
      { key: "model", label: "型号" },
      { key: "defective", label: "副品" },
    ];
    // 过滤掉需要排除的字段
    return allFields.filter(field => !excludeFields.includes(field.key));
  };

  const fields = getFields();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600" />
            {title}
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
              <label className="text-sm font-medium mb-2 block">上传/粘贴图片</label>
              <div
                ref={pasteAreaRef}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                  isDragging ? "border-blue-500 bg-blue-50" : "border-gray-300"
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                  id="image-upload"
                  ref={fileInputRef}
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
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex gap-4 justify-center">
                          <Upload className="w-10 h-10 text-gray-400" />
                          <Clipboard className="w-10 h-10 text-gray-400" />
                        </div>
                        <p className="text-sm text-gray-500 mt-2">点击上传、拖拽或直接粘贴图片 (Ctrl+V)</p>
                      </div>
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
                    <label className="text-xs text-gray-500">
                      {field.label}
                      {field.required && <span className="text-red-500 ml-1">*</span>}
                    </label>
                    {field.type === "date" ? (
                      <Input
                        type="date"
                        value={extractedData[field.key] || systemDate}
                        onChange={(e) => setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="h-8 text-sm"
                      />
                    ) : field.key === "phone" ? (
                      <Input
                        value={extractedData[field.key] || ""}
                        onChange={(e) => setExtractedData((prev) => ({ ...prev, [field.key]: e.target.value }))}
                        className="h-8 text-sm"
                        placeholder="输入电话号码"
                      />
                    ) : field.key === "price" ? (
                      <Input
                        type="text"
                        inputMode="decimal"
                        value={extractedData[field.key] || ""}
                        onChange={(e) => {
                          // 只允许数字和小数点
                          const val = e.target.value.replace(/[^\d.]/g, '');
                          // 确保只有一个小数点
                          const parts = val.split('.');
                          let formatted = parts[0];
                          if (parts.length > 1) {
                            formatted += '.' + parts[1].slice(0, 2);
                          }
                          setExtractedData((prev) => ({ ...prev, [field.key]: formatted }));
                        }}
                        className="h-8 text-sm"
                        placeholder="0.00"
                      />
                    ) : field.key === "platform" ? (
                      <SearchableSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={platforms}
                        placeholder="选择或搜索平台"
                      />
                    ) : field.key === "afterSalesType" ? (
                      <SearchableSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={afterSalesTypes}
                        placeholder="选择或搜索售后类型"
                      />
                    ) : field.key === "model" ? (
                      <SearchableSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={models}
                        placeholder="选择或搜索型号"
                      />
                    ) : field.key === "defective" ? (
                      <DefectiveSelect
                        value={extractedData[field.key] || ""}
                        onChange={(val) => setExtractedData((prev) => ({ ...prev, [field.key]: val }))}
                        options={defectiveOptions}
                        placeholder="选择副品"
                      />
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
              <Button onClick={handleReset} variant="outline" className="flex-1">
                重新识别
              </Button>
              <Button
                onClick={handleSave}
                disabled={loading || !extractedData.afterSalesType?.trim() || !extractedData.afterSalesReason?.trim()}
                className="flex-1 bg-[#1E3A5F]"
              >
                {successButtonText}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
